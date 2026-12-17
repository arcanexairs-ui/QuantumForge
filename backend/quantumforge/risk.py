"""Risk decomposition and correlation analytics for synthetic portfolio research."""
from __future__ import annotations

import numpy as np

from quantumforge.portfolio import statistics


def risk_report(assets: list[str], cardinality: int, risk_aversion: float = 0.35, dataset_id: str | None = None) -> dict:
    """Return annualized covariance/correlation and equal-weight portfolio risk attribution."""
    if not 2 <= len(assets) <= 8:
        raise ValueError("Risk analytics supports 2 to 8 assets.")
    if len(set(assets)) != len(assets):
        raise ValueError("Asset symbols must be unique.")
    if not 1 <= cardinality <= len(assets):
        raise ValueError("Cardinality must be between 1 and the number of assets.")
    means, covariance = statistics(assets, dataset_id)
    diagonal = np.sqrt(np.maximum(np.diag(covariance), 0.0))
    denom = np.outer(diagonal, diagonal)
    correlation = np.divide(covariance, denom, out=np.zeros_like(covariance), where=denom > 1e-15)
    correlation = np.clip(correlation, -1.0, 1.0)

    weights = np.full(len(assets), 1.0 / cardinality)
    weights[cardinality:] = 0.0
    portfolio_variance = float(weights @ covariance @ weights)
    portfolio_volatility = float(np.sqrt(max(portfolio_variance, 0.0)))
    marginal = covariance @ weights
    component = weights * marginal / portfolio_volatility if portfolio_volatility > 1e-15 else np.zeros_like(weights)
    total = float(component.sum())
    contributions = component / total if abs(total) > 1e-15 else np.zeros_like(component)

    surface = []
    if len(assets) >= 2:
        # Vary two allocation preferences while keeping every diagnostic
        # portfolio fully invested and inside the selected cardinality basket.
        for x in np.linspace(0.0, 1.0, 17):
            row = []
            for y in np.linspace(0.0, 1.0, 17):
                w = np.zeros(len(assets))
                if cardinality == 1:
                    w[0] = 1.0
                else:
                    total = x + y
                    if total > 1.0:
                        w[0], w[1] = x / total, y / total
                    elif cardinality > 2:
                        w[0], w[1] = x, y
                        w[2:cardinality] = (1.0 - total) / (cardinality - 2)
                    else:
                        w[0] = x + (1.0 - total) / 2.0
                        w[1] = y + (1.0 - total) / 2.0
                variance = float(w @ covariance @ w)
                row.append(float(np.sqrt(max(variance, 0.0))))
            surface.append(row)

    nodes = []
    for i, name in enumerate(assets):
        nodes.append({
            "symbol": name,
            "expected_return": float(means[i]),
            "volatility": float(diagonal[i]),
            "weight": float(weights[i]),
            "risk_contribution": float(contributions[i]),
            "selected": bool(i < cardinality),
        })
    edges = []
    for i in range(len(assets)):
        for j in range(i + 1, len(assets)):
            edges.append({
                "source": assets[i],
                "target": assets[j],
                "correlation": float(correlation[i, j]),
                "covariance": float(covariance[i, j]),
            })
    return {
        "data_mode": "saved_synthetic_dataset" if dataset_id else "deterministic_synthetic",
        "dataset_id": dataset_id,
        "annualization_days": 252,
        "assets": assets,
        "cardinality": cardinality,
        "risk_aversion": risk_aversion,
        "portfolio": {
            "weights": {name: float(weights[i]) for i, name in enumerate(assets)},
            "expected_return": float(weights @ means),
            "volatility": portfolio_volatility,
            "variance": portfolio_variance,
        },
        "nodes": nodes,
        "edges": edges,
        "correlation_matrix": [[float(v) for v in row] for row in correlation],
        "covariance_matrix": [[float(v) for v in row] for row in covariance],
        "volatility_surface": surface,
        "surface_axes": {"first_asset_weight": [float(v) for v in np.linspace(0, 1, 17)],
                         "second_asset_weight": [float(v) for v in np.linspace(0, 1, 17)]},
        "methodology": "Equal-weight selected assets; annualized sample covariance from deterministic synthetic daily returns. Risk contributions use Euler decomposition of portfolio volatility.",
        "caveat": "Synthetic educational data only. The surface is a two-weight diagnostic slice, not a complete optimized efficient frontier.",
    }
