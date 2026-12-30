"""Pydantic data models for RythuLabham's 10 Firestore-compatible collections and APIs."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class VerificationStatus(str, Enum):
    VERIFIED = "verified"
    UNVERIFIED = "unverified"
    OFFICIAL = "official"
    DEMO = "demo"


class BuyerType(str, Enum):
    GOVERNMENT_CENTRE = "government_centre"
    RICE_MILL = "rice_mill"
    PRIVATE_TRADER = "private_trader"
    LOCAL_BUYER = "local_buyer"


class ExpenseCertainty(str, Enum):
    CONFIRMED = "confirmed"
    ESTIMATED = "estimated"
    MISSING = "missing"


# ---------- 1. Farmers ----------
class FarmerCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    village: str = Field(default="", max_length=120)
    district: str = Field(..., min_length=1, max_length=120)
    preferred_language: Literal["te", "en"] = "te"
    crop_type: str = Field(default="Paddy", max_length=80)
    quantity_quintals: float = Field(..., gt=0, le=10000)
    mobile: Optional[str] = Field(default=None, max_length=20)
    variety: Optional[str] = Field(default="Common", max_length=80)
    assisted_by: Optional[str] = Field(default=None, max_length=120)


class Farmer(FarmerCreate):
    id: str
    created_at: str = Field(default_factory=utc_now_iso)
    updated_at: str = Field(default_factory=utc_now_iso)
    is_demo: bool = False


# ---------- 2. CropDetails ----------
class CropDetail(BaseModel):
    id: str
    farmer_id: str
    crop_type: str = "Paddy"
    variety: str = "BPT-5204 (Sona Masoori)"
    grade: Literal["Common", "Grade A"] = "Grade A"
    quantity_quintals: float = Field(..., gt=0)
    estimated_moisture_pct: Optional[float] = Field(default=16.5, ge=0, le=45)
    harvest_date: Optional[str] = None
    updated_at: str = Field(default_factory=utc_now_iso)
    is_demo: bool = False


# ---------- 3. BuyerOffers ----------
class BuyerOfferBase(BaseModel):
    buyer_name: str
    buyer_name_te: str = ""
    buyer_type: BuyerType
    location: str
    village: str = ""
    district: str
    price_per_quintal: float = Field(..., gt=0)
    accepted_crop: str = "Paddy"
    accepted_grades: List[str] = Field(default_factory=lambda: ["Common", "Grade A"])
    min_quantity_quintals: float = Field(default=1.0, ge=0)
    max_quantity_quintals: float = Field(default=500.0, gt=0)
    quality_requirements: str = "FAQ standard, moisture <= 17%"
    quality_requirements_te: str = "FAQ నాణ్యత, తేమ 17% లోపు"
    distance_km: float = Field(..., ge=0)
    transport_cost_base: float = Field(default=0.0, ge=0)
    transport_cost_per_km_per_qtl: float = Field(default=0.0, ge=0)
    transport_cost_total_override: Optional[float] = Field(default=None, ge=0)
    transport_cost_confirmed: bool = False
    loading_cost_total: float = Field(default=0.0, ge=0)
    loading_cost_per_quintal: float = Field(default=0.0, ge=0)
    unloading_cost_total: float = Field(default=0.0, ge=0)
    labour_cost_total: float = Field(default=0.0, ge=0)
    loading_included_in_transport: bool = False
    other_deductions_total: float = Field(default=0.0, ge=0)
    other_deductions_per_quintal: float = Field(default=0.0, ge=0)
    deduction_notes: str = ""
    deduction_notes_te: str = ""
    offer_valid_until: str  # ISO date YYYY-MM-DD
    verification_status: VerificationStatus = VerificationStatus.UNVERIFIED
    availability_status: Literal["open", "limited", "closed"] = "open"
    payment_terms: str = "Bank transfer within 3 days"
    payment_terms_te: str = "3 రోజుల్లో బ్యాంకు ఖాతాలోకి"
    contact_phone: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    source: str = "Demo Buyer Submission"
    source_type: Literal["official", "user_submitted", "demo"] = "demo"
    is_demo: bool = True


class BuyerOffer(BuyerOfferBase):
    id: str
    updated_at: str = Field(default_factory=utc_now_iso)


class BuyerOfferUpdate(BaseModel):
    price_per_quintal: Optional[float] = Field(default=None, gt=0)
    distance_km: Optional[float] = Field(default=None, ge=0)
    other_deductions_total: Optional[float] = Field(default=None, ge=0)
    loading_cost_total: Optional[float] = Field(default=None, ge=0)
    transport_cost_total_override: Optional[float] = Field(default=None, ge=0)
    offer_valid_until: Optional[str] = None
    verification_status: Optional[VerificationStatus] = None
    availability_status: Optional[Literal["open", "limited", "closed"]] = None
    deduction_notes: Optional[str] = None
    source_type: Optional[Literal["official", "user_submitted", "demo"]] = None


# ---------- 4. MarketPrices ----------
class MarketPriceRecord(BaseModel):
    id: str
    mandi_name: str
    mandi_name_te: str = ""
    district: str
    crop_type: str = "Paddy"
    variety: str = "Common"
    min_price: float
    modal_price: float
    max_price: float
    date: str
    trend: Literal["up", "down", "stable"] = "stable"
    source: str
    source_type: Literal["official", "demo"] = "demo"
    updated_at: str = Field(default_factory=utc_now_iso)
    is_demo: bool = True


# ---------- 5. MSPRecords ----------
class MSPRecord(BaseModel):
    id: str
    crop_type: str = "Paddy"
    grade: Literal["Common", "Grade A"]
    season: str
    msp_per_quintal: float = Field(..., gt=0)
    notification_date: str
    source: str
    source_url: Optional[str] = None
    source_type: Literal["official", "demo"] = "demo"
    updated_at: str = Field(default_factory=utc_now_iso)
    is_demo: bool = True


# ---------- 6. ProcurementCentres ----------
class ProcurementCentre(BaseModel):
    id: str
    name: str
    name_te: str = ""
    village: str
    mandal: str = ""
    district: str
    address: str = ""
    latitude: float
    longitude: float
    operating_status: Literal["open", "limited", "closed", "unverified"] = "unverified"
    operating_hours: str = "08:00 AM - 06:00 PM"
    accepted_crop: str = "Paddy"
    gunny_bags_status: str = "Available (verify before travel)"
    moisture_meter_available: bool = True
    contact_name: Optional[str] = None
    contact_phone: Optional[str] = None
    verification_status: VerificationStatus = VerificationStatus.DEMO
    source: str = "Demonstration RBK Directory"
    updated_at: str = Field(default_factory=utc_now_iso)
    is_demo: bool = True


# ---------- 7. TransportationCosts ----------
class TransportationRate(BaseModel):
    id: str
    district: str
    vehicle_type: str
    base_charge: float
    per_km_rate: float
    capacity_quintals: float
    notes: str = ""
    source: str = "Demo Regional Estimate"
    updated_at: str = Field(default_factory=utc_now_iso)
    is_demo: bool = True


# ---------- 8. QualityRules ----------
class QualityRule(BaseModel):
    id: str
    title: str
    title_te: str = ""
    category: Literal["moisture", "faq", "eligibility", "payment", "deduction"]
    summary: str
    summary_te: str = ""
    threshold_value: Optional[str] = None
    source: str
    source_type: Literal["official_reference", "demo"] = "official_reference"
    updated_at: str = Field(default_factory=utc_now_iso)


# ---------- Calculation Engine Models ----------
class ExpenseItem(BaseModel):
    label: str
    label_te: str
    amount: float
    certainty: ExpenseCertainty
    note: str = ""


class CalculationOptionInput(BaseModel):
    option_id: str
    buyer_name: str
    buyer_name_te: str = ""
    buyer_type: BuyerType = BuyerType.PRIVATE_TRADER
    district: str = ""
    location: str = ""
    price_per_quintal: float = Field(..., gt=0)
    distance_km: float = Field(default=0.0, ge=0)
    transport_cost_override: Optional[float] = Field(default=None, ge=0)
    transport_cost_base: Optional[float] = Field(default=None, ge=0)
    transport_cost_per_km_per_qtl: Optional[float] = Field(default=None, ge=0)
    transport_confirmed: bool = False
    loading_cost_total: float = Field(default=0.0, ge=0)
    loading_cost_per_quintal: float = Field(default=0.0, ge=0)
    loading_included_in_transport: bool = False
    unloading_cost_total: float = Field(default=0.0, ge=0)
    labour_cost_total: float = Field(default=0.0, ge=0)
    other_deductions_total: float = Field(default=0.0, ge=0)
    other_deductions_per_quintal: float = Field(default=0.0, ge=0)
    quality_deduction_pct: float = Field(default=0.0, ge=0, le=50)
    deduction_notes: str = ""
    deduction_notes_te: str = ""
    verification_status: VerificationStatus = VerificationStatus.UNVERIFIED
    offer_valid_until: Optional[str] = None
    is_expired: bool = False
    quantity_eligible: bool = True
    payment_terms: str = ""
    payment_terms_te: str = ""
    source: str = ""
    is_demo: bool = True


class CalculationResult(BaseModel):
    option_id: str
    buyer_name: str
    buyer_name_te: str = ""
    buyer_type: BuyerType
    location: str = ""
    district: str = ""
    quantity_quintals: float
    price_per_quintal: float
    distance_km: float
    gross_selling_value: float
    transport_cost: float
    loading_cost: float
    unloading_cost: float
    labour_cost: float
    quality_deduction: float
    other_deductions: float
    total_selling_expenses: float
    estimated_net_return: float
    net_per_quintal: float
    expense_breakdown: List[ExpenseItem]
    assumptions: List[str]
    assumptions_te: List[str]
    warnings: List[str]
    warnings_te: List[str]
    has_estimated_costs: bool
    has_missing_data: bool
    verification_status: VerificationStatus
    is_expired: bool
    quantity_eligible: bool
    payment_terms: str = ""
    payment_terms_te: str = ""
    source: str = ""
    is_demo: bool = True


class CalculateRequest(BaseModel):
    quantity_quintals: float = Field(..., gt=0, le=10000)
    moisture_pct: Optional[float] = Field(default=None, ge=0, le=45)
    options: List[CalculationOptionInput] = Field(..., min_length=1)


# ---------- 9. FarmerQueries & 10. Recommendations ----------
class AgentTraceStep(BaseModel):
    agent_id: str
    agent_name: str
    agent_name_te: str
    status: Literal["completed", "skipped", "warning"]
    duration_ms: int
    summary: str
    summary_te: str
    data_source: str
    highlights: List[str] = Field(default_factory=list)


class AssistantQueryRequest(BaseModel):
    query_text: str = Field(..., min_length=1, max_length=1000)
    farmer_id: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    quantity_quintals: Optional[float] = Field(default=None, gt=0, le=10000)
    moisture_pct: Optional[float] = Field(default=None, ge=0, le=45)
    language: Literal["te", "en"] = "te"
    input_mode: Literal["voice", "text"] = "text"


class RecommendationResponse(BaseModel):
    id: str
    query_id: str
    farmer_id: Optional[str] = None
    query_text: str
    parsed_intent: Dict[str, Any]
    recommended_option: Optional[CalculationResult] = None
    all_options: List[CalculationResult] = Field(default_factory=list)
    highest_quoted_option: Optional[CalculationResult] = None
    lowest_transport_option: Optional[CalculationResult] = None
    explanation_te: str
    explanation_en: str
    quality_advisory_te: str
    quality_advisory_en: str
    agent_trace: List[AgentTraceStep]
    msp_reference: Optional[MSPRecord] = None
    nearby_centres: List[ProcurementCentre] = Field(default_factory=list)
    rag_sources: List[Dict[str, str]] = Field(default_factory=list)
    web_sources: List[Dict[str, str]] = Field(default_factory=list)
    response_mode: Literal["selling_decision", "crop_advisory", "market_info", "general_qa"] = "selling_decision"
    engine_meta: Dict[str, Any] = Field(default_factory=dict)
    disclaimer_te: str
    disclaimer_en: str
    created_at: str = Field(default_factory=utc_now_iso)
    is_demo: bool = True
