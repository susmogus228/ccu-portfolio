"""Portfolio and catalogue rules. Call writes inside the view's versioned transaction."""
import re
from datetime import date, datetime
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from .errors import Problem
from .media import UUID, Uploads, asset_url, attachments, image_url, prune
from .models import Material
from .programs import PROGRAMS

BUILTINS = {"project", "certificate", "achievement"}
THEMES = {"almaty", "mountains", "space", "custom"}
TEXT_LIMITS = {
    "role": 160, "issuer": 160, "description": 1800, "subtitle": 160,
    "contribution": 3000, "goal": 1000, "result": 1800,
}


def _require(ok, message="Проверьте данные формы."):
    if not ok:
        raise Problem(message)


def _object(value, allowed):
    _require(isinstance(value, dict) and not value.keys() - allowed,
             "Проверьте набор полей формы.")
    return value


def _list(value):
    _require(isinstance(value, list))
    return value


def _text(value, limit=160, *, required=False):
    _require(isinstance(value, str) and len(value) <= limit
             and not re.search(r"[\x00\ud800-\udfff]", value),
             f"Проверьте текст. Максимум {limit} знаков.")
    value = value.strip()
    if required:
        _require(value, "Заполните обязательное поле.")
    return value


def _unique_name(value, names, limit=60):
    name = " ".join(_text(value, limit, required=True).split())
    _require(name.casefold() not in names, "Это название уже используется.")
    names.add(name.casefold())
    return name


def _flag(value):
    _require(isinstance(value, bool))
    return value


def _day(value, required=False):
    if value == "" and not required:
        return ""
    _require(isinstance(value, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value),
             "Проверьте дату.")
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError as exc:
        raise Problem("Проверьте дату.") from exc


def _key(value, seen, *, exceptions=()):
    _require(isinstance(value, str) and (value in exceptions or UUID.fullmatch(value))
             and value not in seen, "Идентификатор отсутствует, неверен или повторяется.")
    seen.add(value)
    return value


def _active_banners(catalog):
    today = datetime.now(ZoneInfo("Asia/Almaty")).date().isoformat()
    return {b["id"]: b for b in catalog.banners if b["active"]
            and (not b.get("from") or b["from"] <= today)
            and (not b.get("until") or b["until"] >= today)}


def _crop(values):
    _object(values, {"x", "y", "z"})
    for field, low, high in (("x", 0, 1), ("y", 0, 1), ("z", 1, 3)):
        number = values.get(field)
        _require(type(number) in (int, float) and low <= number <= high,
                 "Проверьте положение и масштаб изображения.")
    return values


def _default_frames(theme):
    return {
        "wide": {"x": .5, "y": .4 if theme == "mountains" else .5, "z": 1},
        "narrow": {"x": {"mountains": .78, "space": .94}.get(theme, .5), "y": .5, "z": 1},
    }


def _profile(student, active, changes):
    old = student.profile or {}
    values = old | _object(changes, {"bio", "skills", "theme", "photo", "custom", "crops", "face", "motion"})
    skills = _list(values.get("skills", []))
    _require(len(skills) <= 12, "Можно указать до 12 навыков.")
    names = set()
    skills = [_unique_name(skill, names, 40) for skill in skills]
    theme = _text(values.get("theme", "almaty"), 64)
    _require(theme in THEMES or theme in active, "Баннер недоступен. Выберите другой.")
    crops = values.get("crops", {})
    _require(isinstance(crops, dict))
    frames = {key: _default_frames(key) for key in THEMES - {"almaty"}}
    for key, pair in crops.items():
        if key not in frames and key not in active:
            # Omit old crop settings after a scheduled banner expires.
            _require(UUID.fullmatch(key))
            continue
        _object(pair, {"wide", "narrow"})
        frames[key] = {size: _crop(pair.get(size)) for size in ("wide", "narrow")}
    if theme in active:
        frames.setdefault(theme, _default_frames(theme))

    photo = values.get("photo", "demo" if student.pk == "aliya" else None)
    if photo == "demo":
        _require(student.pk == "aliya")
    else:
        photo = image_url(photo, prior=old.get("photo"), student=student, purpose="photo")
    custom = None
    if theme == "custom":
        custom = image_url(values.get("custom"), prior=old.get("custom"), student=student, purpose="custom")
        _require(custom, "Загрузите изображение обложки.")
    settings = {
        "theme": theme, "custom": custom, "photo": photo,
        "motion": _flag(values.get("motion", True)), "crops": frames,
        "face": _crop(values.get("face", {"x": .5, "y": .5, "z": 1})),
        "bio": _text(values.get("bio", ""), 400), "skills": skills,
    }
    prune(student, ("photo", "custom"), [photo, custom])
    return settings


