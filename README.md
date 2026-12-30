<<<<<<< HEAD
# RythuLabham (రైతు లాభం)
### AI-Powered Voice-First Agricultural Selling Decision Support Platform

> **"The right crop-selling decision for every farmer."**  
> Built primarily for paddy farmers in **Andhra Pradesh, India**, helping them earn the highest **estimated NET PROFIT** — not just chase the highest quoted price per quintal.

---

## 1. The Problem RythuLabham Solves

Farmers routinely receive offers from government procurement centres (RBKs), rice mills, private traders, and local buyers. A distant buyer offering ₹2,460/qtl can actually leave **less money in hand** than a nearby buyer offering ₹2,410/qtl once transport, loading, unloading, labour, and moisture/quality deductions are subtracted.

**RythuLabham strictly separates calculation from language generation:**
- **All financial math** is performed by a deterministic, unit-tested Python calculation engine (`backend/app/calculator.py`).
- **Gemini / LLM** is used *only* for natural Telugu explanation phrasing grounded in exact pre-computed numbers.
- **Demo data** is clearly labelled everywhere and never presented as live government feeds or guaranteed financial outcomes.

---

## 2. System Architecture

```mermaid
flowchart TD
    Farmer["Farmer (Voice / Touch / Assisted Mode)"] --> FE["React + Vite + Tailwind Frontend"]
    FE -->|"Web Speech API Fallback / Audio"| Voice["Telugu Voice Layer (Bhashini + Browser Fallback)"]
    FE -->|"REST API"| API["FastAPI Backend (backend/app/main.py)"]

    API --> Coord["Agent 5: Coordinator / Decision Agent (LangGraph / DAG)"]
    Coord --> A1["Agent 1: Market & MSP Agent"]
    Coord --> A2["Agent 2: Buyer Offer Agent"]
    Coord --> A3["Agent 3: Procurement Centre Agent"]
    Coord --> A4["Agent 4: Quality & Rules Agent (RAG)"]

    A4 --> RAG["Official Docs Knowledge Base (ap_paddy_procurement_rules.md)"]
    A1 --> DB["Database Layer (Firebase Firestore / Local JSON Parity Store)"]
    A2 --> DB
    A3 --> DB
    Coord --> Calc["Deterministic Python Net-Profit Engine"]
    Calc --> Coord
    Coord -->|"Pre-computed numbers only"| LLM["Google Gemini API (or Grounded Telugu Template)"]
    LLM --> API
    API --> FE
```

---

## 3. Specialized Multi-Agent Responsibilities

| Agent | File | Responsibility |
| --- | --- | --- |
| **Agent 1: Market & MSP** | `backend/app/agents/market_msp_agent.py` | Retrieves MSP reference (`MSPRecords`), district mandi prices (`MarketPrices`), spread vs MSP, trend, date & source. |
| **Agent 2: Buyer Offer** | `backend/app/agents/buyer_offer_agent.py` | Filters offers by district/quantity, flags expired/closed offers, surfaces verification status, prepares calculation inputs. |
| **Agent 3: Procurement Centre** | `backend/app/agents/procurement_agent.py` | Finds nearby RBK/PACS centres, operating hours, moisture meter availability, and flags unverified centres to call ahead. |
| **Agent 4: Quality & Rules (RAG)** | `backend/app/agents/quality_rules_agent.py` | Retrieves FAQ/moisture/eligibility chunks via RAG, estimates moisture penalties (>17%), lists required documents (Aadhaar, e-Crop, Pattadar Passbook). |
| **Agent 5: Coordinator / Decision** | `backend/app/agents/coordinator_agent.py` | Orchestrates the 4 specialist agents (uses `LangGraph` `StateGraph` when installed, else an equivalent DAG), runs the Python calculator, ranks options, and produces simple Telugu + English audio-ready advice. |

---

## 4. Database Schema (10 Firestore-Compatible Collections)

Implemented in `backend/app/database.py`. Runs automatically against **Firebase Firestore** when credentials are supplied, or a persistent local JSON store (`backend/data/local_store.json`) with identical collection parity for zero-setup demos:

1. `Farmers`
2. `CropDetails`
3. `BuyerOffers` (includes `verification_status`, `offer_valid_until`, `source_type`)
4. `MarketPrices`
5. `MSPRecords`
6. `ProcurementCentres`
7. `TransportationCosts`
8. `QualityRules`
9. `FarmerQueries`
10. `Recommendations`

---

## 5. Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Lucide React, Recharts, Leaflet (OpenStreetMap interactive map), Web Speech API (`te-IN` / `en-IN`), `Noto Sans Telugu` + `Inter`.
- **Backend:** Python, FastAPI, Pydantic v2, httpx, deterministic calculation engine, lightweight bilingual RAG retriever, pytest.
- **Optional Live Cloud Integrations (via `.env`):** Google Gemini API, Bhashini Telugu ASR/TTS, Firebase Firestore Admin SDK, `langgraph`.

