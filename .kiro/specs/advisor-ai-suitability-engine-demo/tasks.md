# Implementation Plan: Advisor AI Suitability Engine Demo

## Overview

Incremental implementation of a browser-only educational web app demonstrating AI-assisted investment advisory. Uses vanilla JavaScript (ES modules), TensorFlow.js, MVC architecture with event-driven communication, and a synthetic JSON dataset. Each task builds on the previous, ending with full integration.

## Tasks

- [x] 1. Set up project structure, dependencies, and synthetic dataset
  - [x] 1.1 Create project scaffolding and configuration
    - Create `package.json` with Vitest, fast-check, and dev server dependencies
    - Create `index.html` with TensorFlow.js CDN script tag and ES module entry point
    - Create directory structure: `src/controller/`, `src/view/`, `src/service/`, `src/worker/`, `data/`, `styles/`, `scripts/`
    - Create `README.md` with setup instructions, project overview, and how to run
    - _Requirements: 9.2, 9.3, 9.4, 10.1, 10.2, 10.3, 10.4_

  - [x] 1.2 Generate synthetic dataset JSON file
    - Create `data/synthetic-dataset.json` with 300–800 ClientProfiles
    - Each profile must include: `id`, `entityType` (PF/PJ), `riskTolerance`, `netWorth`, `income`, `investmentHorizon`, `objectives`, `investmentCategories`
    - Use realistic value ranges: netWorth > 0, income > 0, investmentHorizon 1–30
    - Distribute PF and PJ entity types across the dataset
    - Include all 6 investment categories across profiles: fixed-income, multimarket-funds, equities, private-credit, real-estate, treasury
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

  - [x] 1.3 Create data validation script
    - Create `scripts/validate-data.js` that validates `data/synthetic-dataset.json`
    - Check: valid JSON, profile count between 200–1000, all required fields present, value ranges correct, both PF and PJ present, all investment categories represented
    - Script should exit with code 0 on success, non-zero on failure, with descriptive output
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

  - [ ]* 1.4 Write property tests for dataset invariants
    - **Property 1: Dataset size invariant** — Assert loaded dataset length is between 200 and 1000
    - **Property 2: Dataset profile completeness and value ranges** — Assert all profiles have required fields with valid values
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4**

- [x] 2. Implement DataService
  - [x] 2.1 Implement DataService module
    - Create `src/service/DataService.js` with `loadDataset()`, `getProfileById(id)`, and `getAllProfiles()` functions
    - `loadDataset()` fetches `data/synthetic-dataset.json` and caches the result
    - Handle fetch errors with descriptive error messages
    - _Requirements: 1.1, 9.1_

  - [ ]* 2.2 Write unit tests for DataService
    - Test loading dataset returns array of profiles
    - Test `getProfileById` returns correct profile and undefined for missing ID
    - Test error handling for missing file
    - _Requirements: 1.1_

- [x] 3. Implement FeatureEngineering service
  - [x] 3.1 Implement FeatureEngineering module
    - Create `src/service/FeatureEngineering.js` with `fit(profiles)`, `encode(profile)`, `encodeAll(profiles)`, and `getVectorLength()` functions
    - Implement one-hot encoding for entityType (2), riskTolerance (3), objectives (4 multi-hot)
    - Implement min-max normalization for netWorth, income, investmentHorizon with clamping to [0, 1]
    - Produce consistent 12-element FeatureVectors
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [ ]* 3.2 Write property tests for FeatureEngineering
    - **Property 3: One-hot encoding correctness** — Generate random valid ClientProfiles, encode, verify one-hot segments have exactly the right 1s
    - **Property 4: Min-max normalization bounds** — Generate random profiles within fitted range, verify normalized values in [0, 1]
    - **Property 5: Feature vector consistent length** — Generate pairs of profiles, verify encoded vectors have equal length
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4**

