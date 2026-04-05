/**
 * SimilarityEngine — computes similarity between feature vectors.
 *
 * All computation is in-memory with no external dependencies.
 */

/**
 * Compute the cosine similarity between two vectors.
 * Returns a value in [-1, 1]. Returns 0 if either vector is a zero vector.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
export function cosineSimilarity(a, b) {
  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return 0;

  return dot / denom;
}

/**
 * Find the top-K most similar candidates to a query vector.
 * Returns exactly min(topK, candidates.length) results sorted by score descending.
 * @param {number[]} queryVector
 * @param {{id: string, vector: number[]}[]} candidates
 * @param {number} topK
 * @returns {{id: string, score: number}[]}
 */
export function findTopSimilar(queryVector, candidates, topK) {
  const scored = candidates.map((c) => ({
    id: c.id,
    score: cosineSimilarity(queryVector, c.vector),
  }));

  scored.sort((x, y) => y.score - x.score);

  return scored.slice(0, topK);
}
