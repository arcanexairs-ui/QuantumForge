"""Small-universe portfolio statistics, QUBO encoding, and exact baseline."""
from __future__ import annotations

from itertools import combinations
import numpy as np

from quantumforge.data import sample_returns
from quantumforge.scenarios import load_dataset


def statistics(assets: list[str], dataset_id: str | None = None) -> tuple[np.ndarray, np.ndarray]:
    if dataset_id:
        available, all_returns, _ = load_dataset(dataset_id)
    else:
        available, all_returns = sample_returns()
    indices = []
    for asset in assets:
        if asset not in available:
            raise ValueError(f"Unknown asset '{asset}'. Available assets: {', '.join(available)}")
        indices.append(available.index(asset))
    selected = all_returns[:, indices]
    # Annualization assumes 252 trading days. Synthetic data is used in this prototype.
    means = selected.mean(axis=0) * 252.0
    covariance = np.cov(selected, rowvar=False) * 252.0
    covariance = np.atleast_2d(covariance)
    return means, covariance


def portfolio_metrics(indices: tuple[int, ...], means: np.ndarray, covariance: np.ndarray) -> tuple[float, float]:
    weights = np.zeros(len(means), dtype=float)
    weights[list(indices)] = 1.0 / len(indices)
    expected_return = float(weights @ means)
    volatility = float(np.sqrt(max(0.0, weights @ covariance @ weights)))
    return expected_return, volatility


def build_qubo(assets: list[str], means: np.ndarray, covariance: np.ndarray,
               cardinality: int, risk_aversion: float, penalty: float | None = None) -> dict:
    """Minimize -mu*x + risk*x'cov*x + A(sum(x)-k)^2 for binary x."""
    n = len(assets)
    if not 1 <= cardinality <= n:
        raise ValueError("Cardinality must be between 1 and the number of assets.")
    scale = float(np.max(np.abs(means)) + risk_aversion * np.max(np.abs(covariance)) + 1.0)
    strength = float(penalty if penalty is not None else scale * (n + 1))
    linear: dict[str, float] = {}
    quadratic: dict[str, float] = {}
    for i, name in enumerate(assets):
        linear[name] = float(-means[i] + risk_aversion * covariance[i, i]
                             + strength * (1 - 2 * cardinality))
    for i in range(n):
        for j in range(i + 1, n):
            # x' Sigma x has symmetric off-diagonal contribution 2*cov_ij*x_i*x_j.
            quadratic[f"{assets[i]}|{assets[j]}"] = float(
                2 * risk_aversion * covariance[i, j] + 2 * strength
            )
    return {"variables": assets, "linear": linear, "quadratic": quadratic,
            "penalty_strength": strength,
            "constraint": f"sum(x) = {cardinality}",
            "convention": "minimize sum(linear_i*x_i) + sum(quadratic_ij*x_i*x_j); x_i in {0,1}"}


def exact_optimize(assets: list[str], cardinality: int, risk_aversion: float,
                   penalty: float | None = None, dataset_id: str | None = None) -> dict:
    means, covariance = statistics(assets, dataset_id)
    qubo = build_qubo(assets, means, covariance, cardinality, risk_aversion, penalty)
    best: tuple[float, tuple[int, ...]] | None = None
    evaluated = 0
    for selected in combinations(range(len(assets)), cardinality):
        evaluated += 1
        x = np.zeros(len(assets), dtype=float)
        x[list(selected)] = 1.0
        energy = float(sum(qubo["linear"][assets[i]] for i in selected))
        energy += float(sum(qubo["quadratic"][f"{assets[i]}|{assets[j]}"]
                            for i, j in combinations(selected, 2)))
        candidate = (energy, selected)
        if best is None or candidate < best:
            best = candidate
    assert best is not None
    energy, selected = best
    expected_return, volatility = portfolio_metrics(selected, means, covariance)
    selected_names = [assets[i] for i in selected]
    weights = {name: (1.0 / cardinality if name in selected_names else 0.0) for name in assets}
    return {
        "selected_assets": selected_names,
        "bitstring": "".join("1" if i in selected else "0" for i in range(len(assets))),
        "objective_value": energy,
        "expected_return": expected_return,
        "volatility": volatility,
        "cardinality": cardinality,
        "method": "exact_classical_enumeration",
        "evaluated_candidates": evaluated,
        "weights": weights,
        "explanation": "Exact enumeration checks every portfolio satisfying the cardinality constraint. "
                       "This is the reference optimum for this small synthetic instance; it is not a "
                       "quantum result or an investment recommendation.",
    }