def _item(raw, key, old, kind, student, uploads):
    _object(raw, {"id", "type", "date", "title", "public", "art", "relatedId",
                  "files", "cover", "extra", *TEXT_LIMITS})
    if old:
        _require(old["type"] == kind["id"], "Нельзя изменить тип сохранённого материала.")
    else:
        codes = kind.get("programCodes")
        if not kind["active"] or (codes and student.group.program_code not in codes):
            raise Problem("Для вашей специальности этот тип материала недоступен.", 403, "forbidden")

    record = {
        "id": key, "type": kind["id"],
        "title": _text(raw.get("title"), required=True),
        "date": _day(raw.get("date"), required=True),
        "public": _flag(raw.get("public", False)),
    }
    for name, limit in TEXT_LIMITS.items():
        if name in raw:
            record[name] = _text(raw[name], limit)
    if "relatedId" in raw:
        _require(kind["id"] == "achievement")
        record["relatedId"] = _text(raw["relatedId"], 64)
    if "art" in raw:
        _require("art" in old and raw["art"] == old["art"])
    if "art" in old:
        record["art"] = old["art"]
    cover = image_url(raw.get("cover"), prior=old.get("cover"), student=student, purpose="cover", key=key)
    if cover:
        record["cover"] = cover
    existing = {entry["id"]: entry for entry in attachments(old)}

    def resolve(value):
        return uploads.resolve(value, key, existing)

    record["files"] = [resolve(entry) for entry in _list(raw.get("files", []))]
    record["extra"] = {}
    fields = {f["id"]: f for f in kind["fields"]}
    extra = _object(raw.get("extra", {}), fields.keys())
    # A later catalogue change must not block an unrelated save or a privacy toggle.
    content_changed = not old or any(raw.get(k) != old.get(k) for k in set(raw) | set(old)
                                     if k not in {"public", "relatedId"})
    for field_id, field in fields.items():
        value = extra.get(field_id)
        if value is None or value == "" or (isinstance(value, str) and not value.strip()):
            if field["required"] and (content_changed or old.get("extra", {}).get(field_id)):
                raise Problem(f"Заполните поле «{field['label']}».")
            continue
        if field["kind"] == "file":
            value = resolve(value)
        elif field["kind"] == "date":
            value = _day(value)
        else:
            value = _text(value, 500)
        record["extra"][field_id] = value
    return record


def _replace_items(student, catalog, values, uploads):
    previous = {m.key: m for m in Material.objects.filter(student=student)}
    types = {t["id"]: t for t in catalog.types}
    keys, projects = set(), set()
    created, updated, retained = [], [], []
    records = []
    for index, raw in enumerate(_list(values)):
        _require(isinstance(raw, dict))
        key = _key(raw.get("id"), keys, exceptions=previous)
        kind = types.get(_text(raw.get("type"), 64))
        _require(kind, "Тип материала не найден.")
        stored = previous.get(key)
        data = _item(raw, key, stored.data if stored else {}, kind, student, uploads)
        records.append(data)
        if kind["id"] == "project":
            projects.add(key)
        retained.append(data.get("cover"))
        retained.extend(entry["url"] for entry in attachments(data))
        if not stored:
            created.append(Material(student=student, key=key, position=index, data=data))
        elif stored.position != index or stored.data != data:
            stored.position, stored.data = index, data
            updated.append(stored)
    for record in records:
        if record.get("relatedId"):
            _require(record["relatedId"] in projects, "Выберите проект из своего портфолио.")
    deleted = previous.keys() - keys
    if deleted:
        Material.objects.filter(student=student, key__in=deleted).delete()
    if created:
        Material.objects.bulk_create(created)
    if updated:
        Material.objects.bulk_update(updated, ["data", "position"])
    prune(student, ("file", "cover"), retained)
    return projects


