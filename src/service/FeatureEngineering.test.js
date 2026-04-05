import { describe, it, expect, beforeEach } from 'vitest';
import { fit, encode, encodeAll, getVectorLength } from './FeatureEngineering.js';

/** Helper — minimal valid enriched profiles for fitting */
const profiles = [
  {
    id: 'p1',
    fullName: 'Ana Silva',
    age: 25,
    entityType: 'PF',
    riskTolerance: 'conservative',
    riskProfileScore: 2,
    netWorth: 100000,
    income: 50000,
    monthlyExpenses: 2000,
    investmentHorizon: 1,
    investmentGoalPriority: 'short-term',
    objectives: ['growth'],
    investmentCategories: ['equities'],
    employmentStatus: 'employed',
    financialKnowledgeLevel: 'basic',
    investmentExperienceYears: 0,
    hasEmergencyFund: false,
    dependents: 0,
    taxResidency: 'brazil',
    prefersSociallyResponsible: false,
  },
  {
    id: 'p2',
    fullName: 'Bruno Santos',
    age: 60,
    entityType: 'PJ',
    riskTolerance: 'aggressive',
    riskProfileScore: 9,
    netWorth: 1000000,
    income: 200000,
    monthlyExpenses: 15000,
    investmentHorizon: 30,
    investmentGoalPriority: 'long-term',
    objectives: ['income', 'preservation', 'liquidity'],
    investmentCategories: ['fixed-income'],
    employmentStatus: 'business-owner',
    financialKnowledgeLevel: 'advanced',
    investmentExperienceYears: 30,
    hasEmergencyFund: true,
    dependents: 4,
    taxResidency: 'abroad',
    prefersSociallyResponsible: true,
  },
];

