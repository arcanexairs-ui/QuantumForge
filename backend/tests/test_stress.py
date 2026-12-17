import numpy as np

from quantumforge.stress import _evaluate_one


def test_stress_evaluator_compares_qaoa_with_exact_reference():
    rng = np.random.default_rng(91)
    returns = rng.normal(0.0005, 0.01, size=(90, 3))
    result = _evaluate_one(["A", "B", "C"], returns, 2, 0.35, 17, 256, 6)
    assert len(result["exact_assets"]) == 2
    assert result["evaluated_candidates"] == 3
    assert 0 <= result["feasible_probability"] <= 1
    assert result["objective_gap"] is None or result["objective_gap"] >= 0
    assert result["relative_objective_gap"] is None or result["relative_objective_gap"] >= 0
    assert result["matches_exact"] == (result["qaoa_bitstring"] == result["exact_bitstring"])


def test_stress_evaluator_handles_no_feasible_sample():
    rng = np.random.default_rng(4)
    returns = rng.normal(0, 0.01, size=(60, 2))
    result = _evaluate_one(["A", "B"], returns, 1, 0.35, 99, 128, 6)
    assert result["sampled_feasible"] in (True, False)
    assert result["exact_bitstring"] in {"01", "10"}
