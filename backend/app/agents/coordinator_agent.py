"""Agent 5: Coordinator / Decision Agent.

Orchestrates:
- Agent 1: Market & MSP Agent
- Agent 2: Buyer Offer Agent
- Agent 3: Procurement Centre Agent
- Agent 4: Quality & Rules Agent (RAG over crop-to-market paddy guide)
- External Open Reference Lookup (Telugu & English Wikipedia API) for broad farming Q&A
- Deterministic Python Net-Profit Calculator (ZERO LLM math!)
- Gemini API phrasing (when configured) OR rich, question-aware Telugu + English answers
  covering the ENTIRE crop journey: production -> seeds -> fertilizers -> irrigation ->
  pests/diseases -> harvesting -> drying/moisture -> storage -> schemes -> MSP & market selling!
"""

from __future__ import annotations

import re
import time
import uuid
from typing import Any, Dict, List, Optional, Tuple, TypedDict

import httpx

from app.agents.buyer_offer_agent import run_buyer_offer_agent
from app.agents.market_msp_agent import run_market_msp_agent
from app.agents.procurement_agent import run_procurement_agent
from app.agents.quality_rules_agent import run_quality_rules_agent
from app.calculator import compare_options
from app.config import settings
from app.database import db
from app.models import (
    AgentTraceStep,
    AssistantQueryRequest,
    CalculationResult,
    RecommendationResponse,
    utc_now_iso,
)
from app.web_search import search_web_agriculture

try:
    from langgraph.graph import END, StateGraph  # type: ignore

    HAS_LANGGRAPH = True
except ImportError:
    HAS_LANGGRAPH = False


DISTRICT_ALIASES = {
    "east godavari": "East Godavari",
    "తూర్పు గోదావరి": "East Godavari",
    "mandapeta": "East Godavari",
    "మండపేట": "East Godavari",
    "rajahmundry": "East Godavari",
    "రాజమండ్రి": "East Godavari",
    "west godavari": "West Godavari",
    "పశ్చిమ గోదావరి": "West Godavari",
    "bhimavaram": "West Godavari",
    "భీమవరం": "West Godavari",
    "guntur": "Guntur",
    "గుంటూరు": "Guntur",
    "tenali": "Guntur",
    "తెనాలి": "Guntur",
    "krishna": "Krishna",
    "కృష్ణా": "Krishna",
    "gudivada": "Krishna",
    "గుడివాడ": "Krishna",
}


