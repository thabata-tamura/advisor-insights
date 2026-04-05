/**
 * RecommendationEngine — manages TensorFlow.js model lifecycle and prediction.
 *
 * Training is delegated to a Web Worker (src/worker/training-worker.js).
 * After training completes, model weights are transferred back and used to
 * reconstruct an inference model on the main thread.
 *
 * Investment category label indices:
 *   0: fixed-income, 1: multimarket-funds, 2: equities,
 *   3: private-credit, 4: real-estate, 5: treasury
 */

/* global tf */

const CATEGORIES = [
  'fixed-income',
  'multimarket-funds',
  'equities',
  'private-credit',
  'real-estate',
  'treasury',
];

const INPUT_SIZE = 32;
const OUTPUT_SIZE = CATEGORIES.length;

/** @type {tf.Sequential | null} */
let model = null;

/** @type {boolean} */
let modelReady = false;

/**
 * Build the same model architecture used by the training worker so that
 * weights transferred back can be loaded directly.
 * @returns {tf.Sequential}
 */
function buildInferenceModel() {
  const m = tf.sequential();

  m.add(tf.layers.dense({
    inputShape: [INPUT_SIZE],
    units: 64,
    activation: 'relu',
  }));

  m.add(tf.layers.dense({
    units: 32,
    activation: 'relu',
  }));

  m.add(tf.layers.dense({
    units: OUTPUT_SIZE,
    activation: 'softmax',
  }));

  // Compile is not strictly needed for inference-only, but keeps the model
  // in a consistent state.
  m.compile({
    optimizer: 'adam',
    loss: 'categoricalCrossentropy',
  });

  return m;
}

/**
 * Restore model weights from ArrayBuffers received from the worker.
 * The buffers correspond 1-to-1 with the model's weight tensors.
 * @param {tf.Sequential} m
 * @param {ArrayBuffer[]} weightBuffers
 */
function loadWeightsFromBuffers(m, weightBuffers) {
  const currentWeights = m.getWeights();
  const newTensors = currentWeights.map((w, i) => {
    const data = new Float32Array(weightBuffers[i]);
    return tf.tensor(data, w.shape);
  });

  m.setWeights(newTensors);

  // Dispose the temporary tensors we created for setWeights
  newTensors.forEach((t) => t.dispose());
}

/**
 * Train the classification model using the dataset.
 * Delegates to a Web Worker for non-blocking training.
 *
 * @param {number[][]} featureVectors
 * @param {number[][]} labels - One-hot encoded investment categories
 * @param {function} [onProgress] - Callback receiving { epoch, loss }
 * @returns {Promise<void>}
 */
export async function trainModel(featureVectors, labels, onProgress) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('../worker/training-worker.js', import.meta.url),
      { type: 'classic' }
    );

    worker.postMessage({
      type: 'train',
      featureVectors,
      labels,
      config: {
        epochs: 50,
        batchSize: 32,
        learningRate: 0.01,
        validationSplit: 0.2,
      },
    });

    worker.onmessage = (event) => {
      const msg = event.data;

      if (msg.type === 'progress') {
        if (typeof onProgress === 'function') {
          onProgress({ epoch: msg.epoch, loss: msg.loss });
        }
      } else if (msg.type === 'complete') {
        try {
          model = buildInferenceModel();
          loadWeightsFromBuffers(model, msg.modelWeights);
          modelReady = true;
        } catch (err) {
          reject(new Error(`Failed to load model weights: ${err.message}`));
          worker.terminate();
          return;
        }
        worker.terminate();
        resolve();
      } else if (msg.type === 'error') {
        worker.terminate();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (err) => {
      worker.terminate();
      reject(new Error(err.message || 'Worker error'));
    };
  });
}

/**
 * Predict investment categories for a given feature vector.
 * Returns category-confidence pairs sorted by confidence descending.
 *
 * @param {number[]} featureVector - 12-element feature vector
 * @returns {{category: string, confidence: number}[]}
 */
export function predict(featureVector) {
  if (!modelReady || !model) {
    throw new Error('Model is not trained yet. Call trainModel() first.');
  }

  const input = tf.tensor2d([featureVector]);
  const output = model.predict(input);
  const scores = output.dataSync();

  input.dispose();
  output.dispose();

  const results = CATEGORIES.map((category, i) => ({
    category,
    confidence: scores[i],
  }));

  results.sort((a, b) => b.confidence - a.confidence);

  return results;
}

/**
 * Whether the model has been trained and is ready for inference.
 * @returns {boolean}
 */
export function isModelReady() {
  return modelReady;
}