def apply_portfolio(student, catalog, changes, files):
    """Only the locked owner can be modified. The caller saves the revision."""
    _object(changes, {"items", "featuredId", "profile"})
    uploads = Uploads(student, files)
    if "profile" in changes:
        student.profile = _profile(student, _active_banners(catalog), changes["profile"])
    projects = None
    if "items" in changes:
        projects = _replace_items(student, catalog, changes["items"], uploads)
    uploads.finish()
    if "featuredId" in changes or projects is not None:
        featured = _text(changes.get("featuredId", student.featured_id), 64)
        if featured:
            exists = (featured in projects if projects is not None else
                      Material.objects.filter(student=student, key=featured, data__type="project").exists())
            _require(exists, "Выберите главный проект из своего портфолио.")
        student.featured_id = featured


def usage(type_id):
    """Return IDs whose values must survive changes to this material type."""
    extras = Material.objects.filter(data__type=type_id).values_list("data__extra", flat=True)
    return sorted({key for fields in extras.iterator() if fields for key, value in fields.items() if value})


def _fields(raw, previous, type_id):
    ids, names = set(), set()
    result = []
    for item in _list(raw):
        _object(item, {"id", "kind", "label", "required"})
        key = _key(item.get("id"), ids)
        _require(item.get("kind") in ("file", "text", "date"), "Выберите формат поля.")
        result.append({
            "id": key, "kind": item["kind"], "required": _flag(item.get("required", False)),
            "label": _unique_name(item.get("label"), names, 70),
        })
    formats = {f["id"]: f["kind"] for f in result}
    lost = {f["id"] for f in previous if formats.get(f["id"]) != f["kind"]}
    if lost and lost.intersection(usage(type_id)):
        raise Problem("Уже заполненное поле нельзя удалить или изменить его формат.", 409, "field_in_use")
    return result


def _types(catalog, values):
    previous = {t["id"]: t for t in catalog.types}
    ids, names = set(), set()
    result = []
    for raw in _list(values):
        _object(raw, {"id", "name", "builtin", "active", "programCodes", "fields"})
        key = _key(raw.get("id"), ids, exceptions=BUILTINS)
        old = previous.get(key, {})
        name = _unique_name(raw.get("name"), names)
        active = _flag(raw.get("active", True))
        builtin = key in BUILTINS
        _require(_flag(raw.get("builtin", builtin)) == builtin)
        if builtin:
            _require(name == old.get("name") and active,
                     "Стандартный тип нельзя переименовать или отправить в архив.")
        programs = _list(raw.get("programCodes", []))
        _require(all(isinstance(code, str) and code in PROGRAMS for code in programs)
                 and len(programs) == len(set(programs)), "Выберите специальность из списка.")
        result.append({
            "id": key, "name": name, "active": active, "builtin": builtin,
            "programCodes": programs,
            "fields": _fields(raw.get("fields", []), old.get("fields", []), key),
        })
    _require(previous.keys() <= ids, "Вместо удаления типа переместите его в архив.")
    return result


def _banners(catalog, values):
    previous = {b["id"]: b for b in catalog.banners}
    ids, names = set(), {"алматы", "горы", "космос"}
    result = []
    for raw in _list(values):
        _object(raw, {"id", "name", "image", "motion", "active", "from", "until"})
        key = _key(raw.get("id"), ids)
        name = _unique_name(raw.get("name"), names)
        start, end = _day(raw.get("from", "")), _day(raw.get("until", ""))
        _require(not start or not end or end >= start, "Последний день показа не может быть раньше первого.")
        motion = raw.get("motion", "none")
        _require(motion in ("none", "pan", "snow"), "Выберите эффект баннера.")
        image = image_url(raw.get("image"), prior=previous.get(key, {}).get("image"),
                          student=None, purpose="banner", key=key)
        _require(image, "Сначала загрузите изображение.")
        result.append({
            "id": key, "name": name, "active": _flag(raw.get("active", True)),
            "image": image, "motion": motion, "from": start, "until": end,
        })
    prune(None, ("banner",), [b["image"] for b in result])
    return result


