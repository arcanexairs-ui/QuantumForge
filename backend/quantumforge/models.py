from pydantic import BaseModel, Field


class OptimizeRequest(BaseModel):
    assets: list[str] = Field(default_factory=lambda: ["AURORA", "NOVA", "PULSE"], min_length=2, max_length=12)
    cardinality: int = Field(default=2, ge=1, le=12)
    risk_aversion: float = Field(default=0.35, ge=0.0, le=10.0)
    penalty: float | None = Field(default=None, gt=0.0)


class QAOARequest(OptimizeRequest):
    shots: int = Field(default=2048, ge=128, le=20000)
    grid_points: int = Field(default=18, ge=6, le=36)
    seed: int = Field(default=2026, ge=0, le=2**32 - 1)


class AssetStats(BaseModel):
    symbol: str
    expected_return: float
    volatility: float


class OptimizationResult(BaseModel):
    selected_assets: list[str]
    bitstring: str
    objective_value: float
    expected_return: float
    volatility: float
    cardinality: int
    method: str
    evaluated_candidates: int
    weights: dict[str, float]
    explanation: str


class QuboResponse(BaseModel):
    variables: list[str]
    linear: dict[str, float]
    quadratic: dict[str, float]
    penalty_strength: float
    constraint: str
    convention: str


class BenchmarkRequest(QAOARequest):
    repetitions: int = Field(default=5, ge=2, le=8)
    shots: int = Field(default=1024, ge=128, le=5000)
    grid_points: int = Field(default=12, ge=6, le=24)


class RiskRequest(OptimizeRequest):
    pass


class BacktestRequest(OptimizeRequest):
    periods: int = Field(default=252, ge=60, le=504)
    rebalance_every: int = Field(default=21, ge=1, le=63)
    initial_capital: float = Field(default=100000.0, ge=100.0, le=10000000.0)
