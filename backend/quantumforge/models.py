from pydantic import BaseModel, Field


class OptimizeRequest(BaseModel):
    assets: list[str] = Field(default_factory=lambda: ["AURORA", "NOVA", "PULSE"], min_length=2, max_length=12)
    cardinality: int = Field(default=2, ge=1, le=12)
    risk_aversion: float = Field(default=0.35, ge=0.0, le=10.0)
    penalty: float | None = Field(default=None, gt=0.0)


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
