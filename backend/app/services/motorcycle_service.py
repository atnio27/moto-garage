import asyncio
import logging
import uuid

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.media_signing import sign_media_url
from app.core.storage import storage
from app.models.image_generation_job import ImageGenerationJob
from app.models.maintenance_log import MaintenanceLog
from app.models.motorcycle import Motorcycle
from app.models.motorcycle_asset import MotorcycleAsset
from app.models.user import User
from app.schemas.motorcycle import (
    AssetOut,
    MotorcycleCreate,
    MotorcycleDetail,
    MotorcycleSpecs,
    MotorcycleSummary,
    MotorcycleUpdate,
    RenderJobOut,
)
from app.services.image_processing import InvalidImageError, process_reference_photo
from app.services.moto_render_service import count_daily_renders

logger = logging.getLogger(__name__)

MAX_REFERENCE_PHOTOS = 3

_NON_NULLABLE_UPDATE_FIELDS = {
    "brand",
    "model",
    "year",
    "displacement_cc",
    "category",
    "current_km",
    "current_hours",
    "tracking_mode",
    "specs",
    "is_primary",
}


def to_asset_out(asset: MotorcycleAsset) -> AssetOut:
    return AssetOut(
        id=asset.id,
        url=sign_media_url(asset.id),
        width=asset.width,
        height=asset.height,
        created_at=asset.created_at,
    )


def to_render_job_out(job: ImageGenerationJob) -> RenderJobOut:
    return RenderJobOut(
        id=job.id,
        status=job.status,  # type: ignore[arg-type]
        error_message=job.error_message,
        duration_ms=job.duration_ms,
        created_at=job.created_at,
        completed_at=job.completed_at,
    )


def _split_assets(
    moto: Motorcycle,
) -> tuple[MotorcycleAsset | None, list[MotorcycleAsset]]:
    active_render: MotorcycleAsset | None = None
    references: list[MotorcycleAsset] = []
    for asset in moto.assets:
        if asset.kind == "ai_render" and asset.is_active:
            active_render = asset
        elif asset.kind == "reference_photo":
            references.append(asset)
    references.sort(key=lambda item: item.created_at, reverse=True)
    return active_render, references


def build_summary(
    moto: Motorcycle,
    latest_job: ImageGenerationJob | None,
) -> MotorcycleSummary:
    active_render, references = _split_assets(moto)
    if active_render is not None:
        primary_url: str | None = sign_media_url(active_render.id)
        image_source = "ai_render"
    elif references:
        primary_url = sign_media_url(references[0].id)
        image_source = "reference_photo"
    else:
        primary_url = None
        image_source = None

    return MotorcycleSummary(
        id=moto.id,
        brand=moto.brand,
        model=moto.model,
        nickname=moto.nickname,
        year=moto.year,
        displacement_cc=moto.displacement_cc,
        category=moto.category,  # type: ignore[arg-type]
        tracking_mode=moto.tracking_mode,  # type: ignore[arg-type]
        current_km=moto.current_km,
        current_hours=moto.current_hours,
        license_plate=moto.license_plate,
        is_primary=moto.is_primary,
        primary_image_url=primary_url,
        image_source=image_source,  # type: ignore[arg-type]
        render_status=latest_job.status if latest_job else None,  # type: ignore[arg-type]
        specs=MotorcycleSpecs.model_validate(moto.specs or {}),
        updated_at=moto.updated_at,
    )


def build_detail(
    moto: Motorcycle,
    latest_job: ImageGenerationJob | None,
    daily_renders_used: int,
) -> MotorcycleDetail:
    summary = build_summary(moto, latest_job)
    active_render, references = _split_assets(moto)
    return MotorcycleDetail(
        **summary.model_dump(),
        color_scheme=moto.color_scheme,
        setup_notes=moto.setup_notes,
        created_at=moto.created_at,
        ai_render=to_asset_out(active_render) if active_render else None,
        reference_photos=[to_asset_out(ref) for ref in references],
        render_job=to_render_job_out(latest_job) if latest_job else None,
        daily_renders_used=daily_renders_used,
        daily_renders_limit=settings.ai_image_daily_limit,
        ai_render_enabled=settings.ai_render_enabled,
        max_reference_photos=MAX_REFERENCE_PHOTOS,
    )


