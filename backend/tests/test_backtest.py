import numpy as np
import pytest

from quantumforge.backtest import run_backtest


def test_backtest_is_deterministic_and_has_complete_timeline():
    first = run_backtest(["AURORA", "NOVA", "PULSE"], 2, periods=90, rebalance_every=21)
    second = run_backtest(["AURORA", "NOVA", "PULSE"], 2, periods=90, rebalance_every=21)
    assert first == second
    assert len(first["timeline"]) == 91
    assert first["timeline"][0]["strategy_value"] == 100_000.0
    assert first["configuration"]["strategy_assets"] == ["AURORA", "NOVA"]
    assert first["strategy"]["ending_value"] == pytest.approx(first["timeline"][-1]["strategy_value"])


def test_backtest_metrics_are_finite_and_drawdown_nonpositive():
    result = run_backtest(["AURORA", "NOVA", "PULSE"], 2, periods=120)
    for portfolio in (result["strategy"], result["benchmark"]):
        assert all(np.isfinite(value) for value in portfolio.values())
        assert portfolio["maximum_drawdown"] <= 0
        assert portfolio["annualized_volatility"] >= 0


def test_backtest_rebalance_frequency_changes_path():
    monthly = run_backtest(["AURORA", "NOVA", "PULSE"], 2, periods=90, rebalance_every=21)
    daily = run_backtest(["AURORA", "NOVA", "PULSE"], 2, periods=90, rebalance_every=1)
    assert monthly["timeline"] != daily["timeline"]


@pytest.mark.parametrize("kwargs", [
    {"periods": 20}, {"periods": 600}, {"rebalance_every": 0}, {"initial_capital": 10},
])
def test_backtest_rejects_invalid_configuration(kwargs):
    with pytest.raises(ValueError):
        run_backtest(["AURORA", "NOVA", "PULSE"], 2, **kwargs)


def test_backtest_rejects_duplicate_and_unknown_assets():
    with pytest.raises(ValueError, match="unique"):
        run_backtest(["AURORA", "AURORA"], 1)
    with pytest.raises(ValueError, match="Unknown asset"):
        run_backtest(["UNKNOWN", "NOVA"], 1)


def test_backtest_uses_saved_dataset_and_rejects_longer_window(monkeypatch):
    import quantumforge.backtest as backtest_module
    captured = {}
    monkeypatch.setattr(backtest_module, "save_experiment", lambda name, kind, dataset_id, config, result: captured.update(dataset_id=dataset_id, kind=kind))
    from quantumforge.scenarios import generate_dataset

    dataset = generate_dataset("backtest integration", ["X", "Y", "Z"], 100, 61, "normal", .001, .02, .15, False)
    result = run_backtest(["X", "Y", "Z"], 2, periods=90, dataset_id=dataset["id"])
    assert result["configuration"]["dataset_id"] == dataset["id"]
    assert result["configuration"]["data_mode"] == "saved_synthetic_dataset"
    assert captured == {"dataset_id": dataset["id"], "kind": "backtest"}
    assert len(result["timeline"]) == 91
    with pytest.raises(ValueError, match="contains only"):
        run_backtest(["X", "Y", "Z"], 2, periods=120, dataset_id=dataset["id"])