describe('FeatureEngineering', () => {
  beforeEach(() => {
    fit(profiles);
  });

  describe('getVectorLength', () => {
    it('returns 32', () => {
      expect(getVectorLength()).toBe(32);
    });
  });

  describe('fit', () => {
    it('throws on empty array', () => {
      expect(() => fit([])).toThrow();
    });

    it('throws on null/undefined', () => {
      expect(() => fit(null)).toThrow();
    });
  });

  describe('encode', () => {
    it('produces a 32-element vector', () => {
      const vec = encode(profiles[0]);
      expect(vec).toHaveLength(32);
    });

    it('one-hot encodes entityType PF correctly', () => {
      const vec = encode(profiles[0]); // PF
      expect(vec[0]).toBe(1); // PF slot
      expect(vec[1]).toBe(0); // PJ slot
    });

    it('one-hot encodes entityType PJ correctly', () => {
      const vec = encode(profiles[1]); // PJ
      expect(vec[0]).toBe(0);
      expect(vec[1]).toBe(1);
    });

    it('one-hot encodes riskTolerance conservative', () => {
      const vec = encode(profiles[0]); // conservative
      expect(vec[2]).toBe(1);
      expect(vec[3]).toBe(0);
      expect(vec[4]).toBe(0);
    });

    it('one-hot encodes riskTolerance aggressive', () => {
      const vec = encode(profiles[1]); // aggressive
      expect(vec[2]).toBe(0);
      expect(vec[3]).toBe(0);
      expect(vec[4]).toBe(1);
    });

    it('multi-hot encodes objectives correctly', () => {
      const vec0 = encode(profiles[0]);
      expect(vec0[5]).toBe(1); // growth
      expect(vec0[6]).toBe(0); // income
      expect(vec0[7]).toBe(0); // preservation
      expect(vec0[8]).toBe(0); // liquidity

      const vec1 = encode(profiles[1]);
      expect(vec1[5]).toBe(0); // growth
      expect(vec1[6]).toBe(1); // income
      expect(vec1[7]).toBe(1); // preservation
      expect(vec1[8]).toBe(1); // liquidity
    });

    it('one-hot encodes employmentStatus correctly', () => {
      const vec0 = encode(profiles[0]); // employed
      expect(vec0[9]).toBe(1);  // employed
      expect(vec0[10]).toBe(0); // self-employed
      expect(vec0[11]).toBe(0); // business-owner
      expect(vec0[12]).toBe(0); // retired
      expect(vec0[13]).toBe(0); // unemployed

      const vec1 = encode(profiles[1]); // business-owner
      expect(vec1[9]).toBe(0);
      expect(vec1[10]).toBe(0);
      expect(vec1[11]).toBe(1);
      expect(vec1[12]).toBe(0);
      expect(vec1[13]).toBe(0);
    });

    it('one-hot encodes financialKnowledgeLevel correctly', () => {
      const vec0 = encode(profiles[0]); // basic
      expect(vec0[14]).toBe(1);
      expect(vec0[15]).toBe(0);
      expect(vec0[16]).toBe(0);

      const vec1 = encode(profiles[1]); // advanced
      expect(vec1[14]).toBe(0);
      expect(vec1[15]).toBe(0);
      expect(vec1[16]).toBe(1);
    });

    it('one-hot encodes taxResidency correctly', () => {
      const vec0 = encode(profiles[0]); // brazil
      expect(vec0[17]).toBe(1);
      expect(vec0[18]).toBe(0);

      const vec1 = encode(profiles[1]); // abroad
      expect(vec1[17]).toBe(0);
      expect(vec1[18]).toBe(1);
    });

    it('one-hot encodes investmentGoalPriority correctly', () => {
      const vec0 = encode(profiles[0]); // short-term
      expect(vec0[19]).toBe(1);
      expect(vec0[20]).toBe(0);
      expect(vec0[21]).toBe(0);

      const vec1 = encode(profiles[1]); // long-term
      expect(vec1[19]).toBe(0);
      expect(vec1[20]).toBe(0);
      expect(vec1[21]).toBe(1);
    });

    it('normalizes numerical fields to [0, 1] at min/max boundaries', () => {
      const vecMin = encode(profiles[0]);
      expect(vecMin[22]).toBe(0); // netWorth min
      expect(vecMin[23]).toBe(0); // income min
      expect(vecMin[24]).toBe(0); // monthlyExpenses min
      expect(vecMin[25]).toBe(0); // investmentHorizon min
      expect(vecMin[26]).toBe(0); // riskProfileScore min
      expect(vecMin[27]).toBe(0); // investmentExperienceYears min
      expect(vecMin[28]).toBe(0); // age min
      expect(vecMin[29]).toBe(0); // dependents min

      const vecMax = encode(profiles[1]);
      expect(vecMax[22]).toBe(1); // netWorth max
      expect(vecMax[23]).toBe(1); // income max
      expect(vecMax[24]).toBe(1); // monthlyExpenses max
      expect(vecMax[25]).toBe(1); // investmentHorizon max
      expect(vecMax[26]).toBe(1); // riskProfileScore max
      expect(vecMax[27]).toBe(1); // investmentExperienceYears max
      expect(vecMax[28]).toBe(1); // age max
      expect(vecMax[29]).toBe(1); // dependents max
    });

    it('encodes boolean fields as 0 or 1', () => {
      const vec0 = encode(profiles[0]);
      expect(vec0[30]).toBe(0); // hasEmergencyFund false
      expect(vec0[31]).toBe(0); // prefersSociallyResponsible false

      const vec1 = encode(profiles[1]);
      expect(vec1[30]).toBe(1); // hasEmergencyFund true
      expect(vec1[31]).toBe(1); // prefersSociallyResponsible true
    });

    it('clamps values outside fitted range to [0, 1]', () => {
      const outlier = {
        ...profiles[0],
        netWorth: 5000000,
        income: 10,
        investmentHorizon: 50,
      };
      const vec = encode(outlier);
      expect(vec[22]).toBe(1); // clamped to 1
      expect(vec[23]).toBe(0); // clamped to 0
      expect(vec[25]).toBe(1); // clamped to 1
    });

    it('throws on unknown entityType', () => {
      expect(() => encode({ ...profiles[0], entityType: 'XX' })).toThrow('Unknown entityType');
    });

    it('throws on unknown riskTolerance', () => {
      expect(() => encode({ ...profiles[0], riskTolerance: 'wild' })).toThrow('Unknown riskTolerance');
    });

    it('throws on unknown objective', () => {
      expect(() => encode({ ...profiles[0], objectives: ['crypto'] })).toThrow('Unknown objective');
    });

    it('throws on unknown employmentStatus', () => {
      expect(() => encode({ ...profiles[0], employmentStatus: 'freelancer' })).toThrow('Unknown employmentStatus');
    });

    it('throws on unknown financialKnowledgeLevel', () => {
      expect(() => encode({ ...profiles[0], financialKnowledgeLevel: 'expert' })).toThrow('Unknown financialKnowledgeLevel');
    });
  });

  describe('encodeAll', () => {
    it('encodes all profiles and returns correct number of vectors', () => {
      const vectors = encodeAll(profiles);
      expect(vectors).toHaveLength(profiles.length);
      for (const v of vectors) {
        expect(v).toHaveLength(32);
      }
    });
  });

  describe('constant field handling', () => {
    it('returns 0 when min equals max for a numerical field', () => {
      const sameProfiles = [
        { ...profiles[0], netWorth: 500, income: 500, investmentHorizon: 5, monthlyExpenses: 100, riskProfileScore: 5, investmentExperienceYears: 3, age: 30, dependents: 2 },
        { ...profiles[1], netWorth: 500, income: 500, investmentHorizon: 5, monthlyExpenses: 100, riskProfileScore: 5, investmentExperienceYears: 3, age: 30, dependents: 2 },
      ];
      fit(sameProfiles);
      const vec = encode(sameProfiles[0]);
      expect(vec[22]).toBe(0); // netWorth
      expect(vec[23]).toBe(0); // income
      expect(vec[25]).toBe(0); // investmentHorizon
    });
  });
});
