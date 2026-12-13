"""Validated, transaction-bound portfolio media. Never resolve client URLs or paths."""
import base64
import binascii
import re
from io import BytesIO
from pathlib import PurePath

from PIL import Image
from pypdf import PdfReader

from .errors import Problem
from .models import Asset

MAX_BYTES = 10 * 1024 * 1024
UUID = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}")
IMAGE_MIMES = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}
SUFFIXES = {
    "image/jpeg": (".jpg", ".jpeg"), "image/png": (".png",),
    "image/webp": (".webp",), "application/pdf": (".pdf",),
}


def check_size(size):
    if not size:
        raise Problem("Пустой файл. Выберите другой.")
    if size > MAX_BYTES:
        raise Problem("Размер файла превышает 10 МБ. Выберите файл поменьше.", 413)


def check_image(content, mime):
    try:
        # Restrict decoders before parsing. Verify integrity, then force pixel decoding.
        formats = [IMAGE_MIMES[mime]]
        with Image.open(BytesIO(content), formats=formats) as image:
            if image.width * image.height > 36_000_000 or max(image.size) > 12_000:
                raise Problem("Уменьшите разрешение до 36 мегапикселей и 12 000 пикселей по длинной стороне.")
            if getattr(image, "is_animated", False):
                raise Problem("Выберите статичное изображение. Эффект можно добавить в настройках баннера.")
            image.verify()
        with Image.open(BytesIO(content), formats=formats) as image:
            image.load()
    except Problem:
        raise
    except Exception as exc:
        # Image plugins and PDF parsers raise a variety of exceptions on corrupt input.
        raise Problem("Изображение повреждено. Выберите другой файл.") from exc


def check_pdf(content):
    if not content.startswith(b"%PDF-") or b"%%EOF" not in content[-2048:]:
        raise Problem("PDF повреждён или прочитан не полностью.")
    try:
        pdf = PdfReader(BytesIO(content), strict=True)
        if pdf.is_encrypted:
            raise Problem("Для загрузки выберите PDF без пароля.")
        if pdf.trailer["/Root"]["/Type"] != "/Catalog" or not pdf.pages:
            raise Problem("Выберите PDF с хотя бы одной страницей.")
        # Require an actual page tree rather than a header and trailer alone.
        if pdf.pages[0].get("/Type") != "/Page":
            raise Problem("Не удалось прочитать страницу PDF.")
    except Problem:
        raise
    except Exception as exc:
        raise Problem("PDF повреждён или прочитан не полностью.") from exc


def asset_url(asset):
    return f"/api/files/{asset.pk}"


def image_url(value, *, prior, student, purpose, key=""):
    """An existing link can only be retained in its original slot."""
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise Problem("Проверьте формат изображения.")
    if value == prior:
        return prior
    prefix, sep, encoded = value.partition(",")
    mime = prefix.removeprefix("data:").removesuffix(";base64")
    if not sep or mime not in IMAGE_MIMES or prefix != f"data:{mime};base64":
        raise Problem("Выберите изображение JPG, PNG или WebP.")
    if len(encoded) > 4 * ((MAX_BYTES + 2) // 3):
        raise Problem("Размер файла превышает 10 МБ. Выберите файл поменьше.", 413)
    try:
        content = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise Problem("Проверьте формат изображения.") from exc
    check_size(len(content))
    check_image(content, mime)
    asset = Asset.objects.create(
        student=student, material_key=key, purpose=purpose,
        name=purpose + SUFFIXES[mime][0], mime=mime, content=content,
    )
    return asset_url(asset)


def attachments(item):
    """Yield only server-managed attachments, including custom file fields."""
    yield from item.get("files", ())
    for value in item.get("extra", {}).values():
        if isinstance(value, dict):
            yield value


class Uploads:
    """A multipart part is consumed once. Client keys do not become database IDs."""

    def __init__(self, student, files):
        self.student = student
        self.files = files
        self.seen = set()

    def finish(self):
        if set(self.files) - self.seen:
            raise Problem("К запросу приложен файл без привязки к материалу.")

    def resolve(self, entry, material_key, existing):
        if not isinstance(entry, dict) or entry.keys() - {"id", "name", "size", "mime", "url"}:
            raise Problem("Проверьте данные вложения.")
        part = entry.get("id")
        if not isinstance(part, str) or not UUID.fullmatch(part) or part in self.seen:
            raise Problem("Проверьте идентификатор вложения и повторяющиеся файлы.")
        self.seen.add(part)
        if part in existing:
            # 'existing' comes exclusively from the same student's same material.
            old = existing[part]
            if part in self.files or any(old.get(k) != v for k, v in entry.items()):
                raise Problem("Для замены вложения загрузите новый файл.")
            return old

        if part not in self.files or len(self.files.getlist(part)) != 1 or "url" in entry:
            raise Problem("Не удалось найти вложение в этом материале.")
        upload = self.files[part]
        check_size(upload.size)
        name, mime = upload.name, upload.content_type
        if not name or len(name) > 255 or re.search(r'[\x00-\x1f\x7f<>:"/\\|?*]', name):
            raise Problem("Переименуйте файл перед загрузкой.")
        if mime not in SUFFIXES or PurePath(name).suffix.lower() not in SUFFIXES[mime]:
            raise Problem("Выберите PDF, JPG, PNG или WebP.")
        if (entry.get("name") != name or entry.get("mime") != mime
                or type(entry.get("size")) is not int or entry["size"] != upload.size):
            raise Problem("Проверьте имя, формат и размер вложения.")
        content = upload.read(MAX_BYTES + 1)
        if len(content) != upload.size:
            raise Problem("Файл прочитан не полностью.")
        if mime == "application/pdf":
            check_pdf(content)
        else:
            check_image(content, mime)
        asset = Asset.objects.create(
            student=self.student, material_key=material_key, purpose="file",
            name=name, mime=mime, content=content,
        )
        return {"id": str(asset.pk), "name": name, "mime": mime,
                "size": len(content), "url": asset_url(asset)}


def prune(student, purposes, urls):
    """Only prune media owned by this operation and by the current student."""
    ids = [url.rsplit("/", 1)[1] for url in urls if url and url.startswith("/api/files/")]
    Asset.objects.filter(student=student, purpose__in=purposes).exclude(pk__in=ids).delete()