# Grounded bilingual crop-to-market knowledge summaries (used immediately without requiring API keys)
CROP_TOPIC_ANSWERS: List[Dict[str, Any]] = [
    {
        "topic": "varieties_seeds",
        "keywords": ["విత్తన", "రకం", "వంగడ", "సార్వా", "దాళ్వా", "seed", "variety", "varieties", "sow", "season", "bpt", "mtu", "kharif", "rabi", "నారు"],
        "te": (
            "ఆంధ్రప్రదేశ్‌లో సార్వా (ఖరీఫ్) సీజన్‌కు స్వర్ణ (MTU-7029), BPT-5204 (సోనా మసూరి), MTU-1010, ఇంద్ర (MTU-1061), "
            "నెల్లూరు మసూరి (NLR-34449) ఉత్తమ వరి రకాలు. దాళ్వా (రబీ)కు MTU-1010, MTU-1121, NLR-34449 బాగా అనుకూలం. "
            "RBK లేదా AP Seeds ద్వారా సర్టిఫైడ్ విత్తనాలను తీసుకుని, విత్తన శుద్ధి చేసి నాటితే అగ్గి తెగులు, పొడ తెగులు తగ్గుతాయి. "
            "సన్న గింజలకు ఎకరాకు సుమారు 20–25 కిలోల విత్తనం సరిపోతుంది."
        ),
        "en": (
            "For Andhra Pradesh Kharif (Sarva), top paddy varieties include Swarna (MTU-7029), BPT-5204 (Sona Masoori), "
            "MTU-1010, Indra (MTU-1061), and NLR-34449. For Rabi (Dalwa), MTU-1010, MTU-1121, and NLR-34449 perform well. "
            "Use certified seed from RBK or AP Seeds (~20–25 kg/acre for fine grain), and treat seeds before sowing to lower blast risk."
        ),
    },
    {
        "topic": "fertilizer_nutrients",
        "keywords": ["ఎరువు", "యూరియా", "డిఎపి", "పొటాష్", "జింక్", "పోషక", "fertilizer", "urea", "dap", "npk", "potash", "zinc", "nutrient", "soil", "మట్టి"],
        "te": (
            "వరి పంటలో ఎరువులను మీ భూసార పరీక్ష (Soil Health Card) ప్రకారం వేయడం ఉత్తమం. "
            "నత్రజని (యూరియా)ను ఒకేసారి కాకుండా 3 దఫాలుగా — నాటు వేసినప్పుడు, పిలక దశలో (20–25 రోజులకు), మరియు పొట్ట దశలో (45–50 రోజులకు) వేయండి. "
            "యూరియా ఎక్కువైతే దోమపోటు (BPH) మరియు అగ్గి తెగులు పెరుగుతాయి. "
            "భాస్వరం (SSP/DAP) పూర్తిగా దమ్ము సమయంలో, పొటాష్ (MOP)ను నాటు & పొట్ట దశలో వేస్తే గింజ బరువు పెరుగుతుంది. "
            "జింక్ లోపం ఉంటే జింక్ సల్ఫేట్ వాడాలి."
        ),
        "en": (
            "Follow your RBK Soil Health Card for exact doses. Split Nitrogen (Urea) into 3 stages: basal at transplanting, "
            "active tillering (20–25 DAT), and panicle initiation (45–50 DAT). Avoid excess Urea because it attracts BPH and blast. "
            "Apply Phosphorus basally, split Potash for stronger stems and grain filling, and apply Zinc Sulphate if leaves turn reddish-brown."
        ),
    },
    {
        "topic": "pests_diseases",
        "keywords": ["పురుగు", "దోమపోటు", "తెగులు", "అగ్గి", "పొడ", "కాండం", "pest", "disease", "bph", "planthopper", "blast", "blight", "stem borer", "smut", "spray", "మందు"],
        "te": (
            "వరిలో దోమపోటు (BPH) రాకుండా ప్రతి 2 మీటర్లకు పాయలు (alleyways) వదలండి, యూరియా ఎక్కువ వేయకండి, "
            "ఉధృతి పెరిగితే పొలంలో నీటిని తీసివేయండి. కాండం తొలుచు పురుగు నివారణకు ఎకరాకు 4–5 ఫెరోమోన్ ట్రాప్స్ వాడండి. "
            "అగ్గి తెగులు (Blast) మరియు పొడ తెగులు కనిపిస్తే సమీప RBK వ్యవసాయ సహాయకుడిని (VAA) సంప్రదించి సరైన సిఫార్సు మందును మాత్రమే పిచికారీ చేయండి."
        ),
        "en": (
            "To manage Brown Planthopper (BPH), keep 2-meter alleyways for airflow, avoid excess Urea, and drain standing water if infestation builds. "
            "For Stem Borer, install 4–5 pheromone traps/acre. For Leaf/Neck Blast or Sheath Blight, confirm the exact fungicide dose with your local RBK Village Agricultural Assistant before spraying."
        ),
    },
    {
        "topic": "irrigation_water",
        "keywords": ["నీరు", "నీటి", "తడి", "పారుదల", "water", "irrigation", "awd", "drain", "flood"],
        "te": (
            "వరికి ఎల్లప్పుడూ లోతైన నీరు నిలపకండి. ఆల్టర్నేట్ వెటింగ్ అండ్ డ్రైయింగ్ (AWD) పద్ధతి పాటించి 2–3 సెం.మీ పలుచని నీరు ఉంచితే వేర్లు బలంగా పెరుగుతాయి. "
            "నాటు, పిలక, పొట్ట మరియు పూత దశలు కీలకం. పంట కోతకు 10–15 రోజుల ముందే నీటిని పూర్తిగా ఆపివేస్తే ధాన్యం సమానంగా పండి, తేమ శాతం త్వరగా తగ్గుతుంది."
        ),
        "en": (
            "Avoid deep continuous flooding. Use Alternate Wetting and Drying (AWD) with a shallow 2–3 cm film during critical stages "
            "(transplanting, tillering, panicle initiation, flowering). Stop irrigation 10–15 days before harvest for uniform ripening and lower grain moisture."
        ),
    },
    {
        "topic": "harvest_storage",
        "keywords": ["కోత", "ఆరబెట్ట", "ఎండ", "నిల్వ", "బస్తా", "గోదాం", "harvest", "thresh", "dry", "drying", "storage", "godown", "store", "moisture", "తేమ"],
        "te": (
            "వెన్నుల్లోని 80–85% గింజలు బంగారు పసుపు రంగులోకి వచ్చినప్పుడు కోత కోయడం ఉత్తమం. "
            "కోత తర్వాత ధాన్యాన్ని శుభ్రమైన టార్పాలిన్‌పై ఎండబెట్టి, ప్రతి 2 గంటలకు తిప్పండి. "
            "ప్రభుత్వ RBK కొనుగోలుకు తేమ 17% లోపు ఉండాలి; ఎక్కువ రోజులు నిల్వ చేయాలంటే 12%–14% వరకు ఆరబెట్టి, "
            "చెక్క ప్యాలెట్లపై గోడకు దూరంగా నిల్వ చేయాలి. నిల్వ చేసే ముందు మార్కెట్ ధరల ధోరణి మరియు నిల్వ ఖర్చును లెక్కించండి."
        ),
        "en": (
            "Harvest when 80–85% of grains on panicles turn golden yellow. Sun-dry on clean tarpaulin, turning every 2 hours. "
            "Keep moisture <=17% for RBK MSP procurement (and 12%–14% for long-term storage on raised wooden pallets). "
            "Only hold grain if expected price rise outweighs storage loss and transport costs."
        ),
    },
    {
        "topic": "schemes_eligibility",
        "keywords": ["పథకం", "పథకాలు", "పీఎం", "కిసాన్", "బీమా", "రుణం", "పత్రాలు", "అర్హత", "ఇ-పంట", "e-crop", "scheme", "pm-kisan", "pmfby", "insurance", "loan", "kcc", "subsidy", "annadata", "అన్నదాత", "భరోసా"],
        "te": (
            "ఆంధ్రప్రదేశ్ రైతులకు ప్రధాన పథకాలు: PM-KISAN & అన్నదాత సుఖీభవ ఆదాయ సహాయం, ఉచిత పంటల బీమా (PMFBY), "
            "కిసాన్ క్రెడిట్ కార్డ్ (KCC) తక్కువ వడ్డీ రుణాలు, మరియు ఇ-పంట (e-Crop) నమోదు. "
            "RBK లో MSP ధరకు ధాన్యం అమ్మాలంటే ఆధార్ (బ్యాంకు లింక్), పట్టాదార్ పాస్‌బుక్/CCRC, ఇ-పంట రసీదు తప్పనిసరి. "
            "తాజా గడువు తేదీలు మరియు అర్హతను మీ స్థానిక RBK వద్ద నిర్ధారించుకోండి."
        ),
        "en": (
            "Key farmer schemes include PM-KISAN & AP Annadata Sukhibhava income support, crop insurance (PMFBY), "
            "Kisan Credit Card (KCC) loans, and mandatory e-Panta (e-Crop) registration. For RBK MSP procurement, keep Aadhaar (DBT-linked), "
            "Pattadar Passbook/CCRC, and e-Crop confirmation ready. Confirm current deadlines at your local RBK."
        ),
    },
    {
        "topic": "cultivation_overview",
        "keywords": ["సాగు", "పండించ", "నాటు", "దమ్ము", "ఎలా పెంచాలి", "how to grow", "cultivation", "farming", "production", "transplanting", "spacing", "yield", "దిగుబడి", "crop"],
        "te": (
            "వరి సాగులో మంచి దిగుబడికి ముఖ్య దశలు: 1) లోతైన వేసవి దుక్కి & సమతల దమ్ము. 2) సర్టిఫైడ్ విత్తనాల ఎంపిక & విత్తన శుద్ధి. "
            "3) 21–25 రోజుల నారును తగిన దూరంలో (20×15 సెం.మీ) లోతు తక్కువగా నాటడం. 4) భూసార పరీక్ష ప్రకారం 3 దఫాల్లో ఎరువులు. "
            "5) AWD నీటి యాజమాన్యం మరియు దోమపోటు/అగ్గి తెగులు నిఘా. 6) 85% గింజలు పండినప్పుడు కోత కోసి 17% లోపు తేమకు ఎండబెట్టడం. "
            "చివరిగా, చెప్పిన ధరను మాత్రమే కాకుండా రవాణా & తగ్గింపులు పోనూ నికర లాభం ఎక్కువ ఉన్న చోట అమ్మండి."
        ),
        "en": (
            "For strong paddy yield in Andhra Pradesh: (1) Deep summer ploughing & level puddling, (2) Certified, treated seed, "
            "(3) Shallow transplanting of 21–25 day seedlings at 20×15 cm spacing, (4) Split NPK based on Soil Health Card, "
            "(5) AWD water management & IPM pest monitoring, (6) Harvest at 80–85% golden grain and dry to <=17% moisture. "
            "When selling, always compare net return after transport and deductions."
        ),
    },
]


