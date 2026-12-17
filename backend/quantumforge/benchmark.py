"""Repeatable small-instance benchmark for exact enumeration vs QAOA sampling."""
from __future__ import annotations

from statistics import mean, median
from time import perf_counter

from quantumforge.portfolio import exact_optimize
from quantumforge.quantum import run_qaoa
from quantumforge.scenarios import save_experiment


def run_benchmark(
    assets: list[str],
    cardinality: int,
    risk_aversion: float,
    repetitions: int = 5,
    shots: int = 1024,
    grid_points: int = 12,
    seed: int = 2026,
    penalty: float | None = None,
    dataset_id: str | None = None,
) -> dict:
    """Compare exact enumeration with repeated seeded p=1 statevector experiments."""
    if not 2 <= len(assets) <= 8:
        raise ValueError("The benchmark supports 2 to 8 assets.")
    if len(set(assets)) != len(assets):
        raise ValueError("Asset symbols must be unique.")
    if not 2 <= repetitions <= 8:
        raise ValueError("Repetitions must be between 2 and 8.")
    if not 1 <= cardinality <= len(assets):
        raise ValueError("Cardinality must be between 1 and the number of assets.")

    classical_start = perf_counter()
    exact = exact_optimize(assets, cardinality, risk_aversion, penalty, dataset_id)
    classical_seconds = perf_counter() - classical_start

    trials: list[dict] = []
    for index in range(repetitions):
        started = perf_counter()
        result = run_qaoa(
            assets, cardinality, risk_aversion, shots, grid_points,
            seed + index, penalty, dataset_id,
        )
        elapsed = perf_counter() - started
        sample_energy = result["objective_value"]
        exact_energy = exact["objective_value"]
        gap = None if sample_energy is None else max(0.0, float(sample_energy - exact_energy))
        relative_gap = (
            None if gap is None
            else gap / max(abs(float(exact_energy)), 1e-12)
        )
        trials.append({
            "run": index + 1,
            "seed": seed + index,
            "elapsed_seconds": elapsed,
            "selected_assets": result["selected_assets"],
            "bitstring": result["bitstring"],
            "sample_objective": sample_energy,
            "absolute_objective_gap": gap,
            "relative_objective_gap": relative_gap,
            "feasible_probability": result["feasible_probability"],
            "feasible_shots": result["feasible_shots"],
            "matches_exact": result["matches_exact_sample"],
        })

    valid_gaps = [t["absolute_objective_gap"] for t in trials if t["absolute_objective_gap"] is not None]
    valid_relative = [t["relative_objective_gap"] for t in trials if t["relative_objective_gap"] is not None]
    times = [t["elapsed_seconds"] for t in trials]
    result = {
        "method": "repeated_qaoa_numpy_statevector_p1_vs_exact_enumeration",
        "simulator": "NumPy noiseless statevector · depth p=1",
        "configuration": {
            "assets": assets,
            "cardinality": cardinality,
            "risk_aversion": risk_aversion,
            "repetitions": repetitions,
            "shots_per_run": shots,
            "grid_points_per_angle": grid_points,
            "parameter_evaluations_per_run": grid_points * grid_points,
            "seed_start": seed,
            "dataset_id": dataset_id,
        },
        "classical": {
            "method": exact["method"],
            "elapsed_seconds": classical_seconds,
            "selected_assets": exact["selected_assets"],
            "bitstring": exact["bitstring"],
            "objective_value": exact["objective_value"],
            "evaluated_candidates": exact["evaluated_candidates"],
        },
        "qaoa": {
            "runs": len(trials),
            "mean_elapsed_seconds": mean(times),
            "median_elapsed_seconds": median(times),
            "mean_feasible_probability": mean(t["feasible_probability"] for t in trials),
            "exact_match_rate": sum(t["matches_exact"] for t in trials) / len(trials),
            "mean_absolute_objective_gap": mean(valid_gaps) if valid_gaps else None,
            "best_absolute_objective_gap": min(valid_gaps) if valid_gaps else None,
            "mean_relative_objective_gap": mean(valid_relative) if valid_relative else None,
            "total_parameter_evaluations": repetitions * grid_points * grid_points,
        },
        "trials": trials,
        "data_mode": "saved_synthetic_dataset" if dataset_id else "deterministic_synthetic",
        "interpretation": (
            "This is a small-instance software benchmark, not a quantum-advantage test. "
            "The exact solver enumerates only feasible subsets; QAOA uses a noiseless "
            "NumPy statevector and a finite parameter grid. Runtime is machine-dependent "
            "and includes Python overhead. Compare quality, feasibility, and runtime "
            "together; do not interpret these measurements as evidence of hardware speedup."
        ),
    }
    save_experiment("Classical vs QAOA benchmark", "benchmark", dataset_id,
                    result["configuration"], result)
    return result
