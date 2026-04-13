import fs from 'fs';
import path from 'path';
import RunwayML from '@runwayml/sdk';
import { logResult } from './logger.mjs';

const client = new RunwayML({
  apiKey: process.env.RUNWAYML_API_SECRET
});

export async function runShot(shot) {
  const shotDir = `./outputs/${shot.id}`;
  await fs.promises.mkdir(shotDir, { recursive: true });

  let promptImage;

  if (shot.input) {
    const stream = fs.createReadStream(path.resolve(shot.input));
    const upload = await client.uploads.createEphemeral(stream);
    promptImage = upload.uri;
  }

  const task = await client.imageToVideo.create({
    model: shot.model || 'gen4.5',
    promptText: shot.promptText,
    promptImage,
    duration: shot.duration,
    ratio: shot.ratio,
    seed: shot.seed
  });

  console.log(`  -> task ${task.id}`);

  const result = await task.waitForTaskOutput();

  const url = result.output?.[0];

  if (!url) {
    console.error(`  -> no output for ${shot.id}`);
    return;
  }

  const filePath = `${shotDir}/${shot.id}.mp4`;

  const res = await fetch(url);
  const buffer = Buffer.from(await res.arrayBuffer());

  await fs.promises.writeFile(filePath, buffer);

  await logResult({
    id: shot.id,
    url,
    filePath,
    completedAt: new Date().toISOString()
  });

  console.log(`  -> DONE ${shot.id}`);
}
