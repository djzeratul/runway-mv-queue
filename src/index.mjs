import 'dotenv/config';
import { parseArgs, loadShots, normalizeShots, filterShots, summarizePlan } from './utils.mjs';
import { runSubmit } from './submit.mjs';

const { command, manifestPath, options } = parseArgs(process.argv.slice(2));
const rawShots = await loadShots(manifestPath);
const shots = normalizeShots(rawShots, process.env.RUNWAY_DEFAULT_MODEL || 'gen4.5');

if (command === 'plan') {
  const selected = filterShots(shots, options);
  const summary = summarizePlan(selected);
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

if (command === 'submit') {
  await runSubmit(shots, options);
  process.exit(0);
}

console.error(`Unknown command: ${command}`);
process.exit(1);
