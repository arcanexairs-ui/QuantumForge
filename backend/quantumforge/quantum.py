"""Small-register QAOA statevector simulator for reproducible local experiments.

This is a genuine statevector simulation of a depth-one QAOA ansatz, not a
hardware execution. It intentionally supports small registers only.
"""
from __future__ import annotations

from itertools import combinations
import numpy as np

from quantumforge.portfolio import build_qubo, exact_optimize, statistics


def _energies(assets: list[str], qubo: dict) -> np.ndarray:
    """Return the QUBO energy for every computational-basis bitstring."""
    n = len(assets)
    energies = np.zeros(1 << n, dtype=float)
    for state in range(1 << n):
        selected = [i for i in range(n) if (state >> i) & 1]
        energy = sum(qubo["linear"][assets[i]] for i in selected)
        energy += sum(
            qubo["quadratic"][f"{assets[i]}|{assets[j]}"]
            for i, j in combinations(selected, 2)
        )
        energies[state] = energy
    return energies


def _qaoa_state(energies: np.ndarray, n: int, gamma: float, beta: float) -> np.ndarray:
    """Prepare |+>^n, apply one cost layer and one X-mixer layer."""
    state = np.full(1 << n, 1.0 / np.sqrt(1 << n), dtype=np.complex128)
    state *= np.exp(-1j * gamma * energies)
    tensor = state.reshape((2,) * n)
    cosine, sine = np.cos(beta), -1j * np.sin(beta)
    for qubit in range(n):
        axis = n - 1 - qubit
        moved = np.moveaxis(tensor, axis, 0)
        zero = moved[0].copy()
        one = moved[1].copy()
        moved[0] = cosine * zero + sine * one
        moved[1] = sine * zero + cosine * one
        tensor = np.moveaxis(moved, 0, axis)
    return tensor.reshape(-1)


def run_qaoa(
    assets: list[str],
    cardinality: int,
    risk_aversion: float,
    shots: int = 2048,
    grid_points: int = 18,
    seed: int = 2026,
    penalty: float | None = None,
    dataset_id: str | None = None,
) -> dict:
    """Run a deterministic depth-one QAOA parameter grid and sample its state."""
    if not 2 <= len(assets) <= 8:
        raise ValueError("The local statevector QAOA simulator supports 2 to 8 assets.")
    if not 1 <= cardinality <= len(assets):
        raise ValueError("Cardinality must be between 1 and the number of assets.")
    if not 128 <= shots <= 20000:
        raise ValueError("Shots must be between 128 and 20000.")
    if not 6 <= grid_points <= 36:
        raise ValueError("Grid points must be between 6 and 36.")

    means, covariance = statistics(assets, dataset_id)
    qubo = build_qubo(assets, means, covariance, cardinality, risk_aversion, penalty)
    energies = _energies(assets, qubo)
    gammas = np.linspace(0.0, 2.0 * np.pi, grid_points, endpoint=False)
    betas = np.linspace(0.0, np.pi, grid_points, endpoint=False)
    best_expectation = float("inf")
    best_state: np.ndarray | None = None
    best_angles = (0.0, 0.0)

    for gamma in gammas:
        for beta in betas:
            state = _qaoa_state(energies, len(assets), float(gamma), float(beta))
            probabilities = np.abs(state) ** 2
            expectation = float(probabilities @ energies)
            if expectation < best_expectation:
                best_expectation = expectation
                best_state = probabilities
                best_angles = (float(gamma), float(beta))

    assert best_state is not None
    rng = np.random.default_rng(seed)
    samples = rng.choice(len(best_state), size=shots, p=best_state / best_state.sum())
    counts = np.bincount(samples, minlength=len(best_state))
    feasible = [
        state for state in range(len(counts))
        if counts[state] and int(state).bit_count() == cardinality
    ]
    feasible.sort(key=lambda state: (energies[state], -counts[state], state))

    exact = exact_optimize(assets, cardinality, risk_aversion, penalty, dataset_id)
    histogram = sorted(
        (
            {
                "bitstring": "".join("1" if (state >> i) & 1 else "0" for i in range(len(assets))),
                "probability": float(best_state[state]),
                "count": int(counts[state]),
                "energy": float(energies[state]),
                "feasible": int(state).bit_count() == cardinality,
            }
            for state in range(len(counts)) if best_state[state] > 1e-8
        ),
        key=lambda item: (-item["probability"], item["bitstring"]),
    )[:12]

    if feasible:
        best_sample = feasible[0]
        selected_indices = tuple(i for i in range(len(assets)) if (best_sample >> i) & 1)
        selected_assets = [assets[i] for i in selected_indices]
        weights = {name: (1.0 / cardinality if name in selected_assets else 0.0) for name in assets}
        expected_return = float(weights_array_dot(weights, means, assets))
        volatility = float(np.sqrt(max(0.0, _portfolio_variance(weights, covariance, assets))))
        bitstring = "".join("1" if i in selected_indices else "0" for i in range(len(assets)))
        best_energy = float(energies[best_sample])
    else:
        selected_assets = []
        weights = {name: 0.0 for name in assets}
        expected_return = 0.0
        volatility = 0.0
        bitstring = ""
        best_energy = None

    return {
        "selected_assets": selected_assets,
        "bitstring": bitstring,
        "objective_value": best_energy,
        "expected_return": expected_return,
        "volatility": volatility,
        "cardinality": cardinality,
        "method": "qaoa_numpy_statevector_p1",
        "simulator": "NumPy exact statevector · depth p=1 · noiseless",
        "shots": shots,
        "grid_points": grid_points,
        "parameter_evaluations": grid_points * grid_points,
        "gamma": best_angles[0],
        "beta": best_angles[1],
        "expected_qubo_energy": best_expectation,
        "feasible_shots": int(sum(counts[state] for state in feasible)),
        "feasible_probability": float(sum(best_state[state] for state in feasible)),
        "sampled_feasible_candidates": len(feasible),
        "histogram": histogram,
        "exact_reference": {
            "selected_assets": exact["selected_assets"],
            "bitstring": exact["bitstring"],
            "objective_value": exact["objective_value"],
        },
        "matches_exact_sample": bool(bitstring and bitstring == exact["bitstring"]),
        "explanation": (
            "A depth-one QAOA ansatz was simulated with a local NumPy statevector. "
            "Angles were selected by a finite parameter grid, then computational-basis "
            "samples were drawn from the resulting probabilities. The exact classical "
            "enumeration is shown only as a reference; this small noiseless simulation "
            "does not establish quantum advantage or represent hardware execution."
        ),
    }


def weights_array_dot(weights: dict[str, float], means: np.ndarray, assets: list[str]) -> float:
    vector = np.array([weights[name] for name in assets], dtype=float)
    return float(vector @ means)


def _portfolio_variance(weights: dict[str, float], covariance: np.ndarray, assets: list[str]) -> float:
    vector = np.array([weights[name] for name in assets], dtype=float)
    return float(vector @ covariance @ vector)
