import numpy as np

from quantumforge.research import _layered_state, _xy_mixer


def test_xy_mixer_preserves_norm_and_hamming_weight():
    n = 4
    state = np.zeros(1 << n, dtype=np.complex128)
    feasible = [i for i in range(1 << n) if i.bit_count() == 2]
    state[feasible] = 1 / np.sqrt(len(feasible))
    mixed = _xy_mixer(state, n, 0.37)
    assert np.isclose(np.linalg.norm(mixed), 1.0)
    assert all(abs(mixed[i]) < 1e-12 for i in range(1 << n) if i.bit_count() != 2)


def test_xy_layered_state_stays_in_feasible_subspace():
    energies = np.linspace(-1, 2, 16)
    state = _layered_state(energies, 4, [0.2, 0.7], [0.3, 0.4], "xy", 2)
    probabilities = np.abs(state) ** 2
    assert np.isclose(probabilities.sum(), 1.0)
    assert np.isclose(sum(probabilities[i] for i in range(16) if i.bit_count() == 2), 1.0)
    assert np.isclose(sum(probabilities[i] for i in range(16) if i.bit_count() != 2), 0.0)


def test_x_mixer_layered_state_is_normalized():
    energies = np.linspace(-1, 2, 8)
    state = _layered_state(energies, 3, [0.2], [0.3], "x", 1)
    assert np.isclose(np.linalg.norm(state), 1.0)



def test_qaoa_research_route_passes_dataset_id(monkeypatch):
    from quantumforge import main
    from quantumforge.models import QAOAResearchRequest

    captured = {}

    def fake_run_research(*args):
        captured["args"] = args
        return {"ok": True}

    monkeypatch.setattr(main, "run_research", fake_run_research)
    request = QAOAResearchRequest(assets=["AURORA", "NOVA"], dataset_id="dataset-123")

    assert main.qaoa_research(request) == {"ok": True}
    assert captured["args"][-1] == "dataset-123"


def test_qaoa_research_persists_selected_dataset(monkeypatch):
    import quantumforge.research as research

    captured = {}
    monkeypatch.setattr(
        research,
        "statistics",
        lambda assets, dataset_id: (
            np.array([0.10, 0.12]),
            np.array([[0.04, 0.01], [0.01, 0.05]]),
        ),
    )
    monkeypatch.setattr(
        research,
        "exact_optimize",
        lambda *args, **kwargs: {
            "selected_assets": ["AURORA"],
            "bitstring": "10",
            "objective_value": -0.1,
        },
    )
    monkeypatch.setattr(
        research,
        "save_experiment",
        lambda name, kind, dataset_id, config, result: captured.update(
            dataset_id=dataset_id, config=config, result=result
        ),
    )

    result = research.run_research(
        ["AURORA", "NOVA"], 1, 0.35, 1, "xy", "grid", 128, 41, 6, 0.0,
        "dataset-123",
    )

    assert captured["dataset_id"] == "dataset-123"
    assert captured["config"]["dataset_id"] == "dataset-123"
    assert result["data_mode"] == "saved_synthetic_dataset"
