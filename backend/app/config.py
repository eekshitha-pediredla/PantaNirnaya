"""Configuration management via environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import List

try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except ImportError:
    pass


BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
OFFICIAL_DOCS_DIR = DATA_DIR / "official_docs"
LOCAL_STORE_PATH = DATA_DIR / "local_store.json"


@dataclass(frozen=True)
class Settings:
    app_env: str = field(default_factory=lambda: os.getenv("APP_ENV", "development"))
    port: int = field(default_factory=lambda: int(os.getenv("PORT", "8000")))
    cors_origins: List[str] = field(
        default_factory=lambda: [
            o.strip()
            for o in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
            ).split(",")
            if o.strip()
        ]
    )
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip())
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip())
    bhashini_user_id: str = field(default_factory=lambda: os.getenv("BHASHINI_USER_ID", "").strip())
    bhashini_api_key: str = field(default_factory=lambda: os.getenv("BHASHINI_API_KEY", "").strip())
    bhashini_pipeline_url: str = field(
        default_factory=lambda: os.getenv(
            "BHASHINI_PIPELINE_URL",
            "https://dhruva-api.bhashini.gov.in/services/inference/pipeline",
        ).strip()
    )
    firebase_credentials_path: str = field(
        default_factory=lambda: os.getenv("FIREBASE_CREDENTIALS_PATH", "").strip()
    )
    firebase_project_id: str = field(default_factory=lambda: os.getenv("FIREBASE_PROJECT_ID", "").strip())
    data_gov_api_key: str = field(default_factory=lambda: os.getenv("DATA_GOV_API_KEY", "").strip())

    @property
    def gemini_enabled(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def bhashini_enabled(self) -> bool:
        return bool(self.bhashini_user_id and self.bhashini_api_key)

    @property
    def firebase_enabled(self) -> bool:
        return bool(self.firebase_credentials_path and Path(self.firebase_credentials_path).exists())


settings = Settings()
