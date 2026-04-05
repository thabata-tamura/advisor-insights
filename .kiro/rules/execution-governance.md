We are building the web application "advisor-ai" following the specification: advisor-ai-suitability-engine-demo.

---

SPEC REFERENCE (MANDATORY)

This implementation MUST strictly follow the specification:
advisor-ai-suitability-engine-dem

Do not redefine, contradict, or ignore any requirement from the spec.
If any instruction conflicts with the spec, follow the spec.

---

STEP EXECUTION RULE

You are executing ONLY the current step.

- Do NOT implement features from future steps
- Do NOT anticipate future architecture unless required
- Keep the solution minimal and focused on this step

---

CONSISTENCY REQUIREMENT

Ensure compatibility across all steps:

- Do not rename fields or structures defined earlier
- Maintain consistency with data contracts (JSON, events, models)
- Ensure outputs are usable in future ML and UI steps

---


## DATASET CONSISTENCY RULE

When modifying data/synthetic-dataset.json, ALL records must be updated. Partial updates (e.g., only the first 10 records) are NOT acceptable. Run `npm run validate-data` after any dataset change and confirm exit code 0.

## FEATURE VECTOR FREEZE

The FeatureVector layout is now frozen at 32 elements as documented in design.md. Any future change to the vector length MUST:
1. Update getVectorLength() in FeatureEngineering.js
2. Update the JSDoc layout comment in encode()
3. Update the table in design.md
4. Update Property 5 in requirements.md
5. Retrain the model (invalidate any cached weights)
