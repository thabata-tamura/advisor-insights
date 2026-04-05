/**
 * Validates data/synthetic-dataset.json against the enriched ClientProfile schema.
 * Run: node scripts/validate-data.js
 * Exits 0 on success, 1 on failure.
 */

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataPath = join(__dirname, '..', 'data', 'synthetic-dataset.json');

const VALID_ENTITY_TYPES = ['PF', 'PJ'];
const VALID_RISK_TOLERANCES = ['conservative', 'moderate', 'aggressive'];
const VALID_OBJECTIVES = ['growth', 'income', 'preservation', 'liquidity'];
const VALID_INVESTMENT_CATEGORIES = [
  'fixed-income',
  'multimarket-funds',
  'equities',
  'private-credit',
  'real-estate',
  'treasury',
];
const VALID_EMPLOYMENT_STATUSES = ['employed', 'self-employed', 'business-owner', 'retired', 'unemployed'];
const VALID_KNOWLEDGE_LEVELS = ['basic', 'intermediate', 'advanced'];
const VALID_TAX_RESIDENCIES = ['brazil', 'abroad'];
const VALID_GOAL_PRIORITIES = ['short-term', 'medium-term', 'long-term'];

const REQUIRED_FIELDS = [
  'id', 'fullName', 'age', 'entityType', 'riskTolerance', 'riskProfileScore',
  'netWorth', 'income', 'monthlyExpenses', 'investmentHorizon', 'investmentGoalPriority',
  'objectives', 'investmentCategories', 'employmentStatus', 'financialKnowledgeLevel',
  'investmentExperienceYears', 'hasEmergencyFund', 'dependents', 'taxResidency',
  'prefersSociallyResponsible',
];

const errors = [];

function fail(msg) {
  errors.push(msg);
}

// 1. Load and parse JSON
let raw;
try {
  raw = readFileSync(dataPath, 'utf-8');
} catch (err) {
  console.error(`FAIL: Cannot read file: ${dataPath}`);
  console.error(err.message);
  process.exit(1);
}

let profiles;
try {
  profiles = JSON.parse(raw);
} catch (err) {
  console.error('FAIL: File is not valid JSON');
  console.error(err.message);
  process.exit(1);
}

if (!Array.isArray(profiles)) {
  console.error('FAIL: Top-level value is not an array');
  process.exit(1);
}

console.log(`Loaded ${profiles.length} profiles from ${dataPath}`);

// 2. Profile count between 200–1000
if (profiles.length < 200 || profiles.length > 1000) {
  fail(`Profile count ${profiles.length} is outside the valid range [200, 1000]`);
}

// 3. Validate each profile
const seenEntityTypes = new Set();
const seenCategories = new Set();
const seenIds = new Set();

