from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List

# Resolve .env relative to the portal/ directory (two levels up from this file)
_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    DATABASE_URL: str = "sqlite+aiosqlite:///./datacrypta_portal.db"
    SECRET_KEY: str = "changeme"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    PORT: int = 8000

    RSA_PRIVATE_KEY_PATH: str = "./keys/private.pem"
    RSA_PUBLIC_KEY_PATH: str = "./keys/public.pem"

    HEARTBEAT_API_KEY: str = "heartbeat-secret-key"

    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    LOG_LEVEL: str = "INFO"

    FIRST_SUPERADMIN_EMAIL: str = "admin@dataprowess.com"
    FIRST_SUPERADMIN_PASSWORD: str = "Admin@1234"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",")]


settings = Settings()
