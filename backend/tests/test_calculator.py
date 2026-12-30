"""Unit and integration tests for RythuLabham's deterministic engine, RAG, and multi-agent pipeline."""

from __future__ import annotations

import asyncio
import sys
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.agents.coordinator_agent import parse_farmer_query, run_coordinator
from app.calculator import (
    calculate_option_net_return,
    compare_options,
    estimate_moisture_deduction_pct,
    is_offer_expired,
)
from app.main import app
from app.models import (
    AssistantQueryRequest,
    BuyerType,
    CalculationOptionInput,
    VerificationStatus,
)
from app.rag import rag_engine


def test_exact_net_profit_math_from_spec():
    """Verify exact arithmetic from the RythuLabham specification example (30 quintals)."""
    opt_a = CalculationOptionInput(
        option_id="buyer-a",
        buyer_name="Buyer A",
        buyer_type=BuyerType.RICE_MILL,
        price_per_quintal=2450,
        distance_km=35,
        transport_cost_override=1500,
        transport_confirmed=True,
        loading_cost_total=400,
        other_deductions_total=500,
        verification_status=VerificationStatus.VERIFIED,
    )
    opt_b = CalculationOptionInput(
        option_id="buyer-b",
        buyer_name="Buyer B",
        buyer_type=BuyerType.RICE_MILL,
        price_per_quintal=2400,
        distance_km=8,
        transport_cost_override=500,
        transport_confirmed=True,
        loading_cost_total=300,
        other_deductions_total=200,
        verification_status=VerificationStatus.VERIFIED,
    )

    res_a = calculate_option_net_return(30, opt_a)
    assert res_a.gross_selling_value == 73500.0
    assert res_a.total_selling_expenses == 2400.0
    assert res_a.estimated_net_return == 71100.0

    res_b = calculate_option_net_return(30, opt_b)
    assert res_b.gross_selling_value == 72000.0
    assert res_b.total_selling_expenses == 1000.0
    assert res_b.estimated_net_return == 71000.0

    comp = compare_options(30, [opt_b, opt_a])
    assert comp["recommended"].option_id == "buyer-a"
    assert comp["lowest_transport"].option_id == "buyer-b"


def test_highest_quoted_is_not_always_highest_net():
    """Distant mill quotes higher price per quintal but yields LESS net profit after expenses."""
    distant = CalculationOptionInput(
        option_id="distant",
        buyer_name="Distant Mega Mill",
        price_per_quintal=2460,
        distance_km=46,
        transport_cost_override=2700,
        loading_cost_total=600,
        unloading_cost_total=450,
        labour_cost_total=300,
        other_deductions_total=1200,
    )
    local = CalculationOptionInput(
        option_id="local",
        buyer_name="Local Co-op Mill",
        price_per_quintal=2410,
        distance_km=6.5,
        transport_cost_override=650,
        transport_confirmed=True,
        loading_cost_total=350,
        other_deductions_total=300,
    )
    comp = compare_options(30, [distant, local])
    assert comp["highest_quoted"].option_id == "distant"
    assert comp["recommended"].option_id == "local"
    assert comp["recommended"].estimated_net_return > comp["highest_quoted"].estimated_net_return


def test_double_count_prevention_when_loading_included():
    opt = CalculationOptionInput(
        option_id="inc",
        buyer_name="All-Inclusive Transport",
        price_per_quintal=2320,
        distance_km=5,
        transport_cost_override=500,
        loading_cost_total=400,
        loading_included_in_transport=True,
    )
    res = calculate_option_net_return(30, opt)
    assert res.loading_cost == 0.0
    assert res.total_selling_expenses == 500.0


def test_missing_transport_triggers_fallback_flag():
    opt = CalculationOptionInput(
        option_id="missing-tr",
        buyer_name="No Transport Quote",
        price_per_quintal=2400,
        distance_km=12,
    )
    res = calculate_option_net_return(30, opt)
    assert res.has_missing_data is True
    assert res.has_estimated_costs is True
    assert res.transport_cost > 0


def test_expired_offer_excluded_from_recommendation():
    past = (date.today() - timedelta(days=2)).isoformat()
    future = (date.today() + timedelta(days=5)).isoformat()
    assert is_offer_expired(past) is True
    assert is_offer_expired(future) is False

    expired = CalculationOptionInput(
        option_id="exp",
        buyer_name="Expired High Rate",
        price_per_quintal=2600,
        distance_km=5,
        transport_cost_override=300,
        offer_valid_until=past,
    )
    active = CalculationOptionInput(
        option_id="act",
        buyer_name="Active Fair Rate",
        price_per_quintal=2380,
        distance_km=5,
        transport_cost_override=300,
        offer_valid_until=future,
    )
    comp = compare_options(30, [expired, active])
    assert comp["recommended"].option_id == "act"


