import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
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
from app.models.maintenance_schedule import MAINTENANCE_CATEGORIES

_CATEGORIES_SQL = ", ".join(f"'{cat}'" for cat in MAINTENANCE_CATEGORIES)


class MaintenanceLog(Base):
    __tablename__ = "maintenance_logs"
    __mapper_args__ = {"eager_defaults": True}
    __table_args__ = (
        CheckConstraint(
            f"category IN ({_CATEGORIES_SQL})",
            name="ck_maintenance_logs_category",
        ),
        CheckConstraint(
            "odometer_km IS NULL OR odometer_km >= 0",
            name="ck_maintenance_logs_odometer_km",
        ),
        CheckConstraint(
            "engine_hours IS NULL OR engine_hours >= 0",
            name="ck_maintenance_logs_engine_hours",
        ),
        CheckConstraint(
            "cost IS NULL OR cost >= 0",
            name="ck_maintenance_logs_cost",
        ),
        CheckConstraint(
            "performed_by IN ('diy', 'workshop')",
            name="ck_maintenance_logs_performed_by",
        ),
        CheckConstraint(
            "receipt_size_bytes IS NULL OR receipt_size_bytes >= 0",
            name="ck_maintenance_logs_receipt_size_bytes",
        ),
        Index("ix_maintenance_logs_moto_performed", "motorcycle_id", text("performed_at DESC")),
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
    schedule_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("maintenance_schedules.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    performed_at: Mapped[date] = mapped_column(Date, nullable=False)
    odometer_km: Mapped[int | None] = mapped_column(Integer, nullable=True)
    engine_hours: Mapped[Decimal | None] = mapped_column(Numeric(8, 1), nullable=True)
    cost: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    performed_by: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="diy",
        server_default="diy",
    )
    workshop_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    parts_used: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    receipt_storage_key: Mapped[str | None] = mapped_column(String(255), nullable=True)
    receipt_mime_type: Mapped[str | None] = mapped_column(String(64), nullable=True)
    receipt_filename: Mapped[str | None] = mapped_column(String(180), nullable=True)
    receipt_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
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

    motorcycle = relationship("Motorcycle", back_populates="maintenance_logs")
    schedule = relationship("MaintenanceSchedule", back_populates="logs")
