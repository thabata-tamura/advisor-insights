# Design Document: Advisor AI Suitability Engine Demo

## Overview

Advisor Insights is a browser-only educational web application demonstrating AI-assisted investment advisory. It uses vanilla JavaScript (ES modules), TensorFlow.js, and an MVC architecture with event-driven communication. The system ingests a synthetic JSON dataset of client profiles, transforms them into feature vectors via one-hot encoding and min-max normalization, then provides two recommendation paths: similarity-based (cosine similarity) and ML-based (TensorFlow.js classification). Model training runs in a Web Worker to keep the UI responsive.

The application is purely client-side — no backend, no external APIs at runtime. All data, computation, and rendering happen in the browser.

### Key Design Decisions

- **Vanilla JS + ES Modules**: No frameworks. Keeps the demo lightweight and educational.
- **TensorFlow.js via CDN**: Avoids bundling complexity. Loaded as a script tag or importmap entry.
- **Web Worker for training**: Prevents UI blocking during potentially long training cycles.
- **CustomEvent-based communication**: Decouples MVC layers without introducing a pub/sub library.
- **Synthetic dataset as static JSON**: No generation at runtime — the dataset ships with the app.

## Architecture

The application follows a strict MVC pattern with event-driven communication between layers.

```mermaid
graph TD
    subgraph Browser
        subgraph View Layer
            V[AppView]
            FV[FilterView]
            CDV[ClientDetailView]
        end
        subgraph Controller Layer
            C[Controller Module]
        end
        subgraph Service Layer
            DS[DataService]
            FE[FeatureEngineering]
            SE[SimilarityEngine]
            RE[RecommendationEngine]
        end
        subgraph Background
            WW[Web Worker - TF.js Training]
        end
    end

    V -- "CustomEvent (user action)" --> C
    FV -- "CustomEvent (filters-changed)" --> C
    C -- "CustomEvent (UI update)" --> V
    C -- "CustomEvent (filter-results-ready)" --> FV
    C -- "CustomEvent (client detail)" --> CDV
    C -- "function call" --> DS
    C -- "function call" --> FE
    C -- "function call" --> SE
    C -- "function call" --> RE
    RE -- "postMessage" --> WW
    WW -- "postMessage (model weights)" --> RE
    DS -- "fetch" --> JSON[(synthetic-dataset.json)]
```

### Data Flow

```mermaid
sequenceDiagram
    participant User
    participant View
    participant Controller
    participant DataService
    participant FeatureEngineering
    participant SimilarityEngine
    participant RecommendationEngine
    participant WebWorker

    User->>View: Select client profile
    View->>Controller: dispatch "client-selected" event
    Controller->>DataService: getProfile(id)
    DataService-->>Controller: ClientProfile
    Controller->>FeatureEngineering: encode(profile)
    FeatureEngineering-->>Controller: FeatureVector
    Controller->>SimilarityEngine: findSimilar(vector, allVectors)
    SimilarityEngine-->>Controller: ranked similar profiles
    Controller->>RecommendationEngine: predict(vector)
    RecommendationEngine-->>Controller: ranked categories + scores
    Controller->>View: dispatch "results-ready" event
    View->>User: Render similar profiles + recommendations

    Note over User,WebWorker: Training Flow (on app init or user trigger)
    Controller->>RecommendationEngine: trainModel(dataset)
    RecommendationEngine->>WebWorker: postMessage(trainingData)
    WebWorker-->>RecommendationEngine: postMessage(modelWeights)
    RecommendationEngine-->>Controller: training complete
    Controller->>View: dispatch "training-complete" event
```

## Components and Interfaces

### Directory Structure

