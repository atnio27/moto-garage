import asyncio
import base64
import hashlib
import json
import logging
import time
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.storage import storage
from app.models.image_generation_job import ImageGenerationJob
from app.models.motorcycle import Motorcycle
from app.models.motorcycle_asset import MotorcycleAsset
from app.services.image_processing import prepare_reference_for_ai, process_render_output

logger = logging.getLogger(__name__)

STYLE_VERSION = "studio-v1"
MAX_KEPT_RENDERS = 3
STALE_JOB_MINUTES = 5

_CATEGORY_PROMPT_LABELS = {
    "enduro": "enduro off-road dirt bike",
    "trail": "adventure dual-sport trail motorcycle",
    "naked": "naked street motorcycle",
    "sport": "sportbike motorcycle",
    "scooter": "urban scooter",
    "custom": "custom cruiser motorcycle",
    "touring": "sport-touring motorcycle",
    "other": "motorcycle",
}


class RenderGenerationError(Exception):
    pass


def build_render_prompt(moto: Motorcycle, has_references: bool) -> str:
    category_label = _CATEGORY_PROMPT_LABELS.get(moto.category, "motorcycle")
    color_desc = (
        moto.color_scheme.strip()
        if moto.color_scheme and moto.color_scheme.strip()
        else "factory colours typical for this model and year"
    )

    lines = [
        "Create a clean, modern automotive studio render illustration of a single motorcycle.",
        "Composition: 3/4 front-left side view with the front wheel facing left, full motorcycle centered inside a horizontal 4:3 frame with comfortable margins.",
        "Visual style: high-precision clean studio render, soft uniform studio lighting, subtle soft contact shadow beneath the tires on a dark floor, clean dark slate background (#0f172a) with a subtle soft radial studio glow behind the motorcycle.",
        f"Subject details: {moto.year} {moto.brand} {moto.model} ({category_label}, {moto.displacement_cc} cc). Colour scheme and plastics: {color_desc}.",
        "Strict exclusions: NO text, NO labels, NO watermarks, NO invented logos, NO readable license plate, NO rider or people, NO garage clutter or background objects.",
    ]

    if has_references:
        lines.append(
            "Reference fidelity: carefully preserve the exact bodywork colours, plastics, graphics and decals, tire tread type (knobby off-road vs street), exhaust, and visible real accessories from the attached reference photos, while completely replacing the original background, lighting, and camera angle with the uniform studio setting above."
        )

    return " ".join(lines)


def compute_fingerprint(moto: Motorcycle, ref_hashes: list[str]) -> str:
    payload = {
        "brand": moto.brand.strip().lower(),
        "model": moto.model.strip().lower(),
        "year": moto.year,
        "category": moto.category,
        "color_scheme": (moto.color_scheme or "").strip().lower(),
        "refs": sorted(ref_hashes),
        "style_version": STYLE_VERSION,
    }
    encoded = json.dumps(payload, sort_keys=True).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def generate_studio_image(prompt: str, refs: list[bytes]) -> bytes:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=settings.gemini_api_key)
    contents: list[object] = [
        types.Part.from_bytes(data=ref_bytes, mime_type="image/jpeg")
        for ref_bytes in refs
    ]
    contents.append(prompt)

    response = client.models.generate_content(
        model=settings.gemini_image_model,
        contents=contents,
        config=types.GenerateContentConfig(
            response_modalities=["TEXT", "IMAGE"],
        ),
    )

    candidates = getattr(response, "candidates", None) or []
    for candidate in candidates:
        content = getattr(candidate, "content", None)
        parts = getattr(content, "parts", None) or []
        for part in parts:
            inline_data = getattr(part, "inline_data", None)
            data = getattr(inline_data, "data", None) if inline_data else None
            if isinstance(data, bytes) and data:
                return data
            if isinstance(data, str) and data:
                return base64.b64decode(data)

    raise RenderGenerationError("El modelo no devolvió ninguna imagen.")


