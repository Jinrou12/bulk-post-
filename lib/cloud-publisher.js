import crypto from 'node:crypto';
import { put, get, list, del, head } from '@vercel/blob';
import { Schedules, SchedulesApiError } from '@vercel/schedules';

const FB_GRAPH_BASE = 'https://graph.facebook.com/v20.0';
const INDEX_BLOB_PATH = 'cloud-queue/index.json';
const POSTS_PREFIX = 'cloud-queue/posts/';
const IMAGES_PREFIX = 'cloud-queue/images/';
const LOCKS_PREFIX = 'cloud-queue/locks/';
const STALE_LOCK_MS = 10 * 60 * 1000; // 10 minutes
const MAX_RETRIES = 3;

export const WAKEUP_NAMESPACE = 'bulk-post-relay';
export const WAKEUP_TOPIC = 'cloud-autopublish';
export const WAKEUP_TIMEZONE = 'Asia/Phnom_Penh';
export const DUE_GRACE_MS = 60 * 1000; // 60s early-fire tolerance for scheduled wakeups
const MIN_WAKEUP_LEAD_MS = 90 * 1000; // arm >= 2 min ahead if post time is now/past

export const NO_STORE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  'Pragma': 'no-cache'
};

export function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: NO_STORE_HEADERS
  });
}

