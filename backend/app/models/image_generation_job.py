import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ImageGenerationJob(Base):
    __tablename__ = "image_generation_jobs"
    __mapper_args__ = {"eager_defaults": True}
    __table_args__ = (
        CheckConstraint(
            "status IN ('queued', 'processing', 'completed', 'failed')",
            name="ck_image_generation_jobs_status",
        ),
        Index(
            "ix_image_generation_jobs_moto_created",
            "motorcycle_id",
            text("created_at DESC"),
        ),
        Index(
            "ix_image_generation_jobs_user_created",
            "user_id",
            text("created_at DESC"),
        ),
        Index(
            "ix_image_generation_jobs_moto_fingerprint_status",
            "motorcycle_id",
            "input_fingerprint",
            "status",
        ),
        Index(
            "uq_image_generation_jobs_active_per_moto",
            "motorcycle_id",
            unique=True,
            postgresql_where=text("status IN ('queued', 'processing')"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    motorcycle_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("motorcycles.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False)
    input_fingerprint: Mapped[str] = mapped_column(String(64), nullable=False)
    model_used: Mapped[str] = mapped_column(String(80), nullable=False)
    style_version: Mapped[str] = mapped_column(String(32), nullable=False)
    output_asset_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("motorcycle_assets.id", ondelete="SET NULL"),
        nullable=True,
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    motorcycle = relationship("Motorcycle", back_populates="render_jobs")
    output_asset = relationship("MotorcycleAsset", foreign_keys=[output_asset_id])
