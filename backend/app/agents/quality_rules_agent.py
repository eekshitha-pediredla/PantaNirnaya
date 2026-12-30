"""Agent 4: Quality and Rules Agent (RAG-backed).

Responsibilities:
- Retrieve official paddy quality, moisture, FAQ, and eligibility rules via RAG.
- Assess farmer's moisture level against the 17% FAQ limit.
- Highlight required RBK documents and receipt/weighment precautions.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from app.calculator import estimate_moisture_deduction_pct
from app.database import db
from app.models import AgentTraceStep, QualityRule
from app.rag import rag_engine


def run_quality_rules_agent(
    query_text: str,
    moisture_pct: Optional[float] = None,
) -> Dict[str, Any]:
    started = time.perf_counter()

    rag_chunks = rag_engine.retrieve(query_text, top_k=3)
    rules = [QualityRule(**doc) for doc in db.list_docs("QualityRules")]

    deduction_pct, moist_en, moist_te = estimate_moisture_deduction_pct(moisture_pct)

    if moisture_pct is None:
        advisory_en = (
            "Check grain moisture before loading. Government FAQ limit is 17%; above 17%, "
            "buyers may apply deductions or ask to sun-dry. Keep Aadhaar, Pattadar Passbook/CCRC, "
            "and e-Crop record ready if selling at an RBK."
        )
        advisory_te = (
            "లోడ్ చేసే ముందు ధాన్యం తేమను తప్పకుండా తనిఖీ చేయండి. ప్రభుత్వ FAQ పరిమితి 17%. "
            "17% కంటే ఎక్కువ తేమ ఉంటే తగ్గింపులు పడతాయి. RBK లో అమ్మాలంటే ఆధార్, పట్టాదార్ పాస్‌బుక్, "
            "ఇ-పంట నమోదు పత్రాలు సిద్ధంగా ఉంచుకోండి."
        )
        status = "completed"
    elif moisture_pct <= 17.0:
        advisory_en = (
            f"Moisture ({moisture_pct:.1f}%) meets the 17% FAQ limit. No moisture penalty expected; "
            "still request a printed weighment receipt showing meter reading."
        )
        advisory_te = (
            f"మీ ధాన్యం తేమ ({moisture_pct:.1f}%) ప్రభుత్వ 17% పరిమితిలోపు ఉంది. తేమ తగ్గింపు ఉండకపోవచ్చు. "
            "అయినా అమ్మేటప్పుడు తేమ రీడింగ్‌తో కూడిన రసీదు తీసుకోండి."
        )
        status = "completed"
    else:
        advisory_en = moist_en or "Moisture exceeds 17% FAQ threshold; verify deductions before sale."
        advisory_te = moist_te or "తేమ 17% కంటే ఎక్కువగా ఉంది; అమ్మే ముందు తగ్గింపులు నిర్ధారించుకోండి."
        status = "warning"

    duration_ms = max(1, int((time.perf_counter() - started) * 1000))
    rag_sources: List[Dict[str, str]] = [
        {"id": c["id"], "title": c["title"], "source": c["source"]}
        for c in rag_chunks
    ]

    trace = AgentTraceStep(
        agent_id="quality_rules_agent",
        agent_name="Quality & Rules Agent (RAG)",
        agent_name_te="నాణ్యత & నియమాల ఏజెంట్ (RAG)",
        status=status,
        duration_ms=duration_ms,
        summary=f"Retrieved {len(rag_chunks)} official rule section(s). {advisory_en}",
        summary_te=f"{len(rag_chunks)} అధికారిక నియమ విభాగాలు పరిశీలించబడ్డాయి. {advisory_te}",
        data_source="RAG: ap_paddy_procurement_rules.md + QualityRules",
        highlights=[
            "FAQ Moisture limit: <= 17.0%",
            f"Estimated moisture penalty: {deduction_pct:.1f}%"
            if moisture_pct is not None
            else "Moisture reading not provided (verify before loading)",
            f"RAG chunks matched: {len(rag_chunks)}",
        ],
    )

    return {
        "rules": rules,
        "rag_chunks": rag_chunks,
        "rag_sources": rag_sources,
        "moisture_deduction_pct": deduction_pct,
        "advisory_en": advisory_en,
        "advisory_te": advisory_te,
        "trace": trace,
    }
