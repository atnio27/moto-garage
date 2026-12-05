import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.motorcycle import Category, TrackingMode

MaintenanceCategory = Literal[
    "oil_change",
    "oil_filter",
    "air_filter",
    "valve_clearance",
    "chain_sprockets",
    "tires",
    "brakes",
    "coolant",
    "suspension",
    "spark_plug",
    "battery",
    "itv",
    "general_service",
    "other",
]
PerformedBy = Literal["diy", "workshop"]
AlertStatus = Literal["ok", "upcoming", "overdue"]
AlertDimension = Literal["km", "hours", "date"]


def _clean_optional_str(value: object) -> object:
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned or None
    return value


def _clean_required_str(value: object, label: str, max_len: int) -> str:
    if not isinstance(value, str):
        raise ValueError(f"El campo {label} es obligatorio.")
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"El campo {label} no puede estar vacío.")
    if len(cleaned) > max_len:
        raise ValueError(f"El campo {label} no puede superar {max_len} caracteres.")
    return cleaned


def _quantize_decimal(value: Decimal | None, places: str) -> Decimal | None:
    if value is None:
        return None
    return value.quantize(Decimal(places))


def _validate_performed_at_date(value: date) -> date:
    if value > date.today() + timedelta(days=1):
        raise ValueError(
            "La fecha de realización no puede ser posterior al día de mañana."
        )
    return value


