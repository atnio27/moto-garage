"""add garage assets and render jobs

Revision ID: 8d883d32ffe9
Revises: e30566126c65
Create Date: 2026-12-05 01:01:38.104660

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "8d883d32ffe9"
down_revision: Union[str, Sequence[str], None] = "e30566126c65"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "motorcycles",
        sa.Column("category", sa.String(length=24), server_default="other", nullable=False),
    )
    op.add_column(
        "motorcycles",
        sa.Column("nickname", sa.String(length=80), nullable=True),
    )
    op.add_column(
        "motorcycles",
        sa.Column("color_scheme", sa.String(length=120), nullable=True),
    )
    op.add_column(
        "motorcycles",
        sa.Column(
            "specs",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
    )
    op.add_column(
        "motorcycles",
        sa.Column("is_primary", sa.Boolean(), server_default=sa.text("false"), nullable=False),
    )

    op.create_check_constraint(
        "ck_motorcycles_year",
        "motorcycles",
        "year BETWEEN 1950 AND 2030",
    )
    op.create_check_constraint(
        "ck_motorcycles_displacement_cc",
        "motorcycles",
        "displacement_cc > 0",
    )
    op.create_check_constraint(
        "ck_motorcycles_current_km",
        "motorcycles",
        "current_km >= 0",
    )
    op.create_check_constraint(
        "ck_motorcycles_current_hours",
        "motorcycles",
        "current_hours >= 0",
    )
    op.create_check_constraint(
        "ck_motorcycles_category",
        "motorcycles",
        "category IN ('enduro', 'trail', 'naked', 'sport', 'scooter', 'custom', 'touring', 'other')",
    )

    op.create_index(
        "ix_motorcycles_user_updated",
        "motorcycles",
        ["user_id", sa.text("updated_at DESC")],
        unique=False,
    )
    op.create_index(
        "uq_motorcycles_user_primary",
        "motorcycles",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("is_primary = true"),
    )

    op.create_table(
        "motorcycle_assets",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("motorcycle_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("kind", sa.String(length=24), nullable=False),
        sa.Column("storage_key", sa.String(length=255), nullable=False),
        sa.Column("mime_type", sa.String(length=50), nullable=False),
        sa.Column("byte_size", sa.Integer(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=False),
        sa.Column("height", sa.Integer(), nullable=False),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("kind IN ('reference_photo', 'ai_render')", name="ck_motorcycle_assets_kind"),
        sa.ForeignKeyConstraint(["motorcycle_id"], ["motorcycles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("storage_key", name="uq_motorcycle_assets_storage_key"),
    )
    op.create_index(
        "ix_motorcycle_assets_moto_kind_created",
        "motorcycle_assets",
        ["motorcycle_id", "kind", sa.text("created_at DESC")],
        unique=False,
    )
    op.create_index(
        "ix_motorcycle_assets_user_id",
        "motorcycle_assets",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        "uq_motorcycle_active_ai_render",
        "motorcycle_assets",
        ["motorcycle_id"],
        unique=True,
        postgresql_where=sa.text("kind = 'ai_render' AND is_active = true"),
    )

    op.create_table(
        "image_generation_jobs",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("motorcycle_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("input_fingerprint", sa.String(length=64), nullable=False),
        sa.Column("model_used", sa.String(length=80), nullable=False),
        sa.Column("style_version", sa.String(length=32), nullable=False),
        sa.Column("output_asset_id", sa.UUID(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status IN ('queued', 'processing', 'completed', 'failed')",
            name="ck_image_generation_jobs_status",
        ),
        sa.ForeignKeyConstraint(["motorcycle_id"], ["motorcycles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["output_asset_id"], ["motorcycle_assets.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_image_generation_jobs_moto_created",
        "image_generation_jobs",
        ["motorcycle_id", sa.text("created_at DESC")],
        unique=False,
    )
    op.create_index(
        "ix_image_generation_jobs_user_created",
        "image_generation_jobs",
        ["user_id", sa.text("created_at DESC")],
        unique=False,
    )
    op.create_index(
        "ix_image_generation_jobs_moto_fingerprint_status",
        "image_generation_jobs",
        ["motorcycle_id", "input_fingerprint", "status"],
        unique=False,
    )
    op.create_index(
        "uq_image_generation_jobs_active_per_moto",
        "image_generation_jobs",
        ["motorcycle_id"],
        unique=True,
        postgresql_where=sa.text("status IN ('queued', 'processing')"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("uq_image_generation_jobs_active_per_moto", table_name="image_generation_jobs")
    op.drop_index("ix_image_generation_jobs_moto_fingerprint_status", table_name="image_generation_jobs")
    op.drop_index("ix_image_generation_jobs_user_created", table_name="image_generation_jobs")
    op.drop_index("ix_image_generation_jobs_moto_created", table_name="image_generation_jobs")
    op.drop_table("image_generation_jobs")

    op.drop_index("uq_motorcycle_active_ai_render", table_name="motorcycle_assets")
    op.drop_index("ix_motorcycle_assets_user_id", table_name="motorcycle_assets")
    op.drop_index("ix_motorcycle_assets_moto_kind_created", table_name="motorcycle_assets")
    op.drop_table("motorcycle_assets")

    op.drop_index("uq_motorcycles_user_primary", table_name="motorcycles")
    op.drop_index("ix_motorcycles_user_updated", table_name="motorcycles")

    op.drop_constraint("ck_motorcycles_category", "motorcycles", type_="check")
    op.drop_constraint("ck_motorcycles_current_hours", "motorcycles", type_="check")
    op.drop_constraint("ck_motorcycles_current_km", "motorcycles", type_="check")
    op.drop_constraint("ck_motorcycles_displacement_cc", "motorcycles", type_="check")
    op.drop_constraint("ck_motorcycles_year", "motorcycles", type_="check")

    op.drop_column("motorcycles", "is_primary")
    op.drop_column("motorcycles", "specs")
    op.drop_column("motorcycles", "color_scheme")
    op.drop_column("motorcycles", "nickname")
    op.drop_column("motorcycles", "category")
