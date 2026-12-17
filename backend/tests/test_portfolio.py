from itertools import combinations

import numpy as np
import pytest

from quantumforge.data import sample_returns
from quantumforge.portfolio import build_qubo, exact_optimize, statistics


def test_sample_data_is_deterministic():
    names_a, returns_a = sample_returns()
    names_b, returns_b = sample_returns()
    assert names_a == names_b
    np.testing.assert_array_equal(returns_a, returns_b)


def test_statistics_shape_and_finite_values():
    means, covariance = statistics(["AURORA", "NOVA", "PULSE"])
    assert means.shape == (3,)
    assert covariance.shape == (3, 3)
    assert np.isfinite(means).all()
    assert np.isfinite(covariance).all()


def test_qubo_contains_all_pair_terms_and_cardinality():
    means, covariance = statistics(["AURORA", "NOVA", "PULSE"])
    qubo = build_qubo(["AURORA", "NOVA", "PULSE"], means, covariance, 2, 0.35)
    assert len(qubo["linear"]) == 3
    assert len(qubo["quadratic"]) == 3
    assert qubo["constraint"] == "sum(x) = 2"


def test_exact_optimizer_checks_every_feasible_subset():
    result = exact_optimize(["AURORA", "NOVA", "PULSE"], 2, 0.35)
    assert result["evaluated_candidates"] == len(list(combinations(range(3), 2)))
    assert len(result["selected_assets"]) == 2
    assert result["bitstring"].count("1") == 2
    assert sum(result["weights"].values()) == pytest.approx(1.0)


def test_unknown_asset_is_rejected():
    with pytest.raises(ValueError, match="Unknown asset"):
        statistics(["NOT_A_REAL_ASSET", "AURORA"])
