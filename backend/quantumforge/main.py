from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from quantumforge.data import ASSET_NAMES, price_history
from quantumforge.models import BacktestRequest, BenchmarkRequest, OptimizeRequest, QAOARequest, RiskRequest
from quantumforge.portfolio import build_qubo, exact_optimize, statistics
from quantumforge.quantum import run_qaoa
from quantumforge.benchmark import run_benchmark
from quantumforge.risk import risk_report
from quantumforge.backtest import run_backtest

app = FastAPI(
    title="QuantumForge API",
    description="Local-first portfolio optimization research API using deterministic synthetic data.",
    version="0.1.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "QuantumForge API", "data_mode": "deterministic_synthetic"}


@app.get("/api/assets")
def assets():
    means, covariance = statistics(ASSET_NAMES)
    return {
        "assets": [
            {"symbol": name, "expected_return": float(means[i]),
             "volatility": float(covariance[i, i] ** 0.5)}
            for i, name in enumerate(ASSET_NAMES)
        ],
        "data_mode": "deterministic_synthetic",
        "annualization_days": 252,
    }


@app.get("/api/prices")
def prices():
    return {"prices": price_history(), "data_mode": "deterministic_synthetic"}


@app.post("/api/optimize")
def optimize(request: OptimizeRequest):
    if len(set(request.assets)) != len(request.assets):
        raise HTTPException(status_code=422, detail="Asset symbols must be unique.")
    if request.cardinality > len(request.assets):
        raise HTTPException(status_code=422, detail="Cardinality cannot exceed selected asset count.")
    try:
        return exact_optimize(request.assets, request.cardinality, request.risk_aversion, request.penalty)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/qubo")
def qubo(request: OptimizeRequest):
    if len(set(request.assets)) != len(request.assets):
        raise HTTPException(status_code=422, detail="Asset symbols must be unique.")
    if request.cardinality > len(request.assets):
        raise HTTPException(status_code=422, detail="Cardinality cannot exceed selected asset count.")
    try:
        means, covariance = statistics(request.assets)
        return build_qubo(request.assets, means, covariance, request.cardinality,
                          request.risk_aversion, request.penalty)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc



@app.post("/api/qaoa")
def qaoa(request: QAOARequest):
    if len(set(request.assets)) != len(request.assets):
        raise HTTPException(status_code=422, detail="Asset symbols must be unique.")
    if request.cardinality > len(request.assets):
        raise HTTPException(status_code=422, detail="Cardinality cannot exceed selected asset count.")
    try:
        return run_qaoa(
            request.assets,
            request.cardinality,
            request.risk_aversion,
            request.shots,
            request.grid_points,
            request.seed,
            request.penalty,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc



@app.post("/api/benchmark")
def benchmark(request: BenchmarkRequest):
    if len(set(request.assets)) != len(request.assets):
        raise HTTPException(status_code=422, detail="Asset symbols must be unique.")
    if request.cardinality > len(request.assets):
        raise HTTPException(status_code=422, detail="Cardinality cannot exceed selected asset count.")
    try:
        return run_benchmark(
            request.assets,
            request.cardinality,
            request.risk_aversion,
            request.repetitions,
            request.shots,
            request.grid_points,
            request.seed,
            request.penalty,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/risk")
def risk(request: RiskRequest):
    try:
        return risk_report(request.assets, request.cardinality, request.risk_aversion)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/backtest")
def backtest(request: BacktestRequest):
    if len(set(request.assets)) != len(request.assets):
        raise HTTPException(status_code=422, detail="Asset symbols must be unique.")
    if request.cardinality > len(request.assets):
        raise HTTPException(status_code=422, detail="Cardinality cannot exceed selected asset count.")
    try:
        return run_backtest(
            request.assets, request.cardinality, request.risk_aversion,
            request.periods, request.rebalance_every, request.initial_capital,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
