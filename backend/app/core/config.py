from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "GITVERSE API"
    environment: str = "development"
    database_url: str = "sqlite:///./gitverse_dev.db"
    jwt_secret_key: str = "dev-insecure-change-me-in-production-please-0123456789abcdef"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    sandbox_base_dir: str = "/tmp/gitverse-sandboxes"
    sandbox_docker_image: str = "alpine/git:latest"
    sandbox_timeout_seconds: int = 5
    sandbox_max_output_bytes: int = 65536
    supabase_url: str = ""
    supabase_anon_key: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
