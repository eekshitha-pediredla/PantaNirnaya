"""External Knowledge Retrieval for RythuLabham via Official Open APIs.

Uses sanctioned, non-gated public APIs:
1. Telugu Wikipedia Search + Summary API (`te.wikipedia.org`) for native Telugu queries.
2. English Wikipedia Search + Summary API (`en.wikipedia.org`) for broader farming knowledge.
Never attempts to scrape or bypass any anti-bot gate, and degrades gracefully if offline.
"""

from __future__ import annotations

import re
from typing import Dict, List
from urllib.parse import quote

import httpx


HEADERS = {
    "User-Agent": "RythuLabham/1.0 (Agricultural Decision Support Hackathon Project)",
    "Accept": "application/json",
}


def _strip_html(text: str) -> str:
    return re.sub(r"<[^>]+>", "", text or "").strip()


async def _search_wiki(lang: str, query: str, limit: int = 2) -> List[Dict[str, str]]:
    base = f"https://{lang}.wikipedia.org"
    items: List[Dict[str, str]] = []
    try:
        async with httpx.AsyncClient(timeout=6.0, headers=HEADERS, follow_redirects=True) as client:
            search_resp = await client.get(
                f"{base}/w/api.php",
                params={
                    "action": "query",
                    "list": "search",
                    "srsearch": query,
                    "format": "json",
                    "srlimit": limit,
                },
            )
            if search_resp.status_code != 200:
                return []
            hits = search_resp.json().get("query", {}).get("search", [])
            for hit in hits[:limit]:
                title = hit.get("title", "").strip()
                if not title:
                    continue
                summary_text = _strip_html(hit.get("snippet", ""))
                url = f"{base}/wiki/{quote(title.replace(' ', '_'))}"
                # Fetch crisp summary extract when available
                try:
                    sum_resp = await client.get(
                        f"{base}/api/rest_v1/page/summary/{quote(title.replace(' ', '_'))}"
                    )
                    if sum_resp.status_code == 200:
                        sdata = sum_resp.json()
                        if sdata.get("extract"):
                            summary_text = sdata["extract"][:420]
                        if sdata.get("content_urls", {}).get("desktop", {}).get("page"):
                            url = sdata["content_urls"]["desktop"]["page"]
                except Exception:
                    pass
                items.append(
                    {
                        "title": title,
                        "snippet": summary_text,
                        "url": url,
                        "source": f"wikipedia_{lang}",
                    }
                )
    except Exception as exc:
        print(f"[ExternalLookup] {lang}.wikipedia.org lookup skipped: {exc}")
    return items


TOPIC_SEARCH_KEYWORDS = [
    (["ఎరువు", "యూరియా", "డిఎపి", "పొటాష్", "fertilizer", "urea", "npk", "nutrient", "soil"], "వరి ఎరువులు", "rice paddy fertilizer nitrogen"),
    (["దోమపోటు", "పురుగు", "తెగులు", "అగ్గి", "పొడ", "pest", "bph", "planthopper", "blast", "blight", "disease"], "వరి తెగుళ్ళు", "rice blast brown planthopper"),
    (["విత్తన", "వంగడ", "సార్వా", "దాళ్వా", "seed", "variety", "varieties", "bpt", "mtu", "kharif", "rabi"], "వరి రకాలు", "rice varieties India Sona Masoori"),
    (["నీరు", "నీటి", "పారుదల", "water", "irrigation", "awd"], "వరి సాగు", "alternate wetting and drying rice"),
    (["కోత", "నిల్వ", "తేమ", "ఎండ", "harvest", "storage", "moisture", "drying"], "వరి", "rice post-harvest storage moisture"),
    (["పథకం", "కిసాన్", "బీమా", "రుణం", "అన్నదాత", "scheme", "pm-kisan", "pmfby", "insurance", "kcc"], "రైతు", "PM-KISAN Andhra Pradesh"),
    (["msp", "మద్దతు", "మార్కెట్", "మండి", "market price", "mandi"], "కనీస మద్దతు ధర", "Minimum support price India rice"),
]


def _extract_wiki_queries(user_query: str) -> tuple[str, str]:
    low = user_query.lower()
    for triggers, te_kw, en_kw in TOPIC_SEARCH_KEYWORDS:
        if any(t in low or t in user_query for t in triggers):
            return te_kw, en_kw
    # Strip punctuation and filler words for open-ended queries
    cleaned = re.sub(r"[?!.,;:\"'()]+", " ", user_query).strip()
    words = [w for w in cleaned.split() if len(w) > 1]
    short = " ".join(words[:4]) if words else cleaned
    return short, f"{short} agriculture"


async def search_web_agriculture(query: str, language: str = "te", max_results: int = 3) -> List[Dict[str, str]]:
    """Retrieve verified external reference snippets in Telugu and/or English."""
    clean_q = query.strip()
    if not clean_q:
        return []

    te_query, en_query = _extract_wiki_queries(clean_q)
    results: List[Dict[str, str]] = []
    has_telugu = bool(re.search(r"[\u0C00-\u0C7F]", clean_q))

    if has_telugu or language == "te":
        te_hits = await _search_wiki("te", te_query, limit=2)
        results.extend(te_hits)

    if len(results) < max_results:
        en_hits = await _search_wiki("en", en_query, limit=max_results - len(results))
        results.extend(en_hits)

    # Final safety fallback on broad paddy topic if query had rare wording
    if not results:
        results.extend(await _search_wiki("en", "rice paddy cultivation India", limit=2))

    return results[:max_results]
