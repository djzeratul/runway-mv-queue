import { selectSubmissionBatch } from './utils.mjs';
import { runShot } from './runway.mjs';

export async function runSubmit(shots, options) {
  const batch = selectSubmissionBatch(shots, options);

  console.log(JSON.stringify({
    selected: batch.map((shot) => ({
      id: shot.id,
      status: shot.status,
      priority: shot.priority,
      duration: shot.duration,
      estimatedCredits: shot.estimatedCredits
    })),
    totalEstimatedCredits: batch.reduce((sum, shot) => sum + shot.estimatedCredits, 0)
  }, null, 2));

  if (options.dryRun) {
    console.log('Dry run only. No tasks were submitted.');
    return;
  }

  const concurrency = Number(process.env.RUNWAY_CONCURRENCY || 1);
  const queue = [...batch];

  const workers = Array.from({ length: Math.max(1, concurrency) }, async (_, i) => {
    while (queue.length > 0) {
      const shot = queue.shift();
      if (!shot) return;
      console.log(`[W${i + 1}] START ${shot.id}`);
      await runShot(shot);
    }
  });

  await Promise.all(workers);
}