class CoordinatorState(TypedDict, total=False):
    request: AssistantQueryRequest
    parsed_intent: Dict[str, Any]
    market_out: Dict[str, Any]
    buyer_out: Dict[str, Any]
    procurement_out: Dict[str, Any]
    quality_out: Dict[str, Any]
    calc_out: Dict[str, Any]
    explanation_te: str
    explanation_en: str
    explanation_provider: str


def _match_crop_topic(text: str) -> Optional[Dict[str, Any]]:
    low = text.lower()
    best_topic = None
    best_score = 0
    for topic in CROP_TOPIC_ANSWERS:
        score = sum(1 for kw in topic["keywords"] if kw in low or kw in text)
        if score > best_score:
            best_score = score
            best_topic = topic
    return best_topic if best_score > 0 else None


def parse_farmer_query(req: AssistantQueryRequest) -> Dict[str, Any]:
    """Extract quantity, district, moisture, and true question intent (selling vs production vs market vs general)."""
    text = req.query_text or ""
    low = text.lower()

    # Quantity extraction
    quantity = req.quantity_quintals
    has_explicit_qty = req.quantity_quintals is not None
    if quantity is None:
        match_qtl = re.search(
            r"(\d+(?:\.\d+)?)\s*(?:క్వింటా|క్వింటాళ్లు|క్వింటాళ్ల|quintal|quintals|qtl|qtls|బస్తాలు|bags)",
            low,
        )
        if match_qtl:
            has_explicit_qty = True
            val = float(match_qtl.group(1))
            if "బస్తా" in match_qtl.group(0) or "bag" in match_qtl.group(0):
                quantity = max(1.0, round(val * 0.5, 1))
            else:
                quantity = max(0.5, val)
        else:
            any_num = re.search(r"\b(\d+(?:\.\d+)?)\b", low)
            if any_num and 1 <= float(any_num.group(1)) <= 5000:
                quantity = float(any_num.group(1))
            else:
                quantity = 30.0

    # Moisture extraction
    moisture = req.moisture_pct
    if moisture is None:
        match_m = re.search(r"(\d{1,2}(?:\.\d+)?)\s*(?:%|శాతం|percent)", low)
        if match_m:
            val = float(match_m.group(1))
            if 8.0 <= val <= 35.0:
                moisture = val

    # District extraction
    district = req.district
    if not district:
        for alias, canonical in DISTRICT_ALIASES.items():
            if alias in low or alias in text:
                district = canonical
                break
    if not district and req.farmer_id:
        farmer_doc = db.get_doc("Farmers", req.farmer_id)
        if farmer_doc:
            district = farmer_doc.get("district")
            if req.quantity_quintals is None and farmer_doc.get("quantity_quintals"):
                quantity = float(farmer_doc["quantity_quintals"])
    if not district:
        district = "East Godavari"

    # Classify question mode carefully
    selling_words = [
        "అమ్మ", "అమ్మితే", "లాభం", "బయ్యర్", "మిల్లు", "కొనుగోలు", "పోలిక",
        "sell", "selling", "buyer", "mill", "profit", "net return", "compare", "offer", "where to sell",
    ]
    market_words = ["msp", "మద్దతు", "మార్కెట్ ధర", "మండి", "market price", "mandi", "rate today", "ధర ఎంత", "ధరలు"]
    matched_topic = _match_crop_topic(text)

    is_selling = any(w in text or w in low for w in selling_words) or (has_explicit_qty and not matched_topic)
    is_market = any(w in text or w in low for w in market_words)

    if is_selling:
        intent = "best_selling_decision"
        response_mode = "selling_decision"
    elif matched_topic:
        intent = matched_topic["topic"]
        response_mode = "crop_advisory"
    elif is_market:
        intent = "market_and_msp"
        response_mode = "market_info"
    elif any(k in text or k in low for k in ["కేంద్ర", "centre", "center", "rbk", "దగ్గర"]):
        intent = "nearby_centres"
        response_mode = "selling_decision"
    else:
        intent = "general_agriculture_qa"
        response_mode = "general_qa"

    return {
        "intent": intent,
        "response_mode": response_mode,
        "crop_type": "Paddy",
        "quantity_quintals": round(quantity, 2),
        "district": district,
        "village": req.village or "",
        "moisture_pct": moisture,
        "input_mode": req.input_mode,
        "language": req.language,
    }


