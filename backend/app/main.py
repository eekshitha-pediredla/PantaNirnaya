"""RythuLabham FastAPI Backend Server."""

from __future__ import annotations

import uuid
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.agents.buyer_offer_agent import run_buyer_offer_agent
from app.agents.coordinator_agent import run_coordinator
from app.agents.market_msp_agent import run_market_msp_agent
from app.agents.procurement_agent import run_procurement_agent
from app.agents.quality_rules_agent import run_quality_rules_agent
from app.calculator import compare_options, is_offer_expired
from app.config import settings
from app.database import db
from app.models import (
    AssistantQueryRequest,
    BuyerOffer,
    BuyerOfferBase,
    BuyerOfferUpdate,
    CalculateRequest,
    CropDetail,
    Farmer,
    FarmerCreate,
    MSPRecord,
    MarketPriceRecord,
    ProcurementCentre,
    RecommendationResponse,
    VerificationStatus,
    utc_now_iso,
)
from app.rag import rag_engine
from app.voice import get_voice_capabilities, synthesize_telugu_tts

app = FastAPI(
    title="RythuLabham API (రైతు లాభం)",
    description="AI-Powered Voice-First Agricultural Selling Decision Support Platform for Andhra Pradesh Paddy Farmers.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins if "*" not in settings.cors_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Health & System Status ----------
@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "RythuLabham API",
        "database": db.get_stats(),
        "ai": {
            "gemini_configured": settings.gemini_enabled,
            "bhashini_configured": settings.bhashini_enabled,
            "rag_chunks_loaded": len(rag_engine.chunks),
        },
        "voice": get_voice_capabilities(),
        "demo_notice": "Demonstration dataset active for hackathon evaluation.",
    }


# ---------- Farmers & CropDetails ----------
@app.get("/api/farmers", response_model=List[Farmer])
def list_farmers() -> List[Dict[str, Any]]:
    return db.list_docs("Farmers")


@app.post("/api/farmers", response_model=Farmer, status_code=201)
def register_farmer(payload: FarmerCreate) -> Dict[str, Any]:
    farmer_id = f"farmer-{uuid.uuid4().hex[:8]}"
    now = utc_now_iso()
    farmer_doc = {
        **payload.model_dump(),
        "id": farmer_id,
        "created_at": now,
        "updated_at": now,
        "is_demo": False,
    }
    db.upsert_doc("Farmers", farmer_doc)

    crop_doc = {
        "id": f"crop-{uuid.uuid4().hex[:8]}",
        "farmer_id": farmer_id,
        "crop_type": payload.crop_type,
        "variety": payload.variety or "Common",
        "grade": "Grade A" if "bpt" in (payload.variety or "").lower() or "sona" in (payload.variety or "").lower() else "Common",
        "quantity_quintals": payload.quantity_quintals,
        "estimated_moisture_pct": 16.5,
        "updated_at": now,
        "is_demo": False,
    }
    db.upsert_doc("CropDetails", crop_doc)
    return farmer_doc


@app.get("/api/farmers/{farmer_id}")
def get_farmer_profile(farmer_id: str) -> Dict[str, Any]:
    farmer = db.get_doc("Farmers", farmer_id)
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    crops = [c for c in db.list_docs("CropDetails") if c.get("farmer_id") == farmer_id]
    queries = [q for q in db.list_docs("FarmerQueries") if q.get("farmer_id") == farmer_id]
    recs = [r for r in db.list_docs("Recommendations") if r.get("farmer_id") == farmer_id]
    return {
        "farmer": farmer,
        "crops": crops,
        "queries": list(reversed(queries))[:10],
        "recommendations": list(reversed(recs))[:10],
    }


