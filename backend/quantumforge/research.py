"""Configurable small-register QAOA research experiments.

Supports standard X-mixer QAOA and a ring XY mixer that preserves Hamming
weight. The optional noise model is classical readout bit-flip noise only;
it is not a full gate-level or hardware noise simulator.
"""
from __future__ import annotations

import time

import numpy as np

from quantumforge.portfolio import build_qubo, exact_optimize, portfolio_metrics, statistics
from quantumforge.quantum import _energies
from quantumforge.scenarios import save_experiment


def _xy_mixer(state: np.ndarray, n: int, beta: float) -> np.ndarray:
    """Apply a ring of XY exchange rotations, preserving excitation number."""
    result = state.copy()
    cosine, sine = np.cos(beta), -1j * np.sin(beta)
    edges = {(min(i, (i + 1) % n), max(i, (i + 1) % n)) for i in range(n)}
    for i, j in sorted(edges):
        if i == j:
            continue
        mask_i, mask_j = 1 << i, 1 << j
        for basis in range(1 << n):
            if basis & mask_i or not basis & mask_j:
                continue
            partner = basis ^ mask_i ^ mask_j
            zero_one = result[basis]
            one_zero = result[partner]
            result[basis] = cosine * zero_one + sine * one_zero
            result[partner] = sine * zero_one + cosine * one_zero
    return result


def _layered_state(energies: np.ndarray, n: int, gammas: list[float],
                   betas: list[float], mixer: str, cardinality: int) -> np.ndarray:
    if mixer == "xy":
        feasible = [state for state in range(1 << n) if state.bit_count() == cardinality]
        state = np.zeros(1 << n, dtype=np.complex128)
        state[feasible] = 1.0 / np.sqrt(len(feasible))
    else:
        state = np.full(1 << n, 1.0 / np.sqrt(1 << n), dtype=np.complex128)
    for gamma, beta in zip(gammas, betas):
        state *= np.exp(-1j * gamma * energies)
        if mixer == "xy":
            state = _xy_mixer(state, n, beta)
        else:
            # Reuse the tested X-mixer implementation as one cost/mixer layer.
            # It starts from |+>; instead apply only the mixer to the current state.
            tensor = state.reshape((2,) * n)
            cosine, sine = np.cos(beta), -1j * np.sin(beta)
            for qubit in range(n):
                axis = n - 1 - qubit
                moved = np.moveaxis(tensor, axis, 0)
                zero, one = moved[0].copy(), moved[1].copy()
                moved[0] = cosine * zero + sine * one
                moved[1] = sine * zero + cosine * one
                tensor = np.moveaxis(moved, 0, axis)
            state = tensor.reshape(-1)
    return state


def _coordinate_optimize(energies, n, depth, mixer, cardinality, iterations=28):
    """Deterministic bounded coordinate search for the 2p variational angles."""
    angles = np.array([0.45 + 0.13 * i for i in range(depth)] +
                      [0.28 + 0.09 * i for i in range(depth)], dtype=float)

    def objective(values):
        state = _layered_state(energies, n, values[:depth].tolist(),
                               values[depth:].tolist(), mixer, cardinality)
        return float(np.abs(state) ** 2 @ energies)

    best = objective(angles)
    step = np.array([0.45] * depth + [0.30] * depth)
    evaluations = 1
    for _ in range(iterations):
        improved = False
        for axis in range(2 * depth):
            candidates = []
            for direction in (-1.0, 1.0):
                trial = angles.copy()
                trial[axis] = np.clip(trial[axis] + direction * step[axis],
                                      0.0, 2 * np.pi if axis < depth else np.pi)
                candidates.append((objective(trial), trial))
                evaluations += 1
            score, candidate = min(candidates, key=lambda item: item[0])
            if score + 1e-12 < best:
                best, angles, improved = score, candidate, True
        if not improved:
            step *= 0.55
        if float(step.max()) < 0.008:
            break
    return angles, best, evaluations


