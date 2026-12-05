import asyncio
import logging
import uuid
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.media_signing import sign_receipt_url
from app.core.storage import storage
from app.models.maintenance_log import MaintenanceLog
from app.models.maintenance_schedule import MaintenanceSchedule
from app.models.motorcycle import Motorcycle
from app.schemas.maintenance import (
    AlertItemOut,
    AlertMotorcycleRef,
    AlertsSummaryResponse,
    ApplyPresetsResponse,
    MaintenanceCategory,
    MaintenanceLogCreate,
    MaintenanceLogListResponse,
    MaintenanceLogOut,
    MaintenanceLogUpdate,
    MaintenanceScheduleCreate,
    MaintenanceScheduleOut,
    MaintenanceScheduleUpdate,
)
from app.services.image_processing import InvalidReceiptError, process_receipt_file
from app.services.maintenance_alert_service import alert_sort_key, evaluate_schedule_alert
from app.services.motorcycle_service import get_owned_motorcycle

logger = logging.getLogger(__name__)

_NON_NULLABLE_SCHEDULE_FIELDS = {
    "category",
    "title",
    "warning_km",
    "warning_hours",
    "warning_days",
    "is_active",
}

_NON_NULLABLE_LOG_FIELDS = {
    "category",
    "title",
    "performed_at",
    "performed_by",
}


@dataclass(frozen=True)
class _SchedulePreset:
    category: MaintenanceCategory
    title: str
    interval_km: int | None = None
    interval_hours: Decimal | None = None
    interval_months: int | None = None
    warning_km: int = 500
    warning_hours: Decimal = Decimal("5.0")
    warning_days: int = 30
    notes: str | None = None


_ENDURO_PRESETS: tuple[_SchedulePreset, ...] = (
    _SchedulePreset(
        category="oil_change",
        title="Cambio de aceite de motor y caja",
        interval_hours=Decimal("15.0"),
        interval_months=6,
        warning_hours=Decimal("3.0"),
        warning_days=20,
        notes="Revisar imán del tapón de vaciado en cada cambio.",
    ),
    _SchedulePreset(
        category="air_filter",
        title="Limpieza o cambio de filtro de aire",
        interval_hours=Decimal("10.0"),
        warning_hours=Decimal("2.0"),
        notes="Acortar el intervalo en salidas con mucho polvo o barro.",
    ),
    _SchedulePreset(
        category="valve_clearance",
        title="Revisión de pistón y holguras de motor",
        interval_hours=Decimal("40.0"),
        warning_hours=Decimal("5.0"),
    ),
    _SchedulePreset(
        category="chain_sprockets",
        title="Kit de arrastre (cadena, piñón y corona)",
        interval_hours=Decimal("60.0"),
        warning_hours=Decimal("8.0"),
    ),
    _SchedulePreset(
        category="suspension",
        title="Mantenimiento de horquilla y amortiguador",
        interval_hours=Decimal("50.0"),
        interval_months=12,
        warning_hours=Decimal("8.0"),
        warning_days=30,
    ),
    _SchedulePreset(
        category="itv",
        title="Inspección técnica (ITV)",
        interval_months=24,
        warning_days=45,
    ),
)

_SCOOTER_PRESETS: tuple[_SchedulePreset, ...] = (
    _SchedulePreset(
        category="oil_change",
        title="Cambio de aceite de motor",
        interval_km=4000,
        interval_months=12,
        warning_km=400,
        warning_days=30,
    ),
    _SchedulePreset(
        category="air_filter",
        title="Filtro de aire y revisión de variador",
        interval_km=8000,
        warning_km=600,
    ),
    _SchedulePreset(
        category="brakes",
        title="Pastillas y líquido de frenos",
        interval_km=12000,
        interval_months=24,
        warning_km=1000,
        warning_days=30,
    ),
    _SchedulePreset(
        category="tires",
        title="Revisión y sustitución de neumáticos",
        interval_km=10000,
        warning_km=800,
    ),
    _SchedulePreset(
        category="itv",
        title="Inspección técnica (ITV)",
        interval_months=24,
        warning_days=45,
    ),
)

