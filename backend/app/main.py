import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request, Response, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from app.api.alerts import router as alerts_router
from app.api.auth import router as auth_router
from app.api.health import router as health_router
from app.api.maintenance import router as maintenance_router
from app.api.media import router as media_router
from app.api.motorcycles import router as motorcycles_router
from app.core.config import settings
from app.core.limiter import limiter
from app.core.storage import UPLOADS_DIR
from app.services.moto_render_service import fail_interrupted_jobs

logger = logging.getLogger(__name__)

_FIELD_LABELS: dict[str, str] = {
    "email": "correo electrónico",
    "password": "contraseña",
    "full_name": "nombre",
    "brand": "marca",
    "model": "modelo",
    "nickname": "apodo",
    "year": "año",
    "displacement_cc": "cilindrada",
    "category": "categoría",
    "color_scheme": "colores",
    "license_plate": "matrícula",
    "current_km": "kilómetros",
    "current_hours": "horas de uso",
    "tracking_mode": "modo de seguimiento",
    "front_tire_bar": "presión delantera",
    "rear_tire_bar": "presión trasera",
    "gearing": "desarrollo",
    "oil_type": "aceite",
    "tire_model": "neumáticos",
    "suspension_notes": "notas de suspensión",
    "setup_notes": "notas de puesta a punto",
    "is_primary": "moto principal",
    "photo": "foto",
    "title": "título",
    "interval_km": "intervalo en kilómetros",
    "interval_hours": "intervalo en horas",
    "interval_months": "intervalo en meses",
    "warning_km": "aviso en kilómetros",
    "warning_hours": "aviso en horas",
    "warning_days": "aviso en días",
    "last_done_date": "fecha del último mantenimiento",
    "last_done_km": "kilómetros del último mantenimiento",
    "last_done_hours": "horas del último mantenimiento",
    "is_active": "estado activo",
    "schedule_id": "intervalo vinculado",
    "sync_odometer": "sincronización de contador",
    "performed_at": "fecha de realización",
    "odometer_km": "kilómetros",
    "engine_hours": "horas de motor",
    "cost": "coste",
    "performed_by": "realizado por",
    "workshop_name": "nombre del taller",
    "parts_used": "recambios usados",
    "notes": "notas",
    "receipt": "factura",
}


def _extract_field_label(loc: tuple[Any, ...] | list[Any]) -> str | None:
    parts = [str(part) for part in loc if part not in ("body", "query", "path")]
    if not parts:
        return None
    raw_name = parts[-1]
    return _FIELD_LABELS.get(raw_name, raw_name)


def _translate_validation_error(err: dict[str, Any]) -> str:
    err_type = str(err.get("type", ""))
    loc = err.get("loc", ())
    ctx = err.get("ctx") or {}
    msg = str(err.get("msg", ""))
    field = _extract_field_label(loc)

    if err_type == "value_error":
        cleaned = msg.removeprefix("Value error, ").strip()
        if "email" in cleaned.lower() or "email" in [str(p) for p in loc]:
            return "Introduce un correo electrónico válido."
        if cleaned and not cleaned.lower().startswith("value is not"):
            return cleaned
        return (
            f"El valor indicado para {field} no es válido."
            if field
            else "Alguno de los datos introducidos no es válido."
        )

    if err_type == "missing":
        return (
            f"El campo {field} es obligatorio."
            if field
            else "Falta un campo obligatorio."
        )

    if err_type == "string_too_short":
        min_len = ctx.get("min_length")
        if field and min_len is not None:
            return f"El campo {field} debe tener al menos {min_len} caracteres."
        return "El texto introducido es demasiado corto."

    if err_type == "string_too_long":
        max_len = ctx.get("max_length")
        if field and max_len is not None:
            return f"El campo {field} no puede superar {max_len} caracteres."
        return "El texto introducido es demasiado largo."

    if err_type in ("int_parsing", "int_type"):
        return (
            f"El campo {field} debe ser un número entero válido."
            if field
            else "Introduce un número entero válido."
        )

    if err_type in ("float_parsing", "float_type"):
        return (
            f"El campo {field} debe ser un número válido."
            if field
            else "Introduce un número válido."
        )

    if err_type in ("bool_parsing", "bool_type"):
        return (
            f"El campo {field} debe ser verdadero o falso."
            if field
            else "El valor booleano no es válido."
        )

    if err_type in ("string_type", "uuid_parsing", "literal_error", "enum"):
        return (
            f"El valor indicado para {field} no es válido."
            if field
            else "El formato de uno de los datos no es válido."
        )

    if err_type == "greater_than_equal" and ctx.get("ge") is not None:
        return (
            f"El campo {field} debe ser mayor o igual que {ctx['ge']}."
            if field
            else f"El valor debe ser mayor o igual que {ctx['ge']}."
        )

    if err_type == "greater_than" and ctx.get("gt") is not None:
        return (
            f"El campo {field} debe ser mayor que {ctx['gt']}."
            if field
            else f"El valor debe ser mayor que {ctx['gt']}."
        )

    if err_type == "less_than_equal" and ctx.get("le") is not None:
        return (
            f"El campo {field} debe ser menor o igual que {ctx['le']}."
            if field
            else f"El valor debe ser menor o igual que {ctx['le']}."
        )

    if err_type == "less_than" and ctx.get("lt") is not None:
        return (
            f"El campo {field} debe ser menor que {ctx['lt']}."
            if field
            else f"El valor debe ser menor que {ctx['lt']}."
        )

    if err_type == "extra_forbidden":
        return "Se han enviado campos no permitidos en la petición."

    if err_type == "json_invalid":
        return "El formato de los datos enviados no es válido."

    return (
        f"Revisa el campo {field}; el valor no es válido."
        if field
        else "Revisa los datos introducidos; algún valor no es válido."
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    try:
        await asyncio.wait_for(fail_interrupted_jobs(), timeout=3.0)
    except Exception as exc:
        logger.warning("Could not clean interrupted render jobs on startup: %s", exc)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    lifespan=lifespan,
)

app.state.limiter = limiter


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    errors = exc.errors()
    detail = (
        _translate_validation_error(errors[0])
        if errors
        else "Revisa los datos introducidos; algún valor no es válido."
    )
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": detail},
    )


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": "Demasiados intentos en poco tiempo. Espera un minuto y vuelve a intentarlo."},
    )


@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
)

app.include_router(health_router, prefix=settings.api_v1_prefix)
app.include_router(auth_router, prefix=settings.api_v1_prefix)
app.include_router(motorcycles_router, prefix=settings.api_v1_prefix)
app.include_router(maintenance_router, prefix=settings.api_v1_prefix)
app.include_router(alerts_router, prefix=settings.api_v1_prefix)
app.include_router(media_router, prefix=settings.api_v1_prefix)
