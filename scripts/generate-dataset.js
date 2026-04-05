/**
 * Generates a synthetic dataset of enriched ClientProfiles for the Advisor AI Suitability Engine.
 * Run: node scripts/generate-dataset.js
 */

const ENTITY_TYPES = ['PF', 'PJ'];
const RISK_TOLERANCES = ['conservative', 'moderate', 'aggressive'];
const OBJECTIVES = ['growth', 'income', 'preservation', 'liquidity'];
const INVESTMENT_CATEGORIES = [
  'fixed-income',
  'multimarket-funds',
  'equities',
  'private-credit',
  'real-estate',
  'treasury',
];
const EMPLOYMENT_STATUSES = ['employed', 'self-employed', 'business-owner', 'retired', 'unemployed'];
const KNOWLEDGE_LEVELS = ['basic', 'intermediate', 'advanced'];
const TAX_RESIDENCIES = ['brazil', 'abroad'];

const PROFILE_COUNT = 500;

// Brazilian first and last names for realistic data
const FIRST_NAMES = [
  'Ana', 'Bruno', 'Carlos', 'Daniela', 'Eduardo', 'Fernanda', 'Gabriel', 'Helena',
  'Igor', 'Juliana', 'Kauã', 'Larissa', 'Marcos', 'Natália', 'Otávio', 'Patrícia',
  'Rafael', 'Sabrina', 'Thiago', 'Vanessa', 'Wagner', 'Yasmin', 'André', 'Beatriz',
  'Caio', 'Diana', 'Elias', 'Flávia', 'Gustavo', 'Isabela', 'João', 'Karen',
  'Leonardo', 'Mariana', 'Nicolas', 'Olivia', 'Pedro', 'Raquel', 'Samuel', 'Tatiana',
  'Vinícius', 'Aline', 'Bernardo', 'Camila', 'Diego', 'Érica', 'Felipe', 'Giovanna',
  'Henrique', 'Ingrid', 'José', 'Letícia', 'Matheus', 'Nathalia', 'Oscar', 'Paula',
  'Renato', 'Simone', 'Tiago', 'Úrsula', 'Valter', 'Wanda', 'Xavier', 'Zélia',
  'Adriana', 'Breno', 'Cláudia', 'Davi', 'Elisa', 'Fábio', 'Gisele', 'Hugo',
  'Irene', 'Júlio', 'Karina', 'Lúcio', 'Miriam', 'Nélson', 'Olga', 'Paulo',
  'Rodrigo', 'Sérgio', 'Teresa', 'Ulisses', 'Vera', 'Wesley', 'Ximena', 'Yuri',
  'Antônio', 'Bianca', 'Cristiano', 'Débora', 'Emerson', 'Francisca', 'Gilberto', 'Heloísa',
  'Ivan', 'Jéssica', 'Kleber', 'Luana', 'Márcio', 'Noemi', 'Osvaldo', 'Priscila',
];

const LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira',
  'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Carvalho', 'Almeida', 'Lopes',
  'Soares', 'Fernandes', 'Vieira', 'Barbosa', 'Rocha', 'Dias', 'Nascimento', 'Andrade',
  'Moreira', 'Nunes', 'Marques', 'Machado', 'Mendes', 'Freitas', 'Cardoso', 'Ramos',
  'Gonçalves', 'Santana', 'Teixeira', 'Araújo', 'Pinto', 'Correia', 'Monteiro', 'Batista',
  'Campos', 'Moura', 'Cavalcanti', 'Duarte', 'Cunha', 'Azevedo', 'Pires', 'Fonseca',
  'Castro', 'Melo', 'Barros', 'Brito', 'Sampaio', 'Tavares', 'Rezende', 'Aguiar',
  'Nogueira', 'Borges', 'Coelho', 'Medeiros', 'Siqueira', 'Amorim', 'Farias', 'Vasconcelos',
  'Lacerda', 'Peixoto', 'Guimarães', 'Assis', 'Bezerra', 'Dantas', 'Leite', 'Pacheco',
  'Rangel', 'Vargas', 'Braga', 'Coutinho', 'Esteves', 'Figueiredo', 'Galvão', 'Leal',
];

const MIDDLE_NAMES = [
  'Henrique', 'Maria', 'Luiz', 'Aparecida', 'José', 'Cristina', 'Carlos', 'Fernanda',
  'Roberto', 'Regina', 'Eduardo', 'Beatriz', 'Augusto', 'Cecília', 'Miguel', 'Vitória',
  'Alexandre', 'Gabriela', 'Antônio', 'Tereza', 'Francisco', 'Lúcia', 'Manoel', 'Fátima',
  'Ricardo', 'Conceição', 'Fernando', 'Rosário', 'Guilherme', 'Aparecida',
];

// Seeded pseudo-random number generator (mulberry32)
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);

function randInt(min, max) {
  return Math.floor(rand() * (max - min + 1)) + min;
}

function randFloat(min, max) {
  return Math.round((rand() * (max - min) + min) * 100) / 100;
}

function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

function pickSubset(arr, minCount = 1, maxCount = arr.length) {
  const count = randInt(minCount, maxCount);
  const shuffled = [...arr].sort(() => rand() - 0.5);
  return shuffled.slice(0, count);
}

function generateFullName() {
  const first = pick(FIRST_NAMES);
  const useMiddle = rand() > 0.4;
  const last = pick(LAST_NAMES);
  if (useMiddle) {
    const middle = pick(MIDDLE_NAMES);
    return `${first} ${middle} ${last}`;
  }
  return `${first} ${last}`;
}

