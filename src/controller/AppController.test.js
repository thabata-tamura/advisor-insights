// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock all service modules
vi.mock('../service/DataService.js', () => {
  const profiles = [
    {
      id: 'client-001',
      entityType: 'PF',
      riskTolerance: 'moderate',
      netWorth: 500000,
      income: 120000,
      investmentHorizon: 10,
      objectives: ['growth', 'income'],
      investmentCategories: ['equities', 'multimarket-funds'],
    },
    {
      id: 'client-002',
      entityType: 'PJ',
      riskTolerance: 'aggressive',
      netWorth: 1000000,
      income: 300000,
      investmentHorizon: 5,
      objectives: ['growth'],
      investmentCategories: ['equities', 'private-credit'],
    },
  ];

  let loaded = false;

  return {
    loadDataset: vi.fn(async () => {
      loaded = true;
      return profiles;
    }),
    getProfileById: vi.fn((id) => (loaded ? profiles.find((p) => p.id === id) : undefined)),
    getAllProfiles: vi.fn(() => (loaded ? profiles : [])),
  };
});

vi.mock('../service/FeatureEngineering.js', () => ({
  fit: vi.fn(),
  encode: vi.fn(() => [1, 0, 0, 1, 0, 1, 1, 0, 0, 0.5, 0.3, 0.4]),
  encodeAll: vi.fn((profiles) => profiles.map(() => [1, 0, 0, 1, 0, 1, 1, 0, 0, 0.5, 0.3, 0.4])),
}));

vi.mock('../service/SimilarityEngine.js', () => ({
  findTopSimilar: vi.fn(() => [
    { id: 'client-002', score: 0.95 },
  ]),
}));

vi.mock('../service/RecommendationEngine.js', () => ({
  trainModel: vi.fn(async () => {}),
  predict: vi.fn(() => [
    { category: 'equities', confidence: 0.8 },
    { category: 'fixed-income', confidence: 0.15 },
  ]),
  isModelReady: vi.fn(() => false),
}));

import { AppController } from './AppController.js';
import { loadDataset, getProfileById, getAllProfiles } from '../service/DataService.js';
import { fit, encode, encodeAll } from '../service/FeatureEngineering.js';
import { findTopSimilar } from '../service/SimilarityEngine.js';
import { trainModel, predict, isModelReady } from '../service/RecommendationEngine.js';

/** Collect dispatched events by name. */
function collectEvents(eventName) {
  const events = [];
  const handler = (e) => events.push(e.detail);
  document.addEventListener(eventName, handler);
  return { events, cleanup: () => document.removeEventListener(eventName, handler) };
}

