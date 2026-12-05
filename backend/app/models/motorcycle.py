import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Motorcycle(Base):
    __tablename__ = "motorcycles"
    __mapper_args__ = {"eager_defaults": True}
    __table_args__ = (
        CheckConstraint(
            "tracking_mode IN ('km', 'hours', 'both')",
            name="ck_motorcycles_tracking_mode",
        ),
        CheckConstraint(
            "year BETWEEN 1950 AND 2030",
            name="ck_motorcycles_year",
        ),
        CheckConstraint(
            "displacement_cc > 0",
            name="ck_motorcycles_displacement_cc",
        ),
        CheckConstraint(
            "current_km >= 0",
            name="ck_motorcycles_current_km",
        ),
        CheckConstraint(
            "current_hours >= 0",
            name="ck_motorcycles_current_hours",
        ),
        CheckConstraint(
            "category IN ('enduro', 'trail', 'naked', 'sport', 'scooter', 'custom', 'touring', 'other')",
            name="ck_motorcycles_category",
        ),
        Index("ix_motorcycles_user_updated", "user_id", text("updated_at DESC")),
        Index(
            "uq_motorcycles_user_primary",
            "user_id",
            unique=True,
            postgresql_where=text("is_primary = true"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    brand: Mapped[str] = mapped_column(String(80), nullable=False)
    model: Mapped[str] = mapped_column(String(120), nullable=False)
    nickname: Mapped[str | None] = mapped_column(String(80), nullable=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    displacement_cc: Mapped[int] = mapped_column(Integer, nullable=False)
    category: Mapped[str] = mapped_column(
        String(24),
        nullable=False,
        default="other",
        server_default="other",
    )
    color_scheme: Mapped[str | None] = mapped_column(String(120), nullable=True)
    license_plate: Mapped[str | None] = mapped_column(String(20), nullable=True)
    current_km: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
    )
    current_hours: Mapped[float] = mapped_column(
        Float,
        nullable=False,
        default=0.0,
        server_default="0",
    )
    tracking_mode: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
        default="km",
        server_default="km",
    )
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    specs: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )
    setup_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_primary: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )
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

    user = relationship("User", back_populates="motorcycles")
    assets = relationship(
        "MotorcycleAsset",
        back_populates="motorcycle",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    render_jobs = relationship(
        "ImageGenerationJob",
        back_populates="motorcycle",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    maintenance_schedules = relationship(
        "MaintenanceSchedule",
        back_populates="motorcycle",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    maintenance_logs = relationship(
        "MaintenanceLog",
        back_populates="motorcycle",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
