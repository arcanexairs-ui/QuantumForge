# QuantumForge backend

FastAPI service for local synthetic portfolio-optimization research.

## Read endpoints

- `GET /api/health` — service status and data mode.
- `GET /api/assets` — default deterministic synthetic annualized return/volatility estimates.
- `GET /api/prices` — deterministic sample price trajectories.
- `GET /api/datasets` — saved local dataset metadata.
- `GET /api/experiments` — saved experiment records.

## Optimization endpoints

- `POST /api/qubo` — QUBO coefficient expansion; accepts optional `dataset_id`.
- `POST /api/optimize` — exact feasible-subset enumeration; accepts optional `dataset_id`.
- `POST /api/qaoa` — depth-one NumPy statevector and seeded shot sampling; accepts optional `dataset_id`.
- `POST /api/benchmark` — repeated exact-vs-QAOA diagnostics; accepts optional `dataset_id`.
- `POST /api/qaoa/research` — p=1–3 QAOA experiments with X/XY mixers; accepts optional `dataset_id`.
- `POST /api/algorithms/compare` — simulated annealing and multi-start local-search comparisons; accepts optional `dataset_id`.

## Analytics and scenario endpoints

- `POST /api/risk` — covariance, correlation and risk contribution diagnostics; accepts optional `dataset_id`.
- `POST /api/backtest` — synthetic equal-weight portfolio simulation; accepts optional `dataset_id`.
- `POST /api/datasets/generate` — create and persist a synthetic dataset.
- `POST /api/datasets/evaluate` — exact optimization directly on a saved dataset.
- `POST /api/stress-test` — repeated synthetic scenario validation.
- `POST /api/experiments` — persist a named experiment with configuration and result.

## Data and constraints

The default asset feed is synthetic. Data Foundry datasets are saved in `quantumforge.sqlite3` at the repository root. Dataset-aware solver routes derive annualized sample means and covariance from the selected dataset's return matrix. The statevector QAOA path is bounded to 2–8 assets; the exact classical solver is intended for small instances. No route connects to a brokerage, executes trades, or claims quantum hardware execution.

Run checks with `pytest` and `ruff check . --select F`.


Completed benchmark, backtest, and algorithm-comparison runs are automatically written to the local Experiment Registry with their configuration and selected Data Foundry dataset ID. Registry records can be searched and filtered in the frontend; all persistence remains local in SQLite.