```
advisor-ai/
├── index.html
├── package.json
├── README.md
├── data/
│   └── synthetic-dataset.json
├── src/
│   ├── app.js              # Entry point, wires MVC
│   ├── controller/
│   │   └── AppController.js
│   ├── view/
│   │   ├── AppView.js          # orchestrates sub-views
│   │   ├── FilterView.js       # filter bar + results table
│   │   └── ClientDetailView.js # profile panel + AI recommendations
│   ├── service/
│   │   ├── DataService.js
│   │   ├── FeatureEngineering.js
│   │   ├── SimilarityEngine.js
│   │   └── RecommendationEngine.js
│   └── worker/
│       └── training-worker.js
└── styles/
    └── main.css
```

### Module Interfaces

#### DataService (`src/service/DataService.js`)

Responsible for loading and accessing the synthetic dataset.

```javascript
/**
 * @returns {Promise<ClientProfile[]>} All profiles from the dataset
 */
export async function loadDataset(): Promise<ClientProfile[]>

/**
 * @param {string} id
 * @returns {ClientProfile | undefined}
 */
export function getProfileById(id): ClientProfile | undefined

/**
 * @returns {ClientProfile[]} All loaded profiles
 */
export function getAllProfiles(): ClientProfile[]
```

#### FeatureEngineering (`src/service/FeatureEngineering.js`)

Transforms ClientProfiles into numerical FeatureVectors.

```javascript
/**
 * Compute encoding metadata (min/max values, category sets) from the full dataset.
 * Must be called once before encode().
 * @param {ClientProfile[]} profiles
 */
export function fit(profiles): void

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
 * @param {ClientProfile} profile
 * @returns {number[]} FeatureVector of length 32
 */
export function encode(profile): number[]

/**
 * Encode all profiles in the dataset.
 * @param {ClientProfile[]} profiles
 * @returns {number[][]} Array of FeatureVectors
 */
export function encodeAll(profiles): number[][]

/**
 * @returns {number} Length of the FeatureVector produced by encode()
 */
export function getVectorLength(): number
```

#### SimilarityEngine (`src/service/SimilarityEngine.js`)

Computes similarity between feature vectors.

```javascript
/**
 * @param {number[]} queryVector
 * @param {number[]} candidateVector
 * @returns {number} Cosine similarity score in [-1, 1]
 */
export function cosineSimilarity(queryVector, candidateVector): number

/**
 * @param {number[]} queryVector
 * @param {{id: string, vector: number[]}[]} candidates
 * @param {number} topK - Number of results to return
 * @returns {{id: string, score: number}[]} Top-K similar profiles, descending by score
 */
export function findTopSimilar(queryVector, candidates, topK): {id: string, score: number}[]
```

#### RecommendationEngine (`src/service/RecommendationEngine.js`)

Manages TensorFlow.js model lifecycle and prediction.

```javascript
/**
 * Train the classification model using the dataset.
 * Delegates to Web Worker for non-blocking training.
 * @param {number[][]} featureVectors
 * @param {number[][]} labels - One-hot encoded Investment_Categories
 * @param {function} onProgress - Callback for training progress updates
 * @returns {Promise<void>}
 */
export async function trainModel(featureVectors, labels, onProgress): Promise<void>

/**
 * Predict investment categories for a given feature vector.
 * @param {number[]} featureVector
 * @returns {{category: string, confidence: number}[]} Ranked predictions
 */
export function predict(featureVector): {category: string, confidence: number}[]

/**
 * @returns {boolean} Whether the model has been trained and is ready for inference
 */
export function isModelReady(): boolean
```

#### AppController (`src/controller/AppController.js`)

Orchestrates user interactions between View and Service layers.

```javascript
export class AppController {
  /**
   * Initialize controller, load dataset, fit feature engineering, set up event listeners.
   */
  async init(): Promise<void>

  /**
   * Handle client selection event. Runs similarity + ML recommendation pipeline.
   * @param {CustomEvent} event - Contains { detail: { profileId: string } }
   */
  handleClientSelected(event): void

  /**
   * Handle simulated profile submission.
   * @param {CustomEvent} event - Contains { detail: { profile: ClientProfile } }
   */
  handleSimulatedProfile(event): void

  /**
   * Handle filter changes from FilterView.
   * @param {CustomEvent} event - Contains { detail: { filters: FilterState } }
   */
  handleFiltersChanged(event): void

  /**
   * Trigger model training.
   */
  async trainModel(): Promise<void>
}
```