- [x] 4. Implement SimilarityEngine service
  - [x] 4.1 Implement SimilarityEngine module
    - Create `src/service/SimilarityEngine.js` with `cosineSimilarity(a, b)` and `findTopSimilar(queryVector, candidates, topK)` functions
    - Cosine similarity returns value in [-1, 1]; handle zero vectors gracefully
    - `findTopSimilar` returns exactly topK results sorted by score descending
    - All computation in-memory, no external dependencies
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [ ]* 4.2 Write property tests for SimilarityEngine
    - **Property 6: Cosine similarity mathematical properties** — Self-similarity ≈ 1, symmetry holds
    - **Property 7: Similarity results completeness** — findTopSimilar returns exactly topK results
    - **Property 8: Similarity results ordering** — Results sorted by score descending
    - **Validates: Requirements 3.1, 3.2, 3.3**

- [x] 5. Checkpoint — Core services
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement RecommendationEngine and Web Worker training
  - [x] 6.1 Implement training Web Worker
    - Create `src/worker/training-worker.js` that imports TensorFlow.js
    - Handle incoming `{ type: "train", featureVectors, labels, config }` messages
    - Build and train a sequential classification model (dense layers, softmax output)
    - Post `{ type: "progress", epoch, loss }` during training
    - Post `{ type: "complete", modelWeights }` on success
    - Post `{ type: "error", message }` on failure
    - _Requirements: 5.1, 5.3, 5.4_

  - [x] 6.2 Implement RecommendationEngine module
    - Create `src/service/RecommendationEngine.js` with `trainModel(featureVectors, labels, onProgress)`, `predict(featureVector)`, and `isModelReady()` functions
    - `trainModel` delegates to Web Worker, resolves on completion, rejects on error
    - `predict` returns ranked `{category, confidence}` array sorted by confidence descending
    - `isModelReady` returns false before training completes
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.3_

  - [ ]* 6.3 Write property test for RecommendationEngine predictions
    - **Property 9: Prediction output format and ordering** — After training, predict() returns valid category-confidence pairs sorted by confidence descending with scores in [0, 1]
    - **Validates: Requirements 4.1, 4.2**

- [x] 7. Implement AppView
  - [x] 7.1 Implement AppView module and styles
    - Create `src/view/AppView.js` with methods: `renderProfileSelector`, `renderProfileDetails`, `renderSimilarProfiles`, `renderRecommendations`, `renderTrainingStatus`, `renderSimulationForm`
    - Dispatch CustomEvents for user actions: `advisor:client-selected`, `advisor:simulate-profile`, `advisor:train-model`
    - Render only in response to events from Controller
    - Include AI-generated disclaimer on all recommendation displays
    - Create `styles/main.css` with clean, readable layout
    - _Requirements: 7.1, 7.2, 7.3, 8.1, 8.2, 8.3, 8.4, 6.3_

- [x] 8. Implement AppController and wire MVC
  - [x] 8.1 Implement AppController module
    - Create `src/controller/AppController.js` with `init()`, `handleClientSelected(event)`, `handleSimulatedProfile(event)`, and `trainModel()` methods
    - `init()`: load dataset via DataService, fit FeatureEngineering, set up event listeners, trigger training
    - `handleClientSelected`: encode profile → run similarity → run prediction → dispatch results
    - `handleSimulatedProfile`: validate input → encode → run same pipeline → dispatch results
    - Validate simulated profile inputs; dispatch `advisor:error` on invalid fields
    - Check `isModelReady()` before prediction; fall back to similarity-only if not trained
    - Dispatch events: `advisor:profile-loaded`, `advisor:results-ready`, `advisor:training-status`, `advisor:profiles-loaded`, `advisor:error`
    - _Requirements: 6.1, 6.2, 6.4, 7.4, 9.1_

  - [x] 8.2 Create app entry point
    - Create `src/app.js` that instantiates AppController and AppView, calls `controller.init()`
    - Wire `index.html` to load `src/app.js` as ES module
    - _Requirements: 6.1, 9.3_

  - [ ]* 8.3 Write property test for pipeline consistency
    - **Property 10: Pipeline consistency for simulated profiles** — Generate random valid simulated profiles, run through pipeline, assert result structure matches dataset profile results
    - **Validates: Requirements 7.4**

