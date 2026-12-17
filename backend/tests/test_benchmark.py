import pytest

from quantumforge.benchmark import run_benchmark


def test_benchmark_reports_reproducible_trials_and_exact_reference():
    result = run_benchmark(
        ["AURORA", "NOVA", "PULSE"],
        cardinality=2,
        risk_aversion=0.35,
        repetitions=2,
        shots=128,
        grid_points=6,
        seed=17,
    )
    assert result["classical"]["evaluated_candidates"] == 3
    assert result["qaoa"]["runs"] == 2
    assert result["qaoa"]["total_parameter_evaluations"] == 72
    assert 0.0 <= result["qaoa"]["exact_match_rate"] <= 1.0
    assert len(result["trials"]) == 2
    assert all(t["seed"] in (17, 18) for t in result["trials"])
    assert all(t["absolute_objective_gap"] is not None for t in result["trials"])


def test_benchmark_rejects_duplicate_assets():
    with pytest.raises(ValueError, match="unique"):
        run_benchmark(
            ["AURORA", "AURORA"], 1, 0.35,
            repetitions=2, shots=128, grid_points=6,
        )


def test_benchmark_rejects_too_many_repetitions():
    with pytest.raises(ValueError, match="Repetitions"):
        run_benchmark(
            ["AURORA", "NOVA"], 1, 0.35,
            repetitions=9, shots=128, grid_points=6,
        )


def test_benchmark_uses_saved_dataset_for_both_solvers(monkeypatch):
    import quantumforge.benchmark as benchmark_module
    captured = {}
    monkeypatch.setattr(benchmark_module, "save_experiment", lambda name, kind, dataset_id, config, result: captured.update(dataset_id=dataset_id, kind=kind))
    from quantumforge.scenarios import generate_dataset

    dataset = generate_dataset("benchmark integration", ["X", "Y", "Z"], 100, 71, "normal", .001, .02, .15, False)
    result = run_benchmark(
        ["X", "Y", "Z"], cardinality=2, risk_aversion=.35,
        repetitions=2, shots=128, grid_points=6, seed=19,
        dataset_id=dataset["id"],
    )
    assert result["configuration"]["dataset_id"] == dataset["id"]
    assert captured == {"dataset_id": dataset["id"], "kind": "benchmark"}
    assert result["classical"]["evaluated_candidates"] == 3
    assert len(result["trials"]) == 2
