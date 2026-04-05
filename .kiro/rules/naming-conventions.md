name: NAMING-CONVENTIONS-RULE
description: All code must follow consistent and descriptive naming conventions to ensure clarity and maintainability.

---

## GENERAL RULES

- Use English for all code (variables, functions, files)
- Use descriptive, intention-revealing names
- Avoid abbreviations unless widely known (e.g., "id", "url")

---

## VARIABLES

- Use camelCase

Examples:
- clientProfile
- investmentCategory
- similarityScore

---

## FUNCTIONS

- Use verbs (action-oriented names)

Examples:
- getClientById
- calculateSimilarity
- encodeClient
- trainModel

---

## FILES

- Use kebab-case for file names

Examples:
- client-service.js
- ml-worker.js
- event-constants.js

---

## CLASSES (if used)

- Use PascalCase

Examples:
- ClientService
- RecommendationEngine

---

## CONSTANTS

- Use UPPER_SNAKE_CASE

Examples:
- CLIENT_SELECTED
- PRODUCT_FOCUSED
- TRAINING_STARTED

---

## EVENTS

- Use descriptive names in UPPER_SNAKE_CASE

Pattern:
DOMAIN_ACTION_STATE

Examples:
- CLIENT_SELECTED
- MODEL_TRAINING_STARTED
- MODEL_TRAINING_COMPLETED
- PRODUCT_FOCUSED

---

## DATA (JSON)

- Use snake_case OR camelCase (choose ONE and stay consistent)

Recommended for this project:
→ snake_case (closer to data/ML pipelines)

Examples:
- tipo
- patrimonio_estimado
- investimentos_historicos

---

## BOOLEAN VARIABLES

- Use prefixes:
  - is
  - has
  - should

Examples:
- isTraining
- hasData
- shouldUpdateUI

---

## AVOID

- Generic names:
  - data
  - temp
  - value
  - item

- Single-letter variables (except loops)

---

## DOMAIN LANGUAGE

Always prefer domain-specific naming:

Good:
- riskTolerance
- investmentHorizon
- clientType

Bad:
- x
- obj
- thing

---

## CONSISTENCY

- Same concept → same name everywhere
- Do NOT rename fields between steps

---

## PROHIBITED

- Mixing languages (Portuguese + English in code)
- Inconsistent casing
- Ambiguous naming


## DATA (JSON) — CONFIRMED CONVENTION

This project uses camelCase for all JSON fields (not snake_case). This overrides the earlier "Recommended: snake_case" note. All new fields must follow camelCase:

Examples:
- fullName ✓
- riskProfileScore ✓
- investmentGoalPriority ✓
- hasEmergencyFund ✓
- monthlyExpenses ✓

## UI TEXT LANGUAGE RULE

All user-facing text must be in Portuguese (Brazil):
- HTML labels, placeholders, button text, tooltips
- Status messages, error messages, disclaimers
- Table column headers

All code must be in English:
- Variable names, function names, file names
- Code comments
- Event names
- JSON field names
