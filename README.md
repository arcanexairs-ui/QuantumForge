# QuantumForge

**A local-first research workbench for classical and quantum-inspired portfolio optimization.**

QuantumForge is an educational research prototype for constructing small constrained portfolios, translating the objective into a QUBO, and comparing classical search with a local quantum simulation workflow.

> **Research disclaimer:** QuantumForge is a simulator and educational research tool. It does not provide investment advice, execute trades, or establish quantum advantage. Results are sensitive to assumptions, data quality, solver settings, and simulation limits.

## Current milestone

The first milestone focuses on a reproducible 3-asset experiment:

1. Load a deterministic sample price series.
2. Estimate simple daily returns, expected returns, and covariance.
3. Formulate a long-only, cardinality-constrained binary portfolio objective.
4. Solve it exactly by exhaustive enumeration for a small asset universe.
5. Run a QAOA-style circuit simulation when the optional quantum dependencies are installed; otherwise report that the quantum runtime is unavailable without breaking the classical workflow.
6. Compare objective values and show the experiment in the UI.

The exact classical solver is the ground-truth baseline for small instances. A simulator result is not evidence of a quantum speedup.

## Architecture

- `frontend/`: React + TypeScript + Vite research dashboard.
- `backend/`: FastAPI service, deterministic sample data, portfolio math, QUBO construction, exact solver, and optional quantum simulation.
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

Optional quantum dependencies:

```bash
pip install -e ".[quantum]"
```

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
- [ ] Deterministic sample data and portfolio statistics
- [ ] QUBO objective and exhaustive classical baseline
- [ ] Optional local QAOA simulation
- [ ] Interactive dashboard and optimizer controls
- [ ] Classical-vs-quantum experiment report
- [ ] Risk analytics and reproducibility improvements
- [ ] Expanded 3D research visualizations

## License

MIT. See [LICENSE](LICENSE).
