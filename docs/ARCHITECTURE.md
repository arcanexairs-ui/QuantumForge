# Architecture and first experiment

## System boundaries

```text
React + TypeScript dashboard
        | same-origin /api requests
        v
FastAPI application
        |- deterministic synthetic return series
        |- annualized mean and covariance estimates
        |- cardinality-constrained QUBO builder
        |- exact feasible-subset enumeration
        `- depth-one NumPy statevector QAOA simulator
```

The Vite development server proxies API requests to the local FastAPI process. No remote market-data service, cloud database, brokerage, paid service, or API key is required for the initial experiment.

## Mathematical formulation

For binary decision variables x_i in {0,1}, expected-return vector mu, covariance matrix Sigma, risk-aversion coefficient lambda, and target cardinality k:

```text
minimize  -mu^T x + lambda * x^T Sigma x + A * (sum_i x_i - k)^2
```

The penalty A enforces exact cardinality. The implementation expands the expression into linear and pairwise QUBO coefficients. The exact solver enumerates all subsets of size k, providing a ground-truth baseline for small instances.

## Data and interpretation

The initial dataset is generated from a fixed random seed and a simple correlated-return model. It exists to make development reproducible, not to represent actual securities or forecast future markets. Annualization uses 252 periods. Displayed returns and volatilities are synthetic estimates.

## Quantum integration boundary

The current QAOA path prepares the uniform superposition, applies one diagonal QUBO cost unitary and one X-mixer unitary, and evaluates a finite grid of gamma/beta parameters. It samples the selected statevector probabilities with a reproducible seed. The API reports feasible probability, feasible shots, sampled bitstrings, parameter evaluations, and the exact classical reference. This is a noiseless NumPy simulation of the p=1 ansatz, not a Qiskit/Aer run or hardware execution. The register is capped at 8 assets to bound exponential statevector memory. Future benchmark work should add deeper ansätze, noise models, richer optimizers, wall-clock timing, and systematic gap analysis. Simulator measurements must not be described as quantum advantage.

## Safety and scope

QuantumForge is an educational research prototype. It does not provide investment advice, execute trades, connect to brokerage accounts, or promise returns.

## Classical-vs-QAOA benchmark

The `POST /api/benchmark` endpoint runs the exact feasible-subset enumerator once and repeats the depth-one NumPy QAOA experiment with distinct deterministic seeds. It reports the exact reference, candidate count, per-run elapsed time, selected sample, feasibility probability, exact-match indicator, and objective gap. Aggregates include mean/median QAOA runtime, mean feasible probability, exact-match rate, and mean/best objective gap.

The benchmark is intentionally bounded to 2–8 assets and 2–8 repetitions. Runtime is a local software measurement affected by hardware, Python, and process load; the exact classical and QAOA paths do different amounts of work. The results are educational diagnostics, not a controlled quantum speedup comparison. A fairer future study should include optimized classical heuristics, equal resource budgets, multiple problem sizes, uncertainty intervals, and noise-aware circuit execution.


## Risk analytics

The `POST /api/risk` endpoint reports annualized sample covariance and correlation matrices, equal-weight portfolio volatility and expected return, pairwise correlation edges, Euler volatility risk contributions, and a 17×17 two-weight volatility diagnostic slice. The Risk Analytics dashboard renders the correlation network as an interactive Three.js scene and exposes the matrices and risk attribution alongside it.

The basket uses the first `cardinality` assets in the submitted ordered asset list at equal weights. All remaining assets are shown as excluded nodes with zero portfolio weight. The two-dimensional surface is a diagnostic allocation slice, not an efficient frontier or an optimized allocation. Inputs remain deterministic synthetic returns; these analytics are educational and are not investment advice.


## Synthetic backtesting

The `POST /api/backtest` endpoint simulates an equal-weight basket containing the first cardinality assets in the submitted ordered list and compares it with an equal-weight benchmark containing the full submitted universe. Both portfolios experience daily weight drift and rebalance to equal weights at the configured interval. The response includes cumulative value paths, drawdowns, 21-day rolling annualized volatility, total return, CAGR, annualized volatility, Sharpe ratio, Sortino ratio, and maximum drawdown.

The simulation uses deterministic synthetic returns, 252-day annualization, a 2% annual risk-free-rate assumption, and an illustrative starting capital amount. The strategy is intentionally a transparent equal-weight baseline rather than an optimizer-generated allocation. It excludes transaction costs, taxes, slippage, liquidity constraints, and market impact. The user interface labels the experiment as synthetic and educational; its output must not be interpreted as actual historical performance or investment guidance.


## Data Foundry and experiment persistence

The Data Foundry creates local synthetic datasets from configurable asset labels, observation count, random seed, normal or Student-t return distributions, daily mean, daily volatility, equicorrelation, and an optional second-half volatility regime shift. It validates that the equicorrelation matrix is positive semidefinite for the selected asset count. Datasets are persisted in a local SQLite database at the repository root and can be listed and replayed.

The `POST /api/datasets/evaluate` endpoint loads a saved generated dataset and computes its exact cardinality-constrained classical optimum using the same QUBO formulation as the baseline optimizer. It derives means and covariance from the selected dataset itself rather than silently falling back to the default fixed-seed data. This makes it possible to test model behaviour across fresh seeded scenarios and distributions.

The Experiment Registry persists named run configurations and JSON results in SQLite. Dataset evaluation results are automatically recorded by the Data Foundry UI. QAOA Research runs are automatically recorded with their selected dataset ID; Optimizer Runs can be explicitly saved from the result panel. The shared dataset ID is passed through Portfolio Construction, Optimizer Runs, Classical-vs-QAOA Benchmark, Risk Analytics, Backtesting, QAOA Research, and Algorithm Comparison. Risk and solver analytics derive statistics from the saved return matrix, while Backtesting replays its stored return path directly. The database is local and should be backed up if experiment records need to be retained.

Generated data remains synthetic. Heavy-tail distributions and regime shifts are stress-test assumptions, not realistic market forecasts. No real securities or investment recommendations are represented.


## Model Validation Lab

The `POST /api/stress-test` endpoint generates a batch of independently seeded synthetic datasets, cycling through selected normal, Student-t, and fat-tail return distributions. Every third scenario uses the generator's second-half volatility regime shift. Each dataset is persisted in the local dataset vault. For every scenario the service estimates annualized means/covariance, builds the cardinality-constrained QUBO, computes an exact classical reference by enumeration, and runs a depth-one noiseless NumPy statevector QAOA parameter grid followed by seeded finite-shot sampling.

The scorecard reports exact sampled-solution match rate, feasible-sample rate, mean probability mass on feasible states, objective gaps, scenario diagnostics, candidate counts, and elapsed time. A batch experiment is saved to the Experiment Registry. Exact-match rate is sensitive to shots, angle-grid resolution, penalty scaling, and the sampled instance. It is a diagnostic of this particular simulator configuration, not a general optimizer guarantee. The experiment is limited to 2–8 assets and small local statevectors.

The service intentionally does not claim quantum advantage or hardware execution. All inputs are synthetic and the output is educational model-validation research, not a forecast or investment guidance.


## QAOA Research Lab

The `POST /api/qaoa/research` endpoint supports depth p=1–3 on 2–8 qubits. The standard transverse-field X mixer starts in the uniform superposition and uses the cardinality penalty encoded in the QUBO. The ring XY exchange mixer starts in the uniform superposition over exactly feasible Hamming-weight states and applies pairwise exchange rotations; it preserves cardinality during the variational evolution. The XY ring is a small-register algorithmic experiment, not a claim about a hardware-native topology.

At p=1, a two-dimensional gamma/beta grid can be exhaustively scanned. For p=1–3, a deterministic bounded coordinate-search heuristic is also available; it is not guaranteed to find a global optimum. The optional noise control applies independent classical bit flips at readout only. It does not model gate depolarization, amplitude damping, decoherence, crosstalk, or hardware calibration.

Each run records optimized angles, probability mass on feasible states, exact-solution probability, sampled feasibility, state histogram, objective gap, and the exact classical enumeration reference. Results are saved in the local Experiment Registry. The backend uses a NumPy statevector, small registers, and generated synthetic inputs; no hardware execution or quantum advantage is claimed.


## Experiment Registry persistence

The local SQLite Experiment Registry stores dataset evaluations, stress-test batches, QAOA research runs, Classical-vs-QAOA benchmarks, synthetic backtests, algorithm comparisons, and manually saved optimizer runs. Benchmark, backtest, and algorithm-comparison services persist their completed result together with the configuration and optional Data Foundry dataset ID. The registry is searchable by run name, type, or dataset identifier and can be filtered by experiment type. Records remain on the local machine in `quantumforge.sqlite3`; they are not synchronized to a cloud service. Large result payloads, including time-series and trial details, are stored as JSON for reproducibility.
