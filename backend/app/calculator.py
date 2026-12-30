"""Deterministic Python Net Profit Calculation Engine for RythuLabham.

CRITICAL PRINCIPLE:
LLMs must NEVER perform final financial calculations. Every gross value,
transportation cost, deduction, and estimated net return is computed here
deterministically with explicit validation, double-count prevention,
missing-data flags, and transparent assumptions.
"""

from __future__ import annotations

from datetime import date
from typing import List, Optional, Tuple

from app.models import (
    CalculationOptionInput,
    CalculationResult,
    ExpenseCertainty,
    ExpenseItem,
)

# Standard fallback regional freight assumption when neither override nor rate is supplied.
DEFAULT_BASE_TRANSPORT_INR = 300.0
DEFAULT_RATE_PER_KM_PER_QUINTAL = 1.2
DEFAULT_FAQ_MOISTURE_LIMIT = 17.0


def _round_inr(value: float) -> float:
    return round(float(value), 2)


def is_offer_expired(offer_valid_until: Optional[str], reference_date: Optional[date] = None) -> bool:
    if not offer_valid_until:
        return False
    ref = reference_date or date.today()
    try:
        expiry = date.fromisoformat(offer_valid_until[:10])
        return expiry < ref
    except ValueError:
        return False


def estimate_moisture_deduction_pct(
    moisture_pct: Optional[float],
    faq_limit: float = DEFAULT_FAQ_MOISTURE_LIMIT,
) -> Tuple[float, Optional[str], Optional[str]]:
    """Estimate moisture-related deduction percentage when grain exceeds FAQ limit."""
    if moisture_pct is None or moisture_pct <= faq_limit:
        return 0.0, None, None
    excess = moisture_pct - faq_limit
    if moisture_pct > 19.0:
        # Above 19%, gov centres typically ask to dry first; traders deduct heavily (~2% per extra %)
        pct = min(round(excess * 2.0, 2), 15.0)
        en = (
            f"Moisture is {moisture_pct:.1f}% (above 19%). Government centres may ask you to dry first; "
            f"estimated private deduction of {pct:.1f}% applied."
        )
        te = (
            f"తేమ {moisture_pct:.1f}% ఉంది (19% కంటే ఎక్కువ). ప్రభుత్వ కేంద్రాలు ముందుగా ఎండబెట్టమని అడగవచ్చు; "
            f"అంచనా తేమ తగ్గింపు {pct:.1f}% జోడించబడింది."
        )
        return pct, en, te
    pct = round(excess * 1.5, 2)
    en = (
        f"Moisture is {moisture_pct:.1f}% (FAQ limit 17%). Estimated {pct:.1f}% moisture deduction applied. "
        "Verify exact reading with a moisture meter before selling."
    )
    te = (
        f"తేమ {moisture_pct:.1f}% ఉంది (FAQ పరిమితి 17%). సుమారు {pct:.1f}% తేమ తగ్గింపు అంచనా వేయబడింది. "
        "అమ్మే ముందు తేమ మీటర్‌తో ఖచ్చితంగా పరీక్షించండి."
    )
    return pct, en, te


