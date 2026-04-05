import { describe, it, expect } from 'vitest';
import { cosineSimilarity, findTopSimilar } from './SimilarityEngine.js';

describe('cosineSimilarity', () => {
  it('returns 1 for identical non-zero vectors', () => {
    const v = [1, 2, 3];
    expect(cosineSimilarity(v, v)).toBeCloseTo(1, 10);
  });

  it('returns -1 for opposite vectors', () => {
    const a = [1, 0, 0];
    const b = [-1, 0, 0];
    expect(cosineSimilarity(a, b)).toBeCloseTo(-1, 10);
  });

  it('returns 0 for orthogonal vectors', () => {
    const a = [1, 0];
    const b = [0, 1];
    expect(cosineSimilarity(a, b)).toBeCloseTo(0, 10);
  });

  it('returns 0 when first vector is zero', () => {
    expect(cosineSimilarity([0, 0, 0], [1, 2, 3])).toBe(0);
  });

  it('returns 0 when second vector is zero', () => {
    expect(cosineSimilarity([1, 2, 3], [0, 0, 0])).toBe(0);
  });

  it('returns 0 when both vectors are zero', () => {
    expect(cosineSimilarity([0, 0], [0, 0])).toBe(0);
  });

  it('is symmetric', () => {
    const a = [1, 3, 5];
    const b = [2, 4, 6];
    expect(cosineSimilarity(a, b)).toBeCloseTo(cosineSimilarity(b, a), 10);
  });

  it('computes correct value for known vectors', () => {
    // a = [1, 2, 3], b = [4, 5, 6]
    // dot = 4+10+18 = 32, |a| = sqrt(14), |b| = sqrt(77)
    const expected = 32 / (Math.sqrt(14) * Math.sqrt(77));
    expect(cosineSimilarity([1, 2, 3], [4, 5, 6])).toBeCloseTo(expected, 10);
  });
});

describe('findTopSimilar', () => {
  const candidates = [
    { id: 'a', vector: [1, 0, 0] },
    { id: 'b', vector: [0, 1, 0] },
    { id: 'c', vector: [1, 1, 0] },
    { id: 'd', vector: [0, 0, 1] },
  ];

  it('returns exactly topK results', () => {
    const results = findTopSimilar([1, 0, 0], candidates, 2);
    expect(results).toHaveLength(2);
  });

  it('returns results sorted by score descending', () => {
    const results = findTopSimilar([1, 0, 0], candidates, 4);
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
    }
  });

  it('returns the most similar candidate first', () => {
    const results = findTopSimilar([1, 0, 0], candidates, 1);
    expect(results[0].id).toBe('a');
    expect(results[0].score).toBeCloseTo(1, 10);
  });

  it('returns min(topK, candidates.length) when topK exceeds candidates', () => {
    const results = findTopSimilar([1, 0, 0], candidates, 10);
    expect(results).toHaveLength(candidates.length);
  });

  it('returns empty array for empty candidates', () => {
    const results = findTopSimilar([1, 0, 0], [], 5);
    expect(results).toHaveLength(0);
  });

  it('each result has id and numeric score', () => {
    const results = findTopSimilar([1, 1, 0], candidates, 3);
    for (const r of results) {
      expect(typeof r.id).toBe('string');
      expect(typeof r.score).toBe('number');
    }
  });
});