def _build_selling_explanation(
    parsed: Dict[str, Any],
    recommended: Optional[CalculationResult],
    highest_quoted: Optional[CalculationResult],
    market_out: Dict[str, Any],
) -> Tuple[str, str]:
    qty = parsed["quantity_quintals"]
    msp_rec = market_out.get("msp_reference")
    msp_val = msp_rec.msp_per_quintal if msp_rec else 0.0

    if not recommended:
        return (
            f"ప్రస్తుతం {parsed['district']} ప్రాంతంలో {qty:g} క్వింటాళ్ల ధాన్యానికి చురుకైన ఆఫర్లు అందుబాటులో లేవు. సమీపంలోని RBK లేదా మార్కెట్ యార్డ్‌లో ధరలను నిర్ధారించండి.",
            f"No active buyer offers are currently available for {qty:g} quintals in {parsed['district']}. Please verify current rates directly with your local RBK or market yard.",
        )

    diff_line_te = ""
    diff_line_en = ""
    if highest_quoted and highest_quoted.option_id != recommended.option_id:
        net_diff = recommended.estimated_net_return - highest_quoted.estimated_net_return
        exp_diff = highest_quoted.total_selling_expenses - recommended.total_selling_expenses
        diff_line_te = (
            f" {highest_quoted.buyer_name_te} లో ధర ఎక్కువగా ({highest_quoted.price_per_quintal:,.0f} రూపాయలు) ఉన్నప్పటికీ, "
            f"రవాణా మరియు ఇతర ఖర్చులు {exp_diff:,.0f} రూపాయలు ఎక్కువ. "
            f"అందువల్ల {recommended.buyer_name_te} మీకు సుమారు {net_diff:,.0f} రూపాయల అదనపు నికర ఆదాయం ఇవ్వవచ్చు."
        )
        diff_line_en = (
            f" Although {highest_quoted.buyer_name} quotes a higher price (₹{highest_quoted.price_per_quintal:,.0f}/qtl), "
            f"its transport and deductions are ₹{exp_diff:,.0f} higher — so {recommended.buyer_name} leaves "
            f"an estimated ₹{net_diff:,.0f} more in your pocket."
        )

    msp_note_te = f" ప్రభుత్వ సూచన MSP {msp_val:,.0f} రూపాయలు." if msp_val else ""
    msp_note_en = f" (Reference MSP: ₹{msp_val:,.0f}/qtl)." if msp_val else ""

    te = (
        f"మీ {qty:g} క్వింటాళ్ల ధాన్యానికి {recommended.buyer_name_te} ఉత్తమ ఎంపిక. "
        f"ఇది {recommended.distance_km:.1f} కిలోమీటర్ల దూరంలో ఉంది. "
        f"క్వింటాల్ ధర {recommended.price_per_quintal:,.0f} రూపాయలు, మొత్తం విలువ {recommended.gross_selling_value:,.0f} రూపాయలు. "
        f"రవాణా మరియు ఇతర ఖర్చులు {recommended.total_selling_expenses:,.0f} రూపాయలు పోనూ మీకు సుమారు {recommended.estimated_net_return:,.0f} రూపాయల నికర ఆదాయం రావచ్చు."
        f"{diff_line_te}{msp_note_te}"
    )
    en = (
        f"For {qty:g} quintals of paddy, {recommended.buyer_name} ({recommended.distance_km:.1f} km away) "
        f"offers the highest estimated net return. At ₹{recommended.price_per_quintal:,.0f}/qtl, "
        f"gross value is ₹{recommended.gross_selling_value:,.0f}; after ₹{recommended.total_selling_expenses:,.0f} in expenses, "
        f"your estimated net return is ₹{recommended.estimated_net_return:,.0f}.{diff_line_en}{msp_note_en}"
    )
    return te, en