#### AppView (`src/view/AppView.js`)

Orchestrates sub-views and dispatches user action events.

```javascript
export class AppView {
  /**
   * Render training status/progress.
   * @param {{status: string, progress?: number, error?: string}} trainingState
   */
  renderTrainingStatus(trainingState): void
}
```

#### FilterView (`src/view/FilterView.js`)

Filter bar with all 6 controls and results table.

```javascript
export class FilterView {
  /**
   * Render the filter bar and results table.
   * Dispatches advisor:filters-changed on any filter change.
   */
  render(): void

  /**
   * Update the results table with filtered profiles.
   * @param {ClientProfile[]} profiles
   * @param {number[][]} vectors
   */
  updateResults(profiles, vectors): void
}
```

#### ClientDetailView (`src/view/ClientDetailView.js`)

Profile detail panel with AI recommendations.

```javascript
export class ClientDetailView {
  /**
   * Render full profile details and AI recommendations.
   * @param {ClientProfile} profile
   * @param {{category: string, confidence: number}[]} recommendations
   * @param {{profile: ClientProfile, score: number}[]} similarProfiles
   */
  render(profile, recommendations, similarProfiles): void
}
```

#### Web Worker (`src/worker/training-worker.js`)

Runs TensorFlow.js training off the main thread.

```javascript
// Message protocol:
// Main -> Worker: { type: "train", featureVectors: number[][], labels: number[][], config: TrainingConfig }
// Worker -> Main: { type: "progress", epoch: number, loss: number }
// Worker -> Main: { type: "complete", modelWeights: ArrayBuffer[] }
// Worker -> Main: { type: "error", message: string }
```

### Event Contracts

All inter-layer communication uses `CustomEvent` on `document`.

| Event Name | Direction | Detail Payload |
|---|---|---|
| `advisor:client-selected` | View → Controller | `{ profileId: string }` |
| `advisor:simulate-profile` | View → Controller | `{ profile: ClientProfile }` |
| `advisor:train-model` | View → Controller | `{}` |
| `advisor:filters-changed` | View → Controller | `{ filters: FilterState }` |
| `advisor:profile-loaded` | Controller → View | `{ profile: ClientProfile }` |
| `advisor:results-ready` | Controller → View | `{ similarProfiles: [...], recommendations: [...] }` |
| `advisor:filter-results-ready` | Controller → View | `{ profiles: ClientProfile[], vectors: number[][] }` |
| `advisor:training-status` | Controller → View | `{ status: string, progress?: number, error?: string }` |
| `advisor:profiles-loaded` | Controller → View | `{ profiles: ClientProfile[] }` |
| `advisor:error` | Controller → View | `{ message: string }` |

#### FilterState

```json
{
  "searchQuery": "",
  "riskTolerance": [],
  "investmentCategories": [],
  "minHorizon": 1,
  "entityType": "all",
  "objective": "all"
}
```

## Data Models

### ClientProfile

