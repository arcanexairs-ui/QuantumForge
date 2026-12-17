"""Deterministic synthetic prices; no external market feed or API key required."""
from __future__ import annotations

import numpy as np

ASSET_NAMES = ["AURORA", "NOVA", "PULSE", "ORBIT", "HELIX", "VECTOR"]
_DAILY_MEANS = np.array([0.00072, 0.00048, 0.00091, 0.00034, 0.00061, 0.00055])
_DAILY_VOL = np.array([0.012, 0.009, 0.018, 0.007, 0.014, 0.011])


def sample_returns(periods: int = 252) -> tuple[list[str], np.ndarray]:
    """Return reproducible synthetic daily returns with modest cross-asset correlation."""
    rng = np.random.default_rng(20261217)
    common = rng.normal(0.0, 1.0, size=(periods, 1))
    idiosyncratic = rng.normal(0.0, 1.0, size=(periods, len(ASSET_NAMES)))
    returns = _DAILY_MEANS + _DAILY_VOL * (0.35 * common + np.sqrt(1 - 0.35**2) * idiosyncratic)
    return ASSET_NAMES.copy(), returns


def price_history(periods: int = 90) -> dict[str, list[dict[str, float | str]]]:
    names, returns = sample_returns(periods)
    prices = 100.0 * np.cumprod(1.0 + returns, axis=0)
    result: dict[str, list[dict[str, float | str]]] = {}
    for column, name in enumerate(names):
        result[name] = [
            {"day": f"D{index + 1:03d}", "price": round(float(value), 4)}
            for index, value in enumerate(prices[:, column])
        ]
    return result