def _build_crop_or_market_answer(
    query_text: str,
    parsed: Dict[str, Any],
    market_out: Dict[str, Any],
    recommended: Optional[CalculationResult],
    web_sources: List[Dict[str, str]],
) -> Tuple[str, str]:
    mode = parsed["response_mode"]
    msp_rec = market_out.get("msp_reference")
    msp_val = msp_rec.msp_per_quintal if msp_rec else 2320.0
    modal_avg = market_out.get("modal_avg", 0.0)
    max_obs = market_out.get("max_observed", 0.0)

    if mode == "market_info":
        te = (
            f"{parsed['district']} ప్రాంతంలో ధాన్యం మార్కెట్ సగటు ధర సుమారు {modal_avg:,.0f} రూపాయలు, గరిష్టంగా {max_obs:,.0f} రూపాయలు వరకు ఉంది (డెమో డేటా). "
            f"ప్రభుత్వ సూచన MSP ధర గ్రేడ్ ఏ ధాన్యానికి {msp_val:,.0f} రూపాయలు. "
        )
        en = (
            f"In {parsed['district']}, demo paddy mandi modal price averages ₹{modal_avg:,.0f}/qtl (up to ₹{max_obs:,.0f}/qtl). "
            f"Reference Grade A MSP is ₹{msp_val:,.0f}/qtl. "
        )
        if recommended:
            te += f"ప్రస్తుతం {recommended.buyer_name_te} లో రవాణా పోనూ నికరంగా క్వింటాల్‌కు సుమారు {recommended.net_per_quintal:,.0f} రూపాయలు వచ్చే అవకాశం ఉంది."
            en += f"Currently {recommended.buyer_name} yields the best estimated net of ₹{recommended.net_per_quintal:,.0f}/qtl after expenses."
        return te, en

    topic = _match_crop_topic(query_text)
    if topic:
        te = topic["te"]
        en = topic["en"]
        if web_sources:
            top_title = web_sources[0]["title"]
            te += f" అదనపు సమాచారం కోసం '{top_title}' ఆధారాలను కింద ఇచ్చాము."
            en += f" Additional external reference: {top_title}."
        return te, en

    # General open-ended farming question using external web reference snippets
    if web_sources:
        first = web_sources[0]
        snippet = first.get("snippet", "")[:260]
        te = (
            f"మీ ప్రశ్నకు బాహ్య సమాచార ఆధారం ({first['title']}) ప్రకారం: {snippet} "
            "మరింత ఖచ్చితమైన స్థానిక సూచన కోసం మీ సమీప RBK వ్యవసాయ సహాయకుడిని (VAA) సంప్రదించండి. "
            "ధాన్యం అమ్మకం లాభం తెలుసుకోవాలంటే మీ ధాన్యం క్వింటాళ్లు చెప్పండి."
        )
        en = (
            f"Based on external reference ({first['title']}): {snippet} "
            "Verify local field practices with your RBK Village Agricultural Assistant. "
            "Ask me with your paddy quantity anytime to calculate your best net selling option."
        )
        return te, en

    # Ultimate warm helpful fallback
    te = (
        f"మీ ప్రశ్నను అర్థం చేసుకున్నాను. వరి సాగు, విత్తనాలు, ఎరువులు, దోమపోటు లేదా అగ్గి తెగులు నివారణ, "
        f"నీటి యాజమాన్యం, కోత, తేమ శాతం (17% లోపు), నిల్వ, ప్రభుత్వ పథకాలు, అలాగే {parsed['district']} మార్కెట్ ధరలు "
        "మరియు అమ్మకం నికర లాభం గురించి నన్ను ఏదైనా అడగవచ్చు."
    )
    en = (
        f"I can help across the full paddy journey — seeds & varieties, fertilizers, irrigation, pest/disease control, "
        f"harvesting, drying/moisture (<=17%), safe storage, AP farmer schemes, {parsed['district']} market prices, "
        "and net-profit selling comparisons. Try asking a specific question!"
    )
    return te, en


