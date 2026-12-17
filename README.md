# QuantumForge

**A local-first research workbench for classical and quantum-inspired portfolio optimization.**

QuantumForge is an educational research prototype for constructing small constrained portfolios, translating the objective into a QUBO, and comparing an exact classical baseline with future quantum-simulation experiments.

> **Research disclaimer:** QuantumForge is a simulator and educational research tool. It does not provide investment advice, execute trades, or establish quantum advantage. Results are sensitive to assumptions, data quality, solver settings, and simulation limits.

## Current milestone

The first milestone focuses on a reproducible 3-asset experiment:

1. Load a deterministic sample price series.
2. Estimate simple daily returns, expected returns, and covariance.
3. Formulate a long-only, cardinality-constrained binary portfolio objective.
4. Solve it exactly by exhaustive enumeration for a small asset universe.
5. Inspect the QUBO coefficients and exact classical solution in the dashboard.

A QAOA circuit adapter is planned but is **not implemented yet**. The current application does not claim to run a quantum circuit.

The exact classical solver is the ground-truth baseline for small instances. A simulator result is not evidence of a quantum speedup.

## Architecture

- `frontend/`: React + TypeScript + Vite research dashboard.
- `backend/`: FastAPI service, deterministic sample data, portfolio math, QUBO construction, and exact classical solver.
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

Quantum dependencies are not needed for the current milestone. The optional dependency group is reserved for the planned QAOA integration.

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
- [ ] Optional local QAOA simulation
- [x] Interactive dashboard and optimizer controls
- [ ] Classical-vs-quantum experiment report
- [ ] Risk analytics and reproducibility improvements
- [ ] Expanded 3D research visualizations

## License

MIT. See [LICENSE](LICENSE).