- [x] 9. Checkpoint — Full integration
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Final polish and documentation
  - [x] 10.1 Finalize README and inline documentation
    - Ensure `README.md` has complete setup instructions, project overview, architecture summary, and how to run
    - Add minimal, objective code comments where needed
    - Verify `package.json` scripts: `dev`, `test`, `validate-data`
    - _Requirements: 10.1, 10.3, 10.4_

- [ ] 11. Enrich synthetic dataset with new profile fields
  - [ ] 11.1 Update data/synthetic-dataset.json
    - Add to ALL 500 existing records: fullName, age, riskProfileScore, employmentStatus,
      financialKnowledgeLevel, investmentExperienceYears, hasEmergencyFund, monthlyExpenses,
      dependents, taxResidency, investmentGoalPriority, prefersSociallyResponsible
    - Follow consistency rules from Requirement 1.3
    - _Requirements: 1.2, 1.3_

  - [ ] 11.2 Update scripts/validate-data.js
    - Extend validation to check all new fields exist and have valid values
    - _Requirements: 1.2, 1.3_

- [ ] 12. Update FeatureEngineering to include new fields
  - [ ] 12.1 Update src/service/FeatureEngineering.js
    - Extend fit() and encode() to process all new fields
    - Update getVectorLength() to return 32
    - Add JSDoc comment block documenting the full vector layout
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

- [ ] 13. Redesign UI for advisor workflow
  - [ ] 13.1 Create src/view/FilterView.js
    - Implement filter bar with all 6 controls from Requirement 7.1
    - Dispatch advisor:filters-changed event on any filter change
    - Implement live text search (debounced 300ms)
    - All labels and placeholders in Portuguese
    - _Requirements: 7.1_

  - [ ] 13.2 Update src/view/AppView.js to orchestrate FilterView and ClientDetailView
    - Render results table responding to advisor:filter-results-ready event
    - Table columns: Nome, Tipo, Risco, Patrimônio, Horizonte, Categorias, Score (if model ready)
    - Clicking a row dispatches advisor:client-selected
    - _Requirements: 7.2_

  - [ ] 13.3 Create src/view/ClientDetailView.js
    - Render full profile details panel with all fields from Requirement 1.2
    - Render AI recommendations section (only when model is ready)
    - Render similar clients table (top 5)
    - Include disclaimer in Portuguese
    - _Requirements: 7.3, 7.7_

  - [ ] 13.4 Update index.html layout
    - Section A: Header + model status badge + "Treinar Modelo" button
    - Section B: Filter bar (FilterView) + results table
    - Section C: Client detail panel (ClientDetailView, hidden until row clicked)
    - Section D: Collapsible "Simular novo perfil" form with all new fields
    - _Requirements: 7.4, 7.5, 7.6_

  - [ ] 13.5 Update styles/main.css
    - Clean 2-column layout for desktop (filters+table | detail panel)
    - Mobile-friendly single column fallback
    - Color-coded risk badges: verde (conservative), amarelo (moderate), vermelho (aggressive)

- [ ] 14. Update AppController to handle new filter events
  - [ ] 14.1 Update src/controller/AppController.js
    - Add handler for advisor:filters-changed
    - Apply filters against loaded profiles in memory
    - Dispatch advisor:filter-results-ready with filtered results + their vectors
    - _Requirements: 7.1, 7.2_

- [ ] 15. Final checkpoint — enriched dataset + new UI + updated specs
  - Run npm run validate-data and confirm all 500 profiles pass validation
  - Open app, train model, apply filters, click a client, confirm detail panel and recommendations appear
  - Confirm all UI text is in Portuguese
  - Confirm all code comments, variables, and file names are in English

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- All code uses vanilla JavaScript with ES modules — no frameworks
- TensorFlow.js loaded via CDN, training runs in Web Worker