def apply_catalogue(catalog, changes):
    _object(changes, {"types", "banners"})
    _require(len(changes) == 1)
    if "types" in changes:
        catalog.types = _types(catalog, changes["types"])
    else:
        catalog.banners = _banners(catalog, changes["banners"])


def _public_profile(profile, active):
    if not profile:
        return None
    theme = profile["theme"]
    if theme not in THEMES and theme not in active:
        theme = "almaty"
    # Disclose only the selected cover and its framing, never old or hidden crops.
    pair = profile["crops"].get(theme)
    return {
        "theme": theme, "bio": profile["bio"], "skills": profile["skills"],
        "motion": profile["motion"], "photo": profile.get("photo"), "face": profile["face"],
        "custom": profile.get("custom") if theme == "custom" else None,
        "crops": {theme: pair} if pair else {},
    }


def serialize(student, catalog, public=False, token=""):
    """Read only visible rows and never write bearer URLs back to the database."""
    query = Material.objects.filter(student=student)
    if public:
        query = query.filter(data__public=True)
    items = list(query.order_by("position").values_list("data", flat=True))
    active = _active_banners(catalog)
    state = {
        "profile": student.profile, "items": items, "featuredId": student.featured_id,
        "types": catalog.types, "banners": list(active.values()),
    }
    if not public:
        used = {item["type"] for item in items}
        code = student.group.program_code
        state["types"] = [
            kind for kind in catalog.types if kind["id"] in used or (
                kind["active"] and (not kind.get("programCodes") or code in kind["programCodes"])
            )
        ]
        return state
    suffix = "?" + urlencode({"share": token}) if token else ""

    def link(url):
        if url and url.startswith("/api/files/"):
            return url + suffix
        return url

    profile = state["profile"] = _public_profile(student.profile, active)
    state["banners"] = []
    if profile:
        profile["photo"] = link(profile["photo"])
        profile["custom"] = link(profile["custom"])
        banner = active.get(profile["theme"])
        if banner:
            state["banners"] = [{**banner, "image": link(banner["image"])}]
    keys = {i["id"] for i in items}
    if student.featured_id not in keys:
        state["featuredId"] = ""
    type_ids = {i["type"] for i in items}
    state["types"] = [
        {name: t[name] for name in ("id", "name", "builtin", "fields")}
        for t in catalog.types if t["id"] in type_ids
    ]
    for item in items:
        if item.get("relatedId") not in keys:
            item.pop("relatedId", None)
        if item.get("cover"):
            item["cover"] = link(item["cover"])
        for entry in attachments(item):
            entry["url"] = link(entry["url"])
    return state


def active_banner_asset(asset, catalog):
    if asset.purpose != "banner" or asset.student_id is not None:
        return False
    return any(b["image"] == asset_url(asset) for b in _active_banners(catalog).values())


def public_asset(asset, catalog):
    """Validate visibility on every download, independently of the earlier listing."""
    if asset.purpose == "banner":
        return active_banner_asset(asset, catalog)
    if asset.student_id is None:
        return False
    url = asset_url(asset)
    if asset.purpose in ("photo", "custom"):
        profile = asset.student.profile or {}
        return (profile.get(asset.purpose) == url
                and (asset.purpose == "photo" or profile.get("theme") == "custom"))
    item = Material.objects.filter(
        student_id=asset.student_id, key=asset.material_key, data__public=True,
    ).values_list("data", flat=True).first()
    if not item:
        return False
    if asset.purpose == "cover":
        return item.get("cover") == url
    return asset.purpose == "file" and any(entry["url"] == url for entry in attachments(item))
