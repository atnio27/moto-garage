import asyncio
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import text

from app.core.database import AsyncSessionLocal

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    api: Literal["ok"]
    database: Literal["connected", "disconnected"]
    pgvector: Literal["enabled", "available_not_enabled", "unavailable"]
    pgvector_version: str | None = None
    detail: str


async def _query_database_status() -> HealthResponse:
    async with AsyncSessionLocal() as session:
        await session.execute(text("SELECT 1"))

        enabled_result = await session.execute(
            text("SELECT extversion FROM pg_extension WHERE extname = 'vector'")
        )
        enabled_version = enabled_result.scalar_one_or_none()
        if enabled_version is not None:
            return HealthResponse(
                status="ok",
                api="ok",
                database="connected",
                pgvector="enabled",
                pgvector_version=str(enabled_version),
                detail="API, PostgreSQL y pgvector operativos.",
            )

        available_result = await session.execute(
            text("SELECT default_version FROM pg_available_extensions WHERE name = 'vector'")
        )
        available_version = available_result.scalar_one_or_none()
        if available_version is not None:
            return HealthResponse(
                status="degraded",
                api="ok",
                database="connected",
                pgvector="available_not_enabled",
                pgvector_version=str(available_version),
                detail="PostgreSQL conectado, pero la extensión vector no está activada.",
            )

        return HealthResponse(
            status="degraded",
            api="ok",
            database="connected",
            pgvector="unavailable",
            pgvector_version=None,
            detail="PostgreSQL conectado, pero pgvector no está disponible.",
        )


@router.get("/health", response_model=HealthResponse)
async def check_health() -> HealthResponse:
    # Limite corto para devolver estado degradado sin bloquear cuando Postgres esta apagado.
    try:
        return await asyncio.wait_for(_query_database_status(), timeout=2.0)
    except Exception:
        return HealthResponse(
            status="degraded",
            api="ok",
            database="disconnected",
            pgvector="unavailable",
            pgvector_version=None,
            detail="La API responde, pero no hay conexión con PostgreSQL.",
        )