async def _maybe_enhance_with_gemini(
    query_text: str,
    response_mode: str,
    fallback_te: str,
    fallback_en: str,
    recommended: Optional[CalculationResult],
    highest_quoted: Optional[CalculationResult],
    rag_chunks: List[Dict[str, str]],
    web_sources: List[Dict[str, str]],
) -> Tuple[str, str, str]:
    """Use Gemini when API key is present for natural spoken answers; NEVER let LLM recalculate math."""
    if not settings.gemini_enabled:
        return fallback_te, fallback_en, "grounded_multilingual_engine"

    rag_ctx = "\n".join(f"- {c['title']}: {c['content'][:350]}" for c in rag_chunks[:3])
    web_ctx = "\n".join(f"- {w['title']}: {w['snippet'][:280]}" for w in web_sources[:3])

    calc_ctx = ""
    if response_mode == "selling_decision" and recommended:
        calc_ctx = f"""
DETERMINISTIC PYTHON CALCULATION (USE THESE EXACT NUMBERS, DO NOT RECALCULATE):
- Winner: {recommended.buyer_name_te} ({recommended.buyer_name}), {recommended.distance_km} km
- Price: ₹{recommended.price_per_quintal:,.0f}/qtl, Gross: ₹{recommended.gross_selling_value:,.0f}, Expenses: ₹{recommended.total_selling_expenses:,.0f}, Estimated Net Return: ₹{recommended.estimated_net_return:,.0f}
- Highest Quoted Option: {highest_quoted.buyer_name_te if highest_quoted else 'N/A'} (Net: ₹{highest_quoted.estimated_net_return:,.0f} if highest_quoted else 0)
"""

    prompt = f"""You are RythuLabham's friendly, voice-first agricultural AI assistant speaking directly to an Andhra Pradesh farmer.
Answer the farmer's question accurately, warmly, and clearly in simple spoken Telugu (3–5 short sentences, no markdown bullets, no URLs).
Cover crop production, fertilizers, pests, irrigation, harvesting, storage, schemes, MSP, or selling decisions depending on what the farmer asked.
{calc_ctx}
Official Reference Docs (RAG):
{rag_ctx}

External Web Sources:
{web_ctx}

Farmer Question: {query_text}

Reply in plain natural Telugu suitable for voice playback."""

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
    )
    try:
        async with httpx.AsyncClient(timeout=14.0) as client:
            resp = await client.post(url, json={"contents": [{"parts": [{"text": prompt}]}]})
            resp.raise_for_status()
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
                .strip()
            )
            if text:
                return text, fallback_en, f"gemini ({settings.gemini_model})"
    except Exception as exc:
        print(f"[Gemini] Fallback triggered: {exc}")

    return fallback_te, fallback_en, "grounded_multilingual_engine"


