"""Batch validation of the QUBO/QAOA optimizer across generated datasets."""
from __future__ import annotations

from itertools import combinations
import math
import time

import numpy as np

from quantumforge.portfolio import build_qubo, portfolio_metrics
from quantumforge.quantum import _energies, _qaoa_state
from quantumforge.scenarios import generate_dataset, load_dataset, save_experiment


def _evaluate_one(symbols, returns, cardinality, risk_aversion, seed, shots, grid_points):
    means = returns.mean(axis=0) * 252.0
    covariance = np.atleast_2d(np.cov(returns, rowvar=False)) * 252.0
    qubo = build_qubo(symbols, means, covariance, cardinality, risk_aversion)
    energies = _energies(symbols, qubo)
    exact_candidates = []
    for selected in combinations(range(len(symbols)), cardinality):
        energy = sum(qubo["linear"][symbols[i]] for i in selected)
        energy += sum(qubo["quadratic"][f"{symbols[i]}|{symbols[j]}"] for i, j in combinations(selected, 2))
        exact_candidates.append((float(energy), selected))
    exact_energy, exact_selected = min(exact_candidates, key=lambda item: (item[0], item[1]))
    gammas = np.linspace(0, 2 * np.pi, grid_points, endpoint=False)
    betas = np.linspace(0, np.pi, grid_points, endpoint=False)
    best_expectation, best_probabilities = float("inf"), None
    for gamma in gammas:
        for beta in betas:
            state = _qaoa_state(energies, len(symbols), float(gamma), float(beta))
            probabilities = np.abs(state) ** 2
            expectation = float(probabilities @ energies)
            if expectation < best_expectation:
                best_expectation, best_probabilities = expectation, probabilities
    assert best_probabilities is not None
    rng = np.random.default_rng(seed)
    samples = rng.choice(len(best_probabilities), size=shots, p=best_probabilities / best_probabilities.sum())
    counts = np.bincount(samples, minlength=len(best_probabilities))
    feasible_states = [state for state, count in enumerate(counts) if count and state.bit_count() == cardinality]
    best_sample = min(feasible_states, key=lambda state: (energies[state], -counts[state], state)) if feasible_states else None
    feasible_probability = float(sum(best_probabilities[s] for s in range(len(counts)) if s.bit_count() == cardinality))
    exact_bitstring = "".join("1" if i in exact_selected else "0" for i in range(len(symbols)))
    sampled_bitstring = "".join("1" if best_sample is not None and (best_sample >> i) & 1 else "0" for i in range(len(symbols))) if best_sample is not None else ""
    sample_energy = float(energies[best_sample]) if best_sample is not None else None
    expected, volatility = portfolio_metrics(exact_selected, means, covariance)
    gap = max(0.0, sample_energy - exact_energy) if sample_energy is not None else None
    relative_gap = gap / max(abs(exact_energy), 1e-12) if gap is not None else None
    return {
        "exact_assets": [symbols[i] for i in exact_selected], "exact_bitstring": exact_bitstring,
        "exact_objective": float(exact_energy), "qaoa_assets": [symbols[i] for i in range(len(symbols)) if best_sample is not None and (best_sample >> i) & 1],
        "qaoa_bitstring": sampled_bitstring, "qaoa_objective": sample_energy,
        "matches_exact": sampled_bitstring == exact_bitstring,
        "feasible_probability": feasible_probability,
        "sampled_feasible": bool(feasible_states), "objective_gap": gap,
        "relative_objective_gap": relative_gap, "expected_return_at_exact": expected,
        "volatility_at_exact": volatility, "evaluated_candidates": math.comb(len(symbols), cardinality),
        "parameter_evaluations": grid_points * grid_points,
    }


def run_stress_test(assets, cardinality, scenarios, periods, seed, distributions,
                    risk_aversion, shots, grid_points):
    if not 2 <= len(assets) <= 8 or len(set(assets)) != len(assets):
        raise ValueError("Provide 2–8 unique assets for statevector validation.")
    if not 1 <= cardinality <= len(assets):
        raise ValueError("Cardinality must fit the asset universe.")
    if not 2 <= scenarios <= 20 or not 60 <= periods <= 1000:
        raise ValueError("Use 2–20 scenarios and 60–1,000 observations.")
    if not distributions or any(d not in {"normal", "student_t", "fat_tail"} for d in distributions):
        raise ValueError("Choose supported return distributions.")
    started = time.perf_counter()
    rows = []
    for index in range(scenarios):
        distribution = distributions[index % len(distributions)]
        scenario_seed = (seed + index * 104729) % (2**32)
        dataset = generate_dataset(
            f"Validation {distribution} · seed {scenario_seed}", assets, periods,
            scenario_seed, distribution, 0.0005, 0.012, 0.25,
            index % 3 == 2,
        )
        symbols, returns, config = load_dataset(dataset["id"])
        outcome = _evaluate_one(symbols, returns, cardinality, risk_aversion,
                                scenario_seed + 17, shots, grid_points)
        rows.append({
            "scenario": index + 1, "dataset_id": dataset["id"],
            "distribution": distribution, "regime_shift": config["regime_shift"],
            "seed": scenario_seed, **outcome,
        })
    gaps = [row["relative_objective_gap"] for row in rows if row["relative_objective_gap"] is not None]
    result = {
        "data_mode": "generated_synthetic",
        "configuration": {"assets": assets, "cardinality": cardinality, "scenarios": scenarios,
                          "periods": periods, "seed": seed, "distributions": distributions,
                          "risk_aversion": risk_aversion, "shots": shots, "grid_points": grid_points},
        "summary": {
            "scenario_count": len(rows),
            "exact_match_rate": sum(row["matches_exact"] for row in rows) / len(rows),
            "feasible_sample_rate": sum(row["sampled_feasible"] for row in rows) / len(rows),
            "mean_feasible_probability": float(np.mean([row["feasible_probability"] for row in rows])),
            "mean_relative_objective_gap": float(np.mean(gaps)) if gaps else None,
            "worst_relative_objective_gap": float(max(gaps)) if gaps else None,
            "elapsed_seconds": time.perf_counter() - started,
            "total_candidate_evaluations": sum(row["evaluated_candidates"] for row in rows),
        },
        "scenarios": rows,
        "interpretation": "This scorecard measures this simulator and parameter-grid configuration on generated synthetic scenarios. Exact match rate is a sampled-output metric, not a hardware performance claim. Results do not establish quantum advantage.",
    }
    save_experiment("Batch model validation", "stress_test", None,
                    result["configuration"], result)
    return result
