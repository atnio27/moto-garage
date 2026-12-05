from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# La configuracion compartida vive en el .env de la raiz del monorepo.
ROOT_ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    app_name: str = "Moto Garage API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = (
        "postgresql+asyncpg://motogarage:motogarage_dev_password@localhost:5432/motogarage"
    )
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    jwt_secret_key: str
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 14
    cookie_secure: bool = False
    google_client_id: str = ""

    gemini_api_key: str = ""
    gemini_image_model: str = "gemini-nano-banana-2.1"
    ai_image_daily_limit: int = 5
    media_url_ttl_seconds: int = 1800
    public_api_base_url: str = "http://localhost:8000"
    demo_user_email: str = "demo@motogarage.app"
    demo_user_password: str = ""

    model_config = SettingsConfigDict(
        env_file=str(ROOT_ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def ai_render_enabled(self) -> bool:
        return bool(self.gemini_api_key.strip())

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret_key(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 32:
            raise ValueError("JWT_SECRET_KEY debe tener al menos 32 caracteres.")
        return cleaned

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        if "*" in origins:
            raise ValueError("CORS_ORIGINS no puede incluir '*' cuando allow_credentials está activo.")
        return origins


settings = Settings()