```json
{
  "id": "client-018",
  "fullName": "Rodrigo Henrique Santana",
  "age": 34,
  "entityType": "PF",
  "riskTolerance": "aggressive",
  "riskProfileScore": 8,
  "netWorth": 9521217.93,
  "income": 541311.81,
  "monthlyExpenses": 12000,
  "investmentHorizon": 16,
  "investmentGoalPriority": "long-term",
  "objectives": ["growth", "income", "preservation"],
  "investmentCategories": ["multimarket-funds"],
  "employmentStatus": "self-employed",
  "financialKnowledgeLevel": "intermediate",
  "investmentExperienceYears": 7,
  "hasEmergencyFund": true,
  "dependents": 1,
  "taxResidency": "brazil",
  "prefersSociallyResponsible": false
}
```

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier |
| `fullName` | `string` | Brazilian first + last name |
| `age` | `number` | Integer, PF: 22–75, PJ: 25–65 |
| `entityType` | `"PF" \| "PJ"` | Individual or corporate |
| `riskTolerance` | `"conservative" \| "moderate" \| "aggressive"` | Risk appetite |
| `riskProfileScore` | `number` | 1–10, consistent with riskTolerance |
| `netWorth` | `number` | Total net worth in BRL (positive) |
| `income` | `number` | Annual income in BRL (positive) |
| `monthlyExpenses` | `number` | Monthly expenses in BRL (positive) |
| `investmentHorizon` | `number` | Years (1–30) |
| `investmentGoalPriority` | `"short-term" \| "medium-term" \| "long-term"` | Derived from investmentHorizon |
| `objectives` | `string[]` | Subset of: `["growth", "income", "preservation", "liquidity"]` |
| `investmentCategories` | `string[]` | Historical categories: `["fixed-income", "multimarket-funds", "equities", "private-credit", "real-estate", "treasury"]` |
| `employmentStatus` | `"employed" \| "self-employed" \| "business-owner" \| "retired" \| "unemployed"` | Employment status |
| `financialKnowledgeLevel` | `"basic" \| "intermediate" \| "advanced"` | Self-reported knowledge level |
| `investmentExperienceYears` | `number` | 0–30 years of investment experience |
| `hasEmergencyFund` | `boolean` | Whether client has emergency fund |
| `dependents` | `number` | 0–6 dependents |
| `taxResidency` | `"brazil" \| "abroad"` | Tax residency |
| `prefersSociallyResponsible` | `boolean` | ESG preference |

### FeatureVector Layout

The FeatureVector is a flat `number[]` produced by `FeatureEngineering.encode()`. The layout is deterministic:

| Segment | Fields | Encoding | Length |
|---|---|---|---|
| Entity type | `entityType` | One-hot: [PF, PJ] | 2 |
| Risk tolerance | `riskTolerance` | One-hot: [conservative, moderate, aggressive] | 3 |
| Objectives | `objectives` | Multi-hot: [growth, income, preservation, liquidity] | 4 |
| Employment status | `employmentStatus` | One-hot: [employed, self-employed, business-owner, retired, unemployed] | 5 |
| Financial knowledge | `financialKnowledgeLevel` | One-hot: [basic, intermediate, advanced] | 3 |
| Tax residency | `taxResidency` | One-hot: [brazil, abroad] | 2 |
| Investment goal priority | `investmentGoalPriority` | One-hot: [short-term, medium-term, long-term] | 3 |
| Net worth | `netWorth` | Min-max normalized [0, 1] | 1 |
| Income | `income` | Min-max normalized [0, 1] | 1 |
| Monthly expenses | `monthlyExpenses` | Min-max normalized [0, 1] | 1 |
| Investment horizon | `investmentHorizon` | Min-max normalized [0, 1] | 1 |
| Risk profile score | `riskProfileScore` | Min-max normalized [0, 1] | 1 |
| Experience years | `investmentExperienceYears` | Min-max normalized [0, 1] | 1 |
| Age | `age` | Min-max normalized [0, 1] | 1 |
| Dependents | `dependents` | Min-max normalized [0, 1] | 1 |
| Emergency fund | `hasEmergencyFund` | Boolean as 0/1 | 1 |
| ESG preference | `prefersSociallyResponsible` | Boolean as 0/1 | 1 |
| **Total** | | | **32** |

### InvestmentCategory Labels

For ML classification, investment categories are one-hot encoded:

| Index | Category |
|---|---|
| 0 | fixed-income |
| 1 | multimarket-funds |
| 2 | equities |
| 3 | private-credit |
| 4 | real-estate |
| 5 | treasury |

### TrainingConfig

