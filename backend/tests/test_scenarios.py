import numpy as np
import pytest

from quantumforge.scenarios import generate_dataset, load_dataset


def test_generator_is_seeded_and_persists_dataset():
    first = generate_dataset("repeatable", ["A", "B", "C"], 80, 42, "normal", .0004, .01, .2, False)
    second = generate_dataset("repeatable", ["A", "B", "C"], 80, 42, "normal", .0004, .01, .2, False)
    names_a, returns_a, _ = load_dataset(first["id"])
    names_b, returns_b, _ = load_dataset(second["id"])
    assert names_a == names_b == ["A", "B", "C"]
    assert np.array_equal(returns_a, returns_b)
    assert first["observations"] == 80


def test_generator_supports_heavy_tails_and_regime_shift():
    item = generate_dataset("stress", ["A", "B"], 120, 7, "student_t", .0005, .02, .1, True)
    _, returns, config = load_dataset(item["id"])
    assert returns.shape == (120, 2)
    assert config["regime_shift"] is True
    assert np.isfinite(returns).all()


@pytest.mark.parametrize("assets,periods,distribution", [
    (["A"], 100, "normal"),
    (["A", "A"], 100, "normal"),
    (["A", "B"], 20, "normal"),
    (["A", "B"], 100, "invalid"),
])
def test_generator_rejects_invalid_inputs(assets, periods, distribution):
    with pytest.raises(ValueError):
        generate_dataset("invalid", assets, periods, 1, distribution, .0005, .01, .2, False)


def test_generator_rejects_non_psd_equicorrelation():
    with pytest.raises(ValueError, match="positive semidefinite"):
        generate_dataset("invalid correlation", ["A", "B", "C"], 80, 1, "normal", .0005, .01, -.8, False)


def test_missing_dataset_is_rejected():
    with pytest.raises(ValueError, match="not found"):
        load_dataset("missing-dataset-id")
