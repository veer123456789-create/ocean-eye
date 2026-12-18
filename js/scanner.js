import { defaultSources, modelSources } from './model-sources.js';

// Both models see the same 224-pixel center crop, including on live camera frames.
const SIDE = 224;
export const SHORELINE_CUTOFF = 0.85;
export const LITTER_LABELS = ['No obvious litter', 'Visible litter'];

export function modelView(source) {
  const width = source.naturalWidth || source.videoWidth || source.width;
  const height = source.naturalHeight || source.videoHeight || source.height;
  if (!width || !height) throw new Error('The image has no readable pixels.');
  const scale = SIDE / Math.min(width, height);
  const w = Math.ceil(width * scale);
  const h = Math.ceil(height * scale);
  const view = document.createElement('canvas');
  view.width = view.height = SIDE;
  view
    .getContext('2d')
    .drawImage(source, -Math.floor((w - SIDE) / 2), -Math.floor((h - SIDE) / 2), w, h);
  return view;
}

const bundledFolders = {
  shoreline: defaultSources.shoreline,
  litter: new URL('../models/litter/', import.meta.url).href,
};

async function downloadModel(base) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const requestInit = { signal: controller.signal };
    const response = await fetch(base + 'metadata.json', requestInit);
    if (!response.ok) throw new Error('Metadata unavailable.');
    const metadata = await response.json();
    // Use the same deadline for the manifest and every weight file.
    const files = tf.io.http(base + 'model.json', { requestInit });
    return await tmImage.load(files, metadata);
  } finally {
    clearTimeout(timeout);
  }
}

async function load(name, source, expected) {
  let model;
  let usedFallback = false;
  try {
    model = await downloadModel(source);
  } catch {
    if (source === bundledFolders[name])
      throw new Error('Could not load the bundled ' + name + ' model. Check the model files and retry.');
    try {
      model = await downloadModel(bundledFolders[name]);
      usedFallback = true;
    } catch {
      throw new Error('Could not load the selected or bundled ' + name + ' model. Check the model files and retry.');
    }
  }
  if (model.getClassLabels().join('|') !== expected.join('|') || model.getMetadata().imageSize !== SIDE)
    throw new Error('The ' + name + ' model needs a 224-pixel image export with these labels in order: ' + expected.join(', ') + '. Check Configuration → Model sources.');
  return { model, usedFallback };
}

export async function loadScanner() {
  const sources = modelSources();
  const [shoreline, litter] = await Promise.all([
    load('shoreline', sources.shoreline, ['Shoreline visible', 'Other or insufficient context']),
    load('litter', sources.litter, ['Clean', "Need's Cleaning"]),
  ]);
  // The bundled litter export is a snapshot of the student's published model.
  // Its metadata timestamp keeps local feedback tied to the matching revision.
  const litterSource = litter.usedFallback || sources.litter === bundledFolders.litter
    ? defaultSources.litter : sources.litter;
  const fallbacks = [];
  if (shoreline.usedFallback) fallbacks.push('shoreline');
  if (litter.usedFallback) fallbacks.push('litter');
  return { shoreline: shoreline.model, litter: litter.model, litterSource, fallbacks };
}

// This function is the single entry point for uploads, sample photos and video.
export async function scan(models, source) {
  const view = modelView(source);
  const scene = await models.shoreline.predict(view);
  const score = scene.find((item) => item.className === 'Shoreline visible')?.probability;
  if (!Number.isFinite(score)) throw new Error('The shoreline model returned an invalid score.');
  if (score < SHORELINE_CUTOFF) return { state: 'request-wider-photo', score };

  const predictions = await models.litter.predict(view);
  const scores = predictions.map((item) => item.probability);
  if (scores.length !== 2 || !scores.every(Number.isFinite))
    throw new Error('The litter result is unavailable.');
  return { state: 'await-review', score, scores, view };
}