_ROAD_PRESETS: tuple[_SchedulePreset, ...] = (
    _SchedulePreset(
        category="oil_change",
        title="Cambio de aceite y filtro",
        interval_km=6000,
        interval_months=12,
        warning_km=500,
        warning_days=30,
    ),
    _SchedulePreset(
        category="air_filter",
        title="Limpieza o sustitución de filtro de aire",
        interval_km=12000,
        warning_km=800,
    ),
    _SchedulePreset(
        category="chain_sprockets",
        title="Kit de arrastre (cadena, piñón y corona)",
        interval_km=20000,
        warning_km=1500,
    ),
    _SchedulePreset(
        category="brakes",
        title="Líquido y pastillas de freno",
        interval_months=24,
        warning_days=30,
    ),
    _SchedulePreset(
        category="coolant",
        title="Cambio de líquido refrigerante",
        interval_months=24,
        warning_days=30,
    ),
    _SchedulePreset(
        category="valve_clearance",
        title="Reglaje de válvulas",
        interval_km=24000,
        warning_km=1500,
    ),
    _SchedulePreset(
        category="itv",
        title="Inspección técnica (ITV)",
        interval_months=24,
        warning_days=45,
    ),
)


def _select_presets_for_motorcycle(moto: Motorcycle) -> tuple[_SchedulePreset, ...]:
    if moto.category == "enduro" or moto.tracking_mode == "hours":
        return _ENDURO_PRESETS
    if moto.category == "scooter":
        return _SCOOTER_PRESETS
    return _ROAD_PRESETS


def to_schedule_out(
    schedule: MaintenanceSchedule,
    moto: Motorcycle,
    *,
    today: date | None = None,
) -> MaintenanceScheduleOut:
    alert = evaluate_schedule_alert(schedule, moto, today=today)
    return MaintenanceScheduleOut(
        id=schedule.id,
        motorcycle_id=schedule.motorcycle_id,
        category=schedule.category,  # type: ignore[arg-type]
        title=schedule.title,
        interval_km=schedule.interval_km,
        interval_hours=float(schedule.interval_hours) if schedule.interval_hours is not None else None,
        interval_months=schedule.interval_months,
        warning_km=schedule.warning_km,
        warning_hours=float(schedule.warning_hours),
        warning_days=schedule.warning_days,
        last_done_date=schedule.last_done_date,
        last_done_km=schedule.last_done_km,
        last_done_hours=float(schedule.last_done_hours) if schedule.last_done_hours is not None else None,
        is_active=schedule.is_active,
        notes=schedule.notes,
        created_at=schedule.created_at,
        updated_at=schedule.updated_at,
        alert=alert,
    )


def to_log_out(log: MaintenanceLog) -> MaintenanceLogOut:
    return MaintenanceLogOut(
        id=log.id,
        motorcycle_id=log.motorcycle_id,
        schedule_id=log.schedule_id,
        category=log.category,  # type: ignore[arg-type]
        title=log.title,
        performed_at=log.performed_at,
        odometer_km=log.odometer_km,
        engine_hours=float(log.engine_hours) if log.engine_hours is not None else None,
        cost=float(log.cost) if log.cost is not None else None,
        performed_by=log.performed_by,  # type: ignore[arg-type]
        workshop_name=log.workshop_name,
        parts_used=log.parts_used,
        notes=log.notes,
        receipt_url=sign_receipt_url(log.id) if log.receipt_storage_key else None,
        receipt_mime_type=log.receipt_mime_type,
        receipt_filename=log.receipt_filename,
        receipt_size_bytes=log.receipt_size_bytes,
        created_at=log.created_at,
        updated_at=log.updated_at,
    )


async def _get_owned_schedule(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    schedule_id: uuid.UUID,
    *,
    lock: bool = False,
) -> tuple[Motorcycle, MaintenanceSchedule]:
    moto = await get_owned_motorcycle(session, user_id, moto_id, lock=lock)
    stmt = select(MaintenanceSchedule).where(
        MaintenanceSchedule.id == schedule_id,
        MaintenanceSchedule.motorcycle_id == moto.id,
    )
    if lock:
        stmt = stmt.with_for_update()
    schedule = await session.scalar(stmt)
    if schedule is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Intervalo de mantenimiento no encontrado.",
        )
    return moto, schedule


