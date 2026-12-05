import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db_session
from app.models.user import User
from app.schemas.maintenance import (
    ApplyPresetsResponse,
    MaintenanceLogCreate,
    MaintenanceLogListResponse,
    MaintenanceLogOut,
    MaintenanceLogUpdate,
    MaintenanceScheduleCreate,
    MaintenanceScheduleOut,
    MaintenanceScheduleUpdate,
)
from app.services import maintenance_service
from app.services.image_processing import MAX_RECEIPT_BYTES

router = APIRouter(prefix="/motorcycles", tags=["maintenance"])

_MULTIPART_OVERHEAD_BYTES = 1024 * 1024
_MAX_RECEIPT_CONTENT_LENGTH = MAX_RECEIPT_BYTES + _MULTIPART_OVERHEAD_BYTES


@router.get(
    "/{motorcycle_id}/schedules",
    response_model=list[MaintenanceScheduleOut],
)
async def list_schedules_endpoint(
    motorcycle_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[MaintenanceScheduleOut]:
    return await maintenance_service.list_schedules(
        session,
        current_user.id,
        motorcycle_id,
    )


@router.post(
    "/{motorcycle_id}/schedules",
    response_model=MaintenanceScheduleOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_schedule_endpoint(
    motorcycle_id: uuid.UUID,
    payload: MaintenanceScheduleCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MaintenanceScheduleOut:
    return await maintenance_service.create_schedule(
        session,
        current_user.id,
        motorcycle_id,
        payload,
    )


@router.post(
    "/{motorcycle_id}/schedules/apply-presets",
    response_model=ApplyPresetsResponse,
    status_code=status.HTTP_201_CREATED,
)
async def apply_presets_endpoint(
    motorcycle_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> ApplyPresetsResponse:
    return await maintenance_service.apply_presets(
        session,
        current_user.id,
        motorcycle_id,
    )


@router.patch(
    "/{motorcycle_id}/schedules/{schedule_id}",
    response_model=MaintenanceScheduleOut,
)
async def update_schedule_endpoint(
    motorcycle_id: uuid.UUID,
    schedule_id: uuid.UUID,
    payload: MaintenanceScheduleUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MaintenanceScheduleOut:
    return await maintenance_service.update_schedule(
        session,
        current_user.id,
        motorcycle_id,
        schedule_id,
        payload,
    )


@router.delete(
    "/{motorcycle_id}/schedules/{schedule_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_schedule_endpoint(
    motorcycle_id: uuid.UUID,
    schedule_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> None:
    await maintenance_service.delete_schedule(
        session,
        current_user.id,
        motorcycle_id,
        schedule_id,
    )


@router.get(
    "/{motorcycle_id}/maintenance",
    response_model=MaintenanceLogListResponse,
)
async def list_maintenance_endpoint(
    motorcycle_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MaintenanceLogListResponse:
    return await maintenance_service.list_maintenance_logs(
        session,
        current_user.id,
        motorcycle_id,
    )


@router.post(
    "/{motorcycle_id}/maintenance",
    response_model=MaintenanceLogOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_maintenance_endpoint(
    motorcycle_id: uuid.UUID,
    payload: MaintenanceLogCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MaintenanceLogOut:
    return await maintenance_service.create_maintenance_log(
        session,
        current_user.id,
        motorcycle_id,
        payload,
    )


@router.patch(
    "/{motorcycle_id}/maintenance/{log_id}",
    response_model=MaintenanceLogOut,
)
async def update_maintenance_endpoint(
    motorcycle_id: uuid.UUID,
    log_id: uuid.UUID,
    payload: MaintenanceLogUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MaintenanceLogOut:
    return await maintenance_service.update_maintenance_log(
        session,
        current_user.id,
        motorcycle_id,
        log_id,
        payload,
    )


@router.delete(
    "/{motorcycle_id}/maintenance/{log_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_maintenance_endpoint(
    motorcycle_id: uuid.UUID,
    log_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> None:
    await maintenance_service.delete_maintenance_log(
        session,
        current_user.id,
        motorcycle_id,
        log_id,
    )


@router.post(
    "/{motorcycle_id}/maintenance/{log_id}/receipt",
    response_model=MaintenanceLogOut,
)
async def upload_receipt_endpoint(
    motorcycle_id: uuid.UUID,
    log_id: uuid.UUID,
    request: Request,
    receipt: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MaintenanceLogOut:
    raw_content_length = request.headers.get("content-length")
    if raw_content_length is not None:
        try:
            content_length = int(raw_content_length)
        except ValueError:
            content_length = None
        if content_length is not None and content_length > _MAX_RECEIPT_CONTENT_LENGTH:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="El archivo adjunto supera el máximo de 10 MB.",
            )

    raw = await receipt.read(MAX_RECEIPT_BYTES + 1)
    if len(raw) > MAX_RECEIPT_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="El archivo adjunto supera el máximo de 10 MB.",
        )

    return await maintenance_service.upload_maintenance_receipt(
        session,
        current_user.id,
        motorcycle_id,
        log_id,
        raw,
        receipt.filename,
    )


@router.delete(
    "/{motorcycle_id}/maintenance/{log_id}/receipt",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_receipt_endpoint(
    motorcycle_id: uuid.UUID,
    log_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> None:
    await maintenance_service.delete_maintenance_receipt(
        session,
        current_user.id,
        motorcycle_id,
        log_id,
    )