export function timingSafeMatch(input, expected) {
  const a = crypto.createHash('sha256').update(String(input), 'utf8').digest();
  const b = crypto.createHash('sha256').update(String(expected), 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

export function getCloudConfigStatus() {
  const hasPin = Boolean((process.env.STUDIO_UNLOCK_PIN || '').trim());
  const hasToken = Boolean((process.env.FB_LONG_LIVED_TOKEN || '').trim());
  const hasBlob = Boolean((process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '').trim());
  const missing = [];
  if (!hasPin) missing.push('STUDIO_UNLOCK_PIN');
  if (!hasToken) missing.push('FB_LONG_LIVED_TOKEN');
  if (!hasBlob) missing.push('BLOB_READ_WRITE_TOKEN');
  return {
    configured: hasPin && hasToken && hasBlob,
    pinConfigured: hasPin,
    tokenConfigured: hasToken,
    blobConfigured: hasBlob,
    missing
  };
}

export function verifyStudioPin(providedPin) {
  const expectedPin = (process.env.STUDIO_UNLOCK_PIN || '').trim();
  if (!expectedPin) return false;
  const clean = typeof providedPin === 'string' ? providedPin.trim() : '';
  return Boolean(clean) && timingSafeMatch(clean, expectedPin);
}

// Auto-detect whether connected Vercel Blob store is 'private' (default) or 'public'
let detectedBlobAccess = (() => {
  const envVal = (process.env.BLOB_ACCESS || '').trim().toLowerCase();
  if (envVal === 'public' || envVal === 'private') return envVal;
  return 'private';
})();

function isAccessMismatchError(err) {
  const msg = String((err && err.message) || err || '').toLowerCase();
  return (
    msg.includes('public access on a private store') ||
    msg.includes('private access on a public store') ||
    msg.includes('access must be')
  );
}

export async function withAutoBlobAccess(fn) {
  try {
    return await fn(detectedBlobAccess);
  } catch (err) {
    if (isAccessMismatchError(err)) {
      detectedBlobAccess = detectedBlobAccess === 'public' ? 'private' : 'public';
      return await fn(detectedBlobAccess);
    }
    throw err;
  }
}

export function getDetectedBlobAccess() {
  return detectedBlobAccess;
}

export function sanitizePostId(rawId) {
  const clean = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!clean) throw new Error('invalid_post_id');
  return clean;
}

export function postBlobPath(postId) {
  return `${POSTS_PREFIX}${sanitizePostId(postId)}.json`;
}

export function lockBlobPath(postId) {
  return `${LOCKS_PREFIX}${sanitizePostId(postId)}.json`;
}

export async function readBlobText(urlOrPathname) {
  const res = await withAutoBlobAccess((access) => get(urlOrPathname, { access, useCache: false }));
  if (!res || res.statusCode !== 200 || !res.stream) return null;
  return await new Response(res.stream).text();
}

export async function readBlobBuffer(urlOrPathname) {
  const res = await withAutoBlobAccess((access) => get(urlOrPathname, { access, useCache: false }));
  if (!res || res.statusCode !== 200 || !res.stream) return null;
  const arrBuf = await new Response(res.stream).arrayBuffer();
  const contentType = (res.blob && res.blob.contentType) || 'image/jpeg';
  return { buffer: Buffer.from(arrBuf), contentType };
}

function isNotFoundError(err) {
  if (!err) return false;
  const name = String(err.name || '');
  const msg = String(err.message || '').toLowerCase();
  return name === 'BlobNotFoundError' || msg.includes('not found') || msg.includes('404');
}

export async function readPostJson(postId) {
  try {
    const text = await readBlobText(postBlobPath(postId));
    if (!text) return null;
    return JSON.parse(text);
  } catch (err) {
    if (isNotFoundError(err)) {
      return null;
    }
    throw err;
  }
}

export async function writePostJson(postObj) {
  const id = sanitizePostId(postObj.id);
  const updatedAt = Date.now();
  const saved = { ...postObj, id, updatedAt };
  const payload = JSON.stringify(saved);
  await withAutoBlobAccess((access) =>
    put(postBlobPath(id), payload, {
      access,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json; charset=utf-8',
      cacheControlMaxAge: 60
    })
  );
  return saved;
}

export function toIndexEntry(postObj) {
  const id = sanitizePostId(postObj.id);
  return {
    id,
    status: String(postObj.status || 'cloud_queued'),
    scheduledAtMs: Number(postObj.scheduledAtMs) || 0,
    updatedAt: Number(postObj.updatedAt) || Date.now()
  };
}

export function formatLocalDateTimeForTimezone(ms, timeZone = WAKEUP_TIMEZONE) {
  const date = new Date(Number(ms));
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);

  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : (map.hour || '00');
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute || '00'}`;
}

function normalizeWakeupMeta(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      scheduleName: null,
      at: null,
      targetAtMs: null,
      timezone: WAKEUP_TIMEZONE,
      state: 'sleeping',
      updatedAt: 0,
      lastError: null
    };
  }
  const state = raw.state === 'armed' && raw.scheduleName && raw.at ? 'armed' : 'sleeping';
  return {
    scheduleName: state === 'armed' ? String(raw.scheduleName) : null,
    at: state === 'armed' ? String(raw.at) : null,
    targetAtMs: state === 'armed' && Number.isFinite(Number(raw.targetAtMs)) ? Number(raw.targetAtMs) : null,
    timezone: String(raw.timezone || WAKEUP_TIMEZONE),
    state,
    updatedAt: Number(raw.updatedAt) || 0,
    lastError: raw.lastError ? String(raw.lastError) : null
  };
}

function normalizeQueueIndex(raw) {
  const items = {};
  if (raw && typeof raw === 'object' && raw.items && typeof raw.items === 'object') {
    for (const [rawKey, entry] of Object.entries(raw.items)) {
      if (!entry || typeof entry !== 'object') continue;
      try {
        const id = sanitizePostId(entry.id || rawKey);
        items[id] = {
          id,
          status: String(entry.status || 'cloud_queued'),
          scheduledAtMs: Number(entry.scheduledAtMs) || 0,
          updatedAt: Number(entry.updatedAt) || 0
        };
      } catch (_) {}
    }
  }
  return {
    version: 1,
    updatedAt: (raw && Number(raw.updatedAt)) || Date.now(),
    items,
    wakeup: normalizeWakeupMeta(raw && raw.wakeup)
  };
}

export function getEarliestQueuedItem(indexObj) {
  const items = (indexObj && indexObj.items && typeof indexObj.items === 'object')
    ? Object.values(indexObj.items)
    : [];
  const queued = items
    .filter(item =>
      item &&
      item.status === 'cloud_queued' &&
      Number.isFinite(Number(item.scheduledAtMs)) &&
      Number(item.scheduledAtMs) > 0
    )
    .sort((a, b) => Number(a.scheduledAtMs) - Number(b.scheduledAtMs));
  return { earliest: queued[0] || null, queuedCount: queued.length };
}

async function safeDeleteDynamicSchedule(scheduleName) {
  if (!scheduleName) return;
  try {
    await Schedules.delete({ namespace: WAKEUP_NAMESPACE, name: String(scheduleName) });
  } catch (err) {
    const code = err && err.code ? String(err.code) : '';
    if (code === 'not_found' || code === 'schedule_single_at_passed') return;
    console.warn('[cloud-publisher] Could not delete old wakeup schedule:', scheduleName, err && err.message ? err.message : err);
  }
}

// Smart Next-Wakeup Relay: arms exactly 1 one-time Vercel Schedule for the earliest queued post,
// or deletes any pending alarm and enters Smart Sleep (0 wakeups) when queue is empty!
export async function syncNextWakeupSchedule(indexObj, { nowMs = Date.now(), reason = 'sync', firedScheduleName = null } = {}) {
  const prev = normalizeWakeupMeta(indexObj && indexObj.wakeup);
  const { earliest, queuedCount } = getEarliestQueuedItem(indexObj);

  // Case 1: No pending cloud_queued posts -> Smart Sleep!
  if (!earliest) {
    if (prev.scheduleName && prev.scheduleName !== firedScheduleName) {
      await safeDeleteDynamicSchedule(prev.scheduleName);
    }
    const nextWakeup = {
      scheduleName: null,
      at: null,
      targetAtMs: null,
      timezone: WAKEUP_TIMEZONE,
      state: 'sleeping',
      updatedAt: nowMs,
      lastError: null
    };
    const changed = prev.state !== 'sleeping' || Boolean(prev.scheduleName) || Boolean(prev.lastError);
    indexObj.wakeup = nextWakeup;
    return { changed, wakeup: nextWakeup, error: null };
  }

  // Case 2: At least 1 queued post -> compute next wakeup minute in Asia/Phnom_Penh
  const earliestMs = Number(earliest.scheduledAtMs);
  let desiredAtMs = earliestMs <= nowMs + MIN_WAKEUP_LEAD_MS
    ? Math.ceil((nowMs + 120_000) / 60_000) * 60_000
    : Math.floor(earliestMs / 60_000) * 60_000;
  let desiredAt = formatLocalDateTimeForTimezone(desiredAtMs, WAKEUP_TIMEZONE);

  // Already armed for this exact minute and not the schedule that just fired -> zero API calls!
  if (
    prev.state === 'armed' &&
    prev.scheduleName &&
    prev.scheduleName !== firedScheduleName &&
    prev.at === desiredAt &&
    Number(prev.targetAtMs) > nowMs + 30_000 &&
    !prev.lastError
  ) {
    return { changed: false, wakeup: prev, error: null };
  }

  const createOneTime = async (targetMs, atStr) => {
    const name = `wake-${Math.floor(targetMs / 60_000)}-${crypto.randomBytes(2).toString('hex')}`;
    await Schedules.create({
      namespace: WAKEUP_NAMESPACE,
      name,
      target: { topic: WAKEUP_TOPIC },
      expression: { type: 'single', at: atStr },
      timezone: WAKEUP_TIMEZONE,
      payload: {
        reason,
        targetAtMs: targetMs,
        queuedCount,
        earliestPostId: earliest.id
      }
    });
    return name;
  };

  let newScheduleName = null;
  try {
    try {
      newScheduleName = await createOneTime(desiredAtMs, desiredAt);
    } catch (err) {
      // Handle minute-boundary race where `at` just slipped into the past
      if ((err instanceof SchedulesApiError || (err && err.code)) && err.code === 'single_at_in_past') {
        desiredAtMs = Math.ceil((Math.max(nowMs, Date.now()) + 180_000) / 60_000) * 60_000;
        desiredAt = formatLocalDateTimeForTimezone(desiredAtMs, WAKEUP_TIMEZONE);
        newScheduleName = await createOneTime(desiredAtMs, desiredAt);
      } else {
        throw err;
      }
    }

    // Only delete the old pending alarm AFTER the new one is safely armed!
    if (prev.scheduleName && prev.scheduleName !== firedScheduleName && prev.scheduleName !== newScheduleName) {
      await safeDeleteDynamicSchedule(prev.scheduleName);
    }

    const nextWakeup = {
      scheduleName: newScheduleName,
      at: desiredAt,
      targetAtMs: desiredAtMs,
      timezone: WAKEUP_TIMEZONE,
      state: 'armed',
      updatedAt: Date.now(),
      lastError: null
    };
    indexObj.wakeup = nextWakeup;
    return { changed: true, wakeup: nextWakeup, error: null };
  } catch (err) {
    const errMsg = (err && err.message) ? err.message : String(err || 'Schedules API error');
    console.warn('[cloud-publisher] Smart wakeup arm warning:', errMsg);
    const fallbackWakeup = {
      ...prev,
      state: prev.scheduleName && prev.scheduleName !== firedScheduleName && Number(prev.targetAtMs) > nowMs ? 'armed' : 'sleeping',
      scheduleName: prev.scheduleName && prev.scheduleName !== firedScheduleName && Number(prev.targetAtMs) > nowMs ? prev.scheduleName : null,
      at: prev.scheduleName && prev.scheduleName !== firedScheduleName && Number(prev.targetAtMs) > nowMs ? prev.at : null,
      targetAtMs: prev.scheduleName && prev.scheduleName !== firedScheduleName && Number(prev.targetAtMs) > nowMs ? prev.targetAtMs : null,
      updatedAt: Date.now(),
      lastError: errMsg
    };
    indexObj.wakeup = fallbackWakeup;
    return { changed: true, wakeup: fallbackWakeup, error: errMsg };
  }
}

// Reads lightweight schedule index via get() (Simple Operation — ZERO Advanced Operations!)
export async function readQueueIndexRaw() {
  try {
    const text = await readBlobText(INDEX_BLOB_PATH);
    if (!text) return null;
    return normalizeQueueIndex(JSON.parse(text));
  } catch (err) {
    if (isNotFoundError(err)) return null;
    if (err instanceof SyntaxError) {
      console.warn('[cloud-publisher] Corrupt queue index JSON, will rebuild.');
      return null;
    }
    throw err;
  }
}

export async function writeQueueIndex(indexObj) {
  const normalized = normalizeQueueIndex(indexObj);
  normalized.updatedAt = Date.now();
  await withAutoBlobAccess((access) =>
    put(INDEX_BLOB_PATH, JSON.stringify(normalized), {
      access,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json; charset=utf-8',
      cacheControlMaxAge: 60
    })
  );
  return normalized;
}

// One-time migration from legacy list()-based layout to cloud-queue/index.json
export async function rebuildQueueIndexFromLegacyPosts() {
  const allBlobs = [];
  let cursor;
  do {
    const page = await list({ prefix: POSTS_PREFIX, limit: 100, cursor });
    if (Array.isArray(page.blobs)) allBlobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  const legacyPosts = [];
  const CHUNK = 10;
  for (let i = 0; i < allBlobs.length; i += CHUNK) {
    const slice = allBlobs.slice(i, i + CHUNK);
    const results = await Promise.all(slice.map(async (b) => {
      try {
        const text = await readBlobText(b.pathname);
        return text ? JSON.parse(text) : null;
      } catch (err) {
        console.warn('[cloud-publisher] Skipped unreadable legacy post blob:', b.pathname, err && err.message);
        return null;
      }
    }));
    results.forEach(p => { if (p && p.id) legacyPosts.push(p); });
  }

  const items = {};
  legacyPosts.forEach(p => {
    try {
      const entry = toIndexEntry(p);
      items[entry.id] = entry;
    } catch (_) {}
  });

  let index = normalizeQueueIndex({ version: 1, updatedAt: Date.now(), items });
  try {
    index = await writeQueueIndex(index);
  } catch (err) {
    console.warn('[cloud-publisher] Could not persist bootstrapped queue index:', err && err.message ? err.message : err);
  }
  return { index, legacyPosts };
}

export async function ensureQueueIndex() {
  const existing = await readQueueIndexRaw();
  if (existing) return { index: existing, migrated: false, legacyPosts: null };
  const { index, legacyPosts } = await rebuildQueueIndexFromLegacyPosts();
  return { index, migrated: true, legacyPosts };
}

// Re-reads latest index before merging touched IDs & reconciling Smart Wakeup Relay
export async function patchQueueIndex({
  upsert = [],
  remove = [],
  reconcileWakeup = true,
  nowMs = Date.now(),
  reason = 'mutation',
  firedScheduleName = null
} = {}) {
  const upsertList = Array.isArray(upsert) ? upsert.filter(Boolean) : [];
  const removeList = Array.isArray(remove) ? remove.filter(Boolean) : [];
  const hasItemChanges = upsertList.length > 0 || removeList.length > 0;
  if (!hasItemChanges && !reconcileWakeup) return null;

  const { index } = await ensureQueueIndex();
  for (const p of upsertList) {
    try {
      const entry = toIndexEntry(p);
      index.items[entry.id] = entry;
    } catch (_) {}
  }
  for (const rawId of removeList) {
    try {
      delete index.items[sanitizePostId(rawId)];
    } catch (_) {}
  }

  let wakeupChanged = false;
  if (reconcileWakeup) {
    const res = await syncNextWakeupSchedule(index, { nowMs, reason, firedScheduleName });
    wakeupChanged = res.changed;
  }

  if (!hasItemChanges && !wakeupChanged) return index;
  return await writeQueueIndex(index);
}

export async function uploadPostImage(postId, index, buffer, contentType = 'image/jpeg') {
  const id = sanitizePostId(postId);
  const idx = Math.max(0, Math.min(30, parseInt(index, 10) || 0));
  const ext = contentType.includes('png') ? 'png' : (contentType.includes('webp') ? 'webp' : 'jpg');
  const pathname = `${IMAGES_PREFIX}${id}/${idx}.${ext}`;
  const blob = await withAutoBlobAccess((access) =>
    put(pathname, buffer, {
      access,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      cacheControlMaxAge: 60 * 60 * 24 * 30
    })
  );
  return {
    pathname: blob.pathname,
    url: detectedBlobAccess === 'public' ? blob.url : null,
    access: detectedBlobAccess
  };
}

export async function deleteBlobPaths(paths) {
  const listToDelete = Array.from(new Set((paths || []).filter(Boolean)));
  if (listToDelete.length === 0) return;
  const CHUNK = 100;
  for (let i = 0; i < listToDelete.length; i += CHUNK) {
    try {
      await del(listToDelete.slice(i, i + CHUNK));
    } catch (err) {
      console.warn('[cloud-publisher] Blob cleanup warning:', err && err.message ? err.message : err);
    }
  }
}

export async function listCloudPostsWithStatus({ reconcileIfNeeded = true, nowMs = Date.now() } = {}) {
  let { index, migrated, legacyPosts } = await ensureQueueIndex();

  // Auto-arm Smart Wakeup if queued posts exist without a valid future alarm (e.g., right after migration)
  if (reconcileIfNeeded) {
    const { earliest } = getEarliestQueuedItem(index);
    const prev = normalizeWakeupMeta(index.wakeup);
    const needsArm = Boolean(earliest) && (
      prev.state !== 'armed' ||
      !prev.scheduleName ||
      Number(prev.targetAtMs) <= nowMs - DUE_GRACE_MS
    );
    const needsSleep = !earliest && (prev.state !== 'sleeping' || Boolean(prev.scheduleName));
    if (needsArm || needsSleep) {
      const syncRes = await syncNextWakeupSchedule(index, { nowMs, reason: 'list_reconcile' });
      if (syncRes.changed) {
        try {
          index = await writeQueueIndex(index);
        } catch (err) {
          console.warn('[cloud-publisher] Could not persist reconciled wakeup state:', err && err.message ? err.message : err);
        }
      }
    }
  }

  if (migrated && Array.isArray(legacyPosts)) {
    legacyPosts.sort((a, b) => (Number(a.scheduledAtMs) || 0) - (Number(b.scheduledAtMs) || 0));
    return { posts: legacyPosts, wakeup: normalizeWakeupMeta(index.wakeup) };
  }

  const ids = Object.keys(index.items);
  if (ids.length === 0) {
    return { posts: [], wakeup: normalizeWakeupMeta(index.wakeup) };
  }

  // Read JSON posts in bounded parallel chunks (10 at a time — ZERO list() Advanced Ops!)
  const posts = [];
  const CHUNK = 10;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const slice = ids.slice(i, i + CHUNK);
    const results = await Promise.all(slice.map(async (id) => {
      try {
        return await readPostJson(id);
      } catch (err) {
        console.warn('[cloud-publisher] Skipped unreadable post blob:', id, err && err.message);
        return null;
      }
    }));
    results.forEach(p => { if (p && p.id) posts.push(p); });
  }

  posts.sort((a, b) => (Number(a.scheduledAtMs) || 0) - (Number(b.scheduledAtMs) || 0));
  return { posts, wakeup: normalizeWakeupMeta(index.wakeup) };
}

export async function listCloudPosts() {
  const { posts } = await listCloudPostsWithStatus();
  return posts;
}

export async function deleteCloudPostAndAssets(postId, { skipIndexUpdate = false } = {}) {
  const id = sanitizePostId(postId);
  const existing = await readPostJson(id);
  const toDelete = [postBlobPath(id), lockBlobPath(id)];
  if (existing && Array.isArray(existing.imagePaths)) {
    existing.imagePaths.forEach(p => {
      if (p && String(p).startsWith(IMAGES_PREFIX)) toDelete.push(String(p));
    });
  }
  await deleteBlobPaths(toDelete);
  let wakeup = null;
  if (!skipIndexUpdate) {
    const updatedIdx = await patchQueueIndex({ remove: [id], reconcileWakeup: true, reason: 'delete_post' });
    wakeup = updatedIdx ? updatedIdx.wakeup : null;
  }
  return { deleted: Boolean(existing), wakeup };
}

export async function deleteManyCloudPostsAndAssets(postIds) {
  const cleanIds = [];
  const seen = new Set();
  for (const rawId of (Array.isArray(postIds) ? postIds : [])) {
    try {
      const id = sanitizePostId(rawId);
      if (!seen.has(id)) {
        seen.add(id);
        cleanIds.push(id);
      }
    } catch (_) {}
  }
  if (cleanIds.length === 0) return { deletedCount: 0, removedIds: [], wakeup: null };

  const toDelete = [];
  let deletedCount = 0;
  const CHUNK = 10;
  for (let i = 0; i < cleanIds.length; i += CHUNK) {
    const slice = cleanIds.slice(i, i + CHUNK);
    const existingList = await Promise.all(slice.map(async (id) => {
      try {
        return await readPostJson(id);
      } catch (_) {
        return null;
      }
    }));
    slice.forEach((id, idx) => {
      const existing = existingList[idx];
      if (existing) deletedCount++;
      toDelete.push(postBlobPath(id), lockBlobPath(id));
      if (existing && Array.isArray(existing.imagePaths)) {
        existing.imagePaths.forEach(p => {
          if (p && String(p).startsWith(IMAGES_PREFIX)) toDelete.push(String(p));
        });
      }
    });
  }

  await deleteBlobPaths(toDelete);
  const updatedIdx = await patchQueueIndex({ remove: cleanIds, reconcileWakeup: true, reason: 'delete_many' });
  return { deletedCount, removedIds: cleanIds, wakeup: updatedIdx ? updatedIdx.wakeup : null };
}

// Atomic Lock per post using allowOverwrite: false (prevents double-publishing across overlapping runs!)
export async function acquirePostLock(postId, executionId) {
  const path = lockBlobPath(postId);
  const body = JSON.stringify({ executionId: String(executionId || 'manual'), lockedAt: Date.now() });

  const tryCreate = () => withAutoBlobAccess((access) =>
    put(path, body, {
      access,
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: 'application/json; charset=utf-8',
      cacheControlMaxAge: 60
    })
  );

  try {
    await tryCreate();
    return true;
  } catch (err) {
    // Check if an existing lock is stale (> 10 minutes old from a crashed worker)
    try {
      const meta = await head(path);
      const uploadedAt = meta && meta.uploadedAt ? new Date(meta.uploadedAt).getTime() : 0;
      if (uploadedAt > 0 && Date.now() - uploadedAt > STALE_LOCK_MS) {
        await del(path);
        await tryCreate();
        return true;
      }
    } catch (_) {
      // Lock vanished or unreadable — skip safely for this cycle
    }
    return false;
  }
}

export async function releasePostLock(postId) {
  await deleteBlobPaths([lockBlobPath(postId)]);
}

// Fetch Never-Expiring Permanent Page Tokens server-side via FB_LONG_LIVED_TOKEN
export async function fetchFacebookPagesMap() {
  const fbToken = (process.env.FB_LONG_LIVED_TOKEN || '').trim();
  if (!fbToken) throw new Error('FB_LONG_LIVED_TOKEN មិនទាន់បានកំណត់លើ Vercel ទេ');

  const res = await fetch(`${FB_GRAPH_BASE}/me/accounts?fields=id,name,access_token,tasks&limit=100&access_token=${encodeURIComponent(fbToken)}`);
  const data = await res.json().catch(() => null);
  if (!data || data.error) {
    throw new Error((data && data.error && data.error.message) || 'Facebook /me/accounts failed');
  }

  const map = new Map();
  (Array.isArray(data.data) ? data.data : []).forEach(p => {
    if (p && p.id && p.access_token) {
      map.set(String(p.id), {
        id: String(p.id),
        name: String(p.name || `Page ${p.id}`),
        access_token: String(p.access_token)
      });
    }
  });
  return map;
}

async function uploadPhotoUnpublishedServer(buffer, contentType, pageId, pageToken) {
  const form = new FormData();
  const ext = contentType.includes('png') ? 'png' : 'jpg';
  form.append('source', new Blob([buffer], { type: contentType }), `poster.${ext}`);
  form.append('published', 'false');
  form.append('temporary', 'true');
  form.append('access_token', pageToken);

  const res = await fetch(`${FB_GRAPH_BASE}/${encodeURIComponent(pageId)}/photos`, {
    method: 'POST',
    body: form
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error || !json.id) {
    const msg = (json && json.error && json.error.message) || `Photo upload HTTP ${res.status}`;
    throw new Error(msg);
  }
  return String(json.id);
}

async function publishToSinglePageServer({ page, caption, imageBuffers }) {
  const attachedMedia = [];
  for (let i = 0; i < imageBuffers.length; i++) {
    const mediaId = await uploadPhotoUnpublishedServer(
      imageBuffers[i].buffer,
      imageBuffers[i].contentType,
      page.id,
      page.access_token
    );
    attachedMedia.push({ media_fbid: mediaId });
  }

  const params = new URLSearchParams();
  params.append('access_token', page.access_token);
  if (caption) params.append('message', caption);
  attachedMedia.forEach((m, idx) => params.append(`attached_media[${idx}]`, JSON.stringify(m)));
  params.append('published', 'true');

  const res = await fetch(`${FB_GRAPH_BASE}/${encodeURIComponent(page.id)}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error || !json.id) {
    const msg = (json && json.error && json.error.message) || `Feed publish HTTP ${res.status}`;
    throw new Error(msg);
  }

  const postId = String(json.id);
  const permalink = postId.includes('_')
    ? `https://www.facebook.com/${postId.replace('_', '/posts/')}`
    : `https://www.facebook.com/${postId}`;

  return {
    pageId: page.id,
    pageName: page.name,
    ok: true,
    postId,
    permalink,
    error: null
  };
}

