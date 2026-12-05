import hashlib
import hmac
import math
import time
import uuid

from app.core.config import settings


def _compute_signature(asset_id: uuid.UUID, exp: int) -> str:
    payload = f"{asset_id}:{exp}".encode("utf-8")
    secret = settings.jwt_secret_key.encode("utf-8")
    return hmac.new(secret, payload, hashlib.sha256).hexdigest()


def sign_media_url(asset_id: uuid.UUID) -> str:
    # Redondeo a tramos de 5 minutos para que la URL firmada sea estable y cacheable durante el sondeo.
    exp = math.ceil((time.time() + settings.media_url_ttl_seconds) / 300) * 300
    sig = _compute_signature(asset_id, exp)
    base = settings.public_api_base_url.rstrip("/")
    return f"{base}{settings.api_v1_prefix}/media/{asset_id}?exp={exp}&sig={sig}"


def verify_media_signature(asset_id: uuid.UUID, exp: int, sig: str) -> bool:
    expected = _compute_signature(asset_id, exp)
    return hmac.compare_digest(expected, sig)


def is_media_expired(exp: int) -> bool:
    return exp < time.time()
