/**
 * FeatureEngineering — transforms ClientProfiles into numerical FeatureVectors.
 *
 * Vector layout (32 elements):
 *   [0-1]   entityType          one-hot [PF, PJ]
 *   [2-4]   riskTolerance       one-hot [conservative, moderate, aggressive]
 *   [5-8]   objectives          multi-hot [growth, income, preservation, liquidity]
 *   [9-13]  employmentStatus    one-hot [employed, self-employed, business-owner, retired, unemployed]
 *   [14-16] financialKnowledge  one-hot [basic, intermediate, advanced]
 *   [17-18] taxResidency        one-hot [brazil, abroad]
 *   [19-21] investmentGoal      one-hot [short-term, medium-term, long-term]
 *   [22]    netWorth            normalized
 *   [23]    income              normalized
 *   [24]    monthlyExpenses     normalized
 *   [25]    investmentHorizon   normalized
 *   [26]    riskProfileScore    normalized
 *   [27]    experienceYears     normalized
 *   [28]    age                 normalized
 *   [29]    dependents          normalized
 *   [30]    hasEmergencyFund    0 or 1
 *   [31]    prefersSociallyResponsible  0 or 1
 */

const ENTITY_TYPES = ['PF', 'PJ'];
const RISK_LEVELS = ['conservative', 'moderate', 'aggressive'];
const OBJECTIVE_KEYS = ['growth', 'income', 'preservation', 'liquidity'];
const EMPLOYMENT_STATUSES = ['employed', 'self-employed', 'business-owner', 'retired', 'unemployed'];
const KNOWLEDGE_LEVELS = ['basic', 'intermediate', 'advanced'];
const TAX_RESIDENCIES = ['brazil', 'abroad'];
const GOAL_PRIORITIES = ['short-term', 'medium-term', 'long-term'];
const VECTOR_LENGTH = 32;

/** @type {Object|null} */
let fittedRanges = null;

/**
 * Clamp a value to [0, 1].
 * @param {number} v
 * @returns {number}
 */
