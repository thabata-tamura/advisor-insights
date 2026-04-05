name: CODE-QUALITY-RULE
description: All code must follow clean code principles and SOLID guidelines to ensure readability, maintainability, and scalability.

---

## GENERAL PRINCIPLES

- Code must be readable and self-explanatory
- Prefer clarity over cleverness
- Avoid unnecessary abstractions
- Keep functions small and focused

---

## SOLID PRINCIPLES

### Single Responsibility Principle (SRP)
- Each module/function should have one reason to change

---

### Open/Closed Principle (OCP)
- Code should be open for extension, closed for modification
- Use strategies or composition when adding new behavior

---

### Liskov Substitution Principle (LSP)
- Avoid breaking expectations when replacing components

---

### Interface Segregation Principle (ISP)
- Avoid large, generic interfaces
- Prefer small, focused contracts

---

### Dependency Inversion Principle (DIP)
- Depend on abstractions, not concrete implementations
- Especially important for:
  - ML services
  - Data providers

---

## FUNCTION DESIGN

- Max ~20–30 lines per function
- Prefer pure functions when possible
- Avoid side effects unless explicit

---

## NAMING (HIGH LEVEL)

- Names must clearly express intent
- Avoid abbreviations unless obvious
- Use domain language (e.g., "clientProfile", not "cp")

---

## ERROR HANDLING

- Fail fast on invalid inputs
- Validate data at boundaries
- Avoid silent failures

---

## COMMENTS

- Comments should explain WHY, not WHAT

---

## DUPLICATION

- Avoid duplicated logic
- Extract reusable functions/services

---

## COMPLEXITY

- Avoid deeply nested logic (>3 levels)
- Prefer early returns

---

## TESTABILITY

- Business logic must be testable in isolation
- Avoid hard dependencies on DOM or external APIs

---

## PROHIBITED

- God functions
- Hidden side effects
- Magic numbers (without explanation)
- Hardcoded values that should be configurable