async def _get_owned_log(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    log_id: uuid.UUID,
    *,
    lock: bool = False,
) -> tuple[Motorcycle, MaintenanceLog]:
    moto = await get_owned_motorcycle(session, user_id, moto_id, lock=lock)
    stmt = select(MaintenanceLog).where(
        MaintenanceLog.id == log_id,
        MaintenanceLog.motorcycle_id == moto.id,
    )
    if lock:
        stmt = stmt.with_for_update()
    log = await session.scalar(stmt)
    if log is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registro de mantenimiento no encontrado.",
        )
    return moto, log


async def list_schedules(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
) -> list[MaintenanceScheduleOut]:
    moto = await get_owned_motorcycle(session, user_id, moto_id)
    schedules = (
        await session.scalars(
            select(MaintenanceSchedule).where(MaintenanceSchedule.motorcycle_id == moto.id)
        )
    ).all()

    items = [to_schedule_out(schedule, moto) for schedule in schedules]
    items.sort(key=lambda item: (not item.is_active, *alert_sort_key(item.alert, item.title)))
    return items


async def create_schedule(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    payload: MaintenanceScheduleCreate,
) -> MaintenanceScheduleOut:
    moto = await get_owned_motorcycle(session, user_id, moto_id)
    schedule = MaintenanceSchedule(
        motorcycle_id=moto.id,
        category=payload.category,
        title=payload.title,
        interval_km=payload.interval_km,
        interval_hours=payload.interval_hours,
        interval_months=payload.interval_months,
        warning_km=payload.warning_km,
        warning_hours=payload.warning_hours,
        warning_days=payload.warning_days,
        last_done_date=payload.last_done_date,
        last_done_km=payload.last_done_km,
        last_done_hours=payload.last_done_hours,
        is_active=payload.is_active,
        notes=payload.notes,
    )
    session.add(schedule)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo guardar el intervalo por un conflicto de datos.",
        ) from exc

    await session.refresh(schedule)
    return to_schedule_out(schedule, moto)


async def update_schedule(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    schedule_id: uuid.UUID,
    payload: MaintenanceScheduleUpdate,
) -> MaintenanceScheduleOut:
    updates = payload.model_dump(exclude_unset=True)
    for field in _NON_NULLABLE_SCHEDULE_FIELDS:
        if field in updates and updates[field] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="No se puede dejar vacío un campo obligatorio del intervalo.",
            )

    moto, schedule = await _get_owned_schedule(
        session,
        user_id,
        moto_id,
        schedule_id,
        lock=True,
    )

    for key, value in updates.items():
        setattr(schedule, key, value)

    if (
        schedule.interval_km is None
        and schedule.interval_hours is None
        and schedule.interval_months is None
    ):
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Indica al menos un intervalo por kilómetros, horas o meses.",
        )

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo actualizar el intervalo por un conflicto de datos.",
        ) from exc

    await session.refresh(schedule)
    return to_schedule_out(schedule, moto)


async def delete_schedule(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    schedule_id: uuid.UUID,
) -> None:
    _, schedule = await _get_owned_schedule(
        session,
        user_id,
        moto_id,
        schedule_id,
        lock=True,
    )
    await session.delete(schedule)
    await session.commit()


async def apply_presets(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
) -> ApplyPresetsResponse:
    moto = await get_owned_motorcycle(session, user_id, moto_id, lock=True)
    existing_categories = set(
        (
            await session.scalars(
                select(MaintenanceSchedule.category).where(
                    MaintenanceSchedule.motorcycle_id == moto.id,
                    MaintenanceSchedule.is_active.is_(True),
                )
            )
        ).all()
    )

    presets = _select_presets_for_motorcycle(moto)
    created_models: list[MaintenanceSchedule] = []
    skipped: list[MaintenanceCategory] = []

    for preset in presets:
        if preset.category in existing_categories:
            skipped.append(preset.category)
            continue

        schedule = MaintenanceSchedule(
            motorcycle_id=moto.id,
            category=preset.category,
            title=preset.title,
            interval_km=preset.interval_km,
            interval_hours=preset.interval_hours,
            interval_months=preset.interval_months,
            warning_km=preset.warning_km,
            warning_hours=preset.warning_hours,
            warning_days=preset.warning_days,
            is_active=True,
            notes=preset.notes,
        )
        session.add(schedule)
        created_models.append(schedule)

    if created_models:
        try:
            await session.commit()
        except IntegrityError as exc:
            await session.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No se pudo aplicar el plan base orientativo por un conflicto de datos.",
            ) from exc
        for schedule in created_models:
            await session.refresh(schedule)

    return ApplyPresetsResponse(
        created=[to_schedule_out(schedule, moto) for schedule in created_models],
        skipped_categories=skipped,
    )