@app.put("/api/farmers/{farmer_id}", response_model=Farmer)
def update_farmer(farmer_id: str, payload: FarmerCreate) -> Dict[str, Any]:
    existing = db.get_doc("Farmers", farmer_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Farmer not found")
    updated = {**existing, **payload.model_dump(), "id": farmer_id, "updated_at": utc_now_iso()}
    return db.upsert_doc("Farmers", updated)


# ---------- Buyer Offers ----------
@app.get("/api/offers")
def list_offers(
    district: Optional[str] = Query(default=None),
    quantity_quintals: float = Query(default=30.0, gt=0, le=10000),
    moisture_pct: Optional[float] = Query(default=None, ge=0, le=45),
    include_expired: bool = Query(default=True),
) -> Dict[str, Any]:
    out = run_buyer_offer_agent(
        district=district,
        quantity_quintals=quantity_quintals,
        include_expired=include_expired,
    )
    calc = compare_options(
        quantity_quintals=quantity_quintals,
        options=out["calculation_inputs"],
        moisture_pct=moisture_pct,
    )
    offers_with_flags = []
    calc_map = {r.option_id: r for r in calc["ranked_options"]}
    for offer in out["offers"]:
        expired = is_offer_expired(offer.offer_valid_until) or offer.availability_status == "closed"
        offers_with_flags.append(
            {
                **offer.model_dump(),
                "is_expired": expired,
                "calculation": calc_map.get(offer.id).model_dump() if offer.id in calc_map else None,
            }
        )
    return {
        "district": district or "All",
        "quantity_quintals": quantity_quintals,
        "fallback_wide": out["fallback_wide"],
        "offers": offers_with_flags,
        "recommended": calc["recommended"].model_dump() if calc["recommended"] else None,
        "highest_quoted": calc["highest_quoted"].model_dump() if calc["highest_quoted"] else None,
        "lowest_transport": calc["lowest_transport"].model_dump() if calc["lowest_transport"] else None,
        "is_demo": True,
    }


@app.post("/api/offers", response_model=BuyerOffer, status_code=201)
def create_offer(payload: BuyerOfferBase) -> Dict[str, Any]:
    offer_id = f"offer-{uuid.uuid4().hex[:8]}"
    doc = {
        **payload.model_dump(),
        "buyer_type": payload.buyer_type.value,
        "verification_status": payload.verification_status.value,
        "id": offer_id,
        "updated_at": utc_now_iso(),
    }
    return db.upsert_doc("BuyerOffers", doc)


@app.patch("/api/offers/{offer_id}", response_model=BuyerOffer)
def update_offer(offer_id: str, payload: BuyerOfferUpdate) -> Dict[str, Any]:
    existing = db.get_doc("BuyerOffers", offer_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Buyer offer not found")
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "verification_status" in updates and isinstance(updates["verification_status"], VerificationStatus):
        updates["verification_status"] = updates["verification_status"].value
    merged = {**existing, **updates, "id": offer_id, "updated_at": utc_now_iso()}
    return db.upsert_doc("BuyerOffers", merged)


@app.delete("/api/offers/{offer_id}")
def delete_offer(offer_id: str) -> Dict[str, Any]:
    if not db.delete_doc("BuyerOffers", offer_id):
        raise HTTPException(status_code=404, detail="Buyer offer not found")
    return {"deleted": True, "id": offer_id}


# ---------- Deterministic Net Profit Calculator ----------
@app.post("/api/calculate")
def calculate_net_profit(payload: CalculateRequest) -> Dict[str, Any]:
    try:
        result = compare_options(
            quantity_quintals=payload.quantity_quintals,
            options=payload.options,
            moisture_pct=payload.moisture_pct,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {
        "quantity_quintals": payload.quantity_quintals,
        "moisture_pct": payload.moisture_pct,
        "engine": "deterministic_python_v1",
        "recommended": result["recommended"].model_dump() if result["recommended"] else None,
        "highest_quoted": result["highest_quoted"].model_dump() if result["highest_quoted"] else None,
        "lowest_transport": result["lowest_transport"].model_dump() if result["lowest_transport"] else None,
        "ranked_options": [r.model_dump() for r in result["ranked_options"]],
    }


# ---------- Market Prices & MSP ----------
@app.get("/api/market-prices")
def get_market_prices(district: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    out = run_market_msp_agent(district=district)
    all_series = db.list_docs("MarketPrices")
    if district:
        filtered = [m for m in all_series if m.get("district", "").lower() == district.lower()]
        series = filtered if filtered else all_series
    else:
        series = all_series
    series = sorted(series, key=lambda x: x.get("date", ""))
    return {
        "msp_reference": out["msp_reference"].model_dump() if out["msp_reference"] else None,
        "all_msp": [m.model_dump() for m in out["all_msp"]],
        "latest_prices": [m.model_dump() for m in out["market_prices"]],
        "price_series": series,
        "modal_avg": out["modal_avg"],
        "max_observed": out["max_observed"],
        "spread_vs_msp": out["spread_vs_msp"],
        "trend": out["trend"],
        "source_notice": "Demonstration dataset modelled on AGMARKNET / GOI KMS 2024-25 reference values. Verify live rates before selling.",
        "is_demo": True,
    }


class MarketPriceCreate(BaseModel):
    mandi_name: str
    mandi_name_te: str = ""
    district: str
    crop_type: str = "Paddy"
    variety: str = "BPT-5204 (Grade A)"
    min_price: float = Field(..., gt=0)
    modal_price: float = Field(..., gt=0)
    max_price: float = Field(..., gt=0)
    date: str
    trend: str = "stable"
    source: str = "Admin Entry"
    source_type: str = "demo"


@app.post("/api/market-prices", status_code=201)
def add_market_price(payload: MarketPriceCreate) -> Dict[str, Any]:
    doc = {
        **payload.model_dump(),
        "id": f"mkt-{uuid.uuid4().hex[:8]}",
        "updated_at": utc_now_iso(),
        "is_demo": payload.source_type != "official",
    }
    return db.upsert_doc("MarketPrices", doc)


@app.put("/api/msp/{msp_id}", response_model=MSPRecord)
def update_msp(msp_id: str, payload: MSPRecord) -> Dict[str, Any]:
    doc = {**payload.model_dump(), "id": msp_id, "updated_at": utc_now_iso()}
    return db.upsert_doc("MSPRecords", doc)


# ---------- Procurement Centres ----------
@app.get("/api/centres")
def get_procurement_centres(district: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    out = run_procurement_agent(district=district)
    return {
        "district": district or "All",
        "centres": [c.model_dump() for c in out["centres"]],
        "open_count": out["open_count"],
        "unverified_count": out["unverified_count"],
        "is_demo": True,
    }


@app.post("/api/centres", status_code=201)
def create_procurement_centre(payload: ProcurementCentre) -> Dict[str, Any]:
    doc = {
        **payload.model_dump(),
        "id": payload.id or f"pc-{uuid.uuid4().hex[:8]}",
        "verification_status": payload.verification_status.value,
        "updated_at": utc_now_iso(),
    }
    return db.upsert_doc("ProcurementCentres", doc)


@app.patch("/api/centres/{centre_id}")
def update_procurement_centre(centre_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
    existing = db.get_doc("ProcurementCentres", centre_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Procurement centre not found")
    merged = {**existing, **updates, "id": centre_id, "updated_at": utc_now_iso()}
    return db.upsert_doc("ProcurementCentres", merged)


# ---------- Quality Rules & RAG ----------
@app.get("/api/rules")
def get_quality_rules(q: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    out = run_quality_rules_agent(query_text=q or "moisture faq eligibility receipt")
    return {
        "rules": [r.model_dump() for r in out["rules"]],
        "rag_matches": out["rag_chunks"],
        "advisory_en": out["advisory_en"],
        "advisory_te": out["advisory_te"],
    }


# ---------- Multi-Agent AI Assistant ----------
@app.post("/api/assistant/query", response_model=RecommendationResponse)
async def assistant_query(payload: AssistantQueryRequest) -> RecommendationResponse:
    return await run_coordinator(payload)


@app.get("/api/recommendations")
def list_recommendations() -> List[Dict[str, Any]]:
    recs = db.list_docs("Recommendations")
    return list(reversed(recs))[:30]


@app.get("/api/queries")
def list_queries() -> List[Dict[str, Any]]:
    queries = db.list_docs("FarmerQueries")
    return list(reversed(queries))[:30]


# ---------- Voice (Bhashini + Browser Fallback) ----------
class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1500)
    language: str = "te"


@app.get("/api/voice/status")
def voice_status() -> Dict[str, Any]:
    return get_voice_capabilities()


@app.post("/api/voice/tts")
async def voice_tts(payload: TTSRequest) -> Dict[str, Any]:
    return await synthesize_telugu_tts(payload.text, payload.language)


# ---------- Admin Dashboard Endpoints ----------
@app.get("/api/admin/overview")
def admin_overview() -> Dict[str, Any]:
    offers = db.list_docs("BuyerOffers")
    centres = db.list_docs("ProcurementCentres")
    expired_offers = sum(1 for o in offers if is_offer_expired(o.get("offer_valid_until")))
    unverified_offers = sum(1 for o in offers if o.get("verification_status") == "unverified")
    return {
        "db_stats": db.get_stats(),
        "total_offers": len(offers),
        "expired_offers": expired_offers,
        "unverified_offers": unverified_offers,
        "total_centres": len(centres),
        "unverified_centres": sum(1 for c in centres if c.get("operating_status") == "unverified"),
        "gemini_enabled": settings.gemini_enabled,
        "bhashini_enabled": settings.bhashini_enabled,
    }


@app.post("/api/admin/reset-demo")
def admin_reset_demo() -> Dict[str, Any]:
    counts = db.reset_demo_data()
    return {"status": "reset_complete", "collections": counts}
