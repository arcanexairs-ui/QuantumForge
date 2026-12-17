import numpy as np
import pytest

from quantumforge.risk import risk_report


def test_risk_report_has_symmetric_correlation_and_consistent_risk_attribution():
    report = risk_report(["AURORA", "NOVA", "PULSE"], cardinality=2)
    matrix = np.asarray(report["correlation_matrix"])
    assert matrix.shape == (3, 3)
    assert np.allclose(matrix, matrix.T)
    assert np.allclose(np.diag(matrix), 1.0)
    assert len(report["nodes"]) == 3
    assert sum(node["risk_contribution"] for node in report["nodes"]) == pytest.approx(1.0)
    assert report["portfolio"]["volatility"] > 0
    assert len(report["volatility_surface"]) == 17
    assert all(len(row) == 17 for row in report["volatility_surface"])\n    assert min(min(row) for row in report["volatility_surface"]) > 0.0


def test_risk_report_marks_selected_equal_weight_assets():
    report = risk_report(["AURORA", "NOVA", "PULSE"], cardinality=2)
    assert [n["selected"] for n in report["nodes"]] == [True, True, False]
    assert [n["weight"] for n in report["nodes"]] == pytest.approx([0.5, 0.5, 0.0])


def test_risk_report_rejects_duplicate_symbols():
    with pytest.raises(ValueError, match="unique"):
        risk_report(["AURORA", "AURORA"], 1)


def test_risk_report_rejects_unsupported_universe_size():
    with pytest.raises(ValueError, match="2 to 8"):
        risk_report(["AURORA"], 1)


def test_risk_report_uses_saved_dataset_statistics():
    from quantumforge.scenarios import generate_dataset

    dataset = generate_dataset("risk integration", ["X", "Y", "Z"], 100, 51, "normal", .001, .02, .15, False)
    report = risk_report(["X", "Y", "Z"], cardinality=2, dataset_id=dataset["id"])
    assert report["dataset_id"] == dataset["id"]
    assert report["data_mode"] == "saved_synthetic_dataset"
    assert report["portfolio"]["volatility"] > 0
