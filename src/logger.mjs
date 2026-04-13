import fs from 'fs/promises';

const LOG_FILE = './logs/results.jsonl';

export async function logResult(entry) {
  await fs.appendFile(LOG_FILE, JSON.stringify(entry) + '\n');
}
