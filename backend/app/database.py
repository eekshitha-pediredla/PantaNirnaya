"""Database layer with live Firebase Firestore support + local JSON collection store.

All 10 required Firestore collections are supported identically in both modes:
Farmers, CropDetails, BuyerOffers, MarketPrices, MSPRecords,
ProcurementCentres, TransportationCosts, QualityRules, FarmerQueries, Recommendations.
"""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.config import LOCAL_STORE_PATH, settings
from app.models import utc_now_iso
from app.seed_data import get_seed_data

COLLECTIONS = [
    "Farmers",
    "CropDetails",
    "BuyerOffers",
    "MarketPrices",
    "MSPRecords",
    "ProcurementCentres",
    "TransportationCosts",
    "QualityRules",
    "FarmerQueries",
    "Recommendations",
]


class DataStore:
    """Unified repository targeting Firestore when configured, else JSON file persistence."""

    def __init__(self, store_path: Path = LOCAL_STORE_PATH) -> None:
        self._lock = threading.RLock()
        self._store_path = store_path
        self._firestore = None
        self.mode = "local_json"

        if settings.firebase_enabled:
            try:
                import firebase_admin  # type: ignore
                from firebase_admin import credentials, firestore  # type: ignore

                if not firebase_admin._apps:
                    cred = credentials.Certificate(settings.firebase_credentials_path)
                    firebase_admin.initialize_app(
                        cred,
                        {"projectId": settings.firebase_project_id} if settings.firebase_project_id else None,
                    )
                self._firestore = firestore.client()
                self.mode = "firestore"
            except Exception as exc:
                print(f"[DB] Firestore unavailable ({exc}); using local JSON store.")
                self._firestore = None
                self.mode = "local_json"

        if self.mode == "local_json":
            self._ensure_local_store()

    def _ensure_local_store(self) -> None:
        with self._lock:
            self._store_path.parent.mkdir(parents=True, exist_ok=True)
            if not self._store_path.exists():
                seed = get_seed_data()
                self._write_all_local(seed)

    def _read_all_local(self) -> Dict[str, List[Dict[str, Any]]]:
        with self._lock:
            if not self._store_path.exists():
                seed = get_seed_data()
                self._write_all_local(seed)
                return seed
            try:
                data = json.loads(self._store_path.read_text(encoding="utf-8"))
                for col in COLLECTIONS:
                    data.setdefault(col, [])
                return data
            except (json.JSONDecodeError, OSError):
                seed = get_seed_data()
                self._write_all_local(seed)
                return seed

    def _write_all_local(self, data: Dict[str, List[Dict[str, Any]]]) -> None:
        with self._lock:
            self._store_path.parent.mkdir(parents=True, exist_ok=True)
            self._store_path.write_text(
                json.dumps(data, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )

    def list_docs(self, collection: str) -> List[Dict[str, Any]]:
        if self.mode == "firestore" and self._firestore is not None:
            docs = self._firestore.collection(collection).stream()
            return [doc.to_dict() | {"id": doc.id} for doc in docs]
        data = self._read_all_local()
        return list(data.get(collection, []))

    def get_doc(self, collection: str, doc_id: str) -> Optional[Dict[str, Any]]:
        if self.mode == "firestore" and self._firestore is not None:
            snap = self._firestore.collection(collection).document(doc_id).get()
            if not snap.exists:
                return None
            return snap.to_dict() | {"id": snap.id}
        for doc in self.list_docs(collection):
            if doc.get("id") == doc_id:
                return doc
        return None

    def upsert_doc(self, collection: str, doc: Dict[str, Any]) -> Dict[str, Any]:
        doc_id = str(doc["id"])
        doc = {**doc, "updated_at": doc.get("updated_at") or utc_now_iso()}
        if self.mode == "firestore" and self._firestore is not None:
            self._firestore.collection(collection).document(doc_id).set(doc, merge=True)
            return doc
        with self._lock:
            data = self._read_all_local()
            items = data.setdefault(collection, [])
            for idx, existing in enumerate(items):
                if existing.get("id") == doc_id:
                    merged = {**existing, **doc, "updated_at": utc_now_iso()}
                    items[idx] = merged
                    self._write_all_local(data)
                    return merged
            items.append(doc)
            self._write_all_local(data)
            return doc

    def delete_doc(self, collection: str, doc_id: str) -> bool:
        if self.mode == "firestore" and self._firestore is not None:
            self._firestore.collection(collection).document(doc_id).delete()
            return True
        with self._lock:
            data = self._read_all_local()
            items = data.get(collection, [])
            new_items = [item for item in items if item.get("id") != doc_id]
            if len(new_items) == len(items):
                return False
            data[collection] = new_items
            self._write_all_local(data)
            return True

    def reset_demo_data(self) -> Dict[str, int]:
        """Reset all collections to clean demonstration seed data."""
        seed = get_seed_data()
        if self.mode == "firestore" and self._firestore is not None:
            for col, docs in seed.items():
                for doc in docs:
                    self._firestore.collection(col).document(doc["id"]).set(doc)
            return {k: len(v) for k, v in seed.items()}
        self._write_all_local(seed)
        return {k: len(v) for k, v in seed.items()}

    def get_stats(self) -> Dict[str, Any]:
        counts = {col: len(self.list_docs(col)) for col in COLLECTIONS}
        return {
            "database_mode": self.mode,
            "collections": counts,
            "store_path": str(self._store_path) if self.mode == "local_json" else "firebase-firestore",
        }


db = DataStore()
