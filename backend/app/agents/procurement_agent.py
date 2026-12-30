"""Agent 3: Procurement Centre Agent.

Responsibilities:
- Identify nearby Andhra Pradesh government procurement centres (RBKs / PACS).
- Surface operating status, hours, moisture meter availability, and contact info.
- Never invent availability; explicitly flag unverified centres.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from app.database import db
from app.models import AgentTraceStep, ProcurementCentre


def run_procurement_agent(district: Optional[str] = None) -> Dict[str, Any]:
    started = time.perf_counter()

    raw_centres = db.list_docs("ProcurementCentres")
    all_centres = [ProcurementCentre(**doc) for doc in raw_centres]

    district_centres: List[ProcurementCentre] = []
    if district:
        district_centres = [
            c for c in all_centres if c.district.lower() == district.lower()
        ]
    centres = district_centres if district_centres else all_centres

    status_rank = {"open": 0, "limited": 1, "unverified": 2, "closed": 3}
    centres = sorted(centres, key=lambda c: status_rank.get(c.operating_status, 4))

    open_count = sum(1 for c in centres if c.operating_status == "open")
    unverified_count = sum(
        1 for c in centres if c.operating_status == "unverified" or c.verification_status.value == "unverified"
    )

    duration_ms = max(1, int((time.perf_counter() - started) * 1000))
    scope_name = district if district_centres else "Andhra Pradesh"

    summary_en = (
        f"Located {len(centres)} procurement centre(s) in {scope_name} "
        f"({open_count} demo-open, {unverified_count} require direct verification before transport)."
    )
    summary_te = (
        f"{scope_name} లో {len(centres)} కొనుగోలు కేంద్రాలు గుర్తించబడ్డాయి "
        f"({open_count} తెరిచి ఉన్నాయి - డెమో డేటా, {unverified_count} కేంద్రాలను వెళ్లే ముందు ఫోన్‌లో నిర్ధారించాలి)."
    )

    trace = AgentTraceStep(
        agent_id="procurement_agent",
        agent_name="Procurement Centre Agent",
        agent_name_te="కొనుగోలు కేంద్రాల ఏజెంట్",
        status="completed" if centres else "warning",
        duration_ms=duration_ms,
        summary=summary_en,
        summary_te=summary_te,
        data_source="ProcurementCentres Directory (Demo RBK Records)",
        highlights=[
            f"Centres found: {len(centres)}",
            f"Open (demo): {open_count}",
            f"Needs phone verification: {unverified_count}",
        ],
    )

    return {
        "centres": centres,
        "open_count": open_count,
        "unverified_count": unverified_count,
        "trace": trace,
    }
