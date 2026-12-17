import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from quantumforge.data import ASSET_NAMES, price_history
from quantumforge.models import BacktestRequest, BenchmarkRequest, OptimizeRequest, QAOARequest, RiskRequest
from quantumforge.portfolio import build_qubo, exact_optimize, statistics
from quantumforge.quantum import run_qaoa
from quantumforge.benchmark import run_benchmark
from quantumforge.risk import risk_report
from quantumforge.backtest import run_backtest
from quantumforge.scenarios import generate_dataset, list_datasets, load_dataset, save_experiment, list_experiments
from quantumforge.models import DatasetGenerateRequest, DatasetEvaluateRequest, ExperimentSaveRequest, StressTestRequest, QAOAResearchRequest
from quantumforge.research import run_research
from quantumforge.stress import run_stress_test
from quantumforge.compare import run_comparison
from quantumforge.models import AlgorithmComparisonRequest

app = FastAPI(
    title="QuantumForge API",
    description="Local-first portfolio optimization research API using deterministic synthetic data.",
    version="0.1.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv("CORS_ORIGINS", "*").split(",") if origin.strip()],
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
        return exact_optimize(request.assets, request.cardinality, request.risk_aversion, request.penalty, request.dataset_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/qubo")
def qubo(request: OptimizeRequest):
    if len(set(request.assets)) != len(request.assets):
        raise HTTPException(status_code=422, detail="Asset symbols must be unique.")
    if request.cardinality > len(request.assets):
        raise HTTPException(status_code=422, detail="Cardinality cannot exceed selected asset count.")
    try:
        means, covariance = statistics(request.assets, request.dataset_id)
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
            request.dataset_id,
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
            request.dataset_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/risk")
def risk(request: RiskRequest):
    try:
        return risk_report(request.assets, request.cardinality, request.risk_aversion, request.dataset_id)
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
            request.periods, request.rebalance_every, request.initial_capital, request.dataset_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/datasets/generate")
def create_dataset(request: DatasetGenerateRequest):
    try:
        return generate_dataset(request.name, request.assets, request.periods, request.seed,
                                request.distribution, request.mean_daily, request.volatility,
                                request.correlation, request.regime_shift)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/datasets")
def datasets():
    return {"datasets": list_datasets(), "data_mode": "generated_synthetic"}


@app.post("/api/datasets/evaluate")
def evaluate_dataset(request: DatasetEvaluateRequest):
    from quantumforge.portfolio import build_qubo, portfolio_metrics
    from itertools import combinations
    import numpy as np
    try:
        symbols, returns, config = load_dataset(request.dataset_id)
        if not 1 <= request.cardinality <= len(symbols):
            raise ValueError("Cardinality must be between 1 and the number of dataset assets.")
        means = returns.mean(axis=0) * 252.0
        covariance = np.atleast_2d(np.cov(returns, rowvar=False)) * 252.0
        qubo = build_qubo(symbols, means, covariance, request.cardinality, request.risk_aversion)
        best = None
        for selected in combinations(range(len(symbols)), request.cardinality):
            energy = sum(qubo["linear"][symbols[i]] for i in selected)
            energy += sum(qubo["quadratic"][f"{symbols[i]}|{symbols[j]}"] for i, j in combinations(selected, 2))
            candidate = (float(energy), selected)
            if best is None or candidate < best:
                best = candidate
        energy, selected = best
        expected, volatility = portfolio_metrics(selected, means, covariance)
        names = [symbols[i] for i in selected]
        return {"dataset_id": request.dataset_id, "dataset_config": config, "selected_assets": names,
                "bitstring": "".join("1" if i in selected else "0" for i in range(len(symbols))),
                "objective_value": energy, "expected_return": expected, "volatility": volatility,
                "evaluated_candidates": int(__import__("math").comb(len(symbols), request.cardinality)),
                "method": "exact_classical_enumeration_on_generated_dataset",
                "explanation": "The exact classical baseline was evaluated directly on this saved generated dataset. It is a synthetic stress-test, not a forecast or investment recommendation."}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/experiments")
def create_experiment(request: ExperimentSaveRequest):
    return save_experiment(request.name, request.kind, request.dataset_id, request.config, request.result)


@app.get("/api/experiments")
def experiments():
    return {"experiments": list_experiments()}


@app.post("/api/stress-test")
def stress_test(request: StressTestRequest):
    try:
        return run_stress_test(
            request.assets, request.cardinality, request.scenarios, request.periods,
            request.seed, request.distributions, request.risk_aversion,
            request.shots, request.grid_points,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/qaoa/research")
def qaoa_research(request: QAOAResearchRequest):
    try:
        return run_research(
            request.assets, request.cardinality, request.risk_aversion,
            request.depth, request.mixer, request.optimizer, request.shots,
            request.seed, request.grid_points, request.readout_error, request.dataset_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/algorithms/compare")
def algorithms_compare(request: AlgorithmComparisonRequest):
    try:
        return run_comparison(
            request.assets, request.cardinality, request.risk_aversion,
            request.trials, request.steps, request.seed, request.dataset_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
