# QuantumForge

**A local-first research workbench for classical and quantum-inspired portfolio optimization.**

QuantumForge is an educational research prototype for constructing small constrained portfolios, translating the objective into a QUBO, and comparing exact classical enumeration with a local QAOA statevector simulation.

> **Research disclaimer:** QuantumForge is a simulator and educational research tool. It does not provide investment advice, execute trades, or establish quantum advantage. Results are sensitive to assumptions, data quality, solver settings, and simulation limits.

## Current milestone

The current milestone supports reproducible small-universe experiments (up to 8 assets for the local statevector QAOA path):

1. Load a deterministic sample price series.
2. Estimate simple daily returns, expected returns, and covariance.
3. Formulate a long-only, cardinality-constrained binary portfolio objective.
4. Solve it exactly by exhaustive enumeration for a small asset universe.
5. Inspect the QUBO coefficients and exact classical solution in the dashboard.
6. Run a depth-one QAOA ansatz using a local NumPy statevector simulator, finite gamma/beta grid search, and reproducible shot sampling.
7. Compare sampled feasible solutions and measurement probabilities with the exact classical reference.

The current QAOA implementation is a noiseless statevector simulation of a mathematical circuit ansatz; it does not use Qiskit, Aer, or quantum hardware. It is limited to 2–8 assets and depth p=1. Parameter selection uses a finite grid, not a gradient-based optimizer. The exact classical solver remains the reference optimum for small instances. A simulator result is not evidence of a quantum speedup.

## Architecture

- `frontend/`: React + TypeScript + Vite research dashboard.
- `backend/`: FastAPI service, deterministic sample data, portfolio math, QUBO construction, exact classical solver, and NumPy QAOA statevector simulator.
- `docs/`: architecture and experiment methodology.

## Local development

### Backend

Python 3.11 or newer is recommended.

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\\Scripts\\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -e ".[dev]"
uvicorn quantumforge.main:app --reload
```

API docs: http://127.0.0.1:8000/docs

No external quantum SDK or API key is needed for the current QAOA simulator. Optional Qiskit dependencies remain available for a future independent Qiskit/Aer adapter.

### Frontend

Node.js 20.19+ or 22.12+.

```bash
cd frontend
npm install
npm run dev
```

The Vite development server proxies `/api` to the backend at `http://127.0.0.1:8000`.

## Tests

```bash
cd backend
pytest
```

```bash
cd frontend
npm run build
```

## Roadmap

- [x] Repository and architecture baseline
- [x] Deterministic sample data and portfolio statistics
- [x] QUBO objective and exhaustive classical baseline
- [x] Local depth-one QAOA statevector simulation and shot sampling
- [x] Interactive dashboard and optimizer controls
- [ ] Expanded classical-vs-QAOA benchmark report
- [ ] Risk analytics and reproducibility improvements
- [ ] Expanded 3D research visualizations

## License

MIT. See [LICENSE](LICENSE).
