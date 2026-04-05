/**
 * AppController — orchestrates user interactions between View and Service layers.
 *
 * Listens for View → Controller events on `document` and coordinates
 * DataService, FeatureEngineering, SimilarityEngine, and RecommendationEngine
 * to produce results dispatched back to the View.
 */

import { loadDataset, getProfileById, getAllProfiles } from '../service/DataService.js';
import { fit, encode, encodeAll } from '../service/FeatureEngineering.js';
import { findTopSimilar } from '../service/SimilarityEngine.js';
import { trainModel as trainRecommendationModel, predict, isModelReady } from '../service/RecommendationEngine.js';

const VALID_ENTITY_TYPES = ['PF', 'PJ'];
const VALID_RISK_LEVELS = ['conservative', 'moderate', 'aggressive'];
const VALID_OBJECTIVES = ['growth', 'income', 'preservation', 'liquidity'];
const VALID_EMPLOYMENT_STATUSES = ['employed', 'self-employed', 'business-owner', 'retired', 'unemployed'];
const VALID_KNOWLEDGE_LEVELS = ['basic', 'intermediate', 'advanced'];
const VALID_TAX_RESIDENCIES = ['brazil', 'abroad'];
const VALID_GOAL_PRIORITIES = ['short-term', 'medium-term', 'long-term'];

const INVESTMENT_CATEGORIES = [
  'fixed-income',
  'multimarket-funds',
  'equities',
  'private-credit',
  'real-estate',
  'treasury',
];

export class AppController {
  constructor() {
    /** @type {{id: string, vector: number[]}[]} */
    this._candidateCache = [];
  }

  /**
   * Initialize controller: load dataset, fit feature engineering,
   * cache encoded candidates, set up event listeners, and trigger training.
   */
  async init() {
    try {
      const profiles = await loadDataset();
      fit(profiles);

      // Pre-encode all dataset profiles and cache for similarity lookups
      this._candidateCache = profiles.map((p) => ({
        id: p.id,
        vector: encode(p),
      }));

      this._bindEvents();

      this._dispatch('advisor:profiles-loaded', { profiles });

      // Trigger training automatically
      this.trainModel();
    } catch (err) {
      this._dispatch('advisor:error', { message: `Initialization failed: ${err.message}` });
    }
  }

  /**
   * Handle client selection from the dataset.
   * @param {CustomEvent} event - Contains { detail: { profileId: string } }
   */
  handleClientSelected(event) {
    const { profileId } = event.detail;
    const profile = getProfileById(profileId);

    if (!profile) {
      this._dispatch('advisor:error', { message: `Profile not found: ${profileId}` });
      return;
    }

    this._dispatch('advisor:profile-loaded', { profile });
    this._runPipeline(profile);
  }

  /**
   * Handle simulated profile submission.
   * @param {CustomEvent} event - Contains { detail: { profile: ClientProfile } }
   */
  handleSimulatedProfile(event) {
    const { profile } = event.detail;

    const validationError = this._validateSimulatedProfile(profile);
    if (validationError) {
      this._dispatch('advisor:error', { message: validationError });
      return;
    }

    this._dispatch('advisor:profile-loaded', { profile });
    this._runPipeline(profile);
  }

  /**
   * Handle filter changes from FilterView.
   * Applies filters against loaded profiles in memory.
   * @param {CustomEvent} event - Contains { detail: { filters: FilterState } }
   */
  handleFiltersChanged(event) {
    const { filters } = event.detail;
    const allProfiles = getAllProfiles();

    const filtered = allProfiles.filter((p) => {
      // Text search by name or ID
      if (filters.searchQuery) {
        const q = filters.searchQuery.toLowerCase();
        const nameMatch = (p.fullName || '').toLowerCase().includes(q);
        const idMatch = p.id.toLowerCase().includes(q);
        if (!nameMatch && !idMatch) return false;
      }

      // Risk tolerance filter
      if (filters.riskTolerance && filters.riskTolerance.length > 0) {
        if (!filters.riskTolerance.includes(p.riskTolerance)) return false;
      }

      // Investment categories filter
      if (filters.investmentCategories && filters.investmentCategories.length > 0) {
        const hasMatch = p.investmentCategories.some((c) => filters.investmentCategories.includes(c));
        if (!hasMatch) return false;
      }

      // Minimum horizon
      if (filters.minHorizon && filters.minHorizon > 1) {
        if (p.investmentHorizon < filters.minHorizon) return false;
      }

      // Entity type
      if (filters.entityType && filters.entityType !== 'all') {
        if (p.entityType !== filters.entityType) return false;
      }

      // Objective
      if (filters.objective && filters.objective !== 'all') {
        if (!p.objectives.includes(filters.objective)) return false;
      }

      return true;
    });

    const vectors = filtered.map((p) => {
      const cached = this._candidateCache.find((c) => c.id === p.id);
      return cached ? cached.vector : encode(p);
    });

    this._dispatch('advisor:filter-results-ready', { profiles: filtered, vectors });
  }

