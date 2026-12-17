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



def test_qaoa_statevector_is_normalized_and_deterministic():
    from quantumforge.quantum import _energies, _qaoa_state, run_qaoa

    assets = ["AURORA", "NOVA", "PULSE"]
    means, covariance = statistics(assets)
    qubo = build_qubo(assets, means, covariance, 2, 0.35)
    energies = _energies(assets, qubo)
    state = _qaoa_state(energies, len(assets), 0.7, 0.4)
    assert np.linalg.norm(state) == pytest.approx(1.0)

    first = run_qaoa(assets, 2, 0.35, shots=256, grid_points=6, seed=42)
    second = run_qaoa(assets, 2, 0.35, shots=256, grid_points=6, seed=42)
    assert first == second
    assert first["method"] == "qaoa_numpy_statevector_p1"
    assert first["parameter_evaluations"] == 36
    assert first["shots"] == 256
    assert first["exact_reference"]["bitstring"].count("1") == 2
    assert first["histogram"]


def test_qaoa_rejects_oversized_register():
    from quantumforge.quantum import run_qaoa

    with pytest.raises(ValueError, match="2 to 8 assets"):
        run_qaoa(["AURORA"] * 9, 2, 0.35, shots=128, grid_points=6)


def test_qaoa_rejects_invalid_shot_count():
    from quantumforge.quantum import run_qaoa

    with pytest.raises(ValueError, match="Shots must"):
        run_qaoa(["AURORA", "NOVA"], 1, 0.35, shots=32, grid_points=6)


def test_default_qubo_penalty_makes_every_global_minimum_feasible():
    assets = ["AURORA", "NOVA", "PULSE"]
    means, covariance = statistics(assets)
    for cardinality in (1, 2, 3):
        qubo = build_qubo(assets, means, covariance, cardinality, 0.35)
        energies = []
        for state in range(1 << len(assets)):
            selected = [i for i in range(len(assets)) if (state >> i) & 1]
            energy = sum(qubo["linear"][assets[i]] for i in selected)
            energy += sum(
                qubo["quadratic"][f"{assets[i]}|{assets[j]}"]
                for i, j in combinations(selected, 2)
            )
            energies.append((float(energy), state.bit_count()))
        minimum = min(value for value, _ in energies)
        assert all(count == cardinality for value, count in energies if value == pytest.approx(minimum))


def test_qubo_rejects_penalty_that_cannot_guarantee_cardinality():
    assets = ["AURORA", "NOVA", "PULSE"]
    means, covariance = statistics(assets)
    with pytest.raises(ValueError, match="guarantee the cardinality constraint"):
        build_qubo(assets, means, covariance, 2, 0.35, penalty=0.01)


def test_qubo_feasible_energy_matches_equal_weight_portfolio_objective():
    from quantumforge.portfolio import portfolio_metrics

    assets = ["AURORA", "NOVA", "PULSE"]
    cardinality = 2
    risk_aversion = 0.35
    means, covariance = statistics(assets)
    qubo = build_qubo(assets, means, covariance, cardinality, risk_aversion)
    selected = (0, 2)
    expected_return, volatility = portfolio_metrics(selected, means, covariance)
    energy = sum(qubo["linear"][assets[i]] for i in selected)
    energy += qubo["quadratic"]["AURORA|PULSE"]
    assert energy + qubo["penalty_strength"] * cardinality**2 == pytest.approx(\n        -expected_return + risk_aversion * volatility**2\n    )
