import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db_session
from app.core.media_signing import is_media_expired, verify_media_signature
from app.core.storage import storage
from app.models.motorcycle_asset import MotorcycleAsset

router = APIRouter(prefix="/media", tags=["media"])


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
