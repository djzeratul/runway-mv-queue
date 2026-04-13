import fs from 'node:fs/promises';

const LOG_FILE = './logs/results.jsonl';

export async function appendLog(entry) {
  await fs.appendFile(LOG_FILE, JSON.stringify(entry) + '\n', 'utf8');
}