async def list_maintenance_logs(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
) -> MaintenanceLogListResponse:
    moto = await get_owned_motorcycle(session, user_id, moto_id)
    logs = (
        await session.scalars(
            select(MaintenanceLog)
            .where(MaintenanceLog.motorcycle_id == moto.id)
            .order_by(MaintenanceLog.performed_at.desc(), MaintenanceLog.created_at.desc())
        )
    ).all()

    total_cost = sum(
        (log.cost for log in logs if log.cost is not None),
        Decimal("0.00"),
    )

    return MaintenanceLogListResponse(
        items=[to_log_out(log) for log in logs],
        total_count=len(logs),
        total_cost=float(total_cost.quantize(Decimal("0.01"))),
    )


async def _find_active_schedule_for_category(
    session: AsyncSession,
    moto_id: uuid.UUID,
    category: str,
    *,
    lock: bool = True,
) -> MaintenanceSchedule | None:
    stmt = (
        select(MaintenanceSchedule)
        .where(
            MaintenanceSchedule.motorcycle_id == moto_id,
            MaintenanceSchedule.category == category,
            MaintenanceSchedule.is_active.is_(True),
        )
        .order_by(MaintenanceSchedule.created_at.asc())
        .limit(1)
    )
    if lock:
        stmt = stmt.with_for_update()
    return await session.scalar(stmt)


async def _recalculate_schedule_last_done(
    session: AsyncSession,
    schedule: MaintenanceSchedule,
) -> None:
    latest_log = await session.scalar(
        select(MaintenanceLog)
        .where(MaintenanceLog.schedule_id == schedule.id)
        .order_by(MaintenanceLog.performed_at.desc(), MaintenanceLog.created_at.desc())
        .limit(1)
    )
    if latest_log is None:
        schedule.last_done_date = None
        schedule.last_done_km = None
        schedule.last_done_hours = None
        return

    schedule.last_done_date = latest_log.performed_at
    schedule.last_done_km = latest_log.odometer_km
    schedule.last_done_hours = latest_log.engine_hours


async def create_maintenance_log(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    payload: MaintenanceLogCreate,
) -> MaintenanceLogOut:
    # Bloquear la moto serializa la actualización atómica del contador y del intervalo asociado.
    moto = await get_owned_motorcycle(session, user_id, moto_id, lock=True)

    schedule: MaintenanceSchedule | None = None
    if payload.schedule_id is not None:
        schedule = await session.scalar(
            select(MaintenanceSchedule)
            .where(
                MaintenanceSchedule.id == payload.schedule_id,
                MaintenanceSchedule.motorcycle_id == moto.id,
            )
            .with_for_update()
        )
        if schedule is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="El intervalo de mantenimiento indicado no existe en esta moto.",
            )
    else:
        schedule = await _find_active_schedule_for_category(
            session,
            moto.id,
            payload.category,
            lock=True,
        )

    log = MaintenanceLog(
        motorcycle_id=moto.id,
        schedule_id=schedule.id if schedule is not None else None,
        category=payload.category,
        title=payload.title,
        performed_at=payload.performed_at,
        odometer_km=payload.odometer_km,
        engine_hours=payload.engine_hours,
        cost=payload.cost,
        performed_by=payload.performed_by,
        workshop_name=payload.workshop_name,
        parts_used=payload.parts_used,
        notes=payload.notes,
    )
    session.add(log)

    if payload.sync_odometer:
        if payload.odometer_km is not None and payload.odometer_km > moto.current_km:
            moto.current_km = payload.odometer_km
        if (
            payload.engine_hours is not None
            and float(payload.engine_hours) > float(moto.current_hours)
        ):
            moto.current_hours = float(payload.engine_hours)

    try:
        await session.flush()
        if schedule is not None:
            await _recalculate_schedule_last_done(session, schedule)
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo registrar el mantenimiento por un conflicto de datos.",
        ) from exc

    await session.refresh(log)
    return to_log_out(log)


