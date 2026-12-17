"""Scenario dataset generator and lightweight persistent research registry."""
from __future__ import annotations

import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

DB_PATH = Path(os.getenv("QUANTUMFORGE_DB_PATH", str(Path(__file__).resolve().parents[2] / "quantumforge.sqlite3"))).expanduser()


@contextmanager
def _db():
    """Yield a transaction-scoped SQLite connection and always close it."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("""CREATE TABLE IF NOT EXISTS datasets (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL,
            config TEXT NOT NULL, symbols TEXT NOT NULL, returns TEXT NOT NULL
        )""")
        connection.execute("""CREATE TABLE IF NOT EXISTS experiments (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
            created_at TEXT NOT NULL, dataset_id TEXT, config TEXT NOT NULL,
            result TEXT NOT NULL
        )""")
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def generate_dataset(name: str, assets: list[str], periods: int, seed: int,
                     distribution: str, mean_daily: float, volatility: float,
                     correlation: float, regime_shift: bool) -> dict:
    if not 2 <= len(assets) <= 12 or len(set(assets)) != len(assets):
        raise ValueError("Provide 2–12 unique asset symbols.")
    if not 60 <= periods <= 2000:
        raise ValueError("Periods must be between 60 and 2,000.")
    if distribution not in {"normal", "student_t", "fat_tail"}:
        raise ValueError("Unsupported return distribution.")
    if not -0.5 <= mean_daily <= 0.5 or not 0.001 <= volatility <= 0.25:
        raise ValueError("Mean or volatility is outside supported bounds.")
    if not -0.9 <= correlation <= 0.9:
        raise ValueError("Correlation must be between -0.9 and 0.9.")
    rng = np.random.default_rng(seed)
    n = len(assets)
    corr = np.full((n, n), correlation, dtype=float)
    np.fill_diagonal(corr, 1.0)
    eig = np.linalg.eigvalsh(corr)
    if eig.min() < -1e-8:
        raise ValueError("The selected equicorrelation matrix is not positive semidefinite for this asset count.")
    factor = np.linalg.cholesky(corr)
    if distribution == "normal":
        shocks = rng.normal(size=(periods, n))
    elif distribution == "student_t":
        shocks = rng.standard_t(df=5, size=(periods, n)) / np.sqrt(5 / 3)
    else:
        shocks = rng.standard_t(df=3, size=(periods, n)) / np.sqrt(3)
    samples = shocks @ factor.T
    means = np.full(n, mean_daily)
    vols = np.full(n, volatility)
    if regime_shift:
        split = periods // 2
        samples[split:] *= 1.8
        samples[split:] += 0.0002 / volatility
    returns = means + vols * samples
    dataset_id = str(uuid.uuid4())
    config = {"distribution": distribution, "mean_daily": mean_daily, "volatility": volatility,
              "correlation": correlation, "regime_shift": regime_shift, "seed": seed, "periods": periods}
    created = datetime.now(timezone.utc).isoformat()
    with _db() as db:
        db.execute("INSERT INTO datasets VALUES (?, ?, ?, ?, ?, ?)",
                   (dataset_id, name[:80], created, json.dumps(config), json.dumps(assets), json.dumps(returns.tolist())))
    return {"id": dataset_id, "name": name[:80], "created_at": created, "symbols": assets,
            "config": config, "observations": periods, "data_mode": "generated_synthetic",
            "preview": [{"day": f"D{i+1:03d}", **{assets[j]: float(returns[i,j]) for j in range(n)}} for i in range(min(12, periods))]}


def list_datasets() -> list[dict]:
    with _db() as db:
        rows = db.execute("SELECT id,name,created_at,config,symbols,returns FROM datasets ORDER BY created_at DESC").fetchall()
    return [{"id":r["id"],"name":r["name"],"created_at":r["created_at"],"config":json.loads(r["config"]),
             "symbols":json.loads(r["symbols"]),"observations":len(json.loads(r["returns"]))} for r in rows]


def load_dataset(dataset_id: str) -> tuple[list[str], np.ndarray, dict]:
    with _db() as db:
        row = db.execute("SELECT * FROM datasets WHERE id=?", (dataset_id,)).fetchone()
    if row is None:
        raise ValueError("Dataset not found.")
    return json.loads(row["symbols"]), np.asarray(json.loads(row["returns"]), dtype=float), json.loads(row["config"])


def save_experiment(name: str, kind: str, dataset_id: str | None, config: dict, result: dict) -> dict:
    record_id = str(uuid.uuid4())
    created = datetime.now(timezone.utc).isoformat()
    with _db() as db:
        db.execute("INSERT INTO experiments VALUES (?, ?, ?, ?, ?, ?, ?)",
                   (record_id, name[:100], kind[:40], created, dataset_id, json.dumps(config), json.dumps(result)))
    return {"id": record_id, "name": name[:100], "kind": kind, "created_at": created,
            "dataset_id": dataset_id, "config": config, "result": result}


def list_experiments() -> list[dict]:
    with _db() as db:
        rows = db.execute("SELECT id,name,kind,created_at,dataset_id,config,result FROM experiments ORDER BY created_at DESC").fetchall()
    return [{"id":r["id"],"name":r["name"],"kind":r["kind"],"created_at":r["created_at"],
             "dataset_id":r["dataset_id"],"config":json.loads(r["config"]),"result":json.loads(r["result"])} for r in rows]
