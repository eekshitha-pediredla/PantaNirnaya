"""Agent 2: Buyer Offer Agent.

Responsibilities:
- Retrieve active and expired buyer offers (rice mills, private traders, local buyers, gov centres).
- Validate quantity limits, expiry dates, availability, and verification status.
- Prepare structured inputs for the deterministic Python net-profit calculation engine.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from app.calculator import is_offer_expired
from app.database import db
from app.models import AgentTraceStep, BuyerOffer, CalculationOptionInput


def run_buyer_offer_agent(
    district: Optional[str] = None,
    quantity_quintals: float = 30.0,
    crop_type: str = "Paddy",
    include_expired: bool = True,
) -> Dict[str, Any]:
    started = time.perf_counter()

    raw_offers = db.list_docs("BuyerOffers")
    all_offers = [
        BuyerOffer(**doc)
        for doc in raw_offers
        if doc.get("accepted_crop", "Paddy").lower() == crop_type.lower()
    ]

    district_offers: List[BuyerOffer] = []
    if district:
        district_offers = [
            o for o in all_offers if o.district.lower() == district.lower()
        ]
    scoped_offers = district_offers if district_offers else all_offers
    fallback_wide = bool(district and not district_offers)

    calc_inputs: List[CalculationOptionInput] = []
    active_count = 0
    expired_count = 0
    unverified_count = 0

    for offer in scoped_offers:
        expired = is_offer_expired(offer.offer_valid_until) or offer.availability_status == "closed"
        qty_eligible = offer.min_quantity_quintals <= quantity_quintals <= offer.max_quantity_quintals
        if expired:
            expired_count += 1
            if not include_expired:
                continue
        else:
            active_count += 1
        if offer.verification_status.value in ("unverified",):
            unverified_count += 1

        calc_inputs.append(
            CalculationOptionInput(
                option_id=offer.id,
                buyer_name=offer.buyer_name,
                buyer_name_te=offer.buyer_name_te or offer.buyer_name,
                buyer_type=offer.buyer_type,
                district=offer.district,
                location=offer.location,
                price_per_quintal=offer.price_per_quintal,
                distance_km=offer.distance_km,
                transport_cost_override=offer.transport_cost_total_override,
                transport_cost_base=offer.transport_cost_base,
                transport_cost_per_km_per_qtl=offer.transport_cost_per_km_per_qtl,
                transport_confirmed=offer.transport_cost_confirmed,
                loading_cost_total=offer.loading_cost_total,
                loading_cost_per_quintal=offer.loading_cost_per_quintal,
                loading_included_in_transport=offer.loading_included_in_transport,
                unloading_cost_total=offer.unloading_cost_total,
                labour_cost_total=offer.labour_cost_total,
                other_deductions_total=offer.other_deductions_total,
                other_deductions_per_quintal=offer.other_deductions_per_quintal,
                deduction_notes=offer.deduction_notes,
                deduction_notes_te=offer.deduction_notes_te,
                verification_status=offer.verification_status,
                offer_valid_until=offer.offer_valid_until,
                is_expired=expired,
                quantity_eligible=qty_eligible,
                payment_terms=offer.payment_terms,
                payment_terms_te=offer.payment_terms_te,
                source=offer.source,
                is_demo=offer.is_demo,
            )
        )

    duration_ms = max(1, int((time.perf_counter() - started) * 1000))
    scope_text = (
        f"{district} (no exact district match — showing nearby AP districts)"
        if fallback_wide
        else (district or "Andhra Pradesh")
    )

    summary_en = (
        f"Found {active_count} active offer(s) and {expired_count} expired/closed offer(s) in {scope_text} "
        f"({unverified_count} unverified). Sent all options to deterministic net-profit engine."
    )
    summary_te = (
        f"{scope_text} లో {active_count} యాక్టివ్ ఆఫర్లు మరియు {expired_count} గడువు ముగిసిన ఆఫర్లు గుర్తించబడ్డాయి "
        f"({unverified_count} ధృవీకరించనివి). అన్నీ నికర లాభం లెక్కింపు ఇంజిన్‌కు పంపబడ్డాయి."
    )

    trace = AgentTraceStep(
        agent_id="buyer_offer_agent",
        agent_name="Buyer Offer Agent",
        agent_name_te="కొనుగోలుదారుల ఆఫర్ ఏజెంట్",
        status="warning" if active_count == 0 else "completed",
        duration_ms=duration_ms,
        summary=summary_en,
        summary_te=summary_te,
        data_source="BuyerOffers Collection (Verification & Expiry Checked)",
        highlights=[
            f"Active offers: {active_count}",
            f"Expired/closed flagged: {expired_count}",
            f"Unverified offers labelled: {unverified_count}",
            f"Quantity checked: {quantity_quintals:g} qtl",
        ],
    )

    return {
        "offers": scoped_offers,
        "calculation_inputs": calc_inputs,
        "active_count": active_count,
        "expired_count": expired_count,
        "unverified_count": unverified_count,
        "fallback_wide": fallback_wide,
        "trace": trace,
    }
