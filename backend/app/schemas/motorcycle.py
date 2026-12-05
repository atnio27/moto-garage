import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Category = Literal[
    "enduro",
    "trail",
    "naked",
    "sport",
    "scooter",
    "custom",
    "touring",
    "other",
]
TrackingMode = Literal["km", "hours", "both"]
AssetKind = Literal["reference_photo", "ai_render"]
JobStatus = Literal["queued", "processing", "completed", "failed"]


def _clean_optional_str(value: object) -> object:
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned or None
    return value


def _clean_required_str(value: object, field_label: str, max_len: int) -> str:
    if not isinstance(value, str):
        raise ValueError(f"El campo {field_label} es obligatorio.")
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"El campo {field_label} no puede estar vacío.")
    if len(cleaned) > max_len:
        raise ValueError(f"El campo {field_label} no puede superar {max_len} caracteres.")
    return cleaned


class MotorcycleSpecs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    front_tire_bar: float | None = Field(default=None, ge=0.5, le=5.0)
    rear_tire_bar: float | None = Field(default=None, ge=0.5, le=5.0)
    gearing: str | None = Field(default=None, max_length=40)
    oil_type: str | None = Field(default=None, max_length=60)
    tire_model: str | None = Field(default=None, max_length=80)
    suspension_notes: str | None = Field(default=None, max_length=500)

    @field_validator("gearing", "oil_type", "tire_model", "suspension_notes", mode="before")
    @classmethod
    def normalize_optional_strings(cls, value: object) -> object:
        return _clean_optional_str(value)


class MotorcycleCreate(BaseModel):
    brand: str
    model: str
    nickname: str | None = Field(default=None, max_length=80)
    year: int
    displacement_cc: int
    category: Category = "other"
    color_scheme: str | None = Field(default=None, max_length=120)
    license_plate: str | None = Field(default=None, max_length=20)
    current_km: int = 0
    current_hours: float = 0.0
    tracking_mode: TrackingMode = "km"
    specs: MotorcycleSpecs = Field(default_factory=MotorcycleSpecs)
    setup_notes: str | None = Field(default=None, max_length=4000)
    is_primary: bool = False

    @field_validator("brand")
    @classmethod
    def validate_brand(cls, value: str) -> str:
        return _clean_required_str(value, "marca", 80)

    @field_validator("model")
    @classmethod
    def validate_model(cls, value: str) -> str:
        return _clean_required_str(value, "modelo", 120)

    @field_validator("nickname", "color_scheme", "license_plate", "setup_notes", mode="before")
    @classmethod
    def normalize_optionals(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("year")
    @classmethod
    def validate_year(cls, value: int) -> int:
        if value < 1950 or value > 2030:
            raise ValueError("El año debe estar entre 1950 y 2030.")
        return value

    @field_validator("displacement_cc")
    @classmethod
    def validate_displacement(cls, value: int) -> int:
        if value < 1 or value > 3000:
            raise ValueError("La cilindrada debe estar entre 1 y 3000 cc.")
        return value

    @field_validator("current_km")
    @classmethod
    def validate_km(cls, value: int) -> int:
        if value < 0:
            raise ValueError("Los kilómetros no pueden ser negativos.")
        return value

    @field_validator("current_hours")
    @classmethod
    def validate_hours(cls, value: float) -> float:
        if value < 0:
            raise ValueError("Las horas de uso no pueden ser negativas.")
        return value


class MotorcycleUpdate(BaseModel):
    brand: str | None = None
    model: str | None = None
    nickname: str | None = Field(default=None, max_length=80)
    year: int | None = None
    displacement_cc: int | None = None
    category: Category | None = None
    color_scheme: str | None = Field(default=None, max_length=120)
    license_plate: str | None = Field(default=None, max_length=20)
    current_km: int | None = None
    current_hours: float | None = None
    tracking_mode: TrackingMode | None = None
    specs: MotorcycleSpecs | None = None
    setup_notes: str | None = Field(default=None, max_length=4000)
    is_primary: bool | None = None

    @field_validator("brand")
    @classmethod
    def validate_brand(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _clean_required_str(value, "marca", 80)

    @field_validator("model")
    @classmethod
    def validate_model(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _clean_required_str(value, "modelo", 120)

    @field_validator("nickname", "color_scheme", "license_plate", "setup_notes", mode="before")
    @classmethod
    def normalize_optionals(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("year")
    @classmethod
    def validate_year(cls, value: int | None) -> int | None:
        if value is not None and (value < 1950 or value > 2030):
            raise ValueError("El año debe estar entre 1950 y 2030.")
        return value

    @field_validator("displacement_cc")
    @classmethod
    def validate_displacement(cls, value: int | None) -> int | None:
        if value is not None and (value < 1 or value > 3000):
            raise ValueError("La cilindrada debe estar entre 1 y 3000 cc.")
        return value

    @field_validator("current_km")
    @classmethod
    def validate_km(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("Los kilómetros no pueden ser negativos.")
        return value

    @field_validator("current_hours")
    @classmethod
    def validate_hours(cls, value: float | None) -> float | None:
        if value is not None and value < 0:
            raise ValueError("Las horas de uso no pueden ser negativas.")
        return value


class AssetOut(BaseModel):
    id: uuid.UUID
    url: str
    width: int
    height: int
    created_at: datetime


class RenderJobOut(BaseModel):
    id: uuid.UUID
    status: JobStatus
    error_message: str | None
    duration_ms: int | None
    created_at: datetime
    completed_at: datetime | None


class MotorcycleSummary(BaseModel):
    id: uuid.UUID
    brand: str
    model: str
    nickname: str | None
    year: int
    displacement_cc: int
    category: Category
    tracking_mode: TrackingMode
    current_km: int
    current_hours: float
    license_plate: str | None
    is_primary: bool
    primary_image_url: str | None
    image_source: Literal["ai_render", "reference_photo"] | None
    render_status: JobStatus | None
    specs: MotorcycleSpecs
    updated_at: datetime


class MotorcycleDetail(MotorcycleSummary):
    color_scheme: str | None
    setup_notes: str | None
    created_at: datetime
    ai_render: AssetOut | None
    reference_photos: list[AssetOut]
    render_job: RenderJobOut | None
    daily_renders_used: int
    daily_renders_limit: int
    ai_render_enabled: bool
    max_reference_photos: int = 3


class RenderRequest(BaseModel):
    force: bool = False


class RenderResponse(BaseModel):
    job: RenderJobOut
    reused: bool