async def count_daily_renders(session: AsyncSession, user_id: uuid.UUID) -> int:
    since = datetime.now(UTC) - timedelta(hours=24)
    count = await session.scalar(
        select(func.count(ImageGenerationJob.id)).where(
            ImageGenerationJob.user_id == user_id,
            ImageGenerationJob.created_at >= since,
        )
    )
    return int(count or 0)


async def _fail_stale_jobs_for_moto(
    session: AsyncSession,
    moto_id: uuid.UUID,
    now: datetime,
) -> None:
    cutoff = now - timedelta(minutes=STALE_JOB_MINUTES)
    await session.execute(
        update(ImageGenerationJob)
        .where(
            ImageGenerationJob.motorcycle_id == moto_id,
            ImageGenerationJob.status.in_(("queued", "processing")),
            ImageGenerationJob.created_at < cutoff,
        )
        .values(
            status="failed",
            error_message="La generación anterior caducó por tiempo de espera. Inténtalo de nuevo.",
            completed_at=now,
        )
    )


async def request_render(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    force: bool,
) -> tuple[ImageGenerationJob, bool]:
    moto = await session.scalar(
        select(Motorcycle)
        .where(Motorcycle.id == moto_id, Motorcycle.user_id == user_id)
        .options(selectinload(Motorcycle.assets))
    )
    if moto is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Moto no encontrada.",
        )

    if not settings.ai_render_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La generación visual con IA no está activada todavía. Configura GEMINI_API_KEY en el servidor.",
        )

    now = datetime.now(UTC)
    await _fail_stale_jobs_for_moto(session, moto.id, now)

    active_job = await session.scalar(
        select(ImageGenerationJob.id).where(
            ImageGenerationJob.motorcycle_id == moto.id,
            ImageGenerationJob.status.in_(("queued", "processing")),
        )
    )
    if active_job is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya se está generando una imagen para esta moto. Espera a que termine.",
        )

    ref_hashes = [
        asset.sha256_hash
        for asset in moto.assets
        if asset.kind == "reference_photo"
    ]
    fingerprint = compute_fingerprint(moto, ref_hashes)

    if not force:
        cached = await session.execute(
            select(ImageGenerationJob, MotorcycleAsset)
            .join(
                MotorcycleAsset,
                MotorcycleAsset.id == ImageGenerationJob.output_asset_id,
            )
            .where(
                ImageGenerationJob.motorcycle_id == moto.id,
                ImageGenerationJob.input_fingerprint == fingerprint,
                ImageGenerationJob.status == "completed",
            )
            .order_by(ImageGenerationJob.created_at.desc())
            .limit(1)
        )
        row = cached.first()
        if row is not None:
            cached_job, cached_asset = row
            if not cached_asset.is_active:
                await session.execute(
                    update(MotorcycleAsset)
                    .where(
                        MotorcycleAsset.motorcycle_id == moto.id,
                        MotorcycleAsset.kind == "ai_render",
                        MotorcycleAsset.is_active.is_(True),
                    )
                    .values(is_active=False)
                )
                cached_asset.is_active = True
            await session.commit()
            return cached_job, True

    daily_used = await count_daily_renders(session, user_id)
    if daily_used >= settings.ai_image_daily_limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Has alcanzado el límite de {settings.ai_image_daily_limit} imágenes con IA en 24 horas. Vuelve a intentarlo mañana.",
        )

    job = ImageGenerationJob(
        motorcycle_id=moto.id,
        user_id=user_id,
        status="queued",
        input_fingerprint=fingerprint,
        model_used=settings.gemini_image_model,
        style_version=STYLE_VERSION,
    )
    session.add(job)

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya se está generando una imagen para esta moto. Espera a que termine.",
        ) from exc

    return job, False


async def _prune_old_renders(
    session: AsyncSession,
    moto_id: uuid.UUID,
) -> None:
    renders = (
        await session.scalars(
            select(MotorcycleAsset)
            .where(
                MotorcycleAsset.motorcycle_id == moto_id,
                MotorcycleAsset.kind == "ai_render",
            )
            .order_by(MotorcycleAsset.is_active.desc(), MotorcycleAsset.created_at.desc())
        )
    ).all()

    obsolete = renders[MAX_KEPT_RENDERS:]
    if not obsolete:
        return

    keys_to_delete = [asset.storage_key for asset in obsolete]
    for asset in obsolete:
        await session.delete(asset)
    await session.commit()

    for key in keys_to_delete:
        try:
            await storage.delete(key)
        except Exception as exc:
            logger.warning("Failed to prune render file %s: %s", key, exc)


