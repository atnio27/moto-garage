import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db_session
from app.models.user import User
from app.schemas.maintenance import AlertsSummaryResponse
from app.services import maintenance_service

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("", response_model=AlertsSummaryResponse)
async def list_alerts_endpoint(
    motorcycle_id: uuid.UUID | None = Query(default=None),
    include_ok: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> AlertsSummaryResponse:
    return await maintenance_service.get_global_alerts(
        session,
        current_user.id,
        motorcycle_id=motorcycle_id,
        include_ok=include_ok,
    )
