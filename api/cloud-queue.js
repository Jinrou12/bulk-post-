import { metric } from '@vercel/functions';
import {
  WAKEUP_TIMEZONE,
  WAKEUP_TOPIC,
  jsonResponse,
  getCloudConfigStatus,
  verifyStudioPin,
  listCloudPostsWithStatus,
  readPostJson,
  writePostJson,
  patchQueueIndex,
  rebuildQueueIndexFromLegacyPosts,
  uploadPostImage,
  deleteCloudPostAndAssets,
  deleteManyCloudPostsAndAssets,
  processDueCloudPosts,
  sanitizePostId
} from '../lib/cloud-publisher.js';

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // stay safely under Vercel 4.5MB body limit

async function validateAndSavePostRecord(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) {
    return { ok: false, status: 400, code: 'INVALID_POST', error: 'ទិន្នន័យ Post មិនត្រឹមត្រូវ។' };
  }
  const id = sanitizePostId(raw.id);
  const existing = await readPostJson(id);
  // Never overwrite an already-published post back into queued accidentally
  if (existing && existing.status === 'published' && raw.status !== 'published') {
    return { ok: true, id, post: existing, preservedPublished: true };
  }

  const scheduledAtMs = Number(raw.scheduledAtMs);
  if (!Number.isFinite(scheduledAtMs) || scheduledAtMs <= 0) {
    return { ok: false, status: 400, code: 'INVALID_TIME', error: 'ម៉ោង Schedule មិនត្រឹមត្រូវ។' };
  }
  const targetPageIds = Array.isArray(raw.targetPageIds)
    ? raw.targetPageIds.map(String).filter(Boolean).slice(0, 30)
    : [];
  if (targetPageIds.length === 0) {
    return { ok: false, status: 400, code: 'NO_PAGES', error: 'សូមធីកជ្រើស Facebook Page យ៉ាងតិច ១!' };
  }

  const postRecord = {
    id,
    caption: String(raw.caption || '').slice(0, 60000),
    scheduledTime: String(raw.scheduledTime || ''),
    scheduledAtMs,
    targetPageIds,
    imagePaths: Array.isArray(raw.imagePaths) ? raw.imagePaths.map(String).filter(Boolean).slice(0, 20) : [],
    imageUrls: Array.isArray(raw.imageUrls) ? raw.imageUrls.map(u => (u ? String(u) : null)).slice(0, 20) : [],
    thumbDataUrl: typeof raw.thumbDataUrl === 'string' ? raw.thumbDataUrl.slice(0, 60000) : '',
    imageCount: Math.max(0, Number(raw.imageCount) || (Array.isArray(raw.imagePaths) ? raw.imagePaths.length : 0)),
    posterMeta: raw.posterMeta || null,
    status: raw.status === 'published' ? 'published' : 'cloud_queued',
    retryCount: 0,
    publishedId: existing ? existing.publishedId : null,
    fbPermalink: existing ? existing.fbPermalink : null,
    pageResults: existing ? existing.pageResults : [],
    lastError: null,
    createdAt: existing && existing.createdAt ? existing.createdAt : Date.now()
  };

  const saved = await writePostJson(postRecord);
  return { ok: true, id, post: saved, preservedPublished: false };
}

function parseDataUrl(dataUrl) {
  const m = String(dataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) return null;
  const contentType = m[1].toLowerCase();
  const buffer = Buffer.from(m[2], 'base64');
  return { contentType, buffer };
}

// GET /api/cloud-queue — Safe capability check (NEVER exposes posts, tokens, or secrets!)
export async function GET() {
  const status = getCloudConfigStatus();
  return jsonResponse({
    ok: true,
    ...status,
    scheduleMode: 'smart-relay',
    scheduleCadence: 'smart-relay',
    wakeupTopic: WAKEUP_TOPIC,
    timezone: WAKEUP_TIMEZONE
  }, 200);
}