---

## 6. Setup & Run Instructions

### Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # optional: add GEMINI_API_KEY / BHASHINI / FIREBASE keys
uvicorn app.main:app --reload --port 8000
```

Run backend unit & API tests:
```bash
backend\.venv\Scripts\pytest.exe backend\tests\test_calculator.py -v
```

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` requests straight to `http://localhost:8000`.

---

## 7. Environment Variables

### Backend (`backend/.env`)
- `GEMINI_API_KEY` / `GEMINI_MODEL` — optional Gemini phrasing for Telugu explanations
- `BHASHINI_USER_ID` / `BHASHINI_API_KEY` — optional live Bhashini Telugu ASR/TTS
- `FIREBASE_CREDENTIALS_PATH` / `FIREBASE_PROJECT_ID` — optional live Firestore connection
- `DATA_GOV_API_KEY` — optional open government data integration
- `CORS_ORIGINS` — allowed frontend origins

### Frontend (`frontend/.env`)
- `VITE_API_BASE_URL` — backend URL (blank uses Vite dev proxy locally)
- `VITE_GOOGLE_MAPS_API_KEY` — optional (interactive OpenStreetMap/Leaflet works out of the box with no key)

---

## 8. Key API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health, DB mode, AI & voice configuration status |
| `POST` | `/api/farmers` | Register a farmer & crop details |
| `GET` | `/api/farmers/{id}` | Farmer profile, crops, query & recommendation history |
| `GET` | `/api/offers` | Active & flagged-expired buyer offers with Python net-return math |
| `POST` / `PATCH` / `DELETE` | `/api/offers` | Admin offer CRUD & verification status toggle |
| `POST` | `/api/calculate` | Deterministic net-profit comparison engine |
| `GET` | `/api/market-prices` | MSP reference & mandi price series |
| `GET` | `/api/centres` | Nearby RBK/PACS procurement centres |
| `GET` | `/api/rules` | RAG-backed paddy quality, moisture & eligibility rules |
| `POST` | `/api/assistant/query` | Run 5-agent coordinator & return grounded Telugu recommendation |
| `GET` / `POST` | `/api/voice/status`, `/api/voice/tts` | Bhashini TTS with browser speech fallback |
| `GET` / `POST` | `/api/admin/overview`, `/api/admin/reset-demo` | Admin KPIs & reset demo seed collections |

---

## 9. Hackathon Live Demo Scenario (30 Quintals Paddy)

1. Open the app (`http://localhost:5173`) — notice default **Telugu** UI, **Assisted Mode** toggle, and honest demo data banner.
2. Click **వాయిస్‌లో అడగండి (Voice AI)** or the big microphone button.
3. Speak or click the quick demo prompt:
   > **"నా దగ్గర 30 క్వింటాళ్ల ధాన్యం ఉంది. ఎక్కడ అమ్మితే ఎక్కువ లాభం వస్తుంది?"**
4. All 5 agents execute in real time:
   - **Rajahmundry Mega Rice Mill** quotes the highest rate (**₹2,460/qtl**, gross ₹73,800) — **but** ₹5,250 in transport & deductions brings estimated net return down to **₹68,550**.
   - **Godavari Farmers Co-op Mill (Mandapeta)** quotes **₹2,410/qtl** (gross ₹72,300) — **only** ₹1,300 in expenses → **₹71,000** estimated net return (**~₹2,450 MORE profit**).
   - **Kaveri Grain Exports** quotes ₹2,520/qtl but is automatically **excluded as expired**.
5. Hear the Telugu voice explanation, inspect the transparent breakdown & 5-agent trace, and explore the **Compare**, **Calculator**, **Centres Map**, **Market Prices**, and **Admin** pages.

---

## 10. Deployment

- **Frontend (Vercel):** Deploy `frontend/` using `frontend/vercel.json` and set `VITE_API_BASE_URL` to your deployed FastAPI URL.
- **Backend (Render):** Use the included `render.yaml` blueprint and add optional secret environment variables.

---

## 11. Accessibility & Trust Notes

- Voice-first navigation with large touch targets (≥48px), audio readout buttons, minimal jargon, and an **Assisted Mode** for RBK/FPO/village volunteers.
- Future scope: IVR telephone access for farmers without smartphones (not claimed as currently implemented).
- Never guarantees prices or financial outcomes — always labels calculations as **estimated net returns**.
=======
# PantaNirnaya
>>>>>>> d96374073ecb9ca2bcc6aec3b9a2e6f907ba6636