class MaintenanceScheduleCreate(BaseModel):
    category: MaintenanceCategory
    title: str
    interval_km: int | None = None
    interval_hours: Decimal | None = None
    interval_months: int | None = None
    warning_km: int = 500
    warning_hours: Decimal = Decimal("5.0")
    warning_days: int = 30
    last_done_date: date | None = None
    last_done_km: int | None = None
    last_done_hours: Decimal | None = None
    is_active: bool = True
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        return _clean_required_str(value, "título", 120)

    @field_validator("notes", mode="before")
    @classmethod
    def normalize_notes(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("interval_km")
    @classmethod
    def validate_interval_km(cls, value: int | None) -> int | None:
        if value is not None and value <= 0:
            raise ValueError("El intervalo de kilómetros debe ser mayor que 0.")
        return value

    @field_validator("interval_hours")
    @classmethod
    def validate_interval_hours(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value <= 0:
            raise ValueError("El intervalo de horas debe ser mayor que 0.")
        return _quantize_decimal(value, "0.1")

    @field_validator("interval_months")
    @classmethod
    def validate_interval_months(cls, value: int | None) -> int | None:
        if value is not None and value <= 0:
            raise ValueError("El intervalo en meses debe ser mayor que 0.")
        return value

    @field_validator("warning_km")
    @classmethod
    def validate_warning_km(cls, value: int) -> int:
        if value < 0:
            raise ValueError("El aviso en kilómetros no puede ser negativo.")
        return value

    @field_validator("warning_hours")
    @classmethod
    def validate_warning_hours(cls, value: Decimal) -> Decimal:
        if value < 0:
            raise ValueError("El aviso en horas no puede ser negativo.")
        return value.quantize(Decimal("0.1"))

    @field_validator("warning_days")
    @classmethod
    def validate_warning_days(cls, value: int) -> int:
        if value < 0:
            raise ValueError("El aviso en días no puede ser negativo.")
        return value

    @field_validator("last_done_km")
    @classmethod
    def validate_last_done_km(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("Los kilómetros del último mantenimiento no pueden ser negativos.")
        return value

    @field_validator("last_done_hours")
    @classmethod
    def validate_last_done_hours(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value < 0:
            raise ValueError("Las horas del último mantenimiento no pueden ser negativas.")
        return _quantize_decimal(value, "0.1")

    @model_validator(mode="after")
    def validate_at_least_one_interval(self) -> "MaintenanceScheduleCreate":
        if (
            self.interval_km is None
            and self.interval_hours is None
            and self.interval_months is None
        ):
            raise ValueError(
                "Indica al menos un intervalo por kilómetros, horas o meses."
            )
        return self


class MaintenanceScheduleUpdate(BaseModel):
    category: MaintenanceCategory | None = None
    title: str | None = None
    interval_km: int | None = None
    interval_hours: Decimal | None = None
    interval_months: int | None = None
    warning_km: int | None = None
    warning_hours: Decimal | None = None
    warning_days: int | None = None
    last_done_date: date | None = None
    last_done_km: int | None = None
    last_done_hours: Decimal | None = None
    is_active: bool | None = None
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _clean_required_str(value, "título", 120)

    @field_validator("notes", mode="before")
    @classmethod
    def normalize_notes(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("interval_km")
    @classmethod
    def validate_interval_km(cls, value: int | None) -> int | None:
        if value is not None and value <= 0:
            raise ValueError("El intervalo de kilómetros debe ser mayor que 0.")
        return value

    @field_validator("interval_hours")
    @classmethod
    def validate_interval_hours(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value <= 0:
            raise ValueError("El intervalo de horas debe ser mayor que 0.")
        return _quantize_decimal(value, "0.1")

    @field_validator("interval_months")
    @classmethod
    def validate_interval_months(cls, value: int | None) -> int | None:
        if value is not None and value <= 0:
            raise ValueError("El intervalo en meses debe ser mayor que 0.")
        return value

    @field_validator("warning_km")
    @classmethod
    def validate_warning_km(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("El aviso en kilómetros no puede ser negativo.")
        return value

    @field_validator("warning_hours")
    @classmethod
    def validate_warning_hours(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value < 0:
            raise ValueError("El aviso en horas no puede ser negativo.")
        return _quantize_decimal(value, "0.1")

    @field_validator("warning_days")
    @classmethod
    def validate_warning_days(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("El aviso en días no puede ser negativo.")
        return value

    @field_validator("last_done_km")
    @classmethod
    def validate_last_done_km(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("Los kilómetros del último mantenimiento no pueden ser negativos.")
        return value

    @field_validator("last_done_hours")
    @classmethod
    def validate_last_done_hours(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value < 0:
            raise ValueError("Las horas del último mantenimiento no pueden ser negativas.")
        return _quantize_decimal(value, "0.1")


class AlertEvaluation(BaseModel):
    status: AlertStatus
    urgency_reason: str
    trigger_dimension: AlertDimension | None
    has_history: bool
    progress_percent: float
    next_due_km: int | None
    remaining_km: int | None
    next_due_hours: float | None
    remaining_hours: float | None
    next_due_date: date | None
    remaining_days: int | None


class MaintenanceScheduleOut(BaseModel):
    id: uuid.UUID
    motorcycle_id: uuid.UUID
    category: MaintenanceCategory
    title: str
    interval_km: int | None
    interval_hours: float | None
    interval_months: int | None
    warning_km: int
    warning_hours: float
    warning_days: int
    last_done_date: date | None
    last_done_km: int | None
    last_done_hours: float | None
    is_active: bool
    notes: str | None
    created_at: datetime
    updated_at: datetime
    alert: AlertEvaluation


class ApplyPresetsResponse(BaseModel):
    created: list[MaintenanceScheduleOut]
    skipped_categories: list[MaintenanceCategory]


class MaintenanceLogCreate(BaseModel):
    category: MaintenanceCategory
    title: str
    performed_at: date
    odometer_km: int | None = None
    engine_hours: Decimal | None = None
    cost: Decimal | None = None
    performed_by: PerformedBy = "diy"
    workshop_name: str | None = Field(default=None, max_length=120)
    parts_used: str | None = Field(default=None, max_length=2000)
    notes: str | None = Field(default=None, max_length=4000)
    schedule_id: uuid.UUID | None = None
    sync_odometer: bool = True

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        return _clean_required_str(value, "título", 120)

    @field_validator("performed_at")
    @classmethod
    def validate_performed_at(cls, value: date) -> date:
        return _validate_performed_at_date(value)

    @field_validator("workshop_name", "parts_used", "notes", mode="before")
    @classmethod
    def normalize_optionals(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("odometer_km")
    @classmethod
    def validate_odometer_km(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("Los kilómetros no pueden ser negativos.")
        return value

    @field_validator("engine_hours")
    @classmethod
    def validate_engine_hours(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value < 0:
            raise ValueError("Las horas de motor no pueden ser negativas.")
        return _quantize_decimal(value, "0.1")

    @field_validator("cost")
    @classmethod
    def validate_cost(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value < 0:
            raise ValueError("El coste no puede ser negativo.")
        return _quantize_decimal(value, "0.01")


class MaintenanceLogUpdate(BaseModel):
    category: MaintenanceCategory | None = None
    title: str | None = None
    performed_at: date | None = None
    odometer_km: int | None = None
    engine_hours: Decimal | None = None
    cost: Decimal | None = None
    performed_by: PerformedBy | None = None
    workshop_name: str | None = Field(default=None, max_length=120)
    parts_used: str | None = Field(default=None, max_length=2000)
    notes: str | None = Field(default=None, max_length=4000)
    schedule_id: uuid.UUID | None = None
    sync_odometer: bool | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _clean_required_str(value, "título", 120)

    @field_validator("performed_at")
    @classmethod
    def validate_performed_at(cls, value: date | None) -> date | None:
        if value is None:
            return None
        return _validate_performed_at_date(value)

    @field_validator("workshop_name", "parts_used", "notes", mode="before")
    @classmethod
    def normalize_optionals(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("odometer_km")
    @classmethod
    def validate_odometer_km(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("Los kilómetros no pueden ser negativos.")
        return value

    @field_validator("engine_hours")
    @classmethod
    def validate_engine_hours(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value < 0:
            raise ValueError("Las horas de motor no pueden ser negativas.")
        return _quantize_decimal(value, "0.1")

    @field_validator("cost")
    @classmethod
    def validate_cost(cls, value: Decimal | None) -> Decimal | None:
        if value is not None and value < 0:
            raise ValueError("El coste no puede ser negativo.")
        return _quantize_decimal(value, "0.01")


class MaintenanceLogOut(BaseModel):
    id: uuid.UUID
    motorcycle_id: uuid.UUID
    schedule_id: uuid.UUID | None
    category: MaintenanceCategory
    title: str
    performed_at: date
    odometer_km: int | None
    engine_hours: float | None
    cost: float | None
    performed_by: PerformedBy
    workshop_name: str | None
    parts_used: str | None
    notes: str | None
    receipt_url: str | None
    receipt_mime_type: str | None
    receipt_filename: str | None
    receipt_size_bytes: int | None
    created_at: datetime
    updated_at: datetime


class MaintenanceLogListResponse(BaseModel):
    items: list[MaintenanceLogOut]
    total_count: int
    total_cost: float


class AlertMotorcycleRef(BaseModel):
    id: uuid.UUID
    brand: str
    model: str
    nickname: str | None
    category: Category
    tracking_mode: TrackingMode
    current_km: int
    current_hours: float


class AlertItemOut(BaseModel):
    schedule_id: uuid.UUID
    motorcycle: AlertMotorcycleRef
    category: MaintenanceCategory
    title: str
    interval_km: int | None
    interval_hours: float | None
    interval_months: int | None
    last_done_date: date | None
    last_done_km: int | None
    last_done_hours: float | None
    alert: AlertEvaluation


class AlertsSummaryResponse(BaseModel):
    overdue_count: int
    upcoming_count: int
    ok_count: int
    total_schedules: int
    items: list[AlertItemOut]