async def get_owned_motorcycle(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    *,
    lock: bool = False,
) -> Motorcycle:
    stmt = select(Motorcycle).where(
        Motorcycle.id == moto_id,
        Motorcycle.user_id == user_id,
    )
    if lock:
        stmt = stmt.with_for_update()
    moto = await session.scalar(stmt)
    if moto is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Moto no encontrada.",
        )
    return moto


async def _load_motorcycle_detail(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
) -> MotorcycleDetail:
    stmt = (
        select(Motorcycle)
        .where(Motorcycle.id == moto_id, Motorcycle.user_id == user_id)
        .options(selectinload(Motorcycle.assets))
        .execution_options(populate_existing=True)
    )
    moto = await session.scalar(stmt)
    if moto is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Moto no encontrada.",
        )

    latest_job = await session.scalar(
        select(ImageGenerationJob)
        .where(
            ImageGenerationJob.motorcycle_id == moto_id,
            ImageGenerationJob.user_id == user_id,
        )
        .order_by(ImageGenerationJob.created_at.desc())
        .limit(1)
    )
    daily_used = await count_daily_renders(session, user_id)
    return build_detail(moto, latest_job, daily_used)


async def list_motorcycles(
    session: AsyncSession,
    user_id: uuid.UUID,
) -> list[MotorcycleSummary]:
    motos = (
        await session.scalars(
            select(Motorcycle)
            .where(Motorcycle.user_id == user_id)
            .options(selectinload(Motorcycle.assets))
            .order_by(Motorcycle.is_primary.desc(), Motorcycle.updated_at.desc())
        )
    ).all()

    if not motos:
        return []

    latest_jobs_rows = (
        await session.scalars(
            select(ImageGenerationJob)
            .where(ImageGenerationJob.user_id == user_id)
            .distinct(ImageGenerationJob.motorcycle_id)
            .order_by(
                ImageGenerationJob.motorcycle_id,
                ImageGenerationJob.created_at.desc(),
            )
        )
    ).all()
    latest_jobs = {job.motorcycle_id: job for job in latest_jobs_rows}
    return [build_summary(moto, latest_jobs.get(moto.id)) for moto in motos]


async def get_motorcycle_detail(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
) -> MotorcycleDetail:
    return await _load_motorcycle_detail(session, user_id, moto_id)


async def create_motorcycle(
    session: AsyncSession,
    user_id: uuid.UUID,
    payload: MotorcycleCreate,
) -> MotorcycleDetail:
    # Bloquear la fila del usuario serializa el cambio atómico de moto principal.
    await session.execute(select(User.id).where(User.id == user_id).with_for_update())

    existing_id = await session.scalar(
        select(Motorcycle.id).where(Motorcycle.user_id == user_id).limit(1)
    )
    make_primary = payload.is_primary or (existing_id is None)

    if make_primary:
        await session.execute(
            update(Motorcycle)
            .where(Motorcycle.user_id == user_id, Motorcycle.is_primary.is_(True))
            .values(is_primary=False)
        )

    moto = Motorcycle(
        user_id=user_id,
        brand=payload.brand,
        model=payload.model,
        nickname=payload.nickname,
        year=payload.year,
        displacement_cc=payload.displacement_cc,
        category=payload.category,
        color_scheme=payload.color_scheme,
        license_plate=payload.license_plate,
        current_km=payload.current_km,
        current_hours=payload.current_hours,
        tracking_mode=payload.tracking_mode,
        specs=payload.specs.model_dump(exclude_none=True),
        setup_notes=payload.setup_notes,
        is_primary=make_primary,
    )
    session.add(moto)

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo guardar la moto por un conflicto de datos.",
        ) from exc

    return await _load_motorcycle_detail(session, user_id, moto.id)