describe('AppController', () => {
  let controller;

  beforeEach(() => {
    vi.clearAllMocks();
    isModelReady.mockReturnValue(false);
    controller = new AppController();
  });

  describe('init()', () => {
    it('loads dataset and fits feature engineering', async () => {
      await controller.init();
      expect(loadDataset).toHaveBeenCalled();
      expect(fit).toHaveBeenCalled();
    });

    it('dispatches advisor:profiles-loaded with all profiles', async () => {
      const { events, cleanup } = collectEvents('advisor:profiles-loaded');
      await controller.init();
      expect(events).toHaveLength(1);
      expect(events[0].profiles).toHaveLength(2);
      cleanup();
    });

    it('pre-encodes all profiles into candidate cache', async () => {
      await controller.init();
      expect(encode).toHaveBeenCalledTimes(2);
      expect(controller._candidateCache).toHaveLength(2);
      expect(controller._candidateCache[0]).toHaveProperty('id');
      expect(controller._candidateCache[0]).toHaveProperty('vector');
    });

    it('triggers training automatically', async () => {
      await controller.init();
      expect(trainModel).toHaveBeenCalled();
    });

    it('dispatches advisor:error on load failure', async () => {
      loadDataset.mockRejectedValueOnce(new Error('fetch failed'));
      const { events, cleanup } = collectEvents('advisor:error');
      await controller.init();
      expect(events).toHaveLength(1);
      expect(events[0].message).toContain('Initialization failed');
      cleanup();
    });
  });

  describe('handleClientSelected()', () => {
    beforeEach(async () => {
      await controller.init();
      vi.clearAllMocks();
    });

    it('dispatches profile-loaded and results-ready for valid profile', () => {
      const profileEvents = collectEvents('advisor:profile-loaded');
      const resultsEvents = collectEvents('advisor:results-ready');

      controller.handleClientSelected({ detail: { profileId: 'client-001' } });

      expect(profileEvents.events).toHaveLength(1);
      expect(profileEvents.events[0].profile.id).toBe('client-001');
      expect(resultsEvents.events).toHaveLength(1);
      expect(resultsEvents.events[0]).toHaveProperty('similarProfiles');
      expect(resultsEvents.events[0]).toHaveProperty('recommendations');

      profileEvents.cleanup();
      resultsEvents.cleanup();
    });

    it('dispatches advisor:error for unknown profile', () => {
      const { events, cleanup } = collectEvents('advisor:error');
      controller.handleClientSelected({ detail: { profileId: 'nonexistent' } });
      expect(events).toHaveLength(1);
      expect(events[0].message).toContain('Profile not found');
      cleanup();
    });

    it('returns empty recommendations when model is not ready', () => {
      isModelReady.mockReturnValue(false);
      const { events, cleanup } = collectEvents('advisor:results-ready');
      controller.handleClientSelected({ detail: { profileId: 'client-001' } });
      expect(events[0].recommendations).toEqual([]);
      cleanup();
    });

    it('returns predictions when model is ready', () => {
      isModelReady.mockReturnValue(true);
      const { events, cleanup } = collectEvents('advisor:results-ready');
      controller.handleClientSelected({ detail: { profileId: 'client-001' } });
      expect(predict).toHaveBeenCalled();
      expect(events[0].recommendations).toHaveLength(2);
      cleanup();
    });
  });

  describe('handleSimulatedProfile()', () => {
    beforeEach(async () => {
      await controller.init();
      vi.clearAllMocks();
    });

    const validProfile = {
      id: 'simulated',
      fullName: 'Cliente Simulado',
      age: 35,
      entityType: 'PF',
      riskTolerance: 'moderate',
      riskProfileScore: 5,
      netWorth: 500000,
      income: 120000,
      monthlyExpenses: 5000,
      investmentHorizon: 10,
      investmentGoalPriority: 'medium-term',
      objectives: ['growth'],
      investmentCategories: [],
      employmentStatus: 'employed',
      financialKnowledgeLevel: 'intermediate',
      investmentExperienceYears: 5,
      hasEmergencyFund: true,
      dependents: 1,
      taxResidency: 'brazil',
      prefersSociallyResponsible: false,
    };

    it('runs pipeline for valid simulated profile', () => {
      const resultsEvents = collectEvents('advisor:results-ready');
      controller.handleSimulatedProfile({ detail: { profile: validProfile } });
      expect(resultsEvents.events).toHaveLength(1);
      resultsEvents.cleanup();
    });

    it('dispatches error for invalid entityType', () => {
      const { events, cleanup } = collectEvents('advisor:error');
      controller.handleSimulatedProfile({
        detail: { profile: { ...validProfile, entityType: 'XX' } },
      });
      expect(events).toHaveLength(1);
      expect(events[0].message).toContain('entityType');
      cleanup();
    });

    it('dispatches error for invalid riskTolerance', () => {
      const { events, cleanup } = collectEvents('advisor:error');
      controller.handleSimulatedProfile({
        detail: { profile: { ...validProfile, riskTolerance: 'extreme' } },
      });
      expect(events[0].message).toContain('riskTolerance');
      cleanup();
    });

    it('dispatches error for netWorth <= 0', () => {
      const { events, cleanup } = collectEvents('advisor:error');
      controller.handleSimulatedProfile({
        detail: { profile: { ...validProfile, netWorth: 0 } },
      });
      expect(events[0].message).toContain('netWorth');
      cleanup();
    });

    it('dispatches error for income <= 0', () => {
      const { events, cleanup } = collectEvents('advisor:error');
      controller.handleSimulatedProfile({
        detail: { profile: { ...validProfile, income: -100 } },
      });
      expect(events[0].message).toContain('income');
      cleanup();
    });

    it('dispatches error for investmentHorizon out of range', () => {
      const { events, cleanup } = collectEvents('advisor:error');
      controller.handleSimulatedProfile({
        detail: { profile: { ...validProfile, investmentHorizon: 31 } },
      });
      expect(events[0].message).toContain('investmentHorizon');
      cleanup();
    });

    it('dispatches error for empty objectives', () => {
      const { events, cleanup } = collectEvents('advisor:error');
      controller.handleSimulatedProfile({
        detail: { profile: { ...validProfile, objectives: [] } },
      });
      expect(events[0].message).toContain('objectives');
      cleanup();
    });

    it('dispatches error for invalid objective value', () => {
      const { events, cleanup } = collectEvents('advisor:error');
      controller.handleSimulatedProfile({
        detail: { profile: { ...validProfile, objectives: ['invalid'] } },
      });
      expect(events[0].message).toContain('objective');
      cleanup();
    });
  });

  describe('trainModel()', () => {
    it('dispatches training-status events during training', async () => {
      await controller.init();
      vi.clearAllMocks();

      const { events, cleanup } = collectEvents('advisor:training-status');
      await controller.trainModel();

      expect(events.length).toBeGreaterThanOrEqual(1);
      const statuses = events.map((e) => e.status);
      expect(statuses).toContain('training');
      expect(statuses).toContain('complete');
      cleanup();
    });

    it('dispatches error status on training failure', async () => {
      await controller.init();
      vi.clearAllMocks();
      trainModel.mockRejectedValueOnce(new Error('OOM'));

      const { events, cleanup } = collectEvents('advisor:training-status');
      await controller.trainModel();

      const errorEvent = events.find((e) => e.status === 'error');
      expect(errorEvent).toBeDefined();
      expect(errorEvent.error).toContain('OOM');
      cleanup();
    });

    it('dispatches advisor:error when no dataset loaded', async () => {
      getAllProfiles.mockReturnValueOnce([]);
      const { events, cleanup } = collectEvents('advisor:error');
      await controller.trainModel();
      expect(events[0].message).toContain('No dataset loaded');
      cleanup();
    });
  });
});