function clamp01(v) {
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

/**
 * Min-max normalize a value given a fitted range, clamped to [0, 1].
 * If min === max the field is constant — return 0.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function normalize(value, min, max) {
  if (max === min) return 0;
  return clamp01((value - min) / (max - min));
}

/**
 * Compute min/max ranges for numerical fields from the full dataset.
 * Must be called once before encode().
 * @param {Object[]} profiles
 */
export function fit(profiles) {
  if (!profiles || profiles.length === 0) {
    throw new Error('fit() requires a non-empty array of profiles');
  }

  const fields = ['netWorth', 'income', 'monthlyExpenses', 'investmentHorizon', 'riskProfileScore', 'investmentExperienceYears', 'age', 'dependents'];
  const ranges = {};

  for (const field of fields) {
    let min = Infinity;
    let max = -Infinity;
    for (const p of profiles) {
      const v = p[field];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    ranges[field] = { min, max };
  }

  fittedRanges = ranges;
}

/**
 * encode
 * Converts a ClientProfile into a normalized numeric array (FeatureVector)
 * suitable for TensorFlow.js input.
 *
 * Vector layout (32 elements total):
 * [0-1]   entityType          one-hot [PF, PJ]
 * [2-4]   riskTolerance       one-hot [conservative, moderate, aggressive]
 * [5-8]   objectives          multi-hot [growth, income, preservation, liquidity]
 * [9-13]  employmentStatus    one-hot [employed, self-employed, business-owner, retired, unemployed]
 * [14-16] financialKnowledge  one-hot [basic, intermediate, advanced]
 * [17-18] taxResidency        one-hot [brazil, abroad]
 * [19-21] investmentGoal      one-hot [short-term, medium-term, long-term]
 * [22]    netWorth            normalized
 * [23]    income              normalized
 * [24]    monthlyExpenses     normalized
 * [25]    investmentHorizon   normalized
 * [26]    riskProfileScore    normalized
 * [27]    experienceYears     normalized
 * [28]    age                 normalized
 * [29]    dependents          normalized
 * [30]    hasEmergencyFund    0 or 1
 * [31]    prefersSociallyResponsible  0 or 1
 *
 * @param {Object} profile
 * @returns {number[]} FeatureVector of length 32
 */
export function encode(profile) {
  if (!fittedRanges) {
    throw new Error('fit() must be called before encode()');
  }

  const vec = new Array(VECTOR_LENGTH).fill(0);
  let offset = 0;

  // Entity type one-hot [0-1]
  const etIdx = ENTITY_TYPES.indexOf(profile.entityType);
  if (etIdx === -1) throw new Error(`Unknown entityType: ${profile.entityType}`);
  vec[offset + etIdx] = 1;
  offset += ENTITY_TYPES.length; // 2

  // Risk tolerance one-hot [2-4]
  const rtIdx = RISK_LEVELS.indexOf(profile.riskTolerance);
  if (rtIdx === -1) throw new Error(`Unknown riskTolerance: ${profile.riskTolerance}`);
  vec[offset + rtIdx] = 1;
  offset += RISK_LEVELS.length; // 3

  // Objectives multi-hot [5-8]
  for (const obj of profile.objectives) {
    const objIdx = OBJECTIVE_KEYS.indexOf(obj);
    if (objIdx === -1) throw new Error(`Unknown objective: ${obj}`);
    vec[offset + objIdx] = 1;
  }
  offset += OBJECTIVE_KEYS.length; // 4

  // Employment status one-hot [9-13]
  const esIdx = EMPLOYMENT_STATUSES.indexOf(profile.employmentStatus);
  if (esIdx === -1) throw new Error(`Unknown employmentStatus: ${profile.employmentStatus}`);
  vec[offset + esIdx] = 1;
  offset += EMPLOYMENT_STATUSES.length; // 5

  // Financial knowledge one-hot [14-16]
  const fkIdx = KNOWLEDGE_LEVELS.indexOf(profile.financialKnowledgeLevel);
  if (fkIdx === -1) throw new Error(`Unknown financialKnowledgeLevel: ${profile.financialKnowledgeLevel}`);
  vec[offset + fkIdx] = 1;
  offset += KNOWLEDGE_LEVELS.length; // 3

  // Tax residency one-hot [17-18]
  const trIdx = TAX_RESIDENCIES.indexOf(profile.taxResidency);
  if (trIdx === -1) throw new Error(`Unknown taxResidency: ${profile.taxResidency}`);
  vec[offset + trIdx] = 1;
  offset += TAX_RESIDENCIES.length; // 2

  // Investment goal priority one-hot [19-21]
  const gpIdx = GOAL_PRIORITIES.indexOf(profile.investmentGoalPriority);
  if (gpIdx === -1) throw new Error(`Unknown investmentGoalPriority: ${profile.investmentGoalPriority}`);
  vec[offset + gpIdx] = 1;
  offset += GOAL_PRIORITIES.length; // 3

  // Numerical fields normalized [22-29]
  const numFields = ['netWorth', 'income', 'monthlyExpenses', 'investmentHorizon', 'riskProfileScore', 'investmentExperienceYears', 'age', 'dependents'];
  for (const field of numFields) {
    const r = fittedRanges[field];
    vec[offset] = normalize(profile[field], r.min, r.max);
    offset++;
  }

  // Boolean fields [30-31]
  vec[offset++] = profile.hasEmergencyFund ? 1 : 0;
  vec[offset++] = profile.prefersSociallyResponsible ? 1 : 0;

  return vec;
}

/**
 * Encode all profiles in the dataset.
 * @param {Object[]} profiles
 * @returns {number[][]}
 */
export function encodeAll(profiles) {
  return profiles.map((p) => encode(p));
}

/**
 * @returns {number} Length of the FeatureVector produced by encode()
 */
export function getVectorLength() {
  return VECTOR_LENGTH;
}