def calculate_option_net_return(
    quantity_quintals: float,
    option: CalculationOptionInput,
    moisture_pct: Optional[float] = None,
    reference_date: Optional[date] = None,
) -> CalculationResult:
    """Compute exact net return and transparent breakdown for a single selling option."""
    if quantity_quintals <= 0:
        raise ValueError("quantity_quintals must be greater than zero.")
    if option.price_per_quintal <= 0:
        raise ValueError("price_per_quintal must be greater than zero.")

    assumptions_en: List[str] = []
    assumptions_te: List[str] = []
    warnings_en: List[str] = []
    warnings_te: List[str] = []
    breakdown: List[ExpenseItem] = []

    has_estimated = False
    has_missing = False

    # 1. Gross selling value
    gross_value = _round_inr(quantity_quintals * option.price_per_quintal)

    # 2. Transportation cost (explicit override > formula > regional fallback)
    if option.transport_cost_override is not None:
        transport_cost = _round_inr(option.transport_cost_override)
        transport_certainty = (
            ExpenseCertainty.CONFIRMED if option.transport_confirmed else ExpenseCertainty.ESTIMATED
        )
        transport_note = (
            "Declared fixed transport cost"
            if option.transport_confirmed
            else "Estimated fixed transport cost (confirm with vehicle owner)"
        )
        if not option.transport_confirmed:
            has_estimated = True
    elif option.transport_cost_base is not None or option.transport_cost_per_km_per_qtl is not None:
        base = option.transport_cost_base if option.transport_cost_base is not None else 0.0
        rate = (
            option.transport_cost_per_km_per_qtl
            if option.transport_cost_per_km_per_qtl is not None
            else 0.0
        )
        transport_cost = _round_inr(base + (option.distance_km * rate * quantity_quintals))
        transport_certainty = ExpenseCertainty.ESTIMATED
        has_estimated = True
        transport_note = f"Base ₹{base:.0f} + {option.distance_km:.1f} km × ₹{rate:.2f}/km/qtl × {quantity_quintals:g} qtl"
        assumptions_en.append(f"Transport estimated using distance formula ({transport_note}).")
        assumptions_te.append(
            f"రవాణా ఖర్చు దూరం ఆధారంగా అంచనా వేయబడింది ({option.distance_km:.1f} కి.మీ × {quantity_quintals:g} క్వింటాళ్లు)."
        )
    else:
        if option.distance_km > 0:
            transport_cost = _round_inr(
                DEFAULT_BASE_TRANSPORT_INR
                + (option.distance_km * DEFAULT_RATE_PER_KM_PER_QUINTAL * quantity_quintals)
            )
            transport_certainty = ExpenseCertainty.MISSING
            has_estimated = True
            has_missing = True
            transport_note = "Missing quote — regional fallback used"
            warnings_en.append("Buyer transport cost was missing; regional estimate applied.")
            warnings_te.append("రవాణా ఖర్చు అందుబాటులో లేకపోవడంతో ప్రాంతీయ అంచనా ఉపయోగించబడింది.")
        else:
            transport_cost = 0.0
            transport_certainty = ExpenseCertainty.CONFIRMED
            transport_note = "Farm-gate pickup / 0 km"

    breakdown.append(
        ExpenseItem(
            label="Transportation",
            label_te="రవాణా ఖర్చు",
            amount=transport_cost,
            certainty=transport_certainty,
            note=transport_note,
        )
    )

    # 3. Loading cost (with double-count guard when included in transport)
    if option.loading_included_in_transport:
        loading_cost = 0.0
        assumptions_en.append("Loading is marked as included in transportation; ₹0 charged separately to prevent double-counting.")
        assumptions_te.append("లోడింగ్ ఖర్చు రవాణాలో కలిసి ఉంది కాబట్టి మళ్లీ లెక్కించలేదు (₹0).")
        breakdown.append(
            ExpenseItem(
                label="Loading (included in transport)",
                label_te="లోడింగ్ (రవాణాలో కలిసి ఉంది)",
                amount=0.0,
                certainty=ExpenseCertainty.CONFIRMED,
                note="Double-count prevention applied",
            )
        )
    else:
        loading_cost = _round_inr(
            option.loading_cost_total + (option.loading_cost_per_quintal * quantity_quintals)
        )
        certainty = ExpenseCertainty.CONFIRMED if option.transport_confirmed and loading_cost >= 0 else ExpenseCertainty.ESTIMATED
        if certainty == ExpenseCertainty.ESTIMATED and loading_cost > 0:
            has_estimated = True
        breakdown.append(
            ExpenseItem(
                label="Loading Charges",
                label_te="లోడింగ్ ఖర్చు",
                amount=loading_cost,
                certainty=certainty,
                note=f"₹{option.loading_cost_total:.0f} fixed + ₹{option.loading_cost_per_quintal:.2f}/qtl"
                if option.loading_cost_per_quintal > 0
                else "Estimated loading/hamali",
            )
        )

    # 4. Unloading cost
    unloading_cost = _round_inr(option.unloading_cost_total)
    if unloading_cost > 0:
        has_estimated = True
        breakdown.append(
            ExpenseItem(
                label="Unloading Charges",
                label_te="అన్‌లోడింగ్ ఖర్చు",
                amount=unloading_cost,
                certainty=ExpenseCertainty.ESTIMATED,
                note="Declared unloading expense",
            )
        )

    # 5. Labour / hamali cost
    labour_cost = _round_inr(option.labour_cost_total)
    if labour_cost > 0:
        has_estimated = True
        breakdown.append(
            ExpenseItem(
                label="Labour / Hamali",
                label_te="కూలీ / హమాలీ",
                amount=labour_cost,
                certainty=ExpenseCertainty.ESTIMATED,
                note="Weighment, stitching, or extra labour",
            )
        )

    # 6. Quality / moisture deduction
    auto_pct, moist_warn_en, moist_warn_te = estimate_moisture_deduction_pct(moisture_pct)
    effective_quality_pct = max(option.quality_deduction_pct, auto_pct)
    if moist_warn_en and auto_pct >= option.quality_deduction_pct:
        warnings_en.append(moist_warn_en)
        warnings_te.append(moist_warn_te or moist_warn_en)
    quality_deduction = _round_inr(gross_value * (effective_quality_pct / 100.0))
    if quality_deduction > 0:
        has_estimated = True
        breakdown.append(
            ExpenseItem(
                label=f"Quality / Moisture Deduction ({effective_quality_pct:.1f}%)",
                label_te=f"నాణ్యత / తేమ తగ్గింపు ({effective_quality_pct:.1f}%)",
                amount=quality_deduction,
                certainty=ExpenseCertainty.ESTIMATED,
                note="Estimated deduction above FAQ norm",
            )
        )

    # 7. Other declared deductions
    other_deductions = _round_inr(
        option.other_deductions_total + (option.other_deductions_per_quintal * quantity_quintals)
    )
    if other_deductions > 0:
        has_estimated = True
        breakdown.append(
            ExpenseItem(
                label="Other Deductions",
                label_te="ఇతర తగ్గింపులు",
                amount=other_deductions,
                certainty=ExpenseCertainty.ESTIMATED,
                note=option.deduction_notes or "Weighment / bag / commission deductions",
            )
        )

    # Total & Net Return
    total_expenses = _round_inr(
        transport_cost
        + loading_cost
        + unloading_cost
        + labour_cost
        + quality_deduction
        + other_deductions
    )
    estimated_net = _round_inr(gross_value - total_expenses)
    net_per_quintal = _round_inr(estimated_net / quantity_quintals)

    # Eligibility and expiration flags
    expired = option.is_expired or is_offer_expired(option.offer_valid_until, reference_date)
    if expired:
        warnings_en.append(f"Offer expired on {option.offer_valid_until}. Do not rely on this price.")
        warnings_te.append(f"ఈ ఆఫర్ {option.offer_valid_until} నాడు గడువు ముగిసింది. దీన్ని నమ్మవద్దు.")

    if not option.quantity_eligible:
        warnings_en.append("Harvest quantity is outside buyer's accepted quantity limits.")
        warnings_te.append("మీ ధాన్యం పరిమాణం ఈ కొనుగోలుదారు పరిమితికి బయట ఉంది.")

    if option.verification_status.value in ("unverified", "demo"):
        assumptions_en.append(
            "Verify final rate, moisture deduction, and payment timeline directly with the buyer before loading."
        )
        assumptions_te.append(
            "లోడ్ చేసే ముందు తుది ధర, తేమ తగ్గింపు మరియు చెల్లింపు సమయాన్ని కొనుగోలుదారుతో నిర్ధారించుకోండి."
        )

    return CalculationResult(
        option_id=option.option_id,
        buyer_name=option.buyer_name,
        buyer_name_te=option.buyer_name_te or option.buyer_name,
        buyer_type=option.buyer_type,
        location=option.location,
        district=option.district,
        quantity_quintals=quantity_quintals,
        price_per_quintal=_round_inr(option.price_per_quintal),
        distance_km=round(option.distance_km, 1),
        gross_selling_value=gross_value,
        transport_cost=transport_cost,
        loading_cost=loading_cost,
        unloading_cost=unloading_cost,
        labour_cost=labour_cost,
        quality_deduction=quality_deduction,
        other_deductions=other_deductions,
        total_selling_expenses=total_expenses,
        estimated_net_return=estimated_net,
        net_per_quintal=net_per_quintal,
        expense_breakdown=breakdown,
        assumptions=assumptions_en,
        assumptions_te=assumptions_te,
        warnings=warnings_en,
        warnings_te=warnings_te,
        has_estimated_costs=has_estimated,
        has_missing_data=has_missing,
        verification_status=option.verification_status,
        is_expired=expired,
        quantity_eligible=option.quantity_eligible,
        payment_terms=option.payment_terms,
        payment_terms_te=option.payment_terms_te or option.payment_terms,
        source=option.source,
        is_demo=option.is_demo,
    )


