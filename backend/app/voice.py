"""Telugu & English Voice TTS Layer for RythuLabham.

Provider priority (so the voice agent ALWAYS talks clearly, even with zero API keys!):
1. Live Bhashini TTS (when BHASHINI_USER_ID + BHASHINI_API_KEY are configured).
2. Microsoft Edge Neural TTS (`edge-tts`) — natural human-like Telugu (`te-IN-ShrutiNeural`)
   and Indian English (`en-IN-NeerjaNeural`) MP3 audio.
3. gTTS fallback — reliable Google Translate TTS MP3 for Telugu/English.
4. Explicit browser SpeechSynthesis fallback metadata if server is completely offline.
"""

from __future__ import annotations

import base64
import io
import re
from typing import Any, Dict

import httpx

from app.config import settings

try:
    import edge_tts  # type: ignore

    HAS_EDGE_TTS = True
except ImportError:
    HAS_EDGE_TTS = False

try:
    from gtts import gTTS  # type: ignore

    HAS_GTTS = True
except ImportError:
    HAS_GTTS = False


EDGE_VOICES = {
    "te": "te-IN-ShrutiNeural",
    "en": "en-IN-NeerjaNeural",
}


def _clean_text_for_speech(text: str) -> str:
    """Strip markdown/symbols that sound awkward when read aloud by TTS."""
    t = re.sub(r"[*_`#>\[\]]+", " ", text or "")
    t = t.replace("₹", " రూపాయలు " if re.search(r"[\u0C00-\u0C7F]", text or "") else " rupees ")
    t = t.replace("http://", " ").replace("https://", " ")
    t = re.sub(r"https?://\S+", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    # Keep TTS fast & pleasant
    return t[:1400]


def get_voice_capabilities() -> Dict[str, Any]:
    active_tts = (
        "bhashini"
        if settings.bhashini_enabled
        else ("edge_neural_tts" if HAS_EDGE_TTS else ("gtts" if HAS_GTTS else "browser_speech_synthesis"))
    )
    return {
        "bhashini_configured": settings.bhashini_enabled,
        "edge_tts_available": HAS_EDGE_TTS,
        "gtts_available": HAS_GTTS,
        "active_tts_provider": active_tts,
        "recommended_asr_mode": "bhashini" if settings.bhashini_enabled else "browser_web_speech_api",
        "recommended_tts_mode": active_tts,
        "supported_languages": ["te-IN", "en-IN"],
        "voices": EDGE_VOICES,
        "note": (
            f"Server-side natural Telugu & English voice active ({active_tts})."
            if active_tts != "browser_speech_synthesis"
            else "Using browser SpeechSynthesis fallback."
        ),
    }


async def _synthesize_edge_tts(text: str, language: str) -> bytes:
    voice = EDGE_VOICES.get(language, EDGE_VOICES["te"])
    communicate = edge_tts.Communicate(text=text, voice=voice, rate="-4%")
    chunks = bytearray()
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio" and chunk.get("data"):
            chunks.extend(chunk["data"])
    return bytes(chunks)


def _synthesize_gtts(text: str, language: str) -> bytes:
    lang_code = "te" if language == "te" else "en"
    buf = io.BytesIO()
    tts = gTTS(text=text, lang=lang_code, tld="co.in" if lang_code == "en" else "com")
    tts.write_to_fp(buf)
    return buf.getvalue()


async def synthesize_telugu_tts(text: str, language: str = "te") -> Dict[str, Any]:
    """Return playable MP3/WAV audio base64 for Telugu or English text."""
    clean_text = _clean_text_for_speech(text)
    if not clean_text:
        return {
            "provider": "none",
            "audio_base64": None,
            "mime_type": None,
            "language": f"{language}-IN",
            "text": text,
        }

    # Auto-detect script so Telugu replies always use a Telugu voice even if UI toggle differs
    if re.search(r"[\u0C00-\u0C7F]", clean_text):
        effective_lang = "te"
    else:
        effective_lang = "en" if language == "en" else language

    # 1. Bhashini live TTS when configured
    if settings.bhashini_enabled:
        payload = {
            "pipelineTasks": [
                {
                    "taskType": "tts",
                    "config": {
                        "language": {"sourceLanguage": effective_lang},
                        "gender": "female",
                    },
                }
            ],
            "inputData": {"input": [{"source": clean_text}]},
        }
        headers = {
            "userID": settings.bhashini_user_id,
            "ulcaApiKey": settings.bhashini_api_key,
            "Content-Type": "application/json",
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(settings.bhashini_pipeline_url, json=payload, headers=headers)
                resp.raise_for_status()
                data = resp.json()
                audio = (
                    data.get("pipelineResponse", [{}])[0]
                    .get("audio", [{}])[0]
                    .get("audioContent")
                )
                if audio:
                    return {
                        "provider": "bhashini",
                        "audio_base64": audio,
                        "mime_type": "audio/wav",
                        "language": f"{effective_lang}-IN",
                        "text": clean_text,
                    }
        except Exception as exc:
            print(f"[TTS] Bhashini failed ({exc}); falling back to Edge Neural TTS.")

    # 2. Edge Neural TTS (high-quality natural Telugu & Indian English voices!)
    if HAS_EDGE_TTS:
        try:
            audio_bytes = await _synthesize_edge_tts(clean_text, effective_lang)
            if audio_bytes:
                return {
                    "provider": "edge_neural_tts",
                    "voice": EDGE_VOICES.get(effective_lang),
                    "audio_base64": base64.b64encode(audio_bytes).decode("ascii"),
                    "mime_type": "audio/mpeg",
                    "language": f"{effective_lang}-IN",
                    "text": clean_text,
                }
        except Exception as exc:
            print(f"[TTS] Edge Neural TTS failed ({exc}); falling back to gTTS.")

    # 3. gTTS MP3 fallback
    if HAS_GTTS:
        try:
            audio_bytes = _synthesize_gtts(clean_text, effective_lang)
            if audio_bytes:
                return {
                    "provider": "gtts",
                    "audio_base64": base64.b64encode(audio_bytes).decode("ascii"),
                    "mime_type": "audio/mpeg",
                    "language": f"{effective_lang}-IN",
                    "text": clean_text,
                }
        except Exception as exc:
            print(f"[TTS] gTTS failed ({exc}); falling back to browser SpeechSynthesis.")

    # 4. Browser SpeechSynthesis fallback
    return {
        "provider": "browser_fallback",
        "audio_base64": None,
        "mime_type": None,
        "language": f"{effective_lang}-IN",
        "text": clean_text,
        "message": "Server TTS unavailable; playing via browser SpeechSynthesis.",
    }