```json
{
  "epochs": 50,
  "batchSize": 32,
  "learningRate": 0.01,
  "validationSplit": 0.2
}
```

### SimilarityResult

```json
{
  "id": "client-042",
  "score": 0.95
}
```

### RecommendationResult

```json
{
  "category": "multimarket-funds",
  "confidence": 0.82
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Dataset size invariant

*For any* valid synthetic dataset file loaded by DataService, the number of ClientProfiles it contains should be between 200 and 1000 inclusive.

**Validates: Requirements 1.1**

### Property 2: Dataset profile completeness and value ranges

*For any* ClientProfile in the synthetic dataset, it should contain all required fields as defined in Requirement 1.2 (including the new fields: fullName, age, riskProfileScore, employmentStatus, financialKnowledgeLevel, investmentExperienceYears, hasEmergencyFund, monthlyExpenses, dependents, taxResidency, investmentGoalPriority, prefersSociallyResponsible), and all values should fall within their specified valid ranges.

**Validates: Requirements 1.2, 1.3**

### Property 3: One-hot encoding correctness

*For any* ClientProfile, after encoding, each one-hot segment (entityType, riskTolerance, employmentStatus, financialKnowledgeLevel, taxResidency, investmentGoalPriority) should contain exactly one 1 and the rest 0s. The multi-hot objectives segment should contain 1s only at positions corresponding to the profile's objectives.

**Validates: Requirements 2.1, 2.2**

### Property 4: Min-max normalization bounds

*For any* ClientProfile, after normalization, all 8 numerical fields (netWorth, income, monthlyExpenses, investmentHorizon, riskProfileScore, investmentExperienceYears, age, dependents) should produce values in [0, 1].

**Validates: Requirements 2.3**

### Property 5: Feature vector consistent length

*For any* two ClientProfiles encoded by the same fitted FeatureEngineering instance, their resulting FeatureVectors should both have exactly 32 elements.

**Validates: Requirements 2.5, 2.6, 2.7**

### Property 6: Cosine similarity mathematical properties

*For any* non-zero FeatureVector, the cosine similarity of the vector with itself should be 1 (within floating-point tolerance). *For any* two non-zero FeatureVectors A and B, cosineSimilarity(A, B) should equal cosineSimilarity(B, A) (symmetry).

**Validates: Requirements 3.2**

### Property 7: Similarity results completeness

*For any* query FeatureVector and a set of N candidate vectors with topK ≤ N, findTopSimilar should return exactly topK results, each with a valid id and a numeric score.

**Validates: Requirements 3.1**

### Property 8: Similarity results ordering

*For any* result list returned by findTopSimilar, the similarity scores should be in non-increasing (descending) order.

**Validates: Requirements 3.3**

### Property 9: Prediction output format and ordering

*For any* FeatureVector passed to a trained RecommendationEngine, predict() should return a non-empty list of `{category, confidence}` objects where each confidence is in [0, 1], categories are valid InvestmentCategory values, and the list is sorted by confidence in descending order.

**Validates: Requirements 4.1, 4.2**

### Property 10: Pipeline consistency for simulated profiles

*For any* valid simulated ClientProfile (with all required fields and values within realistic ranges), the recommendation pipeline should produce the same result structure (similarProfiles array and recommendations array) as it does for dataset profiles.

**Validates: Requirements 7.4**

## Error Handling

### Training Errors

- If the Web Worker encounters an error during TensorFlow.js training (e.g., invalid data shape, out-of-memory), it posts a `{ type: "error", message: string }` message back to the main thread.
- The RecommendationEngine catches this and rejects the training promise with the error message.
- The Controller dispatches an `advisor:training-status` event with `{ status: "error", error: message }`.
- The View renders the error message in the training status area.

### Dataset Loading Errors

- If `fetch()` for the synthetic dataset fails (network error, missing file), DataService throws an error.
- The Controller catches this during `init()` and dispatches an `advisor:error` event with a descriptive message.
- The View renders a user-facing error message.

### Invalid Profile Input

- If a simulated profile is submitted with missing or invalid fields, the Controller validates the input before passing it to the pipeline.
- Validation failures dispatch an `advisor:error` event with details about which fields are invalid.

### Prediction Before Training

- If `predict()` is called before the model is trained, `isModelReady()` returns `false`.
- The Controller checks this before calling predict and falls back to similarity-only results, dispatching an `advisor:training-status` event indicating the model is not yet trained.

### Feature Engineering Edge Cases

- If a profile has numerical values outside the fitted min/max range, normalization may produce values outside [0, 1]. The `encode()` function clamps values to [0, 1] after normalization.
- If a profile has an unknown categorical value, encoding throws an error caught by the Controller.

## Testing Strategy

### Unit Tests

Unit tests verify specific examples, edge cases, and error conditions. Use a lightweight test runner compatible with ES modules (e.g., Vitest).

Focus areas:
- **DataService**: Loading dataset, retrieving profiles by ID, handling missing file.
- **FeatureEngineering**: Encoding a known profile produces expected vector values. Edge cases: profile at min/max boundaries, unknown categorical values.
- **SimilarityEngine**: Cosine similarity of known vectors produces expected numeric result. Edge case: zero vector handling.
- **RecommendationEngine**: Prediction output structure after training on a small dataset. Error case: predict before training.
- **View**: Disclaimer text is present in rendered recommendations (Requirement 8.3). Profile selector contains all profiles (Requirement 7.1).
- **Web Worker protocol**: Worker sends correct message types for progress, complete, and error scenarios.

### Property-Based Tests

Property-based tests verify universal properties across randomly generated inputs. Use **fast-check** as the property-based testing library.

Configuration:
- Minimum 100 iterations per property test.
- Each test is tagged with a comment referencing the design property.
- Tag format: `Feature: advisor-ai-suitability-engine-demo, Property {number}: {property_text}`

Property test plan:

1. **Feature: advisor-ai-suitability-engine-demo, Property 1: Dataset size invariant** — Load dataset, assert length is between 200 and 1000.
2. **Feature: advisor-ai-suitability-engine-demo, Property 2: Dataset profile completeness and value ranges** — For each profile in the dataset, assert all required fields exist and numerical values are within realistic ranges.
3. **Feature: advisor-ai-suitability-engine-demo, Property 3: One-hot encoding correctness** — Generate random ClientProfiles with valid categorical values, encode them, and verify the one-hot segments have exactly the right number of 1s in the right positions.
4. **Feature: advisor-ai-suitability-engine-demo, Property 4: Min-max normalization bounds** — Generate random ClientProfiles with numerical values within the fitted range, encode them, and verify all normalized values are in [0, 1].
5. **Feature: advisor-ai-suitability-engine-demo, Property 5: Feature vector consistent length** — Generate pairs of random ClientProfiles, encode both, and assert their vector lengths are equal.
6. **Feature: advisor-ai-suitability-engine-demo, Property 6: Cosine similarity mathematical properties** — Generate random non-zero vectors, assert self-similarity ≈ 1 and symmetry holds.
7. **Feature: advisor-ai-suitability-engine-demo, Property 7: Similarity results completeness** — Generate a random query vector and N candidate vectors with random topK ≤ N, assert findTopSimilar returns exactly topK results.
8. **Feature: advisor-ai-suitability-engine-demo, Property 8: Similarity results ordering** — Generate random inputs for findTopSimilar, assert results are sorted by score descending.
9. **Feature: advisor-ai-suitability-engine-demo, Property 9: Prediction output format and ordering** — After training on synthetic data, generate random valid feature vectors, assert predict() returns valid category-confidence pairs sorted by confidence descending with scores in [0, 1].
10. **Feature: advisor-ai-suitability-engine-demo, Property 10: Pipeline consistency for simulated profiles** — Generate random valid simulated profiles, run through the pipeline, assert the result structure matches dataset profile results.
