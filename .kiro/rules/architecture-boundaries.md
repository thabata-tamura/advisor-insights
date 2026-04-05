ARCHITECTURE-BOUNDARIES-RULE
The system must follow a clear separation of concerns using MVC + event-driven architecture.

---

## LAYER RESPONSIBILITIES

### View
- Responsible ONLY for UI rendering and user interaction
- Must NOT contain business logic
- Must NOT directly manipulate data sources or ML logic
- Communicates via events

---

### Controller
- Orchestrates user interactions
- Translates UI actions into domain actions
- Dispatches and listens to events
- Must NOT contain heavy business logic

---

### Service
- Contains business logic and domain rules
- Responsible for:
  - Data processing
  - Feature engineering
  - ML interaction (TensorFlow, workers)
- Must be UI-agnostic

---

## EVENT-DRIVEN COMMUNICATION

- All cross-layer communication must happen via events (`CustomEvent`)
- No direct coupling between View ↔ Service

### Rules:
- Events must be declared as constants
- Event payloads must follow a consistent structure
- Avoid implicit side effects

---

## DEPENDENCY DIRECTION

Allowed:

View → Controller  
Controller → Service  

NOT allowed:

Service → View  
Service → Controller  
View → Service (direct calls)

---

## WORKERS (ML / HEAVY TASKS)

- All heavy computation MUST run outside the main thread
- Use Web Workers for:
  - Model training
  - Vector processing
- Communication must use message passing (postMessage)

---

## STATE MANAGEMENT

- Avoid global mutable state
- State should flow through:
  - events
  - controlled service outputs

---

## EXTENSIBILITY

- Architecture must allow:
  - swapping recommendation strategies
  - adding ML models without breaking UI
- Prefer composition over inheritance

---

## PROHIBITED

- Business logic inside View
- Direct DOM manipulation inside Service
- Tight coupling between layers
- Hidden dependencies

---


- Filtering logic inside View (filtering must happen in Controller, View only dispatches filter state)
- Hard-coded client data inside View or Controller (always load from DataService)
- Displaying raw field names from JSON in the UI (always translate to Portuguese labels)