def _execute_specialist_graph(state: CoordinatorState) -> CoordinatorState:
    req = state["request"]

    def node_parse(s: CoordinatorState) -> CoordinatorState:
        return {**s, "parsed_intent": parse_farmer_query(req)}

    def node_market(s: CoordinatorState) -> CoordinatorState:
        parsed = s["parsed_intent"]
        return {
            **s,
            "market_out": run_market_msp_agent(
                district=parsed["district"],
                crop_type=parsed["crop_type"],
            ),
        }

    def node_buyers(s: CoordinatorState) -> CoordinatorState:
        parsed = s["parsed_intent"]
        return {
            **s,
            "buyer_out": run_buyer_offer_agent(
                district=parsed["district"],
                quantity_quintals=parsed["quantity_quintals"],
                crop_type=parsed["crop_type"],
            ),
        }

    def node_centres(s: CoordinatorState) -> CoordinatorState:
        parsed = s["parsed_intent"]
        return {**s, "procurement_out": run_procurement_agent(district=parsed["district"])}

    def node_quality(s: CoordinatorState) -> CoordinatorState:
        parsed = s["parsed_intent"]
        return {
            **s,
            "quality_out": run_quality_rules_agent(
                query_text=req.query_text,
                moisture_pct=parsed.get("moisture_pct"),
            ),
        }

    def node_calculate(s: CoordinatorState) -> CoordinatorState:
        parsed = s["parsed_intent"]
        inputs = s["buyer_out"]["calculation_inputs"]
        if not inputs:
            return {
                **s,
                "calc_out": {
                    "recommended": None,
                    "ranked_options": [],
                    "highest_quoted": None,
                    "lowest_transport": None,
                },
            }
        calc = compare_options(
            quantity_quintals=parsed["quantity_quintals"],
            options=inputs,
            moisture_pct=parsed.get("moisture_pct"),
        )
        return {**s, "calc_out": calc}

    if HAS_LANGGRAPH:
        graph = StateGraph(CoordinatorState)
        graph.add_node("parse", node_parse)
        graph.add_node("market", node_market)
        graph.add_node("buyers", node_buyers)
        graph.add_node("centres", node_centres)
        graph.add_node("quality", node_quality)
        graph.add_node("calculate", node_calculate)
        graph.set_entry_point("parse")
        graph.add_edge("parse", "market")
        graph.add_edge("market", "buyers")
        graph.add_edge("buyers", "centres")
        graph.add_edge("centres", "quality")
        graph.add_edge("quality", "calculate")
        graph.add_edge("calculate", END)
        return graph.compile().invoke(state)

    cur = node_parse(state)
    cur = node_market(cur)
    cur = node_buyers(cur)
    cur = node_centres(cur)
    cur = node_quality(cur)
    return node_calculate(cur)


