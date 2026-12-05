import uuid

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Body,
    Depends,
    File,
    HTTPException,
    Response,
    UploadFile,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db_session
from app.models.user import User
from app.schemas.motorcycle import (
    AssetOut,
    MotorcycleCreate,
    MotorcycleDetail,
    MotorcycleSummary,
    MotorcycleUpdate,
    RenderRequest,
    RenderResponse,
)
from app.services import moto_render_service, motorcycle_service
from app.services.image_processing import MAX_UPLOAD_BYTES

router = APIRouter(prefix="/motorcycles", tags=["motorcycles"])


@router.get("", response_model=list[MotorcycleSummary])
async def list_motorcycles_endpoint(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[MotorcycleSummary]:
    return await motorcycle_service.list_motorcycles(session, current_user.id)


@router.post("", response_model=MotorcycleDetail, status_code=status.HTTP_201_CREATED)
async def create_motorcycle_endpoint(
    payload: MotorcycleCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MotorcycleDetail:
    return await motorcycle_service.create_motorcycle(session, current_user.id, payload)


@router.get("/{motorcycle_id}", response_model=MotorcycleDetail)
async def get_motorcycle_endpoint(
    motorcycle_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MotorcycleDetail:
    return await motorcycle_service.get_motorcycle_detail(
        session,
        current_user.id,
        motorcycle_id,
    )


@router.patch("/{motorcycle_id}", response_model=MotorcycleDetail)
async def update_motorcycle_endpoint(
    motorcycle_id: uuid.UUID,
    payload: MotorcycleUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> MotorcycleDetail:
    return await motorcycle_service.update_motorcycle(
        session,
        current_user.id,
        motorcycle_id,
        payload,
    )


@router.delete("/{motorcycle_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_motorcycle_endpoint(
    motorcycle_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> None:
    await motorcycle_service.delete_motorcycle(session, current_user.id, motorcycle_id)


@router.post(
    "/{motorcycle_id}/photos",
    response_model=AssetOut,
    status_code=status.HTTP_201_CREATED,
)
async def upload_photo_endpoint(
    motorcycle_id: uuid.UUID,
    photo: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> AssetOut:
    raw = await photo.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="La foto supera el máximo de 5 MB.",
        )

    return await motorcycle_service.add_reference_photo(
        session,
        current_user.id,
        motorcycle_id,
        raw,
    )


@router.delete(
    "/{motorcycle_id}/photos/{asset_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_photo_endpoint(
    motorcycle_id: uuid.UUID,
    asset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> None:
    await motorcycle_service.delete_reference_photo(
        session,
        current_user.id,
        motorcycle_id,
        asset_id,
    )


@router.post(
    "/{motorcycle_id}/render",
    response_model=RenderResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def render_motorcycle_endpoint(
    motorcycle_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    response: Response,
    payload: RenderRequest | None = Body(default=None),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> RenderResponse:
    force = payload.force if payload is not None else False
    job, reused = await moto_render_service.request_render(
        session,
        current_user.id,
        motorcycle_id,
        force=force,
    )
    if reused:
        response.status_code = status.HTTP_200_OK
    else:
        background_tasks.add_task(moto_render_service.run_render_job, job.id)

    return RenderResponse(
        job=motorcycle_service.to_render_job_out(job),
        reused=reused,
    )
