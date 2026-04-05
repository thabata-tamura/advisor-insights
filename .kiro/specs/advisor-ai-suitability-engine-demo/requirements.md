# Requirements Document

## Introduction

Advisor Insights is an educational web application that demonstrates how AI can assist investment advisors in identifying similar client profiles and suggesting suitable investment categories. The application runs entirely in the browser using vanilla JavaScript (ES modules) and TensorFlow.js. The system provides advisory suggestions only — it does not replace the human advisor.

## Glossary

- **Advisor_Insights**: The browser-based educational web application that provides AI-assisted investment suggestions to advisors.
- **Client_Profile**: A structured representation of a client's financial attributes including risk tolerance, net worth, income, investment horizon, objectives, and entity type (PF/PJ).
- **Feature_Vector**: A numerical array representing a Client_Profile after one-hot encoding of categorical variables and normalization of numerical variables.
- **Similarity_Engine**: The module responsible for computing similarity between Feature_Vectors using cosine similarity or Euclidean distance.
- **Recommendation_Engine**: The module responsible for suggesting ranked investment categories for a given Client_Profile, using either similarity-based or ML-based approaches.
- **Investment_Category**: A classification of investment products (e.g., fixed income, multimarket funds, equities, private credit).
- **Synthetic_Dataset**: A local JSON file containing 200–1000 mock Client_Profiles with associated historical investment outcomes.
- **Web_Worker**: A browser Web Worker thread used to run TensorFlow.js model training without blocking the main UI thread.
- **View**: The UI layer responsible for rendering client data, similar profiles, and recommendations.
- **Controller**: The layer that handles user interactions and coordinates between View and Service layers.
- **Service**: The layer containing data access and ML logic, including the Similarity_Engine and Recommendation_Engine.
- **PF**: Pessoa Física (individual client).
- **PJ**: Pessoa Jurídica (corporate client).
- **Full_Name**: The client's complete Brazilian name (first + last name), used for identification in the advisor's interface.
- **Risk_Profile_Score**: A numeric score from 1 to 10 representing the client's risk appetite, consistent with riskTolerance.
- **Financial_Knowledge_Level**: The client's self-reported level of investment knowledge: basic, intermediate, or advanced.
- **Investment_Goal_Priority**: The investment time horizon that matters most to the client right now: short-term, medium-term, or long-term.
- **Advisor_Filter**: A set of UI controls that allow the advisor to filter clients by risk tolerance, investment category, entity type, objective, and investment horizon.

## Requirements

### Requirement 1: Synthetic Dataset Generation and Structure

**User Story:** As a developer, I want a well-structured local JSON dataset of enriched synthetic client profiles, so that the AI model has enough signal to produce meaningful suitability recommendations.

#### Acceptance Criteria

1. THE Synthetic_Dataset SHALL contain between 200 and 1000 Client_Profiles stored as a local JSON file.
2. THE Synthetic_Dataset SHALL include for each Client_Profile ALL of the following fields:
   - `id` (string, unique)
   - `fullName` (string, Brazilian first + last name)
   - `age` (number, integer, PF: 22–75, PJ: 25–65)
   - `entityType` ("PF" | "PJ")
   - `riskTolerance` ("conservative" | "moderate" | "aggressive")
   - `riskProfileScore` (number, 1–10, consistent with riskTolerance)
   - `netWorth` (number, positive, BRL)
   - `income` (number, positive, annual BRL)
   - `monthlyExpenses` (number, positive, BRL)
   - `investmentHorizon` (number, 1–30 years)
   - `investmentGoalPriority` ("short-term" | "medium-term" | "long-term", derived from investmentHorizon)
   - `objectives` (string[], subset of: growth, income, preservation, liquidity)
   - `investmentCategories` (string[], historically associated categories)
   - `employmentStatus` ("employed" | "self-employed" | "business-owner" | "retired" | "unemployed")
   - `financialKnowledgeLevel` ("basic" | "intermediate" | "advanced")
   - `investmentExperienceYears` (number, 0–30)
   - `hasEmergencyFund` (boolean)
   - `dependents` (number, 0–6)
   - `taxResidency` ("brazil" | "abroad")
   - `prefersSociallyResponsible` (boolean)
