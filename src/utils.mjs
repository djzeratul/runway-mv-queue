import fs from 'fs/promises';

export async function loadShots(path) {
  const raw = await fs.readFile(path, 'utf8');
  return JSON.parse(raw);
}
