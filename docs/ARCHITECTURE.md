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
        `- future optional Qiskit/Aer QAOA adapter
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

The QUBO and exact classical reference are implemented first. A QAOA adapter is a subsequent milestone, not yet a working feature. When added, comparisons should report circuit depth, shots, optimizer settings, simulator/backend, feasibility rate, objective distribution, wall-clock time, and exact-baseline gap. Simulator measurements must not be described as quantum advantage.

## Safety and scope

QuantumForge is an educational research prototype. It does not provide investment advice, execute trades, connect to brokerage accounts, or promise returns.