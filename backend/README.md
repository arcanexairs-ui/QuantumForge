# QuantumForge backend

FastAPI service and deterministic synthetic research data.

- `GET /api/health`: service status.
- `GET /api/assets`: annualized synthetic return and volatility estimates.
- `GET /api/prices`: deterministic sample price paths.
- `POST /api/qubo`: binary QUBO coefficients for a cardinality constraint.
- `POST /api/optimize`: exact classical enumeration baseline.

The current exact solver is intentionally limited to small asset universes. Quantum dependencies are optional and are not silently substituted for the exact baseline.
