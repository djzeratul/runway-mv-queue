import 'dotenv/config';
import { runQueue } from './queue.mjs';
import { loadShots } from './utils.mjs';

const manifestPath = process.argv[2];

if (!manifestPath) {
  console.error('Usage: node src/index.mjs <shots.json>');
  process.exit(1);
}

const concurrency = Number(process.env.RUNWAY_CONCURRENCY || 2);

const shots = await loadShots(manifestPath);

await runQueue(shots, concurrency);
