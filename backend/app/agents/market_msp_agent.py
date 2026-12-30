"""Agent 1: Market and MSP Agent.

Responsibilities:
- Retrieve current applicable paddy MSP reference records.
- Retrieve available mandi market prices for the farmer's district.
- Identify trend and compare government MSP baseline with private market ranges.
- Always expose date, source, and demo/official classification.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from app.database import db
from app.models import AgentTraceStep, MSPRecord, MarketPriceRecord


def run_market_msp_agent(
    district: Optional[str] = None,
    crop_type: str = "Paddy",
    grade: str = "Grade A",
) -> Dict[str, Any]:
    started = time.perf_counter()

    msp_raw = db.list_docs("MSPRecords")
    market_raw = db.list_docs("MarketPrices")

    msp_records = [
        MSPRecord(**doc)
        for doc in msp_raw
        if doc.get("crop_type", "Paddy").lower() == crop_type.lower()
    ]
    selected_msp: Optional[MSPRecord] = None
    for rec in msp_records:
        if rec.grade.lower() == grade.lower():
            selected_msp = rec
            break
    if not selected_msp and msp_records:
        selected_msp = msp_records[0]

    all_market = [
        MarketPriceRecord(**doc)
        for doc in market_raw
        if doc.get("crop_type", "Paddy").lower() == crop_type.lower()
    ]

    district_market: List[MarketPriceRecord] = []
    if district:
        district_market = [
            m for m in all_market if m.district.lower() == district.lower()
        ]
    active_market = district_market if district_market else all_market

    # Latest records for snapshot summary
    latest_date = max((m.date for m in active_market), default="")
    latest_records = [m for m in active_market if m.date == latest_date] if latest_date else active_market

    modal_avg = (
        round(sum(m.modal_price for m in latest_records) / len(latest_records), 2)
        if latest_records
        else 0.0
    )
    max_observed = max((m.max_price for m in latest_records), default=0.0)
    up_count = sum(1 for m in latest_records if m.trend == "up")
    trend_label = "rising" if up_count >= max(1, len(latest_records) // 2) else "stable"
    trend_te = "పెరుగుదల" if trend_label == "rising" else "స్థిరంగా ఉంది"

    msp_val = selected_msp.msp_per_quintal if selected_msp else 0.0
    spread_vs_msp = round(modal_avg - msp_val, 2) if (modal_avg and msp_val) else 0.0

    duration_ms = max(1, int((time.perf_counter() - started) * 1000))
    scope_label = district if district_market else "Andhra Pradesh"

    summary_en = (
        f"MSP reference ({selected_msp.grade if selected_msp else 'Paddy'}): ₹{msp_val:,.0f}/qtl "
        f"({selected_msp.season if selected_msp else 'N/A'}). "
        f"{scope_label} modal market price averages ₹{modal_avg:,.0f}/qtl (up to ₹{max_observed:,.0f}), "
        f"trend: {trend_label}."
    )
    summary_te = (
        f"MSP సూచన ధర ({selected_msp.grade if selected_msp else 'ధాన్యం'}): ₹{msp_val:,.0f}/క్వింటాల్. "
        f"{scope_label} మార్కెట్ సగటు ధర ₹{modal_avg:,.0f}/క్వింటాల్ (గరిష్టం ₹{max_observed:,.0f}), "
        f"ధరల ధోరణి: {trend_te}."
    )

    trace = AgentTraceStep(
        agent_id="market_msp_agent",
        agent_name="Market & MSP Agent",
        agent_name_te="మార్కెట్ & MSP ఏజెంట్",
        status="completed" if (selected_msp or latest_records) else "warning",
        duration_ms=duration_ms,
        summary=summary_en,
        summary_te=summary_te,
        data_source="MSPRecords + MarketPrices (Demo seed — verify latest notification)",
        highlights=[
            f"MSP Ref: ₹{msp_val:,.0f}/qtl ({selected_msp.notification_date if selected_msp else 'N/A'})",
            f"Avg Mandi Modal: ₹{modal_avg:,.0f}/qtl",
            f"Spread vs MSP: ₹{spread_vs_msp:+,.0f}/qtl",
            f"Trend: {trend_label.title()} ({latest_date or 'N/A'})",
        ],
    )

    return {
        "msp_reference": selected_msp,
        "all_msp": msp_records,
        "market_prices": latest_records,
        "modal_avg": modal_avg,
        "max_observed": max_observed,
        "spread_vs_msp": spread_vs_msp,
        "trend": trend_label,
        "trace": trace,
    }