async def run_coordinator(req: AssistantQueryRequest) -> RecommendationResponse:
    """Central Coordinator Agent entry point supporting ALL crop-to-market farmer questions."""
    started = time.perf_counter()

    state = _execute_specialist_graph({"request": req})
    parsed = state["parsed_intent"]
    response_mode = parsed.get("response_mode", "selling_decision")
    market_out = state["market_out"]
    buyer_out = state["buyer_out"]
    procurement_out = state["procurement_out"]
    quality_out = state["quality_out"]
    calc_out = state["calc_out"]

    recommended: Optional[CalculationResult] = calc_out["recommended"]
    highest_quoted: Optional[CalculationResult] = calc_out["highest_quoted"]
    lowest_transport: Optional[CalculationResult] = calc_out["lowest_transport"]
    ranked_options: List[CalculationResult] = calc_out["ranked_options"]

    # External web reference lookup for crop production, pests, schemes, market info, or general Q&A
    web_sources: List[Dict[str, str]] = []
    if response_mode != "selling_decision" or settings.gemini_enabled:
        web_sources = await search_web_agriculture(
            req.query_text,
            language=req.language,
            max_results=3,
        )

    if response_mode == "selling_decision":
        fallback_te, fallback_en = _build_selling_explanation(
            parsed, recommended, highest_quoted, market_out
        )
    else:
        fallback_te, fallback_en = _build_crop_or_market_answer(
            req.query_text, parsed, market_out, recommended, web_sources
        )

    explanation_te, explanation_en, provider = await _maybe_enhance_with_gemini(
        query_text=req.query_text,
        response_mode=response_mode,
        fallback_te=fallback_te,
        fallback_en=fallback_en,
        recommended=recommended,
        highest_quoted=highest_quoted,
        rag_chunks=quality_out.get("rag_chunks", []),
        web_sources=web_sources,
    )

    total_ms = max(1, int((time.perf_counter() - started) * 1000))
    coord_trace = AgentTraceStep(
        agent_id="coordinator_agent",
        agent_name="Coordinator / Decision Agent",
        agent_name_te="సమన్వయకర్త / నిర్ణయ ఏజెంట్",
        status="completed",
        duration_ms=total_ms,
        summary=(
            f"Mode: {response_mode}. Combined 4 specialist agents"
            f"{f' + {len(web_sources)} external web reference(s)' if web_sources else ''}"
            " + deterministic Python calculator."
        ),
        summary_te=(
            f"విభాగం: {response_mode}. 4 ఏజెంట్లు"
            f"{f' + {len(web_sources)} బాహ్య వెబ్ ఆధారాలు' if web_sources else ''}"
            " + ఖచ్చితమైన పైథాన్ లెక్కింపు ఇంజిన్‌తో సమాధానం సిద్ధం చేయబడింది."
        ),
        data_source=(
            f"Orchestrator ({'LangGraph' if HAS_LANGGRAPH else 'DAG State Pipeline'}) "
            f"+ RAG + {'Live Web Ref + ' if web_sources else ''}Python Calc"
        ),
        highlights=[
            f"Mode: {response_mode}",
            f"Response engine: {provider}",
            f"External web sources: {len(web_sources)}",
        ],
    )

    agent_trace = [
        market_out["trace"],
        buyer_out["trace"],
        procurement_out["trace"],
        quality_out["trace"],
        coord_trace,
    ]

    query_id = f"qry-{uuid.uuid4().hex[:10]}"
    rec_id = f"rec-{uuid.uuid4().hex[:10]}"

    response = RecommendationResponse(
        id=rec_id,
        query_id=query_id,
        farmer_id=req.farmer_id,
        query_text=req.query_text,
        parsed_intent=parsed,
        recommended_option=recommended,
        all_options=ranked_options,
        highest_quoted_option=highest_quoted,
        lowest_transport_option=lowest_transport,
        explanation_te=explanation_te,
        explanation_en=explanation_en,
        quality_advisory_te=quality_out["advisory_te"],
        quality_advisory_en=quality_out["advisory_en"],
        agent_trace=agent_trace,
        msp_reference=market_out.get("msp_reference"),
        nearby_centres=procurement_out.get("centres", [])[:5],
        rag_sources=quality_out.get("rag_sources", []),
        web_sources=web_sources,
        response_mode=response_mode,
        engine_meta={
            "orchestrator": "langgraph" if HAS_LANGGRAPH else "dag_state_pipeline",
            "calculator": "deterministic_python",
            "explanation_provider": provider,
            "gemini_configured": settings.gemini_enabled,
            "external_sources_found": len(web_sources),
            "database_mode": db.mode,
            "demo_data_in_use": True,
        },
        disclaimer_te=(
            "గమనిక: ఇది వ్యవసాయ నిర్ణయ సహాయ సమాచారం మాత్రమే. రసాయన మందులు/ఎరువుల కోసం స్థానిక RBK (VAA)ను, "
            "అమ్మకానికి ముందు తుది ధర & తేమ వివరాలను కొనుగోలుదారుతో నిర్ధారించుకోండి."
        ),
        disclaimer_en=(
            "Note: Decision-support guidance only. Confirm chemical doses with your local RBK/VAA and confirm "
            "final prices, moisture readings, and payment terms before selling."
        ),
        created_at=utc_now_iso(),
        is_demo=True,
    )

    db.upsert_doc(
        "FarmerQueries",
        {
            "id": query_id,
            "farmer_id": req.farmer_id,
            "query_text": req.query_text,
            "input_mode": req.input_mode,
            "language": req.language,
            "parsed_intent": parsed,
            "recommendation_id": rec_id,
            "created_at": utc_now_iso(),
        },
    )
    db.upsert_doc(
        "Recommendations",
        {
            "id": rec_id,
            "query_id": query_id,
            "farmer_id": req.farmer_id,
            "district": parsed["district"],
            "quantity_quintals": parsed["quantity_quintals"],
            "recommended_option_id": recommended.option_id if recommended else None,
            "recommended_buyer_name": recommended.buyer_name if recommended else None,
            "estimated_net_return": recommended.estimated_net_return if recommended else 0.0,
            "explanation_te": explanation_te,
            "explanation_en": explanation_en,
            "created_at": utc_now_iso(),
            "is_demo": True,
        },
    )

    return response
