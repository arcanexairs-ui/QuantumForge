"""Deterministic synthetic portfolio backtest with periodic rebalancing."""
from __future__ import annotations

import numpy as np

from quantumforge.data import sample_returns
from quantumforge.scenarios import load_dataset, save_experiment


def _performance_metrics(daily_returns: np.ndarray, values: np.ndarray) -> dict:
    periods = len(daily_returns)
    total_return = float(values[-1] / values[0] - 1.0)
    cagr = float((values[-1] / values[0]) ** (252.0 / periods) - 1.0)
    annualized_volatility = float(np.std(daily_returns, ddof=1) * np.sqrt(252.0))
    excess = daily_returns - 0.02 / 252.0
    daily_std = float(np.std(daily_returns, ddof=1))
    sharpe = float(np.mean(excess) / daily_std * np.sqrt(252.0)) if daily_std > 0 else 0.0
    downside = np.minimum(excess, 0.0)
    downside_deviation = float(np.sqrt(np.mean(downside ** 2)))
    sortino = float(np.mean(excess) / downside_deviation * np.sqrt(252.0)) if downside_deviation > 0 else 0.0
    peaks = np.maximum.accumulate(values)
    drawdowns = values / peaks - 1.0
    return {
        "total_return": total_return, "cagr": cagr,
        "annualized_volatility": annualized_volatility,
        "sharpe_ratio": sharpe, "sortino_ratio": sortino,
        "maximum_drawdown": float(np.min(drawdowns)),
        "ending_value": float(values[-1]),
    }


def _simulate(returns: np.ndarray, initial_capital: float, rebalance_every: int) -> tuple[np.ndarray, np.ndarray]:
    asset_count = returns.shape[1]
    weights = np.full(asset_count, 1.0 / asset_count, dtype=float)
    values = np.empty(len(returns) + 1, dtype=float)
    daily_portfolio_returns = np.empty(len(returns), dtype=float)
    values[0] = initial_capital
    for day, asset_returns in enumerate(returns):
        portfolio_return = float(weights @ asset_returns)
        daily_portfolio_returns[day] = portfolio_return
        values[day + 1] = values[day] * (1.0 + portfolio_return)
        drifted = weights * (1.0 + asset_returns)
        total = float(drifted.sum())
        weights = drifted / total if total > 0 else np.full(asset_count, 1.0 / asset_count)
        if (day + 1) % rebalance_every == 0:
            weights = np.full(asset_count, 1.0 / asset_count, dtype=float)
    return values, daily_portfolio_returns


def run_backtest(
    assets: list[str], cardinality: int, risk_aversion: float = 0.35,
    periods: int = 252, rebalance_every: int = 21,
    initial_capital: float = 100_000.0,
    dataset_id: str | None = None,
) -> dict:
    """Compare a selected equal-weight basket with an equal-weight universe benchmark."""
    del risk_aversion  # This transparent baseline is not an optimizer-generated allocation.
    if not 2 <= len(assets) <= 8:
        raise ValueError("Backtesting supports 2 to 8 assets.")
    if len(set(assets)) != len(assets):
        raise ValueError("Asset symbols must be unique.")
    if not 1 <= cardinality <= len(assets):
        raise ValueError("Cardinality must be between 1 and the number of assets.")
    if not 60 <= periods <= 504:
        raise ValueError("Periods must be between 60 and 504 trading days.")
    if not 1 <= rebalance_every <= 63:
        raise ValueError("Rebalance frequency must be between 1 and 63 trading days.")
    if not np.isfinite(initial_capital) or not 100.0 <= initial_capital <= 10_000_000.0:
        raise ValueError("Initial capital must be between 100 and 10,000,000 simulation units.")

    if dataset_id:
        available, all_returns, _ = load_dataset(dataset_id)
        if periods > len(all_returns):
            raise ValueError(f"Requested {periods} periods but selected dataset contains only {len(all_returns)} observations.")
        all_returns = all_returns[:periods]
    else:
        available, all_returns = sample_returns(periods)
    try:
        indices = [available.index(symbol) for symbol in assets]
    except ValueError as exc:
        raise ValueError(f"Unknown asset. Available assets: {', '.join(available)}") from exc

    universe_returns = all_returns[:, indices]
    strategy_assets = assets[:cardinality]
    strategy_values, strategy_daily = _simulate(universe_returns[:, :cardinality], initial_capital, rebalance_every)
    benchmark_values, benchmark_daily = _simulate(universe_returns, initial_capital, rebalance_every)
    strategy_drawdowns = strategy_values / np.maximum.accumulate(strategy_values) - 1.0
    benchmark_drawdowns = benchmark_values / np.maximum.accumulate(benchmark_values) - 1.0

    rolling_volatility = []
    for end in range(len(strategy_daily)):
        sample = strategy_daily[max(0, end - 20):end + 1]
        rolling_volatility.append(float(np.std(sample, ddof=1) * np.sqrt(252.0)) if len(sample) > 1 else 0.0)

    timeline = []
    for day in range(periods + 1):
        timeline.append({
            "day": f"D{day:03d}",
            "strategy_value": float(strategy_values[day]),
            "benchmark_value": float(benchmark_values[day]),
            "strategy_drawdown": float(strategy_drawdowns[day]),
            "benchmark_drawdown": float(benchmark_drawdowns[day]),
            "rolling_volatility": rolling_volatility[day - 1] if day else 0.0,
            "strategy_daily_return": float(strategy_daily[day - 1]) if day else 0.0,
            "benchmark_daily_return": float(benchmark_daily[day - 1]) if day else 0.0,
        })

    result = {
        "configuration": {
            "assets": assets, "strategy_assets": strategy_assets,
            "benchmark_assets": assets, "cardinality": cardinality,
            "periods": periods, "rebalance_every": rebalance_every,
            "initial_capital": initial_capital, "risk_free_rate": 0.02,
            "annualization_days": 252, "data_mode": "saved_synthetic_dataset" if dataset_id else "deterministic_synthetic",
            "dataset_id": dataset_id,
        },
        "strategy": _performance_metrics(strategy_daily, strategy_values),
        "benchmark": _performance_metrics(benchmark_daily, benchmark_values),
        "timeline": timeline,
        "methodology": (
            "The strategy holds an equal-weight basket of the first cardinality assets in the "
            "submitted order; the benchmark holds all submitted assets equally weighted. Both "
            "portfolios drift with daily returns and reset to equal weights at the same rebalance "
            "interval. Metrics use 252 trading days and a 2% annual risk-free-rate assumption. "
            "All returns are deterministic synthetic data, not historical market observations."
        ),
        "limitations": [
            "Synthetic returns do not represent real securities or forecast future performance.",
            "No transaction costs, taxes, slippage, liquidity limits, or market impact are modeled.",
            "The strategy is an equal-weight cardinality basket, not an optimizer-generated allocation.",
            "Sharpe and Sortino ratios are descriptive sample statistics and can be unstable.",
        ],
    }
    save_experiment("Synthetic backtest", "backtest", dataset_id,
                    result["configuration"], result)
    return result
