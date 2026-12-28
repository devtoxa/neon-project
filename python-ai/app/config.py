from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Reads python-ai/.env first, then the repository root .env (secrets stay out of code)."""

    model_config = SettingsConfigDict(
        env_file=(str(BASE_DIR / ".env"), str(BASE_DIR.parent / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    internal_token: str = ""
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:1.5b"
    chroma_dir: str = str(BASE_DIR / "data" / "chroma")
    docs_dir: str = str(BASE_DIR / "docs")
    top_k: int = 4
    similarity_threshold: float = 0.22


settings = Settings()