async def update_motorcycle(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    payload: MotorcycleUpdate,
) -> MotorcycleDetail:
    updates = payload.model_dump(exclude_unset=True)
    for field in _NON_NULLABLE_UPDATE_FIELDS:
        if field in updates and updates[field] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="No se puede dejar vacío un campo obligatorio.",
            )

    if updates.get("is_primary") is True:
        await session.execute(select(User.id).where(User.id == user_id).with_for_update())

    moto = await get_owned_motorcycle(session, user_id, moto_id, lock=True)

    if updates.get("is_primary") is True:
        await session.execute(
            update(Motorcycle)
            .where(
                Motorcycle.user_id == user_id,
                Motorcycle.id != moto.id,
                Motorcycle.is_primary.is_(True),
            )
            .values(is_primary=False)
        )

    for key, value in updates.items():
        if key == "specs" and payload.specs is not None:
            moto.specs = payload.specs.model_dump(exclude_none=True)
        else:
            setattr(moto, key, value)

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo actualizar la moto por un conflicto de datos.",
        ) from exc

    return await _load_motorcycle_detail(session, user_id, moto.id)


async def delete_motorcycle(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
) -> None:
    await session.execute(select(User.id).where(User.id == user_id).with_for_update())
    moto = await session.scalar(
        select(Motorcycle)
        .where(Motorcycle.id == moto_id, Motorcycle.user_id == user_id)
        .options(selectinload(Motorcycle.assets))
        .with_for_update()
    )
    if moto is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Moto no encontrada.",
        )

    storage_keys = [asset.storage_key for asset in moto.assets]
    receipt_keys = (
        await session.scalars(
            select(MaintenanceLog.receipt_storage_key).where(
                MaintenanceLog.motorcycle_id == moto_id,
                MaintenanceLog.receipt_storage_key.is_not(None),
            )
        )
    ).all()
    storage_keys.extend(key for key in receipt_keys if key)
    was_primary = moto.is_primary

    await session.delete(moto)
    await session.flush()

    if was_primary:
        next_moto = await session.scalar(
            select(Motorcycle)
            .where(Motorcycle.user_id == user_id)
            .order_by(Motorcycle.updated_at.desc())
            .limit(1)
        )
        if next_moto is not None:
            next_moto.is_primary = True

    await session.commit()

    for key in storage_keys:
        try:
            await storage.delete(key)
        except Exception as exc:
            logger.warning("Failed to delete storage key %s: %s", key, exc)


async def add_reference_photo(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    raw: bytes,
) -> AssetOut:
    await get_owned_motorcycle(session, user_id, moto_id, lock=True)

    current_count = await session.scalar(
        select(func.count(MotorcycleAsset.id)).where(
            MotorcycleAsset.motorcycle_id == moto_id,
            MotorcycleAsset.kind == "reference_photo",
        )
    )
    if (current_count or 0) >= MAX_REFERENCE_PHOTOS:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya tienes 3 fotos de referencia. Borra una para subir otra.",
        )

    try:
        processed = await asyncio.to_thread(process_reference_photo, raw)
    except InvalidImageError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo no es una imagen válida. Usa una foto JPEG, PNG o WebP.",
        ) from exc

    key = await storage.save(processed.data)
    asset = MotorcycleAsset(
        motorcycle_id=moto_id,
        user_id=user_id,
        kind="reference_photo",
        storage_key=key,
        mime_type=processed.mime_type,
        byte_size=len(processed.data),
        width=processed.width,
        height=processed.height,
        sha256_hash=processed.sha256,
        is_active=False,
    )
    session.add(asset)

    try:
        await session.commit()
    except Exception:
        await session.rollback()
        try:
            await storage.delete(key)
        except Exception as cleanup_exc:
            logger.warning("Failed to clean orphan photo %s: %s", key, cleanup_exc)
        raise

    return to_asset_out(asset)


async def delete_reference_photo(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    asset_id: uuid.UUID,
) -> None:
    asset = await session.scalar(
        select(MotorcycleAsset).where(
            MotorcycleAsset.id == asset_id,
            MotorcycleAsset.motorcycle_id == moto_id,
            MotorcycleAsset.user_id == user_id,
            MotorcycleAsset.kind == "reference_photo",
        )
    )
    if asset is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Foto no encontrada.",
        )

    key = asset.storage_key
    await session.delete(asset)
    await session.commit()

    try:
        await storage.delete(key)
    except Exception as exc:
        logger.warning("Failed to delete photo %s from storage: %s", key, exc)