3. THE Synthetic_Dataset SHALL use realistic and internally consistent values following these rules:
   - `riskTolerance: "conservative"` → `riskProfileScore` between 1 and 3
   - `riskTolerance: "moderate"` → `riskProfileScore` between 4 and 6
   - `riskTolerance: "aggressive"` → `riskProfileScore` between 7 and 10
   - `investmentHorizon` 1–3 → `investmentGoalPriority: "short-term"`
   - `investmentHorizon` 4–10 → `investmentGoalPriority: "medium-term"`
   - `investmentHorizon` > 10 → `investmentGoalPriority: "long-term"`
   - PJ clients → approximately 60% `employmentStatus: "business-owner"`
   - `age` > 55 → approximately 30% `employmentStatus: "retired"`
   - `netWorth` < 500000 → majority `hasEmergencyFund: false`
4. THE Synthetic_Dataset SHALL include both PF and PJ entity types distributed across the dataset.
5. THE Synthetic_Dataset SHALL include all 6 investment categories across profiles.

### Requirement 2: Feature Engineering Pipeline

**User Story:** As a developer, I want client profiles transformed into richer numerical vectors using all available profile fields, so that similarity computations and ML models produce more accurate results.

#### Acceptance Criteria

1. WHEN a Client_Profile is loaded, THE Service SHALL apply one-hot encoding to: `entityType` (2), `riskTolerance` (3), `employmentStatus` (5), `financialKnowledgeLevel` (3), `taxResidency` (2), `investmentGoalPriority` (3).
2. WHEN a Client_Profile is loaded, THE Service SHALL apply multi-hot encoding to: `objectives` (4).
3. WHEN a Client_Profile is loaded, THE Service SHALL apply min-max normalization (clamped to [0,1]) to: `netWorth`, `income`, `monthlyExpenses`, `investmentHorizon`, `riskProfileScore`, `investmentExperienceYears`, `age`, `dependents`.
4. WHEN a Client_Profile is loaded, THE Service SHALL encode boolean fields as 0 or 1: `hasEmergencyFund`, `prefersSociallyResponsible`.
5. WHEN encoding is complete, THE Service SHALL produce a single flat FeatureVector representing the Client_Profile.
6. THE Service SHALL produce FeatureVectors of consistent length across all Client_Profiles.
7. THE FeatureVector total length SHALL be 30 elements (sum of all encoded segments above).

### Requirement 3: Similarity-Based Recommendation

**User Story:** As an investment advisor, I want to find clients with similar financial profiles, so that I can review what investment categories worked for comparable clients.

#### Acceptance Criteria

1. WHEN a Client_Profile is selected, THE Similarity_Engine SHALL compute similarity scores between the selected profile's Feature_Vector and all other Feature_Vectors in the Synthetic_Dataset.
2. THE Similarity_Engine SHALL use cosine similarity or Euclidean distance as the similarity metric.
3. WHEN similarity scores are computed, THE Similarity_Engine SHALL return the top similar Client_Profiles ranked by similarity score.
4. THE Similarity_Engine SHALL operate entirely in-memory without external vector databases.

### Requirement 4: ML-Based Recommendation

**User Story:** As an investment advisor, I want AI-generated investment category suggestions, so that I can consider data-driven recommendations alongside my own judgment.

#### Acceptance Criteria

1. THE Recommendation_Engine SHALL use a TensorFlow.js classification model to predict suitable Investment_Categories for a given Client_Profile.
2. WHEN a Client_Profile is selected, THE Recommendation_Engine SHALL output a ranked list of Investment_Categories with confidence scores.
3. THE Recommendation_Engine SHALL train the TensorFlow.js model using the Synthetic_Dataset as training data.
4. THE Recommendation_Engine SHALL load TensorFlow.js via CDN or a lightweight bundle without server-side dependencies.

### Requirement 5: Web Worker Training

**User Story:** As a user, I want model training to run in the background, so that the UI remains responsive during training.

#### Acceptance Criteria

1. WHEN model training is initiated, THE Advisor_Insights SHALL execute TensorFlow.js training inside a Web_Worker.
2. WHILE the Web_Worker is training the model, THE View SHALL remain responsive to user interactions.
3. WHEN the Web_Worker completes training, THE Web_Worker SHALL send the trained model data back to the main thread.
4. IF the Web_Worker encounters a training error, THEN THE Advisor_Insights SHALL display a descriptive error message in the View.