async def update_maintenance_log(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    log_id: uuid.UUID,
    payload: MaintenanceLogUpdate,
) -> MaintenanceLogOut:
    updates = payload.model_dump(exclude_unset=True)
    sync_odometer_flag = updates.pop("sync_odometer", None)
    should_sync_odometer = True if sync_odometer_flag is None else sync_odometer_flag

    for field in _NON_NULLABLE_LOG_FIELDS:
        if field in updates and updates[field] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="No se puede dejar vacío un campo obligatorio del mantenimiento.",
            )

    moto, log = await _get_owned_log(session, user_id, moto_id, log_id, lock=True)

    old_schedule_id = log.schedule_id
    old_category = log.category
    old_performed_at = log.performed_at
    old_odometer_km = log.odometer_km
    old_engine_hours = log.engine_hours

    explicit_new_schedule_id: uuid.UUID | None = None
    if "schedule_id" in updates and updates["schedule_id"] is not None:
        target_schedule = await session.scalar(
            select(MaintenanceSchedule.id).where(
                MaintenanceSchedule.id == updates["schedule_id"],
                MaintenanceSchedule.motorcycle_id == moto.id,
            )
        )
        if target_schedule is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="El intervalo de mantenimiento indicado no existe en esta moto.",
            )
        explicit_new_schedule_id = target_schedule

    for key, value in updates.items():
        setattr(log, key, value)

    if log.category != old_category and (
        explicit_new_schedule_id is None or explicit_new_schedule_id == old_schedule_id
    ):
        matched_schedule = await _find_active_schedule_for_category(
            session,
            moto.id,
            log.category,
            lock=True,
        )
        log.schedule_id = matched_schedule.id if matched_schedule is not None else None

    if should_sync_odometer:
        if (
            "odometer_km" in updates
            and log.odometer_km is not None
            and log.odometer_km > moto.current_km
        ):
            moto.current_km = log.odometer_km
        if (
            "engine_hours" in updates
            and log.engine_hours is not None
            and float(log.engine_hours) > float(moto.current_hours)
        ):
            moto.current_hours = float(log.engine_hours)

    new_schedule_id = log.schedule_id
    metrics_changed = (
        log.performed_at != old_performed_at
        or log.odometer_km != old_odometer_km
        or log.engine_hours != old_engine_hours
    )

    schedule_ids_to_recalculate: list[uuid.UUID] = []
    if old_schedule_id != new_schedule_id:
        if old_schedule_id is not None:
            schedule_ids_to_recalculate.append(old_schedule_id)
        if new_schedule_id is not None:
            schedule_ids_to_recalculate.append(new_schedule_id)
    elif new_schedule_id is not None and metrics_changed:
        schedule_ids_to_recalculate.append(new_schedule_id)

    try:
        await session.flush()
        for target_id in schedule_ids_to_recalculate:
            target = await session.scalar(
                select(MaintenanceSchedule)
                .where(
                    MaintenanceSchedule.id == target_id,
                    MaintenanceSchedule.motorcycle_id == moto.id,
                )
                .with_for_update()
            )
            if target is not None:
                await _recalculate_schedule_last_done(session, target)
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo actualizar el mantenimiento por un conflicto de datos.",
        ) from exc

    await session.refresh(log)
    return to_log_out(log)


async def delete_maintenance_log(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    log_id: uuid.UUID,
) -> None:
    moto, log = await _get_owned_log(session, user_id, moto_id, log_id, lock=True)
    receipt_key = log.receipt_storage_key
    linked_schedule_id = log.schedule_id

    await session.delete(log)
    await session.flush()

    if linked_schedule_id is not None:
        schedule = await session.scalar(
            select(MaintenanceSchedule)
            .where(
                MaintenanceSchedule.id == linked_schedule_id,
                MaintenanceSchedule.motorcycle_id == moto.id,
            )
            .with_for_update()
        )
        if schedule is not None:
            await _recalculate_schedule_last_done(session, schedule)

    await session.commit()

    if receipt_key:
        try:
            await storage.delete(receipt_key)
        except Exception as exc:
            logger.warning("Failed to delete receipt %s from storage: %s", receipt_key, exc)


