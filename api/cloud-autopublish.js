import { handleSchedule } from '@vercel/schedules';
import { metric } from '@vercel/functions';
import { getCloudConfigStatus, processDueCloudPosts } from '../lib/cloud-publisher.js';

// Private Vercel Schedule Function — runs automatically every 15 minutes (Asia/Phnom_Penh)
// Even when the user's PC/Browser is completely turned off!
export const POST = handleSchedule(async (metadata) => {
  const startedAt = performance.now();
  const cfg = getCloudConfigStatus();

  if (!cfg.configured) {
    console.log(`[cloud-autopublish] Skipped (${metadata.executionId}): missing ${cfg.missing.join(', ')}`);
    metric('cloud_autopublish.run', 1, { outcome: 'not_configured' });
    return;
  }

  try {
    const result = await processDueCloudPosts({
      executionId: metadata.executionId || `sched_${Date.now()}`,
      maxBatch: 5
    });

    console.log(
      `[cloud-autopublish] run=${metadata.executionId} checked=${result.checked} due=${result.due} published=${result.published} failed=${result.failed} skippedLocked=${result.skippedLocked}`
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
});