function deriveGoalPriority(horizon) {
  if (horizon <= 3) return 'short-term';
  if (horizon <= 10) return 'medium-term';
  return 'long-term';
}

function deriveRiskProfileScore(riskTolerance) {
  if (riskTolerance === 'conservative') return randInt(1, 3);
  if (riskTolerance === 'moderate') return randInt(4, 6);
  return randInt(7, 10);
}

function deriveEmploymentStatus(entityType, age) {
  if (entityType === 'PJ') {
    // ~60% business-owner for PJ
    if (rand() < 0.6) return 'business-owner';
    return pick(['employed', 'self-employed']);
  }
  // age > 55 → ~30% retired
  if (age > 55 && rand() < 0.3) return 'retired';
  return pick(['employed', 'self-employed', 'business-owner', 'retired', 'unemployed']);
}

function generateProfile(index) {
  const id = `client-${String(index).padStart(3, '0')}`;
  const entityType = pick(ENTITY_TYPES);

  // Age ranges: PF 22-75, PJ 25-65
  const age = entityType === 'PF' ? randInt(22, 75) : randInt(25, 65);

  const riskTolerance = pick(RISK_TOLERANCES);
  const riskProfileScore = deriveRiskProfileScore(riskTolerance);

  // Net worth ranges vary by entity type
  let netWorth, income;
  if (entityType === 'PJ') {
    netWorth = randFloat(100000, 50000000);
    income = randFloat(50000, 20000000);
  } else {
    netWorth = randFloat(5000, 10000000);
    income = randFloat(12000, 2000000);
  }

  const monthlyExpenses = randFloat(1500, Math.min(income / 6, 80000));
  const investmentHorizon = randInt(1, 30);
  const investmentGoalPriority = deriveGoalPriority(investmentHorizon);
  const objectives = pickSubset(OBJECTIVES, 1, 3);
  const employmentStatus = deriveEmploymentStatus(entityType, age);
  const financialKnowledgeLevel = pick(KNOWLEDGE_LEVELS);
  const investmentExperienceYears = randInt(0, Math.min(30, age - 18));
  // netWorth < 500000 → majority hasEmergencyFund: false
  const hasEmergencyFund = netWorth < 500000 ? rand() < 0.25 : rand() < 0.7;
  const dependents = randInt(0, 6);
  const taxResidency = rand() < 0.92 ? 'brazil' : 'abroad';
  const prefersSociallyResponsible = rand() < 0.2;
  const fullName = generateFullName();

  // Investment categories influenced by risk tolerance for realism
  let categoryPool;
  if (riskTolerance === 'conservative') {
    categoryPool = ['fixed-income', 'treasury', 'real-estate', 'private-credit'];
  } else if (riskTolerance === 'moderate') {
    categoryPool = ['fixed-income', 'multimarket-funds', 'treasury', 'equities', 'real-estate'];
  } else {
    categoryPool = ['equities', 'multimarket-funds', 'private-credit', 'real-estate', 'treasury'];
  }
  const investmentCategories = pickSubset(categoryPool, 1, 3);

  return {
    id,
    fullName,
    age,
    entityType,
    riskTolerance,
    riskProfileScore,
    netWorth,
    income,
    monthlyExpenses,
    investmentHorizon,
    investmentGoalPriority,
    objectives,
    investmentCategories,
    employmentStatus,
    financialKnowledgeLevel,
    investmentExperienceYears,
    hasEmergencyFund,
    dependents,
    taxResidency,
    prefersSociallyResponsible,
  };
}

// Generate profiles
const profiles = [];
for (let i = 1; i <= PROFILE_COUNT; i++) {
  profiles.push(generateProfile(i));
}

// Verify all 6 investment categories are represented
const allCategories = new Set(profiles.flatMap((p) => p.investmentCategories));
const missing = INVESTMENT_CATEGORIES.filter((c) => !allCategories.has(c));
if (missing.length > 0) {
  for (const cat of missing) {
    const idx = randInt(0, profiles.length - 1);
    if (!profiles[idx].investmentCategories.includes(cat)) {
      profiles[idx].investmentCategories.push(cat);
    }
  }
}

// Verify both entity types are present
const entityTypes = new Set(profiles.map((p) => p.entityType));
if (!entityTypes.has('PF')) profiles[0].entityType = 'PF';
if (!entityTypes.has('PJ')) profiles[1].entityType = 'PJ';

// Write output
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outputPath = join(__dirname, '..', 'data', 'synthetic-dataset.json');

writeFileSync(outputPath, JSON.stringify(profiles, null, 2), 'utf-8');

// Summary stats
const pfCount = profiles.filter((p) => p.entityType === 'PF').length;
const pjCount = profiles.filter((p) => p.entityType === 'PJ').length;
const categoryCounts = {};
for (const p of profiles) {
  for (const c of p.investmentCategories) {
    categoryCounts[c] = (categoryCounts[c] || 0) + 1;
  }
}

console.log(`Generated ${profiles.length} profiles -> ${outputPath}`);
console.log(`  PF: ${pfCount}, PJ: ${pjCount}`);
console.log(`  Investment category distribution:`);
for (const [cat, count] of Object.entries(categoryCounts).sort()) {
  console.log(`    ${cat}: ${count}`);
}