async def upload_maintenance_receipt(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    log_id: uuid.UUID,
    raw: bytes,
    filename: str | None,
) -> MaintenanceLogOut:
    _, log = await _get_owned_log(session, user_id, moto_id, log_id, lock=True)

    try:
        processed = await asyncio.to_thread(process_receipt_file, raw, filename)
    except InvalidReceiptError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    new_key = await storage.save(processed.data, extension=processed.extension)
    old_key = log.receipt_storage_key

    log.receipt_storage_key = new_key
    log.receipt_mime_type = processed.mime_type
    log.receipt_filename = processed.filename
    log.receipt_size_bytes = processed.size_bytes

    try:
        await session.commit()
    except Exception:
        await session.rollback()
        try:
            await storage.delete(new_key)
        except Exception as cleanup_exc:
            logger.warning("Failed to clean orphan receipt %s: %s", new_key, cleanup_exc)
        raise

    if old_key and old_key != new_key:
        try:
            await storage.delete(old_key)
        except Exception as exc:
            logger.warning("Failed to delete previous receipt %s: %s", old_key, exc)

    await session.refresh(log)
    return to_log_out(log)


async def delete_maintenance_receipt(
    session: AsyncSession,
    user_id: uuid.UUID,
    moto_id: uuid.UUID,
    log_id: uuid.UUID,
) -> None:
    _, log = await _get_owned_log(session, user_id, moto_id, log_id, lock=True)
    old_key = log.receipt_storage_key
    if not old_key:
        return

    log.receipt_storage_key = None
    log.receipt_mime_type = None
    log.receipt_filename = None
    log.receipt_size_bytes = None
    await session.commit()

    try:
        await storage.delete(old_key)
    except Exception as exc:
        logger.warning("Failed to delete receipt %s from storage: %s", old_key, exc)


async def get_global_alerts(
    session: AsyncSession,
    user_id: uuid.UUID,
    *,
    motorcycle_id: uuid.UUID | None = None,
    include_ok: bool = False,
) -> AlertsSummaryResponse:
    if motorcycle_id is not None:
        await get_owned_motorcycle(session, user_id, motorcycle_id)

    stmt = (
        select(MaintenanceSchedule, Motorcycle)
        .join(Motorcycle, MaintenanceSchedule.motorcycle_id == Motorcycle.id)
        .where(
            Motorcycle.user_id == user_id,
            MaintenanceSchedule.is_active.is_(True),
        )
    )
    if motorcycle_id is not None:
        stmt = stmt.where(Motorcycle.id == motorcycle_id)

    rows = (await session.execute(stmt)).all()

    overdue_count = 0
    upcoming_count = 0
    ok_count = 0
    items: list[AlertItemOut] = []

    for schedule, moto in rows:
        evaluation = evaluate_schedule_alert(schedule, moto)
        if evaluation.status == "overdue":
            overdue_count += 1
        elif evaluation.status == "upcoming":
            upcoming_count += 1
        else:
            ok_count += 1

        if include_ok or evaluation.status != "ok":
            items.append(
                AlertItemOut(
                    schedule_id=schedule.id,
                    motorcycle=AlertMotorcycleRef(
                        id=moto.id,
                        brand=moto.brand,
                        model=moto.model,
                        nickname=moto.nickname,
                        category=moto.category,  # type: ignore[arg-type]
                        tracking_mode=moto.tracking_mode,  # type: ignore[arg-type]
                        current_km=moto.current_km,
                        current_hours=moto.current_hours,
                    ),
                    category=schedule.category,  # type: ignore[arg-type]
                    title=schedule.title,
                    interval_km=schedule.interval_km,
                    interval_hours=(
                        float(schedule.interval_hours)
                        if schedule.interval_hours is not None
                        else None
                    ),
                    interval_months=schedule.interval_months,
                    last_done_date=schedule.last_done_date,
                    last_done_km=schedule.last_done_km,
                    last_done_hours=(
                        float(schedule.last_done_hours)
                        if schedule.last_done_hours is not None
                        else None
                    ),
                    alert=evaluation,
                )
            )

    items.sort(key=lambda item: alert_sort_key(item.alert, item.title))

    return AlertsSummaryResponse(
        overdue_count=overdue_count,
        upcoming_count=upcoming_count,
        ok_count=ok_count,
        total_schedules=len(rows),
        items=items,
    )
