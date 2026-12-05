import hashlib
import re
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_RECEIPT_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PIXELS = 50_000_000
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
_PDF_MAGIC = b"%PDF-"
_FILENAME_CLEAN_RE = re.compile(r"[^A-Za-z0-9._ -]+")


class InvalidImageError(Exception):
    pass


class InvalidReceiptError(Exception):
    pass


@dataclass(frozen=True)
class ProcessedImage:
    data: bytes
    width: int
    height: int
    sha256: str
    mime_type: str = "image/webp"


@dataclass(frozen=True)
class ProcessedReceipt:
    data: bytes
    extension: str
    mime_type: str
    filename: str
    size_bytes: int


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


def _sanitize_receipt_filename(raw_name: str | None, extension: str) -> str:
    base = Path(raw_name or f"factura.{extension}").stem
    cleaned = _FILENAME_CLEAN_RE.sub("_", base).strip(" ._")[:140]
    if not cleaned:
        cleaned = "factura"
    return f"{cleaned}.{extension}"


def process_receipt_file(raw: bytes, original_filename: str | None) -> ProcessedReceipt:
    if not raw:
        raise InvalidReceiptError("El archivo está vacío.")
    if len(raw) > MAX_RECEIPT_BYTES:
        raise InvalidReceiptError("El archivo supera el máximo de 10 MB.")

    if raw.startswith(_PDF_MAGIC):
        if b"%%EOF" not in raw[-2048:]:
            raise InvalidReceiptError(
                "El archivo PDF está incompleto, dañado o no es válido."
            )
        filename = _sanitize_receipt_filename(original_filename, "pdf")
        return ProcessedReceipt(
            data=raw,
            extension="pdf",
            mime_type="application/pdf",
            filename=filename,
            size_bytes=len(raw),
        )

    # Si no es PDF, debe superar la validación real de imagen JPEG/PNG/WebP.
    is_jpeg = raw.startswith(b"\xff\xd8\xff")
    is_png = raw.startswith(b"\x89PNG\r\n\x1a\n")
    is_webp = len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"
    if not (is_jpeg or is_png or is_webp):
        raise InvalidReceiptError(
            "Formato no permitido. Sube una imagen JPEG, PNG, WebP o un documento PDF válido."
        )

    try:
        processed = _strip_and_encode_webp(raw, 1800, max_bytes=MAX_RECEIPT_BYTES)
    except InvalidImageError as exc:
        raise InvalidReceiptError(
            "El archivo no es una imagen válida. Sube una foto JPEG, PNG, WebP o un PDF."
        ) from exc

    filename = _sanitize_receipt_filename(original_filename, "webp")
    return ProcessedReceipt(
        data=processed.data,
        extension="webp",
        mime_type="image/webp",
        filename=filename,
        size_bytes=len(processed.data),
    )


def prepare_reference_for_ai(data: bytes) -> bytes:
    with Image.open(BytesIO(data)) as img:
        rgb = img.convert("RGB")
        rgb.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        out = BytesIO()
        rgb.save(out, format="JPEG", quality=85)
        return out.getvalue()
