# QuantumForge

**A local-first, 3D research workbench for constrained portfolio optimization and quantum algorithm experiments.**

QuantumForge is an educational software-research prototype. It formulates small cardinality-constrained portfolio problems as QUBO models, compares exact classical optimization with local QAOA statevector experiments, and studies solver behaviour across reproducible synthetic datasets.

> **Scope:** No brokerage connection, trade execution, live market feed, investment advice, or demonstrated quantum advantage. All default and Data Foundry inputs are synthetic.

## Research workspaces

- **Command Center:** live local API probes, asset-universe constellation and experiment launchpad.
- **Market & Data Lab:** inspect synthetic asset characteristics and generated price paths.
- **Portfolio Construction:** configure cardinality and risk aversion, inspect allocation weights and QUBO coefficients, and run exact enumeration.
- **Quantum Circuit Lab:** interactive conceptual gate/circuit visualization.
- **Optimizer Runs:** run exact classical or depth-one NumPy QAOA jobs and save outputs.
- **Classical vs Quantum:** repeated exact-vs-QAOA sampling diagnostics.
- **Risk Analytics:** covariance/correlation, Euler risk attribution and allocation diagnostics.
- **Backtesting Lab:** synthetic equal-weight portfolio simulation with drawdown and risk metrics.
- **Data Foundry:** create normal, Student-t or fat-tail synthetic datasets with configurable mean, volatility, equicorrelation, seed and regime shift.
- **Experiment Registry:** inspect locally persisted datasets and experiment records.
- **Model Validation Lab:** batch synthetic scenario stress tests.
- **QAOA Research Lab:** p=1–3 experiments, X and cardinality-preserving ring XY mixers, grid/coordinate parameter search, and optional readout-bit-flip noise.
- **Algorithm Comparison Lab:** repeated simulated annealing and multi-start local search trials against exact enumeration.
- **Settings & Docs:** API diagnostics, mathematical conventions, limitations and local development guidance.

## Shared synthetic dataset workflow

Generate a dataset in Data Foundry and mark it as the active research dataset. Portfolio Construction, Optimizer Runs, Classical-vs-QAOA Benchmark, Risk Analytics, Backtesting, QAOA Research and Algorithm Comparison can select that saved dataset. Backtesting uses the saved return path directly; the solver and analytics workspaces derive statistics from the same saved return matrix. The backend derives means and covariance from the saved return matrix and uses the same dataset for the exact reference where applicable. The active dataset ID is stored in browser localStorage; dataset rows and experiment records are stored in a local SQLite database at the repository root.

## Mathematical formulation

For binary decisions xᵢ ∈ {0,1}, annualized mean vector μ, annualized covariance Σ, risk-aversion λ and target cardinality k:

```text
minimize  -μᵀx + λ xᵀΣx + A(Σᵢxᵢ − k)²
```

The penalty term encodes the cardinality constraint. The exact solver enumerates all feasible subsets for small instances and is the reference optimum for the same data and objective.

## Quantum simulation boundary

The QAOA and QAOA Research paths use local NumPy statevectors on small registers; the current QAOA endpoint is bounded to 2–8 assets. They do not execute on quantum hardware. The research lab supports depth p=1–3; its coordinate search is heuristic, and its optional readout noise is classical bit-flip noise only. Circuit visualizations are explanatory UI unless the run's backend method explicitly reports execution. Local simulation does not establish quantum advantage.

## Data and interpretation

- The default asset universe and sample prices are deterministic synthetic data.
- Data Foundry datasets are generated from user-configured assumptions and seeds.
- Backtests omit transaction costs, taxes, slippage, liquidity constraints and market impact.
- Heuristic outputs depend on configuration and random seeds; they are not universal optimality guarantees.
- Risk, return and performance metrics describe the supplied synthetic scenario only.

## Architecture

- `frontend/`: React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei and Recharts.
- `backend/`: FastAPI, NumPy, SciPy/CVXPY and local numerical solvers.
- `backend/tests/`: mathematical, reproducibility, integration and validation tests.
- `docs/`: system architecture and research methodology.
- `quantumforge.sqlite3`: local runtime database created on first persistence operation (not committed).

No paid API key, cloud database, broker integration or remote market-data service is required for the current synthetic workflow.

## Local development

### Backend (Python 3.11+)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
uvicorn quantumforge.main:app --reload
```

API reference: http://127.0.0.1:8000/docs

### Frontend (Node.js 20.19+ or 22.12+)

```powershell
cd frontend
npm install
npm run dev
```

Vite proxies same-origin `/api` requests to FastAPI at `http://127.0.0.1:8000`.

## Verification

```powershell
cd backend
pytest
ruff check . --select F
```

```powershell
cd frontend
npm run build
```

GitHub Actions runs backend lint/tests and the strict TypeScript/Vite production build on pushes.

## License

MIT. See [LICENSE](LICENSE).


## Publish QuantumForge online (free-tier setup)

### 1. Deploy the API on Render
1. Sign in to Render using GitHub.
2. Select **New** → **Blueprint**.
3. Choose this repository: `arcanexairs-ui/QuantumForge`.
4. Render reads the included `render.yaml`. Select **Apply**.
5. Wait until the `quantumforge-api` service is Live.
6. Copy its public URL, such as `https://quantumforge-api.onrender.com`.
7. Open that URL with `/api/health) added. It should return JSON containing `"status":"ok"`.

### 2. Deploy the website on Vercel
1. Sign in to Vercel using GitHub.
2. Select **Add New** → **Project**, then import `arcanexairs-ui/QuantumForge`.
3. Set **Root Directory** to `frontend`.
4. Keep the detected Vite build settings and select **Deploy**.
5. After deployment, open **Settings** → **Environment Variables**.
6. Add `VITE_API_URL` with the Render API URL from step 1 (no trailing slash).
7. Save it, open **Deployments**, and redeploy the latest deployment.

### 3. Open the website
Open the Vercel deployment URL. The Command Center should show the API as online. Use the left sidebar to open the 14 workspaces. Generate a dataset in Data Foundry to explore the shared research workflow.

### Free-hosting limitations
Render's free service can sleep while idle, so its first request may take a little time to wake up. Its filesystem is temporary: generated datasets and experiment history can be lost when the service restarts or is redeployed. Use a persistent database/disk before relying on long-term records. The API is a public demo endpoint without user authentication; do not upload private data. The Render blueprint initially allows browser requests from any origin; set `CORS_ORIGINS` to your exact Vercel domain if you want to restrict it.
