"""Demand forecasting: 7-day moving average vs simple exponential smoothing (alpha=0.3).

For every product both models are backtested over the last 28 days (backtestDays) using WAPE
(sum |actual - prediction| / sum actual); the model with the lower WAPE is selected automatically
and produces the next 7-day (horizonDays) daily forecast, used to recommend an order quantity:

    recommendedOrderQty = max(0, round(forecast_7d + safetyStock - stock))

No LSTM is used. The math mirrors the prototype's demandModel()/forecast() exactly.
"""
import math
from typing import Dict, List

from .schemas import ForecastBatchRequest, ForecastBatchResponse, ForecastInput, ForecastResult


def js_round(x: float) -> int:
    """JavaScript Math.round semantics (half rounds toward +infinity)."""
    if x >= 0:
        return int(math.floor(x + 0.5))
    return -int(math.floor(-x + 0.5))


def round4(x: float) -> float:
    return round(float(x) + 0.0, 4)


def demand_model(history: List[int], window: int = 7, alpha: float = 0.3, backtest_days: int = 28) -> Dict[str, float]:
    h = [max(0, int(x or 0)) for x in (history or [])]
    n = len(h)
    window = max(1, int(window or 7))
    alpha = min(1.0, max(0.0, float(alpha)))
    backtest_days = max(1, int(backtest_days or 28))

    tail = h[max(0, n - window):n]
    ma_daily = (sum(tail) / len(tail)) if tail else 0.0

    init_n = min(7, n)
    level = (sum(h[:init_n]) / init_n) if init_n else 0.0
    for i in range(init_n, n):
        level = alpha * h[i] + (1.0 - alpha) * level

    ma_err = 0.0
    es_err = 0.0
    actual_sum = 0.0
    start = max(window, n - backtest_days)
    for t in range(start, n):
        actual = h[t]
        actual_sum += actual
        ma_pred = sum(h[t - window:t]) / window

        in_n = min(7, t)
        lv = (sum(h[:in_n]) / in_n) if in_n else 0.0
        for j in range(in_n, t):
            lv = alpha * h[j] + (1.0 - alpha) * lv
        ma_err += abs(actual - ma_pred)
        es_err += abs(actual - lv)

    wape_ma = (ma_err / actual_sum) if actual_sum else 0.0
    wape_es = (es_err / actual_sum) if actual_sum else 0.0
    use_es = wape_es < wape_ma

    daily = max(0.0, level if use_es else ma_daily)
    model = "지수평활법" if use_es else "이동평균"
    wape = wape_es if use_es else wape_ma

    last = h[max(0, n - 7):n]
    last7_avg = (sum(last) / len(last)) if last else 0.0

    return {
        "daily": daily,
        "model": model,
        "wape": wape,
        "wape_ma": wape_ma,
        "wape_es": wape_es,
        "ma7": js_round(ma_daily * 7),
        "es7": js_round(level * 7),
        "last7_avg": last7_avg,
    }


def forecast_product(p: ForecastInput, req: ForecastBatchRequest) -> ForecastResult:
    m = demand_model(p.dailySales, req.window, req.alpha, req.backtestDays)
    horizon = max(1, int(req.horizonDays or 7))
    display = max(1, int(req.displayDays or 30))
    daily = m["daily"]

    f1 = js_round(daily)
    fh = js_round(daily * horizon)
    fd = js_round(daily * display)
    rec = max(0, js_round(daily * horizon + p.safetyStock - p.stock))

    last7 = m["last7_avg"]
    if daily > last7 * 1.05:
        direction = "UP"
    elif daily < last7 * 0.95:
        direction = "DOWN"
    else:
        direction = "FLAT"

    return ForecastResult(
        productId=p.productId,
        model=m["model"],
        wape=round4(m["wape"]),
        daily=round4(daily),
        ma7=int(m["ma7"]),
        es7=int(m["es7"]),
        m1=f1,
        p1=f1,
        m7=fh,
        p7=fh,
        m30=fd,
        p30=fd,
        forecast1=f1,
        forecast7=fh,
        forecast30=fd,
        recommendedOrderQty=rec,
        direction=direction,
        maWape=round4(m["wape_ma"]),
        esWape=round4(m["wape_es"]),
    )


def forecast_batch(req: ForecastBatchRequest) -> ForecastBatchResponse:
    results = [forecast_product(p, req) for p in req.products]
    return ForecastBatchResponse(source="ai", results=results)
