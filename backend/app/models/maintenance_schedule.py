import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

MAINTENANCE_CATEGORIES = (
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
)

_CATEGORIES_SQL = ", ".join(f"'{cat}'" for cat in MAINTENANCE_CATEGORIES)


class MaintenanceSchedule(Base):
    __tablename__ = "maintenance_schedules"
    __mapper_args__ = {"eager_defaults": True}
    __table_args__ = (
        CheckConstraint(
            f"category IN ({_CATEGORIES_SQL})",
            name="ck_maintenance_schedules_category",
        ),
        CheckConstraint(
            "interval_km IS NULL OR interval_km > 0",
            name="ck_maintenance_schedules_interval_km",
        ),
        CheckConstraint(
            "interval_hours IS NULL OR interval_hours > 0",
            name="ck_maintenance_schedules_interval_hours",
        ),
        CheckConstraint(
            "interval_months IS NULL OR interval_months > 0",
            name="ck_maintenance_schedules_interval_months",
        ),
        CheckConstraint(
            "interval_km IS NOT NULL OR interval_hours IS NOT NULL OR interval_months IS NOT NULL",
            name="ck_maintenance_schedules_at_least_one_interval",
        ),
        CheckConstraint(
            "warning_km >= 0",
            name="ck_maintenance_schedules_warning_km",
        ),
        CheckConstraint(
            "warning_hours >= 0",
            name="ck_maintenance_schedules_warning_hours",
        ),
        CheckConstraint(
            "warning_days >= 0",
            name="ck_maintenance_schedules_warning_days",
        ),
        CheckConstraint(
            "last_done_km IS NULL OR last_done_km >= 0",
            name="ck_maintenance_schedules_last_done_km",
        ),
        CheckConstraint(
            "last_done_hours IS NULL OR last_done_hours >= 0",
            name="ck_maintenance_schedules_last_done_hours",
        ),
        Index("ix_maintenance_schedules_moto_active", "motorcycle_id", "is_active"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    motorcycle_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("motorcycles.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    interval_km: Mapped[int | None] = mapped_column(Integer, nullable=True)
    interval_hours: Mapped[Decimal | None] = mapped_column(Numeric(8, 1), nullable=True)
    interval_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
    warning_km: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=500,
        server_default="500",
    )
    warning_hours: Mapped[Decimal] = mapped_column(
        Numeric(8, 1),
        nullable=False,
        default=Decimal("5.0"),
        server_default="5.0",
    )
    warning_days: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=30,
        server_default="30",
    )
    last_done_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    last_done_km: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_done_hours: Mapped[Decimal | None] = mapped_column(Numeric(8, 1), nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("true"),
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    motorcycle = relationship("Motorcycle", back_populates="maintenance_schedules")
    logs = relationship("MaintenanceLog", back_populates="schedule", passive_deletes=True)
