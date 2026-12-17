"""Repeated, deterministic comparisons of small-universe optimization methods."""
from __future__ import annotations

from time import perf_counter
import numpy as np

from quantumforge.portfolio import build_qubo, statistics, exact_optimize
from quantumforge.scenarios import save_experiment


def _energy(bits: np.ndarray, linear: np.ndarray, quadratic: np.ndarray) -> float:
    return float(bits @ linear + sum(quadratic[i, j] * bits[i] * bits[j]
                                     for i in range(len(bits)) for j in range(i + 1, len(bits))))


def _anneal(linear: np.ndarray, quadratic: np.ndarray, k: int, rng: np.random.Generator,
            steps: int, temperature: float) -> np.ndarray:
    n = len(linear)
    chosen = np.sort(rng.choice(n, size=k, replace=False))
    bits = np.zeros(n, dtype=float)
    bits[chosen] = 1
    current = _energy(bits, linear, quadratic)
    for step in range(steps):
        out = int(rng.choice(np.flatnonzero(bits)))
        into = int(rng.choice(np.flatnonzero(1 - bits)))
        candidate = bits.copy()
        candidate[out], candidate[into] = 0, 1
        score = _energy(candidate, linear, quadratic)
        t = max(temperature * (1 - step / max(steps, 1)), temperature * 0.015)
        if score < current or rng.random() < np.exp(min(0.0, (current - score) / t)):
            bits, current = candidate, score
    return bits


def _local_search(linear: np.ndarray, quadratic: np.ndarray, k: int,
                  rng: np.random.Generator, starts: int) -> np.ndarray:
    n = len(linear)
    best = None
    for _ in range(starts):
        bits = np.zeros(n, dtype=float)
        bits[rng.choice(n, size=k, replace=False)] = 1
        score = _energy(bits, linear, quadratic)
        improved = True
        while improved:
            improved = False
            for out in np.flatnonzero(bits):
                for into in np.flatnonzero(1 - bits):
                    candidate = bits.copy()
                    candidate[out], candidate[into] = 0, 1
                    candidate_score = _energy(candidate, linear, quadratic)
                    if candidate_score < score - 1e-12:
                        bits, score, improved = candidate, candidate_score, True
        if best is None or score < best[0]:
            best = (score, bits.copy())
    return best[1]


def run_comparison(assets: list[str], cardinality: int, risk_aversion: float,
                   trials: int, steps: int, seed: int, dataset_id: str | None = None) -> dict:
    if len(set(assets)) != len(assets):
        raise ValueError("Asset symbols must be unique.")
    if not 2 <= len(assets) <= 10 or not 1 <= cardinality < len(assets):
        raise ValueError("Choose 2–10 assets and a cardinality smaller than the universe.")
    if not 2 <= trials <= 30 or not 100 <= steps <= 5000:
        raise ValueError("Trials must be 2–30 and annealing steps 100–5000.")
    means, covariance = statistics(assets, dataset_id)
    qubo = build_qubo(assets, means, covariance, cardinality, risk_aversion)
    linear = np.array([qubo["linear"][a] for a in assets], dtype=float)
    quadratic = np.zeros((len(assets), len(assets)), dtype=float)
    for i in range(len(assets)):
        for j in range(i + 1, len(assets)):
            quadratic[i, j] = qubo["quadratic"][f"{assets[i]}|{assets[j]}"]
    exact = exact_optimize(assets, cardinality, risk_aversion, dataset_id=dataset_id)
    methods = {"simulated_annealing": [], "multi_start_local_search": []}
    runtimes = {key: [] for key in methods}
    for trial in range(trials):
        for name, solver in (
            ("simulated_annealing", lambda rng: _anneal(linear, quadratic, cardinality, rng, steps, max(0.1, np.std(linear) + 0.1))),
            ("multi_start_local_search", lambda rng: _local_search(linear, quadratic, cardinality, rng, 4)),
        ):
            rng = np.random.default_rng(seed + trial * 1009 + (0 if name == "simulated_annealing" else 7919))
            started = perf_counter()
            bits = solver(rng)
            runtimes[name].append((perf_counter() - started) * 1000)
            methods[name].append(_energy(bits, linear, quadratic))
    reference = float(exact["objective_value"])
    rows = []
    for name, scores in methods.items():
        values = np.asarray(scores, dtype=float)
        gaps = np.maximum(0.0, values - reference)
        rows.append({
            "method": name, "trials": trials, "mean_objective": float(values.mean()),
            "std_objective": float(values.std(ddof=1)), "best_objective": float(values.min()),
            "mean_gap": float(gaps.mean()), "mean_gap_percent": float(gaps.mean() / max(abs(reference), 1e-12) * 100),
            "exact_match_rate": float(np.mean(np.isclose(values, reference, atol=1e-8))),
            "mean_runtime_ms": float(np.mean(runtimes[name])),
            "runtime_std_ms": float(np.std(runtimes[name], ddof=1)),
            "trial_objectives": [float(v) for v in values],
        })
    result = {
        "assets": assets, "cardinality": cardinality, "seed": seed, "steps": steps, "dataset_id": dataset_id,
        "exact_reference": exact, "methods": rows,
        "candidate_count": int(__import__("math").comb(len(assets), cardinality)),
        "data_mode": "saved_synthetic_dataset" if dataset_id else "deterministic_synthetic",
        "limitations": [
            "This comparison uses deterministic synthetic statistics, not live or historical market data.",
            "Exact enumeration is the reference optimum for this small instance.",
            "Simulated annealing and multi-start local search are classical heuristics; results depend on seed and settings.",
            "Runtime is measured inside this local API process and is not a hardware-independent benchmark.",
            "No quantum advantage or real-world investment performance is established."
        ]
    }
    save_experiment("Algorithm comparison", "algorithm_comparison", dataset_id,
                    {"assets": assets, "cardinality": cardinality, "risk_aversion": risk_aversion,
                     "trials": trials, "steps": steps, "seed": seed}, result)
    return result
