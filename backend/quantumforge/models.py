from pydantic import BaseModel, Field


class OptimizeRequest(BaseModel):
    assets: list[str] = Field(default_factory=lambda: ["AURORA", "NOVA", "PULSE"], min_length=2, max_length=12)
    cardinality: int = Field(default=2, ge=1, le=12)
    risk_aversion: float = Field(default=0.35, ge=0.0, le=10.0)
    penalty: float | None = Field(default=None, gt=0.0)
    dataset_id: str | None = None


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


class DatasetGenerateRequest(BaseModel):
    name: str = Field(default="Scenario dataset", min_length=1, max_length=80)
    assets: list[str] = Field(default_factory=lambda: ["AURORA", "NOVA", "PULSE", "ORBIT"], min_length=2, max_length=12)
    periods: int = Field(default=252, ge=60, le=2000)
    seed: int = Field(default=20261217, ge=0, le=2**32 - 1)
    distribution: str = Field(default="normal")
    mean_daily: float = Field(default=0.0005, ge=-0.5, le=0.5)
    volatility: float = Field(default=0.012, ge=0.001, le=0.25)
    correlation: float = Field(default=0.3, ge=-0.9, le=0.9)
    regime_shift: bool = False


class DatasetEvaluateRequest(BaseModel):
    dataset_id: str
    cardinality: int = Field(default=2, ge=1, le=12)
    risk_aversion: float = Field(default=0.35, ge=0.0, le=10.0)


class ExperimentSaveRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    kind: str = Field(min_length=1, max_length=40)
    dataset_id: str | None = None
    config: dict = Field(default_factory=dict)
    result: dict = Field(default_factory=dict)


class StressTestRequest(BaseModel):
    assets: list[str] = Field(default_factory=lambda: ["AURORA", "NOVA", "PULSE", "ORBIT"], min_length=2, max_length=8)
    cardinality: int = Field(default=2, ge=1, le=8)
    scenarios: int = Field(default=6, ge=2, le=20)
    periods: int = Field(default=252, ge=60, le=1000)
    seed: int = Field(default=20261217, ge=0, le=2**32 - 1)
    distributions: list[str] = Field(default_factory=lambda: ["normal", "student_t", "fat_tail"], min_length=1, max_length=3)
    risk_aversion: float = Field(default=0.35, ge=0.0, le=10.0)
    shots: int = Field(default=512, ge=128, le=2048)
    grid_points: int = Field(default=8, ge=6, le=12)


class QAOAResearchRequest(BaseModel):
    dataset_id: str | None = None
    assets: list[str] = Field(default_factory=lambda: ["AURORA", "NOVA", "PULSE", "ORBIT"], min_length=2, max_length=8)
    cardinality: int = Field(default=2, ge=1, le=8)
    risk_aversion: float = Field(default=0.35, ge=0.0, le=10.0)
    depth: int = Field(default=1, ge=1, le=3)
    mixer: str = Field(default="xy")
    optimizer: str = Field(default="grid")
    shots: int = Field(default=2048, ge=128, le=10000)
    seed: int = Field(default=20261217, ge=0, le=2**32 - 1)
    grid_points: int = Field(default=12, ge=6, le=20)
    readout_error: float = Field(default=0.0, ge=0.0, le=0.25)


class AlgorithmComparisonRequest(BaseModel):
    dataset_id: str | None = None
    assets: list[str] = Field(default_factory=lambda: ["AURORA", "NOVA", "PULSE", "ORBIT"], min_length=2, max_length=10)
    cardinality: int = Field(default=2, ge=1, le=9)
    risk_aversion: float = Field(default=0.35, ge=0.0, le=10.0)
    trials: int = Field(default=8, ge=2, le=30)
    steps: int = Field(default=700, ge=100, le=5000)
    seed: int = Field(default=20261217, ge=0, le=2**32 - 1)