// POST /api/cloud-queue — PIN-protected Cloud Queue CRUD + manual due trigger
export async function POST(request) {
  const startedAt = performance.now();
  let actionName = 'unknown';

  try {
    const cfg = getCloudConfigStatus();
    if (!cfg.configured) {
      metric('cloud_queue.action', 1, { action: 'preflight', outcome: 'not_configured' });
      return jsonResponse({
        ok: false,
        code: 'NOT_CONFIGURED',
        ...cfg,
        error: `Cloud Auto-Publish មិនទាន់បានភ្ជាប់គ្រប់គ្រាន់ទេ (ខ្វះ៖ ${cfg.missing.join(', ')})។`
      }, 503);
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      metric('cloud_queue.action', 1, { action: 'parse', outcome: 'bad_request' });
      return jsonResponse({ ok: false, code: 'BAD_REQUEST', error: 'ទម្រង់ JSON មិនត្រឹមត្រូវ។' }, 400);
    }

    if (!verifyStudioPin(body.pin)) {
      metric('cloud_queue.action', 1, { action: 'auth', outcome: 'invalid_pin' });
      return jsonResponse({
        ok: false,
        code: 'INVALID_PIN',
        error: 'លេខកូដ PIN មិនត្រឹមត្រូវទេ — សូមដោះសោរ Cloud PIN ជាមុនសិន!'
      }, 401);
    }

    actionName = String(body.action || '').trim();

    switch (actionName) {
      case 'list': {
        const { posts, wakeup } = await listCloudPostsWithStatus();
        metric('cloud_queue.action', 1, { action: 'list', outcome: 'success' });
        return jsonResponse({ ok: true, posts, wakeup, serverNowMs: Date.now() }, 200);
      }

      case 'upload_image': {
        const postId = sanitizePostId(body.postId);
        const index = Number(body.index) || 0;
        const parsed = parseDataUrl(body.dataUrl);
        if (!parsed || !parsed.buffer || parsed.buffer.length === 0) {
          return jsonResponse({ ok: false, code: 'INVALID_IMAGE', error: 'ទម្រង់រូបភាពមិនត្រឹមត្រូវ។' }, 400);
        }
        if (parsed.buffer.length > MAX_IMAGE_BYTES) {
          return jsonResponse({ ok: false, code: 'IMAGE_TOO_LARGE', error: 'រូបភាពធំលើស 4MB។' }, 413);
        }
        const uploaded = await uploadPostImage(postId, index, parsed.buffer, parsed.contentType);
        metric('cloud_queue.action', 1, { action: 'upload_image', outcome: 'success' });
        return jsonResponse({ ok: true, ...uploaded }, 200);
      }

      case 'upsert_post': {
        const resObj = await validateAndSavePostRecord(body.post);
        if (!resObj.ok) {
          return jsonResponse({ ok: false, code: resObj.code, error: resObj.error }, resObj.status || 400);
        }
        const updatedIdx = await patchQueueIndex({
          upsert: [resObj.post],
          reconcileWakeup: true,
          reason: 'upsert_post'
        });
        metric('cloud_queue.action', 1, { action: 'upsert_post', outcome: 'success' });
        return jsonResponse({
          ok: true,
          post: resObj.post,
          preservedPublished: Boolean(resObj.preservedPublished),
          wakeup: updatedIdx ? updatedIdx.wakeup : null
        }, 200);
      }

      case 'upsert_posts_batch': {
        const rawPosts = Array.isArray(body.posts) ? body.posts.slice(0, 25) : [];
        if (rawPosts.length === 0) {
          return jsonResponse({ ok: false, code: 'EMPTY_BATCH', error: 'គ្មាន Post សម្រាប់រក្សាទុកទេ។' }, 400);
        }
        const results = [];
        const indexUpserts = [];
        for (const raw of rawPosts) {
          try {
            const resObj = await validateAndSavePostRecord(raw);
            if (resObj.ok) {
              indexUpserts.push(resObj.post);
              results.push({
                id: resObj.id,
                ok: true,
                post: resObj.post,
                preservedPublished: Boolean(resObj.preservedPublished)
              });
            } else {
              results.push({
                id: raw && raw.id ? String(raw.id) : null,
                ok: false,
                code: resObj.code,
                error: resObj.error
              });
            }
          } catch (err) {
            results.push({
              id: raw && raw.id ? String(raw.id) : null,
              ok: false,
              code: 'SAVE_ERROR',
              error: (err && err.message) ? err.message : 'Save failed'
            });
          }
        }
        let updatedIdx = null;
        if (indexUpserts.length > 0) {
          updatedIdx = await patchQueueIndex({
            upsert: indexUpserts,
            reconcileWakeup: true,
            reason: 'upsert_posts_batch'
          });
        }
        metric('cloud_queue.action', 1, { action: 'upsert_posts_batch', outcome: 'success' });
        return jsonResponse({
          ok: true,
          results,
          savedCount: indexUpserts.length,
          wakeup: updatedIdx ? updatedIdx.wakeup : null
        }, 200);
      }

      case 'delete_post': {
        const id = sanitizePostId(body.postId);
        const { deleted, wakeup } = await deleteCloudPostAndAssets(id);
        metric('cloud_queue.action', 1, { action: 'delete_post', outcome: 'success' });
        return jsonResponse({ ok: true, deleted, id, wakeup }, 200);
      }

      case 'delete_many': {
        const ids = Array.isArray(body.postIds) ? body.postIds.slice(0, 200) : [];
        const { deletedCount, wakeup } = await deleteManyCloudPostsAndAssets(ids);
        metric('cloud_queue.action', 1, { action: 'delete_many', outcome: 'success' });
        return jsonResponse({ ok: true, deletedCount, wakeup }, 200);
      }

      case 'rebuild_index': {
        await rebuildQueueIndexFromLegacyPosts();
        const updatedIdx = await patchQueueIndex({ reconcileWakeup: true, reason: 'rebuild_index' });
        metric('cloud_queue.action', 1, { action: 'rebuild_index', outcome: 'success' });
        return jsonResponse({
          ok: true,
          count: updatedIdx ? Object.keys(updatedIdx.items).length : 0,
          wakeup: updatedIdx ? updatedIdx.wakeup : null
        }, 200);
      }

      case 'run_due_now': {
        const summary = await processDueCloudPosts({
          executionId: `manual_${Date.now()}`,
          maxBatch: 5
        });
        metric('cloud_queue.action', 1, { action: 'run_due_now', outcome: 'success' });
        return jsonResponse({ ok: true, ...summary }, 200);
      }

      default:
        metric('cloud_queue.action', 1, { action: 'unknown', outcome: 'bad_request' });
        return jsonResponse({ ok: false, code: 'UNKNOWN_ACTION', error: `មិនស្គាល់សកម្មភាព: ${actionName}` }, 400);
    }
  } catch (err) {
    console.error('[api/cloud-queue] Error:', actionName, err && err.message ? err.message : err);
    metric('cloud_queue.action', 1, { action: actionName, outcome: 'error' });
    return jsonResponse({
      ok: false,
      code: 'SERVER_ERROR',
      error: (err && err.message) ? err.message : 'មានបញ្ហាបច្ចេកទេសលើ Vercel Server។'
    }, 500);
  } finally {
    metric('cloud_queue.duration_ms', Math.round(performance.now() - startedAt), { action: actionName });
  }
}
