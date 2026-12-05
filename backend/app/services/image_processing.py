import hashlib
from dataclasses import dataclass
from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 50_000_000
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


class InvalidImageError(Exception):
    pass


@dataclass(frozen=True)
class ProcessedImage:
    data: bytes
    width: int
    height: int
    sha256: str
    mime_type: str = "image/webp"


def _strip_and_encode_webp(
    raw: bytes,
    max_dim: int,
    *,
    max_bytes: int | None,
) -> ProcessedImage:
    if max_bytes is not None and len(raw) > max_bytes:
        raise InvalidImageError("Imagen demasiado grande.")

    try:
        with Image.open(BytesIO(raw)) as probe:
            if probe.format not in ALLOWED_FORMATS:
                raise InvalidImageError("Formato de imagen no permitido.")
            if probe.width * probe.height > MAX_IMAGE_PIXELS:
                raise InvalidImageError("La resolución de la imagen es excesiva.")
            probe.verify()

        with Image.open(BytesIO(raw)) as img:
            transposed = ImageOps.exif_transpose(img)
            has_alpha = "A" in transposed.getbands() or "transparency" in transposed.info
            target_mode = "RGBA" if has_alpha else "RGB"
            converted = transposed.convert(target_mode)
            converted.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

            # Crear un lienzo nuevo elimina por completo EXIF, GPS y perfiles incrustados.
            clean = Image.new(target_mode, converted.size)
            clean.paste(converted)

            out = BytesIO()
            clean.save(out, format="WEBP", quality=82, method=4, exif=b"")
            encoded = out.getvalue()
            width, height = clean.size
    except InvalidImageError:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError) as exc:
        raise InvalidImageError("El archivo no es una imagen válida.") from exc

    digest = hashlib.sha256(encoded).hexdigest()
    return ProcessedImage(
        data=encoded,
        width=width,
        height=height,
        sha256=digest,
    )


def process_reference_photo(raw: bytes) -> ProcessedImage:
    return _strip_and_encode_webp(raw, 1200, max_bytes=MAX_UPLOAD_BYTES)


def process_render_output(raw: bytes) -> ProcessedImage:
    return _strip_and_encode_webp(raw, 1600, max_bytes=None)


def prepare_reference_for_ai(data: bytes) -> bytes:
    with Image.open(BytesIO(data)) as img:
        rgb = img.convert("RGB")
        rgb.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        out = BytesIO()
        rgb.save(out, format="JPEG", quality=85)
        return out.getvalue()