def test_moisture_deduction_estimation():
    pct_ok, _, _ = estimate_moisture_deduction_pct(16.5)
    assert pct_ok == 0.0

    pct_mid, en_mid, te_mid = estimate_moisture_deduction_pct(18.0)
    assert pct_mid == 1.5
    assert en_mid and te_mid

    pct_high, _, _ = estimate_moisture_deduction_pct(21.0)
    assert pct_high == 8.0


def test_invalid_inputs_rejected():
    opt = CalculationOptionInput(option_id="x", buyer_name="X", price_per_quintal=2300)
    with pytest.raises(ValueError):
        calculate_option_net_return(0, opt)


def test_telugu_query_parsing_and_rag():
    parsed = parse_farmer_query(
        AssistantQueryRequest(
            query_text="నా దగ్గర 30 క్వింటాళ్ల ధాన్యం ఉంది. ఎక్కడ అమ్మితే నాకు ఎక్కువ లాభం వస్తుంది?",
            language="te",
        )
    )
    assert parsed["quantity_quintals"] == 30.0
    assert parsed["crop_type"] == "Paddy"

    chunks = rag_engine.retrieve("తేమ శాతం ఎంత ఉండాలి?")
    assert len(chunks) > 0
    assert any("Moisture" in c["title"] for c in chunks)


def test_multi_agent_coordinator_end_to_end():
    req = AssistantQueryRequest(
        query_text="నా దగ్గర 30 క్వింటాళ్ల ధాన్యం ఉంది. ఎక్కడ అమ్మితే ఎక్కువ లాభం వస్తుంది?",
        district="East Godavari",
        language="te",
        input_mode="voice",
    )
    res = asyncio.run(run_coordinator(req))
    assert len(res.agent_trace) == 5
    assert res.recommended_option is not None
    # Godavari Co-op (local) beats Rajahmundry Mega Mill despite lower quoted rate!
    assert res.recommended_option.option_id == "offer-eg-local-mill"
    assert res.highest_quoted_option.option_id == "offer-eg-distant-mill"
    assert res.recommended_option.estimated_net_return > res.highest_quoted_option.estimated_net_return
    assert "రూపాయల" in res.explanation_te or "₹" in res.explanation_te


def test_crop_production_and_scheme_routing():
    fert = parse_farmer_query(
        AssistantQueryRequest(query_text="వరి పంటకు ఏ ఎరువు వేయాలి? యూరియా ఎంత వేయాలి?", language="te")
    )
    assert fert["response_mode"] == "crop_advisory"
    assert fert["intent"] == "fertilizer_nutrients"

    pest = parse_farmer_query(
        AssistantQueryRequest(query_text="How to control BPH brown planthopper and blast disease in paddy?", language="en")
    )
    assert pest["response_mode"] == "crop_advisory"
    assert pest["intent"] == "pests_diseases"

    scheme = parse_farmer_query(
        AssistantQueryRequest(query_text="PM-KISAN మరియు అన్నదాత సుఖీభవ పథకం వివరాలు ఏమిటి?", language="te")
    )
    assert scheme["response_mode"] == "crop_advisory"
    assert scheme["intent"] == "schemes_eligibility"

    mkt = parse_farmer_query(
        AssistantQueryRequest(query_text="ఈరోజు ధాన్యం మార్కెట్ ధరలు మరియు MSP ఎంత?", language="te")
    )
    assert mkt["response_mode"] == "market_info"


def test_fastapi_endpoints():
    client = TestClient(app)

    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "ok"

    r_offers = client.get("/api/offers?district=East%20Godavari&quantity_quintals=30")
    assert r_offers.status_code == 200
    body = r_offers.json()
    assert body["recommended"]["option_id"] == "offer-eg-local-mill"

    r_mkt = client.get("/api/market-prices?district=East%20Godavari")
    assert r_mkt.status_code == 200
    assert r_mkt.json()["msp_reference"]["msp_per_quintal"] == 2320.0

    r_centres = client.get("/api/centres?district=East%20Godavari")
    assert r_centres.status_code == 200
    assert len(r_centres.json()["centres"]) >= 2

    r_voice = client.get("/api/voice/status")
    assert r_voice.status_code == 200
