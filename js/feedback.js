import { openReviewStore, checkpoint } from './review-store.js';

function snapshot(layer) {
  return layer.getWeights().map((weight) => Array.from(weight.dataSync()));
}

function setWeights(layer, values) {
  tf.tidy(() => {
    const tensors = values.map((array, index) => {
      if (!array.every(Number.isFinite)) throw new Error('Invalid saved weights.');
      return tf.tensor(array, layer.weights[index].shape);
    });
    layer.setWeights(tensors);
  });
}

async function fingerprint(view) {
  const pixels = view.getContext('2d').getImageData(0, 0, view.width, view.height);
  const digest = await crypto.subtle.digest('SHA-256', pixels.data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function openFeedback(wrapper, litterSource) {
  const [encoder, head] = wrapper.model.layers;
  const [hidden, final] = head.layers;
  if (hidden.units !== 100 || final.units !== 2 || head.layers.length !== 2) {
    throw new Error('This export has a different classification layer.');
  }
  const original = snapshot(final);
  const key = litterSource + wrapper.getMetadata().timeStamp;
  const db = await openReviewStore();
  let state;

  async function restore() {
    const record = await checkpoint(db, key);
    state = record || { revision: 0, entries: [], weights: original };
    setWeights(final, state.weights);
  }

  async function commit(entries, weights) {
    const next = { entries, weights, revision: state.revision + 1 };
    await checkpoint(db, key, next, state.revision);
    await restore();
  }

  async function train(entries) {
    const candidate = tf.sequential();
    candidate.add(
      tf.layers.dense({
        units: 2,
        useBias: final.useBias,
        activation: 'softmax',
        inputShape: [hidden.units],
      }),
    );
    const optimizer = tf.train.adam(0.001);
    const xs = tf.tensor2d(entries.map((entry) => entry.vector));
    const ys = tf.tensor2d(entries.map((entry) => (entry.label === 0 ? [1, 0] : [0, 1])));
    try {
      // Refit from the original head on all current labels. Corrections replace
      // older labels and a repeatedly clicked image gets one vote.
      setWeights(candidate.layers[0], original);
      candidate.compile({ optimizer, loss: 'categoricalCrossentropy' });
      await candidate.fit(xs, ys, {
        epochs: 12,
        batchSize: Math.min(16, entries.length),
        shuffle: false,
        verbose: 0,
      });
      const weights = snapshot(candidate.layers[0]);
      if (!weights.every((array) => array.every(Number.isFinite)))
        throw new Error('Training failed.');
      return weights;
    } finally {
      xs.dispose();
      ys.dispose();
      candidate.dispose();
      optimizer.dispose();
    }
  }

  async function review(result, label) {
    if (result?.state !== 'await-review' || ![0, 1].includes(label))
      throw new Error('Review an accepted shoreline first.');
    const id = await fingerprint(result.view);
    if (state.entries.find((entry) => entry.id === id)?.label === label) return false;
    const vector = tf.tidy(() => {
      const pixels = tf.browser.fromPixels(result.view).toFloat().div(127).sub(1).expandDims(0);
      return Array.from(hidden.apply(encoder.predict(pixels)).dataSync());
    });
    const entries = state.entries.filter((entry) => entry.id !== id);
    entries.push({ id, vector, label });
    await commit(entries, await train(entries));
    return true;
  }

  await restore();
  return {
    review,
    reset: () => commit([], original),
    get count() {
      return state.entries.length;
    },
    get revision() {
      return state.revision;
    },
  };
}
