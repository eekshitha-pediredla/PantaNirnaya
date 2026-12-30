"""Lightweight RAG (Retrieval-Augmented Generation) retriever over official paddy rules docs.

Uses pure-Python section chunking + TF-like lexical/bilingual keyword scoring so it
works reliably with zero heavy native ML dependencies, and supplies grounded source
chunks to both the Quality & Rules Agent and Gemini prompts.
"""

from __future__ import annotations

import math
import re
from pathlib import Path
from typing import Dict, List

from app.config import OFFICIAL_DOCS_DIR


TELUGU_TO_ENGLISH_TERMS = {
    "తేమ": ["moisture", "17%", "19%", "dry", "drying"],
    "తగ్గింపు": ["deduction", "moisture", "weight", "foreign"],
    "తగ్గింపులు": ["deduction", "faq", "foreign"],
    "నాణ్యత": ["quality", "faq", "grain", "moisture"],
    "పత్రాలు": ["documents", "aadhaar", "passbook", "e-crop", "eligibility"],
    "అర్హత": ["eligibility", "documents", "rbk"],
    "ఆధార్": ["aadhaar", "dbt", "bank"],
    "చెల్లింపు": ["payment", "dbt", "receipt", "days"],
    "రవాణా": ["transportation", "hamali", "loading"],
    "హమాలీ": ["hamali", "loading", "unloading"],
    "రసీదు": ["receipt", "weighment"],
    "ఎమ్ఎస్‌పి": ["msp", "minimum", "support", "price"],
    "మద్దతు": ["msp", "minimum", "support", "price"],
    "విత్తన": ["seed", "varieties", "bpt", "mtu", "kharif", "rabi"],
    "విత్తనాలు": ["seed", "varieties", "bpt", "mtu", "nursery"],
    "నాటు": ["transplanting", "spacing", "seedlings", "nursery"],
    "సాగు": ["cultivation", "land", "preparation", "transplanting", "kharif", "rabi"],
    "ఎరువు": ["fertilizer", "urea", "npk", "nitrogen", "potassium", "phosphorus", "zinc"],
    "ఎరువులు": ["fertilizer", "urea", "npk", "nitrogen", "potassium", "phosphorus", "zinc"],
    "యూరియా": ["urea", "nitrogen", "fertilizer"],
    "నీరు": ["irrigation", "water", "awd", "drain"],
    "నీటి": ["irrigation", "water", "awd", "drain"],
    "పురుగు": ["pest", "bph", "stem", "borer", "ipm"],
    "దోమపోటు": ["bph", "brown", "planthopper", "pest", "urea"],
    "తెగులు": ["disease", "blast", "blight", "smut", "fungicide"],
    "అగ్గి": ["blast", "disease", "fungicide"],
    "కోత": ["harvesting", "harvest", "threshing", "golden"],
    "నిల్వ": ["storage", "godown", "14%", "gunny", "pallets"],
    "పథకం": ["scheme", "pm-kisan", "annadata", "insurance", "pmfby", "kcc", "loan"],
    "పథకాలు": ["schemes", "pm-kisan", "annadata", "insurance", "kcc"],
    "బీమా": ["insurance", "pmfby", "e-crop"],
    "రుణం": ["loan", "kcc", "credit"],
    "మట్టి": ["soil", "health", "card", "testing"],
    "మార్కెట్": ["market", "msp", "e-nam", "mandi", "selling"],
}


class RulesRAG:
    def __init__(self, docs_dir: Path = OFFICIAL_DOCS_DIR) -> None:
        self.docs_dir = docs_dir
        self.chunks: List[Dict[str, str]] = []
        self._load_documents()

    def _load_documents(self) -> None:
        self.chunks = []
        if not self.docs_dir.exists():
            return
        for path in sorted(self.docs_dir.glob("*.md")):
            text = path.read_text(encoding="utf-8")
            sections = re.split(r"\n(?=##\s+)", text)
            for idx, sec in enumerate(sections):
                sec = sec.strip()
                if not sec:
                    continue
                first_line = sec.splitlines()[0].lstrip("#").strip()
                self.chunks.append(
                    {
                        "id": f"{path.stem}-s{idx}",
                        "source": path.name,
                        "title": first_line,
                        "content": sec,
                    }
                )

    def _tokenize(self, text: str) -> List[str]:
        tokens = re.findall(r"[a-z0-9%]+", text.lower())
        for te_term, en_equivalents in TELUGU_TO_ENGLISH_TERMS.items():
            if te_term in text:
                tokens.extend(en_equivalents)
        return tokens

    def retrieve(self, query: str, top_k: int = 3) -> List[Dict[str, str]]:
        if not self.chunks:
            return []
        q_tokens = set(self._tokenize(query))
        if not q_tokens:
            # Default to moisture + eligibility + payment sections for general selling queries
            q_tokens = {"moisture", "faq", "eligibility", "payment", "receipt"}

        scored = []
        for chunk in self.chunks:
            c_tokens = self._tokenize(chunk["title"] + " " + chunk["content"])
            if not c_tokens:
                continue
            tf_score = 0.0
            for qt in q_tokens:
                count = c_tokens.count(qt)
                if count > 0:
                    title_bonus = 2.0 if qt in chunk["title"].lower() else 0.0
                    tf_score += (1.0 + math.log(count)) + title_bonus
            if tf_score > 0:
                scored.append((tf_score, chunk))

        if not scored:
            return self.chunks[:top_k]

        scored.sort(key=lambda item: -item[0])
        return [item[1] for item in scored[:top_k]]


rag_engine = RulesRAG()