// Core Worker: finds due 'cloud_queued' posts via index.json, publishes them,
// and arms the next Smart Wakeup alarm (or transitions to Smart Sleep when queue is empty)!
export async function processDueCloudPosts({
  executionId = 'relay',
  maxBatch = 5,
  nowMs = Date.now(),
  graceMs = 0,
  firedScheduleName = null
} = {}) {
  const effectiveNowMs = Number(nowMs) || Date.now();
  const dueCutoffMs = effectiveNowMs + Math.max(0, Number(graceMs) || 0);
  const { index } = await ensureQueueIndex();
  const allItems = Object.values(index.items);
  const dueItems = allItems
    .filter(item =>
      item &&
      item.status === 'cloud_queued' &&
      Number.isFinite(Number(item.scheduledAtMs)) &&
      Number(item.scheduledAtMs) <= dueCutoffMs
    )
    .sort((a, b) => (Number(a.scheduledAtMs) || 0) - (Number(b.scheduledAtMs) || 0));

  if (dueItems.length === 0) {
    // Still reconcile Smart Wakeup/Sleep if invoked by a fired alarm or alarm state is stale!
    let finalWakeup = normalizeWakeupMeta(index.wakeup);
    const shouldReconcile = Boolean(firedScheduleName) || (
      finalWakeup.state === 'armed' &&
      Number(finalWakeup.targetAtMs) <= dueCutoffMs
    );
    if (shouldReconcile) {
      try {
        const updatedIdx = await patchQueueIndex({
          reconcileWakeup: true,
          nowMs: effectiveNowMs,
          reason: firedScheduleName ? 'wakeup_no_due' : 'reconcile',
          firedScheduleName
        });
        if (updatedIdx && updatedIdx.wakeup) finalWakeup = updatedIdx.wakeup;
      } catch (err) {
        console.warn('[cloud-autopublish] Wakeup reconcile warning:', err && err.message ? err.message : err);
      }
    }
    return {
      checked: allItems.length,
      due: 0,
      published: 0,
      failed: 0,
      skippedLocked: 0,
      details: [],
      wakeup: finalWakeup
    };
  }

  const pagesMap = await fetchFacebookPagesMap();
  const batch = dueItems.slice(0, maxBatch);
  let published = 0;
  let failed = 0;
  let skippedLocked = 0;
  const details = [];
  const indexUpserts = [];
  const indexRemovals = [];

  for (const candidate of batch) {
    const locked = await acquirePostLock(candidate.id, executionId);
    if (!locked) {
      skippedLocked++;
      continue;
    }

    try {
      // Re-read fresh state after acquiring lock (idempotency guard!)
      const post = await readPostJson(candidate.id);
      if (!post) {
        indexRemovals.push(candidate.id);
        continue;
      }
      if (post.status !== 'cloud_queued' || Number(post.scheduledAtMs) > dueCutoffMs) {
        indexUpserts.push(post);
        continue;
      }

      const caption = String(post.caption || '').trim();
      const imagePaths = Array.isArray(post.imagePaths) ? post.imagePaths.filter(Boolean) : [];
      const targetPageIds = Array.isArray(post.targetPageIds) ? post.targetPageIds.map(String).filter(Boolean) : [];

      if (targetPageIds.length === 0) {
        post.status = 'failed';
        post.lastError = 'គ្មាន Facebook Page គោលដៅទេ — សូមជ្រើស Page រួច Sync ម្តងទៀត!';
        const saved = await writePostJson(post);
        indexUpserts.push(saved);
        failed++;
        details.push({ id: post.id, ok: false, error: post.lastError });
        continue;
      }

      // Download full-res image buffers from Blob ONCE for all target pages
      const imageBuffers = [];
      for (const path of imagePaths) {
        const imgData = await readBlobBuffer(path);
        if (!imgData) throw new Error(`រកមិនឃើញឯកសាររូបភាពលើ Cloud (${path})`);
        imageBuffers.push(imgData);
      }

      if (!caption && imageBuffers.length === 0) {
        post.status = 'failed';
        post.lastError = 'Post ទទេ (គ្មាន Caption និងគ្មានរូបភាព)';
        const saved = await writePostJson(post);
        indexUpserts.push(saved);
        failed++;
        continue;
      }

      // Publish to every selected target Facebook Page
      const pageResults = [];
      for (const pid of targetPageIds) {
        const page = pagesMap.get(pid);
        if (!page) {
          pageResults.push({ pageId: pid, pageName: `Page ${pid}`, ok: false, postId: null, permalink: null, error: 'Page មិនមានក្នុង Token លើ Vercel ទេ' });
          continue;
        }
        try {
          const result = await publishToSinglePageServer({ page, caption, imageBuffers });
          pageResults.push(result);
        } catch (err) {
          pageResults.push({
            pageId: page.id,
            pageName: page.name,
            ok: false,
            postId: null,
            permalink: null,
            error: err && err.message ? err.message : 'Publish failed'
          });
        }
      }

      const okResults = pageResults.filter(r => r.ok);
      const failResults = pageResults.filter(r => !r.ok);

      if (okResults.length > 0) {
        post.status = 'published';
        post.fbPostMode = 'public';
        post.fbIsPublished = true;
        post.publishedId = okResults[0].postId;
        post.fbPermalink = okResults[0].permalink;
        post.pageResults = pageResults;
        post.publishedAt = Date.now();
        post.lastError = failResults.length > 0
          ? `ផុសជោគជ័យ ${okResults.length}/${pageResults.length} Pages (${failResults.map(r => `${r.pageName}: ${r.error}`).join('; ')})`
          : null;

        // Free up Vercel Blob storage immediately once all target pages succeeded!
        if (failResults.length === 0 && imagePaths.length > 0) {
          await deleteBlobPaths(imagePaths);
          post.imagePaths = [];
          post.imageUrls = [];
          post.imagesCleanedUp = true;
        }

        const saved = await writePostJson(post);
        indexUpserts.push(saved);
        published++;
        details.push({ id: post.id, ok: true, publishedId: post.publishedId, permalink: post.fbPermalink });
      } else {
        const errSummary = failResults.map(r => `${r.pageName}: ${r.error}`).join(' | ') || 'Unknown publish error';
        const retries = (Number(post.retryCount) || 0) + 1;
        post.retryCount = retries;
        post.pageResults = pageResults;
        post.lastError = errSummary;
        if (retries < MAX_RETRIES) {
          // Arm a Smart Wakeup retry 14 minutes later!
          post.status = 'cloud_queued';
          post.scheduledAtMs = effectiveNowMs + (14 * 60 * 1000);
        } else {
          post.status = 'failed';
        }
        const saved = await writePostJson(post);
        indexUpserts.push(saved);
        failed++;
        details.push({ id: post.id, ok: false, error: errSummary, retryCount: retries });
      }
    } catch (err) {
      console.error('[cloud-autopublish] Error publishing post', candidate.id, err);
      try {
        const post = await readPostJson(candidate.id);
        if (post && post.status === 'cloud_queued') {
          const retries = (Number(post.retryCount) || 0) + 1;
          post.retryCount = retries;
          post.lastError = err && err.message ? err.message : 'Unexpected server error';
          if (retries >= MAX_RETRIES) {
            post.status = 'failed';
          } else {
            post.scheduledAtMs = effectiveNowMs + (14 * 60 * 1000);
          }
          const saved = await writePostJson(post);
          indexUpserts.push(saved);
        }
      } catch (_) {}
      failed++;
      details.push({ id: candidate.id, ok: false, error: err && err.message ? err.message : 'Unexpected error' });
    } finally {
      await releasePostLock(candidate.id);
    }
  }

  let finalWakeup = normalizeWakeupMeta(index.wakeup);
  try {
    const updatedIdx = await patchQueueIndex({
      upsert: indexUpserts,
      remove: indexRemovals,
      reconcileWakeup: true,
      nowMs: effectiveNowMs,
      reason: 'after_publish',
      firedScheduleName
    });
    if (updatedIdx && updatedIdx.wakeup) finalWakeup = updatedIdx.wakeup;
  } catch (err) {
    console.warn('[cloud-autopublish] Queue index & wakeup sync warning:', err && err.message ? err.message : err);
  }

  return {
    checked: allItems.length,
    due: dueItems.length,
    published,
    failed,
    skippedLocked,
    details,
    wakeup: finalWakeup
  };
}
