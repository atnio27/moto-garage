import asyncio
import re
import uuid
from abc import ABC, abstractmethod
from pathlib import Path

_KEY_PATTERN = re.compile(r"^[0-9a-f]{32}\.(?:webp|pdf)$")
_ALLOWED_EXTENSIONS = {"webp", "pdf"}

UPLOADS_DIR = Path(__file__).resolve().parents[2] / "uploads"


class StorageBackend(ABC):
    @abstractmethod
    async def save(self, data: bytes, *, extension: str = "webp") -> str:
        """Store file bytes and return the generated storage key."""

    @abstractmethod
    async def read(self, key: str) -> bytes:
        """Read file bytes for the given key."""

    @abstractmethod
    async def delete(self, key: str) -> None:
        """Delete the stored file if it exists."""


class LocalStorageBackend(StorageBackend):
    def __init__(self, root: Path) -> None:
        self.root = root.resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        if not _KEY_PATTERN.fullmatch(key):
            raise ValueError("Clave de almacenamiento no válida.")
        target = (self.root / key).resolve()
        if not target.is_relative_to(self.root):
            raise ValueError("Ruta fuera del directorio de almacenamiento.")
        return target

    async def save(self, data: bytes, *, extension: str = "webp") -> str:
        ext = extension.lower().lstrip(".")
        if ext not in _ALLOWED_EXTENSIONS:
            raise ValueError("Extensión de almacenamiento no permitida.")
        key = f"{uuid.uuid4().hex}.{ext}"
        target = self._path(key)
        await asyncio.to_thread(target.write_bytes, data)
        return key

    async def read(self, key: str) -> bytes:
        target = self._path(key)

        def _read_bytes() -> bytes:
            if not target.is_file():
                raise FileNotFoundError(key)
            return target.read_bytes()

        return await asyncio.to_thread(_read_bytes)

    async def delete(self, key: str) -> None:
        target = self._path(key)
        await asyncio.to_thread(target.unlink, True)


storage = LocalStorageBackend(UPLOADS_DIR)
