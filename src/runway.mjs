import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import RunwayML, { TaskFailedError } from '@runwayml/sdk';
import { appendLog } from './logger.mjs';

const client = new RunwayML({
  apiKey: process.env.RUNWAYML_API_SECRET
});

async function maybeUploadInput(inputPath) {
  if (!inputPath) return undefined;
  const absolute = path.resolve(inputPath);
  await fsp.access(absolute);
  const stream = fs.createReadStream(absolute);
  const upload = await client.uploads.createEphemeral(stream);
  return upload.uri;
}

async function downloadFile(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download output: ${res.status} ${res.statusText}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  await fsp.writeFile(destPath, buffer);
}

export async function runShot(shot) {
  const shotDir = path.resolve('./outputs', shot.id);
  await fsp.mkdir(shotDir, { recursive: true });

  let promptImage;
  if (shot.input) {
    promptImage = await maybeUploadInput(shot.input);
  }

  const payload = {
    model: shot.model,
    promptText: shot.promptText,
    duration: shot.duration,
    ratio: shot.ratio
  };

  if (promptImage) payload.promptImage = promptImage;
  if (typeof shot.seed === 'number') payload.seed = shot.seed;

  const task = await client.imageToVideo.create(payload);

  await appendLog({
    type: 'submitted',
    id: shot.id,
    taskId: task.id,
    submittedAt: new Date().toISOString(),
    estimatedCredits: shot.estimatedCredits
  });

  try {
    const result = await task.waitForTaskOutput({ timeout: 15 * 60 * 1000 });
    const url = Array.isArray(result.output) ? result.output[0] : null;

    if (!url) {
      throw new Error(`Task ${task.id} completed but returned no output URL`);
    }

    const outPath = path.join(shotDir, `${shot.id}.mp4`);
    await downloadFile(url, outPath);

    await fsp.writeFile(
      path.join(shotDir, 'meta.json'),
      JSON.stringify({
        shot,
        taskId: task.id,
        outputUrl: url,
        completedAt: new Date().toISOString()
      }, null, 2),
      'utf8'
    );

    await appendLog({
      type: 'completed',
      id: shot.id,
      taskId: task.id,
      outputUrl: url,
      outPath,
      completedAt: new Date().toISOString()
    });

    console.log(`DONE ${shot.id} -> ${outPath}`);
  } catch (error) {
    if (error instanceof TaskFailedError) {
      await appendLog({
        type: 'failed',
        id: shot.id,
        taskId: task.id,
        failedAt: new Date().toISOString(),
        taskDetails: error.taskDetails
      });
      console.error(`FAIL ${shot.id} -> Runway task failed`);
      return;
    }

    await appendLog({
      type: 'error',
      id: shot.id,
      taskId: task.id,
      erroredAt: new Date().toISOString(),
      error: String(error)
    });

    console.error(`ERROR ${shot.id} -> ${error}`);
  }
}