for (let i = 0; i < profiles.length; i++) {
  const p = profiles[i];
  const label = `Profile[${i}] (id: ${p.id ?? 'missing'})`;

  // Required fields
  for (const field of REQUIRED_FIELDS) {
    if (!(field in p)) {
      fail(`${label}: missing required field "${field}"`);
    }
  }

  // Duplicate ID check
  if (p.id !== undefined) {
    if (seenIds.has(p.id)) {
      fail(`${label}: duplicate id "${p.id}"`);
    }
    seenIds.add(p.id);
  }

  // id must be a string
  if (typeof p.id !== 'string') {
    fail(`${label}: "id" must be a string, got ${typeof p.id}`);
  }

  // fullName must be a non-empty string
  if (typeof p.fullName !== 'string' || p.fullName.trim().length === 0) {
    fail(`${label}: "fullName" must be a non-empty string`);
  }

  // age must be an integer in valid range
  if (typeof p.age !== 'number' || !Number.isInteger(p.age)) {
    fail(`${label}: "age" must be an integer, got ${p.age}`);
  } else {
    if (p.entityType === 'PF' && (p.age < 22 || p.age > 75)) {
      fail(`${label}: PF age must be 22–75, got ${p.age}`);
    }
    if (p.entityType === 'PJ' && (p.age < 25 || p.age > 65)) {
      fail(`${label}: PJ age must be 25–65, got ${p.age}`);
    }
  }

  // entityType
  if (!VALID_ENTITY_TYPES.includes(p.entityType)) {
    fail(`${label}: invalid entityType "${p.entityType}"`);
  } else {
    seenEntityTypes.add(p.entityType);
  }

  // riskTolerance
  if (!VALID_RISK_TOLERANCES.includes(p.riskTolerance)) {
    fail(`${label}: invalid riskTolerance "${p.riskTolerance}"`);
  }

  // riskProfileScore consistency
  if (typeof p.riskProfileScore !== 'number' || p.riskProfileScore < 1 || p.riskProfileScore > 10 || !Number.isInteger(p.riskProfileScore)) {
    fail(`${label}: riskProfileScore must be integer 1–10, got ${p.riskProfileScore}`);
  } else {
    if (p.riskTolerance === 'conservative' && (p.riskProfileScore < 1 || p.riskProfileScore > 3)) {
      fail(`${label}: conservative riskProfileScore must be 1–3, got ${p.riskProfileScore}`);
    }
    if (p.riskTolerance === 'moderate' && (p.riskProfileScore < 4 || p.riskProfileScore > 6)) {
      fail(`${label}: moderate riskProfileScore must be 4–6, got ${p.riskProfileScore}`);
    }
    if (p.riskTolerance === 'aggressive' && (p.riskProfileScore < 7 || p.riskProfileScore > 10)) {
      fail(`${label}: aggressive riskProfileScore must be 7–10, got ${p.riskProfileScore}`);
    }
  }

  // netWorth
  if (typeof p.netWorth !== 'number' || p.netWorth <= 0) {
    fail(`${label}: netWorth must be a positive number, got ${p.netWorth}`);
  }

  // income
  if (typeof p.income !== 'number' || p.income <= 0) {
    fail(`${label}: income must be a positive number, got ${p.income}`);
  }

  // monthlyExpenses
  if (typeof p.monthlyExpenses !== 'number' || p.monthlyExpenses <= 0) {
    fail(`${label}: monthlyExpenses must be a positive number, got ${p.monthlyExpenses}`);
  }

  // investmentHorizon
  if (
    typeof p.investmentHorizon !== 'number' ||
    !Number.isInteger(p.investmentHorizon) ||
    p.investmentHorizon < 1 ||
    p.investmentHorizon > 30
  ) {
    fail(`${label}: investmentHorizon must be an integer in [1, 30], got ${p.investmentHorizon}`);
  }

  // investmentGoalPriority consistency
  if (!VALID_GOAL_PRIORITIES.includes(p.investmentGoalPriority)) {
    fail(`${label}: invalid investmentGoalPriority "${p.investmentGoalPriority}"`);
  } else if (typeof p.investmentHorizon === 'number') {
    const expected = p.investmentHorizon <= 3 ? 'short-term' : p.investmentHorizon <= 10 ? 'medium-term' : 'long-term';
    if (p.investmentGoalPriority !== expected) {
      fail(`${label}: investmentGoalPriority should be "${expected}" for horizon ${p.investmentHorizon}, got "${p.investmentGoalPriority}"`);
    }
  }

  // objectives
  if (!Array.isArray(p.objectives) || p.objectives.length === 0) {
    fail(`${label}: objectives must be a non-empty array`);
  } else {
    for (const obj of p.objectives) {
      if (!VALID_OBJECTIVES.includes(obj)) {
        fail(`${label}: invalid objective "${obj}"`);
      }
    }
  }

  // investmentCategories
  if (!Array.isArray(p.investmentCategories) || p.investmentCategories.length === 0) {
    fail(`${label}: investmentCategories must be a non-empty array`);
  } else {
    for (const cat of p.investmentCategories) {
      if (!VALID_INVESTMENT_CATEGORIES.includes(cat)) {
        fail(`${label}: invalid investmentCategory "${cat}"`);
      } else {
        seenCategories.add(cat);
      }
    }
  }

  // employmentStatus
  if (!VALID_EMPLOYMENT_STATUSES.includes(p.employmentStatus)) {
    fail(`${label}: invalid employmentStatus "${p.employmentStatus}"`);
  }

  // financialKnowledgeLevel
  if (!VALID_KNOWLEDGE_LEVELS.includes(p.financialKnowledgeLevel)) {
    fail(`${label}: invalid financialKnowledgeLevel "${p.financialKnowledgeLevel}"`);
  }

  // investmentExperienceYears
  if (typeof p.investmentExperienceYears !== 'number' || !Number.isInteger(p.investmentExperienceYears) || p.investmentExperienceYears < 0 || p.investmentExperienceYears > 30) {
    fail(`${label}: investmentExperienceYears must be integer 0–30, got ${p.investmentExperienceYears}`);
  }

  // hasEmergencyFund
  if (typeof p.hasEmergencyFund !== 'boolean') {
    fail(`${label}: hasEmergencyFund must be boolean, got ${typeof p.hasEmergencyFund}`);
  }

  // dependents
  if (typeof p.dependents !== 'number' || !Number.isInteger(p.dependents) || p.dependents < 0 || p.dependents > 6) {
    fail(`${label}: dependents must be integer 0–6, got ${p.dependents}`);
  }

  // taxResidency
  if (!VALID_TAX_RESIDENCIES.includes(p.taxResidency)) {
    fail(`${label}: invalid taxResidency "${p.taxResidency}"`);
  }

  // prefersSociallyResponsible
  if (typeof p.prefersSociallyResponsible !== 'boolean') {
    fail(`${label}: prefersSociallyResponsible must be boolean, got ${typeof p.prefersSociallyResponsible}`);
  }
}

// 4. Both PF and PJ must be present
for (const et of VALID_ENTITY_TYPES) {
  if (!seenEntityTypes.has(et)) {
    fail(`Entity type "${et}" is not represented in the dataset`);
  }
}

// 5. All 6 investment categories must be represented
for (const cat of VALID_INVESTMENT_CATEGORIES) {
  if (!seenCategories.has(cat)) {
    fail(`Investment category "${cat}" is not represented in the dataset`);
  }
}

// Report results
if (errors.length > 0) {
  console.error(`\nVALIDATION FAILED with ${errors.length} error(s):\n`);
  for (const e of errors) {
    console.error(`  ✗ ${e}`);
  }
  process.exit(1);
} else {
  console.log('\nVALIDATION PASSED');
  console.log(`  ✓ Valid JSON`);
  console.log(`  ✓ Profile count: ${profiles.length} (range 200–1000)`);
  console.log(`  ✓ All required fields present with valid values`);
  console.log(`  ✓ All new enriched fields validated`);
  console.log(`  ✓ Risk profile score consistency verified`);
  console.log(`  ✓ Investment goal priority consistency verified`);
  console.log(`  ✓ Entity types: ${[...seenEntityTypes].sort().join(', ')}`);
  console.log(`  ✓ Investment categories: ${[...seenCategories].sort().join(', ')}`);
  process.exit(0);
}
