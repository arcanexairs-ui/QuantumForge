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


def test_comparison_persists_saved_dataset_context(monkeypatch):
    from quantumforge.scenarios import generate_dataset
    import quantumforge.compare as compare_module

    captured = {}
    monkeypatch.setattr(
        compare_module,
        "save_experiment",
        lambda name, kind, dataset_id, config, result: captured.update(
            dataset_id=dataset_id, kind=kind, config=config
        ),
    )
    dataset = generate_dataset(
        "comparison persistence", ["X", "Y", "Z"], 100, 91,
        "normal", .001, .02, .15, False,
    )
    result = run_comparison(
        ["X", "Y", "Z"], 1, .35, 2, 100, 43, dataset_id=dataset["id"]
    )

    assert result["data_mode"] == "saved_synthetic_dataset"
    assert captured["dataset_id"] == dataset["id"]
    assert captured["kind"] == "algorithm_comparison"
    assert captured["config"]["seed"] == 43
