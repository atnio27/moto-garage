import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db_session
from app.core.media_signing import (
    is_media_expired,
    verify_media_signature,
    verify_receipt_signature,
)
from app.core.storage import storage
from app.models.maintenance_log import MaintenanceLog
from app.models.motorcycle_asset import MotorcycleAsset

router = APIRouter(prefix="/media", tags=["media"])

_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._ -]+")


def _safe_disposition_filename(raw_name: str | None, fallback: str) -> str:
    cleaned = _SAFE_FILENAME_RE.sub("_", (raw_name or "").strip()).strip(" .")
    return (cleaned[:120] or fallback)


@router.get("/receipts/{log_id}")
async def get_signed_receipt(
    log_id: uuid.UUID,
    exp: int = Query(...),
    sig: str = Query(..., min_length=1, max_length=64),
    session: AsyncSession = Depends(get_db_session),
) -> Response:
    if not verify_receipt_signature(log_id, exp, sig):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enlace de factura no válido.",
        )

    if is_media_expired(exp):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El enlace de la factura ha caducado.",
        )

    log = await session.scalar(
        select(MaintenanceLog).where(MaintenanceLog.id == log_id)
    )
    if log is None or not log.receipt_storage_key:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Factura no encontrada.",
        )

    try:
        content = await storage.read(log.receipt_storage_key)
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Factura no encontrada.",
        ) from exc

    mime_type = log.receipt_mime_type or "application/octet-stream"
    fallback_name = "factura.pdf" if mime_type == "application/pdf" else "factura.webp"
    safe_name = _safe_disposition_filename(log.receipt_filename, fallback_name)
    disposition = "inline" if mime_type == "image/webp" else "attachment"

    return Response(
        content=content,
        media_type=mime_type,
        headers={
            "Cache-Control": "private, max-age=300",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": f'{disposition}; filename="{safe_name}"',
        },
    )


@router.get("/{asset_id}")
async def get_signed_media(
    asset_id: uuid.UUID,
    exp: int = Query(...),
    sig: str = Query(..., min_length=1, max_length=64),
    session: AsyncSession = Depends(get_db_session),
) -> Response:
    if not verify_media_signature(asset_id, exp, sig):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enlace de imagen no válido.",
        )

    if is_media_expired(exp):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El enlace de la imagen ha caducado.",
        )

    asset = await session.scalar(
        select(MotorcycleAsset).where(MotorcycleAsset.id == asset_id)
    )
    if asset is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Imagen no encontrada.",
        )

    try:
        content = await storage.read(asset.storage_key)
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Imagen no encontrada.",
        ) from exc

    return Response(
        content=content,
        media_type=asset.mime_type,
        headers={
            "Cache-Control": f"private, max-age={settings.media_url_ttl_seconds}",
            "X-Content-Type-Options": "nosniff",
        },
    )
