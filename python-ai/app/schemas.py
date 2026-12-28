from typing import List, Optional

from pydantic import BaseModel, Field


# ------------------------------------------------------------------ forecast
class ForecastInput(BaseModel):
    productId: int
    name: str = ""
    category: str = ""
    stock: int = 0
    safetyStock: int = 0
    price: int = 0
    dailySales: List[int] = Field(default_factory=list)


class ForecastBatchRequest(BaseModel):
    today: Optional[str] = None
    horizonDays: int = 7
    displayDays: int = 30
    alpha: float = 0.3
    window: int = 7
    backtestDays: int = 28
    products: List[ForecastInput] = Field(default_factory=list)


class ForecastResult(BaseModel):
    productId: int
    model: str
    wape: float
    daily: float
    ma7: int
    es7: int
    m1: int
    p1: int
    m7: int
    p7: int
    m30: int
    p30: int
    forecast1: int
    forecast7: int
    forecast30: int
    recommendedOrderQty: int
    direction: str
    maWape: float
    esWape: float


class ForecastBatchResponse(BaseModel):
    source: str = "ai"
    results: List[ForecastResult] = Field(default_factory=list)


# ------------------------------------------------------------- recommendation
class Candidate(BaseModel):
    productId: int
    name: str = ""
    category: str = ""
    price: int = 0
    text: str = ""


class RecommendRequest(BaseModel):
    productId: int
    text: str = ""
    limit: int = 5
    candidates: List[Candidate] = Field(default_factory=list)


class RecommendItem(BaseModel):
    productId: int
    score: float
    reason: str


class RecommendResponse(BaseModel):
    items: List[RecommendItem] = Field(default_factory=list)
    source: str = "chroma"


# -------------------------------------------------------------------- chatbot
class ChatProduct(BaseModel):
    productId: int
    name: str
    category: str = ""
    brand: str = ""
    spec: Optional[str] = None
    price: int = 0
    stock: int = 0
    rating: float = 0.0
    onSale: bool = True


class ChatRequest(BaseModel):
    message: str
    userName: Optional[str] = None
    products: List[ChatProduct] = Field(default_factory=list)


class ChatSource(BaseModel):
    title: str
    section: str = ""


class ChatResponse(BaseModel):
    answer: str
    sources: List[ChatSource] = Field(default_factory=list)
    grounded: bool = False
    model: str = ""