def compare_options(
    quantity_quintals: float,
    options: List[CalculationOptionInput],
    moisture_pct: Optional[float] = None,
    reference_date: Optional[date] = None,
) -> dict:
    """Calculate, rank, and identify highest-net, highest-quoted, and lowest-transport options."""
    results = [
        calculate_option_net_return(quantity_quintals, opt, moisture_pct=moisture_pct, reference_date=reference_date)
        for opt in options
    ]

    # Separate active/eligible from expired/ineligible
    active = [r for r in results if not r.is_expired and r.quantity_eligible]
    ranking_pool = active if active else results

    # Primary objective: highest estimated net return (tie-breaker: shorter distance, verified status)
    sorted_all = sorted(
        results,
        key=lambda r: (
            0 if (not r.is_expired and r.quantity_eligible) else 1,
            -r.estimated_net_return,
            r.distance_km,
        ),
    )

    recommended = (
        sorted(
            ranking_pool,
            key=lambda r: (-r.estimated_net_return, r.distance_km),
        )[0]
        if ranking_pool
        else None
    )
    highest_quoted = (
        max(ranking_pool, key=lambda r: r.price_per_quintal) if ranking_pool else None
    )
    lowest_transport = (
        min(ranking_pool, key=lambda r: r.transport_cost) if ranking_pool else None
    )

    return {
        "recommended": recommended,
        "ranked_options": sorted_all,
        "highest_quoted": highest_quoted,
        "lowest_transport": lowest_transport,
    }
