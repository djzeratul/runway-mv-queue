import { runShot } from './runway.mjs';

export async function runQueue(shots, concurrency) {
  const queue = [...shots];

  const workers = Array.from({ length: concurrency }, async (_, i) => {
    while (queue.length) {
      const shot = queue.shift();
      if (!shot) return;

      console.log(`[W${i + 1}] START ${shot.id}`);
      await runShot(shot);
    }
  });

  await Promise.all(workers);
}
