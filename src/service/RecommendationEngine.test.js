import { describe, it, expect, vi, beforeEach } from 'vitest';

// Valid investment categories
const CATEGORIES = [
  'fixed-income',
  'multimarket-funds',
  'equities',
  'private-credit',
  'real-estate',
  'treasury',
];

// Mock softmax-like scores (sum ≈ 1, all in [0,1])
const MOCK_SCORES = new Float32Array([0.05, 0.35, 0.30, 0.10, 0.05, 0.15]);

// Weight shapes matching the model architecture:
// Layer 1: kernel [12, 64] + bias [64]
// Layer 2: kernel [64, 32] + bias [32]
// Layer 3: kernel [32, 6] + bias [6]
const WEIGHT_SHAPES = [
  [12, 64], [64],
  [64, 32], [32],
  [32, 6], [6],
];

function makeWeightBuffers() {
  return WEIGHT_SHAPES.map((shape) => {
    const size = shape.reduce((a, b) => a * b, 1);
    return new Float32Array(size).buffer;
  });
}

// Mock Worker that captures the instance for test control
let workerInstance;

class MockWorker {
  constructor() {
    this.onmessage = null;
    this.onerror = null;
    this.postMessage = vi.fn();
    this.terminate = vi.fn();
    workerInstance = this;
  }
}

// Mock TF.js model
function makeMockModel() {
  return {
    add: vi.fn(),
    compile: vi.fn(),
    predict: vi.fn(() => ({
      dataSync: () => MOCK_SCORES,
      dispose: vi.fn(),
    })),
    getWeights: vi.fn(() =>
      WEIGHT_SHAPES.map((s) => ({ shape: s, dispose: vi.fn() }))
    ),
    setWeights: vi.fn(),
    dispose: vi.fn(),
  };
}

let mockModel;

beforeEach(async () => {
  vi.resetModules();
  workerInstance = null;
  mockModel = makeMockModel();

  globalThis.Worker = MockWorker;
  globalThis.tf = {
    sequential: vi.fn(() => mockModel),
    layers: { dense: vi.fn((c) => c) },
    train: { adam: vi.fn() },
    tensor2d: vi.fn(() => ({ dispose: vi.fn() })),
    tensor: vi.fn((data, shape) => ({ shape, dispose: vi.fn() })),
  };
});

async function getModule() {
  return await import('./RecommendationEngine.js');
}

describe('RecommendationEngine', () => {
  describe('isModelReady', () => {
    it('returns false before training', async () => {
      const { isModelReady } = await getModule();
      expect(isModelReady()).toBe(false);
    });
  });

  describe('predict before training', () => {
    it('throws when model is not trained', async () => {
      const { predict } = await getModule();
      expect(() => predict(new Array(12).fill(0.5))).toThrow(
        'Model is not trained yet'
      );
    });
  });

  describe('trainModel', () => {
    it('resolves on successful worker completion', async () => {
      const { trainModel, isModelReady } = await getModule();

      const promise = trainModel([[0.5]], [[1, 0, 0, 0, 0, 0]]);

      workerInstance.onmessage({
        data: { type: 'complete', modelWeights: makeWeightBuffers() },
      });

      await expect(promise).resolves.toBeUndefined();
      expect(isModelReady()).toBe(true);
    });

    it('calls onProgress callback for progress messages', async () => {
      const { trainModel } = await getModule();
      const onProgress = vi.fn();

      const promise = trainModel([[0.5]], [[1, 0, 0, 0, 0, 0]], onProgress);

      workerInstance.onmessage({
        data: { type: 'progress', epoch: 0, loss: 0.5 },
      });
      workerInstance.onmessage({
        data: { type: 'progress', epoch: 1, loss: 0.3 },
      });
      workerInstance.onmessage({
        data: { type: 'complete', modelWeights: makeWeightBuffers() },
      });

      await promise;

      expect(onProgress).toHaveBeenCalledTimes(2);
      expect(onProgress).toHaveBeenCalledWith({ epoch: 0, loss: 0.5 });
      expect(onProgress).toHaveBeenCalledWith({ epoch: 1, loss: 0.3 });
    });

    it('rejects on worker error message', async () => {
      const { trainModel } = await getModule();

      const promise = trainModel([[0.5]], [[1, 0, 0, 0, 0, 0]]);

      workerInstance.onmessage({
        data: { type: 'error', message: 'Out of memory' },
      });

      await expect(promise).rejects.toThrow('Out of memory');
    });

    it('rejects on worker onerror', async () => {
      const { trainModel } = await getModule();

      const promise = trainModel([[0.5]], [[1, 0, 0, 0, 0, 0]]);

      workerInstance.onerror({ message: 'Script error' });

      await expect(promise).rejects.toThrow('Script error');
    });

    it('sends correct message to worker', async () => {
      const { trainModel } = await getModule();
      const fv = [[1, 2, 3]];
      const labels = [[1, 0, 0, 0, 0, 0]];

      const promise = trainModel(fv, labels);

      expect(workerInstance.postMessage).toHaveBeenCalledWith({
        type: 'train',
        featureVectors: fv,
        labels,
        config: {
          epochs: 50,
          batchSize: 32,
          learningRate: 0.01,
          validationSplit: 0.2,
        },
      });

      workerInstance.onmessage({
        data: { type: 'complete', modelWeights: makeWeightBuffers() },
      });
      await promise;
    });

    it('terminates worker after completion', async () => {
      const { trainModel } = await getModule();

      const promise = trainModel([[0.5]], [[1, 0, 0, 0, 0, 0]]);

      workerInstance.onmessage({
        data: { type: 'complete', modelWeights: makeWeightBuffers() },
      });

      await promise;
      expect(workerInstance.terminate).toHaveBeenCalled();
    });
  });

  describe('predict after training', () => {
    async function trainAndGetModule() {
      const mod = await getModule();
      const promise = mod.trainModel([[0.5]], [[1, 0, 0, 0, 0, 0]]);
      workerInstance.onmessage({
        data: { type: 'complete', modelWeights: makeWeightBuffers() },
      });
      await promise;
      return mod;
    }

    it('returns 6 category-confidence pairs', async () => {
      const { predict } = await trainAndGetModule();
      const results = predict(new Array(12).fill(0.5));
      expect(results).toHaveLength(6);
    });

    it('returns valid category names', async () => {
      const { predict } = await trainAndGetModule();
      const results = predict(new Array(12).fill(0.5));
      for (const r of results) {
        expect(CATEGORIES).toContain(r.category);
      }
    });

    it('returns confidences in [0, 1]', async () => {
      const { predict } = await trainAndGetModule();
      const results = predict(new Array(12).fill(0.5));
      for (const r of results) {
        expect(r.confidence).toBeGreaterThanOrEqual(0);
        expect(r.confidence).toBeLessThanOrEqual(1);
      }
    });

    it('returns results sorted by confidence descending', async () => {
      const { predict } = await trainAndGetModule();
      const results = predict(new Array(12).fill(0.5));
      for (let i = 1; i < results.length; i++) {
        expect(results[i - 1].confidence).toBeGreaterThanOrEqual(
          results[i].confidence
        );
      }
    });

    it('contains all 6 unique categories', async () => {
      const { predict } = await trainAndGetModule();
      const results = predict(new Array(12).fill(0.5));
      const cats = results.map((r) => r.category);
      expect(new Set(cats).size).toBe(6);
    });
  });
});