async def run_render_job(job_id: uuid.UUID) -> None:
    started = time.monotonic()
    saved_key: str | None = None

    async with AsyncSessionLocal() as session:
        job = await session.scalar(
            select(ImageGenerationJob).where(ImageGenerationJob.id == job_id)
        )
        if job is None or job.status != "queued":
            return

        moto = await session.scalar(
            select(Motorcycle)
            .where(Motorcycle.id == job.motorcycle_id)
            .options(selectinload(Motorcycle.assets))
        )
        if moto is None:
            return

        job.status = "processing"
        await session.commit()

        try:
            ref_assets = [
                asset for asset in moto.assets if asset.kind == "reference_photo"
            ]
            ref_assets.sort(key=lambda item: item.created_at, reverse=True)

            prepared_refs: list[bytes] = []
            for asset in ref_assets[:3]:
                try:
                    raw_ref = await storage.read(asset.storage_key)
                except FileNotFoundError:
                    continue
                prepared = await asyncio.to_thread(prepare_reference_for_ai, raw_ref)
                prepared_refs.append(prepared)

            prompt = build_render_prompt(moto, has_references=bool(prepared_refs))
            raw_output = await asyncio.to_thread(
                generate_studio_image,
                prompt,
                prepared_refs,
            )
            processed = await asyncio.to_thread(process_render_output, raw_output)
            saved_key = await storage.save(processed.data)

            new_asset = MotorcycleAsset(
                motorcycle_id=moto.id,
                user_id=moto.user_id,
                kind="ai_render",
                storage_key=saved_key,
                mime_type=processed.mime_type,
                byte_size=len(processed.data),
                width=processed.width,
                height=processed.height,
                sha256_hash=processed.sha256,
                is_active=False,
            )
            session.add(new_asset)
            await session.flush()

            await session.execute(
                update(MotorcycleAsset)
                .where(
                    MotorcycleAsset.motorcycle_id == moto.id,
                    MotorcycleAsset.kind == "ai_render",
                    MotorcycleAsset.is_active.is_(True),
                )
                .values(is_active=False)
            )
            new_asset.is_active = True

            elapsed_ms = int((time.monotonic() - started) * 1000)
            job.status = "completed"
            job.output_asset_id = new_asset.id
            job.duration_ms = elapsed_ms
            job.completed_at = datetime.now(UTC)

            await session.commit()
            saved_key = None

            await _prune_old_renders(session, moto.id)
        except Exception:
            await session.rollback()
            logger.exception("Error generating studio render for job %s", job_id)
            if saved_key is not None:
                try:
                    await storage.delete(saved_key)
                except Exception as cleanup_exc:
                    logger.warning(
                        "Failed to delete unlinked render file %s: %s",
                        saved_key,
                        cleanup_exc,
                    )

            failed_job = await session.scalar(
                select(ImageGenerationJob).where(ImageGenerationJob.id == job_id)
            )
            if failed_job is not None:
                failed_job.status = "failed"
                failed_job.error_message = (
                    "No se pudo generar la imagen. Inténtalo de nuevo en unos minutos."
                )
                failed_job.duration_ms = int((time.monotonic() - started) * 1000)
                failed_job.completed_at = datetime.now(UTC)
                await session.commit()


async def fail_interrupted_jobs() -> None:
    now = datetime.now(UTC)
    async with AsyncSessionLocal() as session:
        await session.execute(
            update(ImageGenerationJob)
            .where(ImageGenerationJob.status.in_(("queued", "processing")))
            .values(
                status="failed",
                error_message="El servidor se reinició durante la generación.",
                completed_at=now,
            )
        )
        await session.commit()