### Requirement 6: MVC Architecture and Event-Driven Communication

**User Story:** As a developer, I want the application organized in MVC with event-driven communication, so that the codebase is maintainable and layers are decoupled.

#### Acceptance Criteria

1. THE Advisor_Insights SHALL separate code into View, Controller, and Service layers using ES Modules.
2. THE Controller SHALL communicate with the View and Service layers using CustomEvent dispatching.
3. THE View SHALL render UI updates only in response to events received from the Controller.
4. THE Service SHALL expose data and ML operations as functions callable by the Controller.

### Requirement 7: Advisor Workflow UI

**User Story:** As an investment advisor, I want a clear, filter-first interface that lets me find clients by profile criteria and then see AI recommendations for each one, so that I can identify the right clients for a given investment product.

#### Acceptance Criteria

1. THE View SHALL display a persistent filter bar at the top with the following controls:
   - Text search by client name or ID (live filter, Portuguese placeholder: "Buscar cliente por nome ou ID")
   - Multi-select or radio for risk tolerance: Conservador / Moderado / Agressivo / Todos
   - Multi-select dropdown for investment category: Renda Fixa / Tesouro / Crédito Privado / Ações / Fundos Multimercado / Fundos Imobiliários
   - Range or number input for minimum investment horizon (1–30 anos)
   - Toggle for entity type: PF / PJ / Todos
   - Dropdown for primary objective: Crescimento / Renda / Preservação / Liquidez / Todos
2. WHEN filters are applied, THE View SHALL display a results table showing matching clients with columns: Nome, Tipo, Risco, Patrimônio, Horizonte, Categorias, Score de Similaridade (when model is ready).
3. WHEN a client row is clicked, THE View SHALL display a detail panel showing the full client profile and, if the model is trained, the AI recommendations for that client.
4. THE View SHALL display the model training status as a prominent badge: not trained (red), training with percentage (yellow), ready (green).
5. THE View SHALL provide a "Treinar Modelo" button with a plain-language explanation: "Clique para que a IA aprenda os padrões dos seus clientes."
6. THE View SHALL provide a collapsible "Simular novo perfil" section including all new profile fields from Requirement 1.2.
7. WHEN recommendations are displayed in the detail panel, THE View SHALL include a disclaimer: "Sugestões geradas por IA. Não substituem a análise do assessor."

### Requirement 8: Results Display

**User Story:** As an investment advisor, I want to see similar clients and recommended investment categories clearly displayed, so that I can make informed decisions.

#### Acceptance Criteria

1. WHEN recommendations are generated, THE View SHALL display a list of similar Client_Profiles with their similarity scores.
2. WHEN recommendations are generated, THE View SHALL display ranked Investment_Categories with confidence scores.
3. THE View SHALL clearly label all recommendations as AI-generated suggestions that do not replace advisor judgment.
4. THE View SHALL use Bootstrap or basic CSS for a clean, readable layout.

### Requirement 9: Browser-Only Execution

**User Story:** As a developer, I want the application to run entirely in the browser, so that no backend server or external services are required at runtime.

#### Acceptance Criteria

1. THE Advisor_Insights SHALL execute all computation (feature engineering, similarity, ML inference) in the browser.
2. THE Advisor_Insights SHALL load all dependencies (TensorFlow.js, dataset) from local files or CDN without a custom backend.
3. THE Advisor_Insights SHALL use pure JavaScript with ES Modules and no frontend frameworks (React, Vue, Angular).
4. THE Advisor_Insights SHALL be launchable via `npm install` followed by `npm run dev`, or by opening `index.html` directly in a browser.

### Requirement 10: Project Documentation and Structure

**User Story:** As a developer, I want clear documentation and project structure, so that the project is easy to understand and run.

#### Acceptance Criteria

1. THE Advisor_Insights SHALL include a README file with setup instructions, project overview, and how to run the application.
2. THE Advisor_Insights SHALL organize files following the MVC pattern with clear directory separation for View, Controller, and Service modules.
3. THE Advisor_Insights SHALL use English for all code, variable names, and comments.
4. THE Advisor_Insights SHALL keep code comments minimal and objective.

## Correctness Properties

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

*For any* two ClientProfiles encoded by the same fitted FeatureEngineering instance, their resulting FeatureVectors should both have exactly 30 elements.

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