def run_research(assets: list[str], cardinality: int, risk_aversion: float,
                 depth: int, mixer: str, optimizer: str, shots: int, seed: int,
                 grid_points: int, readout_error: float, dataset_id: str | None = None) -> dict:
    started = time.perf_counter()
    if not 2 <= len(assets) <= 8 or len(set(assets)) != len(assets):
        raise ValueError("Provide 2–8 unique assets for the local statevector research lab.")
    if not 1 <= cardinality <= len(assets):
        raise ValueError("Cardinality must be between 1 and the asset count.")
    if depth not in (1, 2, 3):
        raise ValueError("QAOA depth must be 1, 2, or 3.")
    if mixer not in {"x", "xy"}:
        raise ValueError("Mixer must be x or xy.")
    if optimizer not in {"grid", "coordinate"}:
        raise ValueError("Optimizer must be grid or coordinate.")
    if optimizer == "grid" and depth != 1:
        raise ValueError("Exhaustive grid search is available only at depth one.")
    if not 128 <= shots <= 10000 or not 6 <= grid_points <= 20:
        raise ValueError("Shots or grid resolution is outside supported bounds.")
    if not 0 <= readout_error <= 0.25:
        raise ValueError("Readout error must be between 0 and 0.25.")

    means, covariance = statistics(assets, dataset_id)
    qubo = build_qubo(assets, means, covariance, cardinality, risk_aversion)
    energies = _energies(assets, qubo)
    if optimizer == "grid":
        best_score, best_angles, evaluations = float("inf"), None, 0
        for gamma in np.linspace(0, 2 * np.pi, grid_points, endpoint=False):
            for beta in np.linspace(0, np.pi, grid_points, endpoint=False):
                state = _layered_state(energies, len(assets), [float(gamma)],
                                       [float(beta)], mixer, cardinality)
                score = float(np.abs(state) ** 2 @ energies)
                evaluations += 1
                if score < best_score:
                    best_score, best_angles = score, np.array([gamma, beta])
        angles = best_angles
    else:
        angles, best_score, evaluations = _coordinate_optimize(
            energies, len(assets), depth, mixer, cardinality
        )
    assert angles is not None
    gammas, betas = angles[:depth].tolist(), angles[depth:].tolist()
    state = _layered_state(energies, len(assets), gammas, betas, mixer, cardinality)
    probabilities = np.abs(state) ** 2
    probabilities /= probabilities.sum()
    rng = np.random.default_rng(seed)
    raw_samples = rng.choice(len(probabilities), size=shots, p=probabilities)
    samples = raw_samples.copy()
    if readout_error:
        for bit in range(len(assets)):
            flips = rng.random(shots) < readout_error
            samples ^= flips.astype(np.int64) * (1 << bit)
    counts = np.bincount(samples, minlength=len(probabilities))
    feasible_states = [s for s in range(len(counts)) if counts[s] and s.bit_count() == cardinality]
    feasible_states.sort(key=lambda s: (energies[s], -counts[s], s))
    best_sample = feasible_states[0] if feasible_states else None
    exact = exact_optimize(assets, cardinality, risk_aversion, dataset_id=dataset_id)
    exact_indices = tuple(i for i, name in enumerate(assets) if name in exact["selected_assets"])
    exact_state = sum(1 << i for i in exact_indices)
    exact_probability = float(probabilities[exact_state])
    feasible_probability = float(sum(probabilities[s] for s in range(len(probabilities))
                                     if s.bit_count() == cardinality))
    sampled_state = int(best_sample) if best_sample is not None else None
    selected_indices = tuple(i for i in range(len(assets))
                              if sampled_state is not None and (sampled_state >> i) & 1)
    expected, volatility = portfolio_metrics(selected_indices, means, covariance) if selected_indices else (0.0, 0.0)
    histogram = sorted(
        ({"bitstring": format(s, f"0{len(assets)}b")[::-1],
          "probability": float(probabilities[s]), "count": int(counts[s]),
          "feasible": s.bit_count() == cardinality, "energy": float(energies[s])}
         for s in range(len(counts)) if probabilities[s] > 1e-8),
        key=lambda item: (-item["probability"], item["bitstring"])
    )[:16]
    result = {
        "configuration": {"assets": assets, "cardinality": cardinality,
                          "risk_aversion": risk_aversion, "depth": depth,
                          "mixer": mixer, "optimizer": optimizer, "shots": shots,
                          "seed": seed, "grid_points": grid_points,
                          "readout_error": readout_error, "dataset_id": dataset_id},
        "selected_assets": [assets[i] for i in selected_indices],
        "bitstring": format(sampled_state, f"0{len(assets)}b")[::-1] if sampled_state is not None else "",
        "sampled_objective": float(energies[best_sample]) if best_sample is not None else None,
        "expected_return": expected, "volatility": volatility,
        "exact_reference": {"selected_assets": exact["selected_assets"],
                             "bitstring": exact["bitstring"],
                             "objective_value": exact["objective_value"]},
        "exact_solution_probability": exact_probability,
        "feasible_probability": feasible_probability,
        "sampled_feasible_rate": sum(counts[s] for s in feasible_states) / shots,
        "matches_exact_sample": bool(best_sample is not None and best_sample == exact_state),
        "objective_gap": (float(energies[best_sample] - exact["objective_value"])
                          if best_sample is not None else None),
        "parameter_evaluations": evaluations,
        "angles": {"gamma": gammas, "beta": betas},
        "histogram": histogram,
        "elapsed_seconds": time.perf_counter() - started,
        "noise_model": "Independent classical readout bit-flip channel" if readout_error else "Ideal readout",
        "mixer_note": ("Ring XY exchange mixer preserves Hamming weight and starts in the feasible "
                       "cardinality subspace." if mixer == "xy" else
                       "Standard transverse-field X mixer; cardinality is encouraged by the QUBO penalty."),
        "data_mode": "saved_synthetic_dataset" if dataset_id else "deterministic_synthetic",
        "limitations": ("Noiseless exact statevector simulation with optional readout-only bit flips. "
                        "No gate noise, decoherence, hardware execution, or quantum-advantage claim."),
    }
    save_experiment("QAOA research run", "qaoa_research", dataset_id,
                    result["configuration"], result)
    return result
