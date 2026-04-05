/**
 * Training Web Worker — runs TensorFlow.js model training off the main thread.
 *
 * Message protocol:
 *   Main → Worker: { type: "train", featureVectors: number[][], labels: number[][], config: TrainingConfig }
 *   Worker → Main: { type: "progress", epoch: number, loss: number }
 *   Worker → Main: { type: "complete", modelWeights: ArrayBuffer[] }
 *   Worker → Main: { type: "error", message: string }
 */

/* global importScripts, tf */
importScripts('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');

/**
 * Build a sequential classification model.
 * @param {number} inputSize  — length of each feature vector (12)
 * @param {number} outputSize — number of classes (6)
 * @param {number} learningRate
 * @returns {tf.Sequential}
 */
function buildModel(inputSize, outputSize, learningRate) {
  const model = tf.sequential();

  model.add(tf.layers.dense({
    inputShape: [inputSize],
    units: 64,
    activation: 'relu',
  }));

  model.add(tf.layers.dense({
    units: 32,
    activation: 'relu',
  }));

  model.add(tf.layers.dense({
    units: outputSize,
    activation: 'softmax',
  }));

  model.compile({
    optimizer: tf.train.adam(learningRate),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy'],
  });

  return model;
}

/**
 * Extract model weights as transferable ArrayBuffers.
 * @param {tf.Sequential} model
 * @returns {ArrayBuffer[]}
 */
function extractWeights(model) {
  const weights = model.getWeights();
  const buffers = weights.map((w) => {
    const data = w.dataSync();
    const buffer = new Float32Array(data).buffer;
    return buffer;
  });
  return buffers;
}


/**
 * Handle incoming training request.
 * @param {number[][]} featureVectors
 * @param {number[][]} labels — one-hot encoded
 * @param {{ epochs: number, batchSize: number, learningRate: number, validationSplit: number }} config
 */
async function handleTrain(featureVectors, labels, config) {
  const {
    epochs = 50,
    batchSize = 32,
    learningRate = 0.01,
    validationSplit = 0.2,
  } = config || {};

  const inputSize = featureVectors[0].length;
  const outputSize = labels[0].length;

  const model = buildModel(inputSize, outputSize, learningRate);

  const xs = tf.tensor2d(featureVectors);
  const ys = tf.tensor2d(labels);

  try {
    await model.fit(xs, ys, {
      epochs,
      batchSize,
      validationSplit,
      callbacks: {
        onEpochEnd(epoch, logs) {
          self.postMessage({ type: 'progress', epoch, loss: logs.loss });
        },
      },
    });

    const modelWeights = extractWeights(model);
    self.postMessage({ type: 'complete', modelWeights }, modelWeights);
  } finally {
    xs.dispose();
    ys.dispose();
    model.dispose();
  }
}

self.onmessage = async function (event) {
  const { type, featureVectors, labels, config } = event.data;

  if (type !== 'train') {
    self.postMessage({ type: 'error', message: `Unknown message type: ${type}` });
    return;
  }

  try {
    await handleTrain(featureVectors, labels, config);
  } catch (err) {
    self.postMessage({ type: 'error', message: err.message || String(err) });
  }
};
