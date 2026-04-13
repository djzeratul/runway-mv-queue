import fs from 'node:fs/promises';

const MODEL_CREDITS_PER_SECOND = {
  'gen4.5': 12
};

export function parseArgs(argv) {
  const [command = 'plan', manifestPath = 'shots/broken-signal.json', ...rest] = argv;
  const options = {
    only: null,
    maxDailySubmits: null,
    maxCreditSpend: null,
    minPriority: null,
    dryRun: false
  };

  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg === '--only') options.only = rest[++i] ?? null;
    else if (arg === '--max-daily-submits') options.maxDailySubmits = Number(rest[++i]);
    else if (arg === '--max-credit-spend') options.maxCreditSpend = Number(rest[++i]);
    else if (arg === '--min-priority') options.minPriority = Number(rest[++i]);
    else if (arg === '--dry-run') options.dryRun = true;
  }

  return { command, manifestPath, options };
}

export async function loadShots(path) {
  const raw = await fs.readFile(path, 'utf8');
  const shots = JSON.parse(raw);
  if (!Array.isArray(shots)) {
    throw new Error('Manifest must be a JSON array');
  }
  return shots;
}

export function estimateCredits(shot) {
  const rate = MODEL_CREDITS_PER_SECOND[shot.model] ?? MODEL_CREDITS_PER_SECOND['gen4.5'];
  return rate * Number(shot.duration || 0);
}

export function normalizeShots(shots, defaultModel) {
  return shots.map((shot, idx) => {
    const normalized = {
      priority: 999,
      status: 'idea',
      model: defaultModel,
      ...shot
    };

    if (!normalized.id) throw new Error(`Shot at index ${idx} is missing id`);
    if (!normalized.promptText) throw new Error(`Shot ${normalized.id} is missing promptText`);
    if (!normalized.duration) throw new Error(`Shot ${normalized.id} is missing duration`);
    if (!normalized.ratio) throw new Error(`Shot ${normalized.id} is missing ratio`);

    normalized.estimatedCredits = estimateCredits(normalized);
    return normalized;
  });
}

export function filterShots(shots, options = {}) {
  let filtered = [...shots];

  if (options.only) {
    filtered = filtered.filter((shot) => shot.status === options.only);
  }

  if (Number.isFinite(options.minPriority)) {
    filtered = filtered.filter((shot) => Number(shot.priority) <= options.minPriority);
  }

  filtered.sort((a, b) => {
    const prio = Number(a.priority) - Number(b.priority);
    if (prio !== 0) return prio;
    return a.id.localeCompare(b.id);
  });

  return filtered;
}

export function selectSubmissionBatch(shots, options = {}) {
  const filtered = filterShots(shots, options);
  const batch = [];

  let creditTotal = 0;
  let count = 0;

  for (const shot of filtered) {
    const nextCount = count + 1;
    const nextCredits = creditTotal + shot.estimatedCredits;

    if (Number.isFinite(options.maxDailySubmits) && nextCount > options.maxDailySubmits) {
      break;
    }

    if (Number.isFinite(options.maxCreditSpend) && nextCredits > options.maxCreditSpend) {
      break;
    }

    batch.push(shot);
    count = nextCount;
    creditTotal = nextCredits;
  }

  return batch;
}

export function summarizePlan(shots) {
  const byStatus = {};
  const bySection = {};

  for (const shot of shots) {
    byStatus[shot.status] = (byStatus[shot.status] || 0) + 1;
    bySection[shot.section || 'unassigned'] = (bySection[shot.section || 'unassigned'] || 0) + 1;
  }

  return {
    count: shots.length,
    totalEstimatedCredits: shots.reduce((sum, shot) => sum + shot.estimatedCredits, 0),
    byStatus,
    bySection,
    shots: shots.map((shot) => ({
      id: shot.id,
      section: shot.section,
      status: shot.status,
      priority: shot.priority,
      duration: shot.duration,
      estimatedCredits: shot.estimatedCredits,
      notes: shot.notes || null
    }))
  };
}
