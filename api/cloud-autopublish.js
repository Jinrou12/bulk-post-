import { handleCallback } from '@vercel/queue';
import { metric } from '@vercel/functions';
import {
  DUE_GRACE_MS,
  getCloudConfigStatus,
  processDueCloudPosts
} from '../lib/cloud-publisher.js';

// Private Vercel Queue Consumer triggered ONLY by Dynamic One-Time Smart Wakeup Schedules!
// 0 wakeups when queue is empty (Smart Sleep); wakes once per scheduled post time then sleeps again.
export const POST = handleCallback(async (message, metadata) => {
  const startedAt = performance.now();
  const executionId = (message && message.executionId) || (metadata && metadata.messageId) || `wake_${Date.now()}`;
  const firedScheduleName = (message && message.name) ? String(message.name) : null;
  const cfg = getCloudConfigStatus();

  if (!cfg.configured) {
    console.log(`[cloud-autopublish] Skipped (${executionId}): missing ${cfg.missing.join(', ')}`);
    metric('cloud_autopublish.run', 1, { outcome: 'not_configured' });
    return;
  }

  try {
    const result = await processDueCloudPosts({
      executionId,
      maxBatch: 5,
      graceMs: DUE_GRACE_MS,
      firedScheduleName
    });

    const nextWakeLabel = result.wakeup && result.wakeup.state === 'armed'
      ? `armed(${result.wakeup.at})`
      : 'sleeping';

    console.log(
      `[cloud-autopublish] run=${executionId} sched=${firedScheduleName || 'manual'} checked=${result.checked} due=${result.due} published=${result.published} failed=${result.failed} skippedLocked=${result.skippedLocked} next=${nextWakeLabel}`
    );

    metric('cloud_autopublish.run', 1, { outcome: result.failed > 0 ? 'partial' : 'success' });
    if (result.published > 0) metric('cloud_autopublish.published_posts', result.published);
    if (result.failed > 0) metric('cloud_autopublish.failed_posts', result.failed);
  } catch (err) {
    console.error('[cloud-autopublish] Fatal error:', err && err.message ? err.message : err);
    metric('cloud_autopublish.run', 1, { outcome: 'error' });
    throw err;
  } finally {
    metric('cloud_autopublish.duration_ms', Math.round(performance.now() - startedAt));
  }
}, {
  visibilityTimeoutSeconds: 120,
  retry: (_error, metadata) => {
    if (metadata && metadata.deliveryCount >= 3) {
      return { acknowledge: true };
    }
    const attempt = (metadata && metadata.deliveryCount) || 1;
    return { afterSeconds: 60 * attempt };
  }
});
