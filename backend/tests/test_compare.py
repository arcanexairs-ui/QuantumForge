import pytest

from quantumforge.compare import run_comparison


def test_comparison_reports_exact_reference_and_repeatable_trials():
    args = (["AURORA", "NOVA", "PULSE", "ORBIT"], 2, 0.35, 3, 150, 41)
    first = run_comparison(*args)
    second = run_comparison(*args)
    assert first["exact_reference"]["objective_value"] == second["exact_reference"]["objective_value"]
    assert [m["trial_objectives"] for m in first["methods"]] == [m["trial_objectives"] for m in second["methods"]]
    assert all(m["trials"] == 3 for m in first["methods"])
    assert first["candidate_count"] == 6


def test_comparison_rejects_invalid_cardinality():
    with pytest.raises(ValueError):
        run_comparison(["AURORA", "NOVA"], 2, 0.35, 3, 150, 41)