  /**
   * Trigger model training using the full dataset.
   */
  async trainModel() {
    const profiles = getAllProfiles();
    if (profiles.length === 0) {
      this._dispatch('advisor:error', { message: 'No dataset loaded for training.' });
      return;
    }

    this._dispatch('advisor:training-status', { status: 'training', progress: 0 });

    try {
      const featureVectors = encodeAll(profiles);

      // Build one-hot labels from investmentCategories
      const labels = profiles.map((p) => {
        const label = new Array(INVESTMENT_CATEGORIES.length).fill(0);
        for (const cat of p.investmentCategories) {
          const idx = INVESTMENT_CATEGORIES.indexOf(cat);
          if (idx !== -1) {
            label[idx] = 1;
          }
        }
        return label;
      });

      await trainRecommendationModel(featureVectors, labels, ({ epoch }) => {
        const progress = ((epoch + 1) / 50) * 100;
        this._dispatch('advisor:training-status', { status: 'training', progress });
      });

      this._dispatch('advisor:training-status', { status: 'complete', profileCount: profiles.length });
    } catch (err) {
      this._dispatch('advisor:training-status', { status: 'error', error: err.message });
    }
  }

  // ── Private helpers ─────────────────────────────────────────────────

  /**
   * Bind View → Controller event listeners.
   */
  _bindEvents() {
    document.addEventListener('advisor:client-selected', (e) => this.handleClientSelected(e));
    document.addEventListener('advisor:simulate-profile', (e) => this.handleSimulatedProfile(e));
    document.addEventListener('advisor:train-model', () => this.trainModel());
    document.addEventListener('advisor:filters-changed', (e) => this.handleFiltersChanged(e));
  }

  /**
   * Run the full recommendation pipeline for a profile.
   * @param {Object} profile
   */
  _runPipeline(profile) {
    try {
      const encodedProfile = encode(profile);

      // Similarity: find top 5 similar profiles
      const similarResults = findTopSimilar(encodedProfile, this._candidateCache, 5);

      // Map similarity results back to full profiles
      const similarProfiles = similarResults.map((r) => ({
        profile: getProfileById(r.id),
        score: r.score,
      })).filter((r) => r.profile != null);

      // ML recommendations: only if model is trained
      let recommendations = [];
      if (isModelReady()) {
        recommendations = predict(encodedProfile);
      }

      this._dispatch('advisor:results-ready', { similarProfiles, recommendations, profile });
    } catch (err) {
      this._dispatch('advisor:error', { message: `Pipeline error: ${err.message}` });
    }
  }

  /**
   * Validate a simulated profile's fields.
   * @param {Object} profile
   * @returns {string|null} Error message or null if valid
   */
  _validateSimulatedProfile(profile) {
    if (!profile) return 'Profile is required.';
    if (!VALID_ENTITY_TYPES.includes(profile.entityType)) return `Invalid entityType: must be one of ${VALID_ENTITY_TYPES.join(', ')}.`;
    if (!VALID_RISK_LEVELS.includes(profile.riskTolerance)) return `Invalid riskTolerance: must be one of ${VALID_RISK_LEVELS.join(', ')}.`;
    if (typeof profile.netWorth !== 'number' || profile.netWorth <= 0) return 'Invalid netWorth: must be a number greater than 0.';
    if (typeof profile.income !== 'number' || profile.income <= 0) return 'Invalid income: must be a number greater than 0.';
    if (typeof profile.investmentHorizon !== 'number' || profile.investmentHorizon < 1 || profile.investmentHorizon > 30) return 'Invalid investmentHorizon: must be a number between 1 and 30.';
    if (!Array.isArray(profile.objectives) || profile.objectives.length === 0) return 'Invalid objectives: must be a non-empty array.';
    for (const obj of profile.objectives) {
      if (!VALID_OBJECTIVES.includes(obj)) return `Invalid objective "${obj}": must be one of ${VALID_OBJECTIVES.join(', ')}.`;
    }
    if (!VALID_EMPLOYMENT_STATUSES.includes(profile.employmentStatus)) return `Invalid employmentStatus.`;
    if (!VALID_KNOWLEDGE_LEVELS.includes(profile.financialKnowledgeLevel)) return `Invalid financialKnowledgeLevel.`;
    if (!VALID_TAX_RESIDENCIES.includes(profile.taxResidency)) return `Invalid taxResidency.`;
    if (!VALID_GOAL_PRIORITIES.includes(profile.investmentGoalPriority)) return `Invalid investmentGoalPriority.`;
    return null;
  }

  /**
   * Dispatch a CustomEvent on document.
   * @param {string} name
   * @param {Object} detail
   */
  _dispatch(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail }));
  }
}
