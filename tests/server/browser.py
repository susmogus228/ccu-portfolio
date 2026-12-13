"""Interactive Docker smoke suite. Run only on the dedicated local test instance."""
from dataclasses import dataclass
from pathlib import Path
from secrets import token_hex
from urllib.parse import urlsplit
import json
import os
import re

from playwright.sync_api import expect, sync_playwright

from layouts import ROOT, footer_regressions, viewport, visual_references

BASE = os.environ.get("CCU_URL", "http://127.0.0.1:4174/").rstrip("/") + "/"
if BASE not in ("http://127.0.0.1:4174/", "http://localhost:4174/"):
    raise SystemExit("Use a dedicated QA deployment on local port 4174.")
OUT = ROOT / "work/server-browser"
ASSETS = ROOT / "frontend/assets"
BANNER = ROOT / "examples/almaty-winter.png"
PRACTICE = ASSETS / "qala.pdf"
PRIVATE = "Внутренний отчёт"
SHARED = "Итоги практики"
PROGRAMS = [
    "04140100 Маркетинг", "04130100 Менеджмент", "04110100 Учет и аудит",
    "10130100 Гостиничный бизнес", "10150100 Туризм", "04210100 Правоведение",
    "02310100 Переводческое дело", "06130100 Программное обеспечение",
]


def credentials():
    source = ROOT / "work/qa.env"
    keys = {"ADMIN_PASSWORD", "STUDENT_PASSWORD"}
    values = {}
    if source.exists():
        for line in source.read_text(encoding="utf-8-sig").splitlines():
            key, sep, value = line.partition("=")
            if sep and key in keys:
                values[key] = value.strip().strip("\"'")
    if not all(values.get(key) for key in keys):
        raise SystemExit("Set ADMIN_PASSWORD and STUDENT_PASSWORD in work/qa.env")
    return values


@dataclass(frozen=True)
class Case:
    login: str
    group: str
    banner: str
    kind: str

    @classmethod
    def create(cls):
        suffix = token_hex(5)
        return cls(f"qa_{suffix}", f"ГД-{suffix}", f"Праздник {suffix}", f"Практика {suffix}")


def role_login(page, login, password):
    page.goto(BASE + "#/login")
    page.locator("#user").fill(login)
    expect(page.locator("[data-demo]")).to_have_count(0)
    page.locator("#pass").fill(password)
    page.locator("#loginForm [type=submit]").click()
    expect(page.locator("#dir-students" if login == "admin" else "#newItem")).to_be_visible()


def admin_action(page, action):
    page.locator(f'[data-act="{action}"]:visible').first.click()


def admin_setup(page, case):
    admin_action(page, "settings")
    for lang, theme in (("kk", "dark"), ("en", "system"), ("ru", "light")):
        page.locator("#ca-locale").select_option(lang)
        page.locator("#ca-theme").select_option(theme)
        page.reload()
        expect(page.locator("#ca-theme")).to_have_value(theme)
        expect(page.locator("html")).to_have_attribute("lang", lang)
        viewport(page, 390, 844)
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        page.screenshot(path=OUT / f"settings-{lang}.png")
        viewport(page)
    admin_action(page, "students")
    page.locator("#dir-groups").click()
    expect(page.locator("#dir-course-filter")).to_be_visible()
    page.locator("#dir-add").click()
    page.locator("#dir-name").fill(case.group)
    page.locator("#dir-programCode").select_option("10130100")
    page.locator("#dir-course").select_option("2")
    page.locator("#dir-editor [type=submit]").click()
    expect(page.locator("#dir-editor")).to_be_hidden()
    page.locator("#dir-search").fill(case.group)
    page.locator("[data-members]").filter(has_text=case.group).click()
    expect(page.locator("#dir-empty-add")).to_be_visible()
    page.locator("#dir-add").click()
    page.locator("#dir-name").fill("Студент Практикант")
    expect(page.locator("#dir-assigned")).to_contain_text("Гостиничный бизнес")
    expect(page.locator("#dir-assigned")).to_contain_text("2 курс")
    page.locator("#dir-login").fill("ALiYa")
    page.locator("#dir-editor [type=submit]").click()
    expect(page.locator(".ca-error")).to_contain_text("занят")
    page.locator("#dir-login").fill(case.login)
    page.locator("#dir-editor [type=submit]").click()
    initial = page.locator("#dir-code").input_value()
    page.locator("#dir-done").click()
    page.locator("#dir-search").fill(case.login)
    page.locator("[data-student]").filter(has_text=case.login).click()
    page.locator("#dir-reset").click()
    page.locator("#proceed").click()
    code = page.locator("#dir-code").input_value()
    assert code and initial != code
    page.locator("#dir-done").click()
    expect(page.locator("#dir-code")).to_have_count(0)
    print("Directory, localized settings, group assignment, duplicate check and code reset")
    return code


def create_catalogue(page, case):
    admin_action(page, "banners")
    admin_action(page, "add")
    page.locator("#ca-name").fill(case.banner)
    page.locator("#ca-file").set_input_files(BANNER)
    expect(page.locator("#ca-preview img")).to_be_visible()
    page.locator("#ca-effect").select_option("snow")
    page.locator("#ca-active").check()
    page.locator("dialog [type=submit]").click()
    expect(page.locator(".admrow").filter(has_text=case.banner)).to_be_visible()
    admin_action(page, "types")
    expect(page.locator('[data-act="add"]')).to_contain_text("Новый тип")
    admin_action(page, "add")
    admin_action(page, "example")
    page.locator("#ca-name").fill(case.kind)
    page.locator("#ca-scope").select_option("selected")
    page.locator("#ca-clear").click()
    page.locator("dialog [type=submit]").click()
    expect(page.locator(".ca-error")).to_contain_text("хотя бы одну")
    options = page.locator("#ca-programs .ca-check").all_text_contents()
    assert [label.strip() for label in options] == PROGRAMS
    page.locator('#ca-programs [value="10130100"]').check()
    page.locator("dialog [type=submit]").click()
    expect(page.locator(".admrow").filter(has_text=case.kind)).to_be_visible()
    page.reload()
    row = page.locator(".admrow").filter(has_text=case.kind)
    expect(row.locator(".ca-scope-summary")).to_contain_text("1")
    print("Server catalogue saved banner, custom type, program scope and all CCU codes")


def reference_profile(page, case):
    visual_references(page, BASE, OUT)
    page.goto(BASE + "#/profile")
    page.locator('[data-filter="certificate"]').click()
    expect(page.locator(".proof")).to_have_count(2)
    page.locator('[data-filter="all"]').click()
    page.locator(".win").click()
    page.locator("#related").click()
    expect(page.locator(".one h1")).to_contain_text("Kitap")
    download(page, ASSETS / "kitap.pdf")
    page.locator(".return").click()
    page.locator("#newItem").click()
    expect(page.locator("#mf-title")).to_be_visible()
    expect(page.locator("#mf-more-types option").filter(has_text=case.kind)).to_have_count(0)
    print("Six approved snapshots, 36 widths, project links, sample PDF and program exclusion")


def download(page, original):
    with page.expect_download() as event:
        page.locator(".download").first.click()
    result = event.value
    assert result.failure() is None
    assert result.path().read_bytes() == original.read_bytes(), "Attachment bytes changed"


def password_and_access(page, case):
    expect(page.locator(".land .by")).to_contain_text(case.group)
    page.locator(".who").click()
    expect(page.locator("[data-account=students], [data-account=admin]")).to_have_count(0)
    page.locator("[data-account=password]").click()
    password = "Qa!" + token_hex(12)
    expect(page.locator("#currentPassword")).to_have_count(0)
    page.locator("#newPassword").fill(password)
    page.locator("#repeatPassword").fill(password)
    page.locator("#passwordForm [type=submit]").click()
    expect(page.locator("#passwordForm")).to_be_hidden()
    expect(page.locator("#passwordNotice")).to_have_count(0)
    page.locator(".who").click()
    page.locator("[data-account=exit]").click()
    expect(page.locator("#loginForm")).to_be_visible()
    role_login(page, case.login, password)
    page.goto(BASE + "#/admin/students")
    expect(page).to_have_url(BASE + "#/profile")
    expect(page.locator("#newItem")).to_be_visible()
    expect(page.locator(".cc-admin")).to_have_count(0)
    print("First password via profile menu, new session, student blocked from administrator screens")


def create_share_link(page):
    page.locator("header").get_by_role("button", name="Поделиться", exact=True).click()
    page.locator("#createLink").click()
    url = page.locator("#shareUrl").input_value()
    assert url.startswith(BASE + "#/share/")
    page.keyboard.press("Escape")
    return url


def wait_image(page, selector):
    image = page.locator(selector)
    expect(image).to_have_attribute("src", re.compile(r"/api/files/"))
    image.evaluate("node => node.decode()")
    expect(image).to_be_visible()


def customize(page, case):
    page.emulate_media(reduced_motion="no-preference")
    page.locator(".tools2 .square").click()
    page.locator("#coverFile").set_input_files(BANNER)
    expect(page.locator("#coverZoom")).to_be_visible()
    page.locator("#coverZoom").press("PageUp")
    zoom = page.locator("#coverZoom").input_value()
    assert int(zoom) > 100
    page.locator("#narrow").click()
    expect(page.locator("#coverZoom")).to_have_value("100")
    page.locator("#wide").click()
    expect(page.locator("#coverZoom")).to_have_value(zoom)
    page.locator("#faceFile").set_input_files(ASSETS / "crest.png")
    expect(page.locator("#face img")).to_be_visible()
    page.locator("#info").click()
    page.locator("#bio").fill("Учусь принимать гостей")
    page.locator("#skillsEdit").fill("Обслуживание гостей")
    page.locator("#skillsEdit").press("Enter")
    page.locator("#save").click()
    expect(page.locator("#editor")).to_be_hidden()
    page.reload()
    wait_image(page, ".land .avatar img")
    wait_image(page, ".land .sky img")
    expect(page.locator(".student-about")).to_contain_text("Учусь принимать гостей")
    expect(page.locator(".skills")).to_contain_text("Обслуживание гостей")
    page.locator(".tools2 .square").click()
    expect(page.locator("#coverZoom")).to_have_value(zoom)
    page.locator(".extraTheme").filter(has_text=case.banner).click()
    page.locator("#motion").check()
    page.locator("#save").click()
    expect(page.locator("#editor")).to_be_hidden()
    wait_image(page, ".sky.lightSnow img")
    sky = page.locator(".land .sky")
    assert sky.evaluate("""node => new Promise(resolve => {
        const position = () => getComputedStyle(node, '::before').backgroundPosition;
        const start = position();
        const deadline = performance.now() + 4000;
        const poll = () => {
            if (position() !== start) return resolve(true);
            if (performance.now() >= deadline) return resolve(false);
            requestAnimationFrame(poll);
        };
        requestAnimationFrame(poll);
    })"""), "Snow animation stayed stationary"
    page.emulate_media(reduced_motion="reduce")
    assert sky.evaluate("node => getComputedStyle(node, '::before').animationName") == "none"
    print("Photo, custom cover and crop, profile text, animated banner and reduced motion")


def private_project(page):
    page.locator("#newItem").click()
    page.locator("#mf-title").fill(PRIVATE)
    page.locator("#mf-role").fill("Практикант")
    page.locator('[data-files="-1"] input').set_input_files(ASSETS / "crest.png")
    expect(page.locator(".mf-delete")).to_be_visible()
    expect(page.locator("#mf-visibility")).to_have_value("private")
    page.locator(".mf [type=submit]").click()
    expect(page.locator("#change")).to_be_visible()
    download(page, ASSETS / "crest.png")
    page.locator(".return").click()
    expect(page.locator(".showcase")).to_contain_text(PRIVATE)


def practice(page, case):
    page.locator("#newItem").click()
    page.locator("#mf-more-types").select_option(label=case.kind)
    page.locator("#mf-title").fill(SHARED)
    page.locator("#mf-description").fill("Планирование смены")
    for n, value in enumerate(("Учебная гостиница", "2026-06-01", "2026-06-30")):
        page.locator(f'[name="mf-extra-{n}"]').fill(value)
    page.locator('[data-files="3"] input').set_input_files(PRACTICE)
    expect(page.locator(".mf-delete")).to_be_visible()
    page.locator(".mf [type=submit]").click()
    expect(page.locator(".one")).to_contain_text("Учебная гостиница")
    download(page, PRACTICE)
    page.locator("#visibility").click()
    page.locator("#proceed").click()
    expect(page.locator("#visibility")).to_contain_text("Закрыть доступ")
    page.locator(".return").click()
    expect(page.locator("#materials")).to_contain_text(PRIVATE)
    expect(page.locator("#materials")).to_contain_text(SHARED)


def shared_portfolio(owner, guest, admin, case, url):
    guest.reload()
    expect(guest.locator("#materials")).to_contain_text(SHARED)
    expect(guest.locator("#profile")).not_to_contain_text(PRIVATE)
    expect(guest.locator("#profile")).not_to_contain_text(case.group)
    expect(guest.locator(".review, #newItem, .tools2")).to_have_count(0)
    wait_image(guest, ".land .avatar img")
    wait_image(guest, ".sky.lightSnow img")
    guest.get_by_role("button", name=SHARED).click()
    expect(guest.locator(".one")).to_contain_text("Учебная гостиница")
    expect(guest.locator("#change, #delete")).to_have_count(0)
    download(guest, PRACTICE)
    admin_action(admin, "students")
    admin.locator("#dir-search").fill(case.login)
    admin.locator(".dir-row").filter(has_text=case.login).locator("[data-view]").click()
    expect(admin.locator("#materials")).to_contain_text(SHARED)
    expect(admin.locator("#profile")).not_to_contain_text(PRIVATE)
    expect(admin.locator("#newItem")).to_have_count(0)
    admin.locator(".review .btn").click()
    expect(admin.locator("#dir-students")).to_be_visible()
    owner.locator("header").get_by_role("button", name="Поделиться", exact=True).click()
    owner.locator("#revoke").click()
    owner.locator("#proceed").click()
    expect(owner.locator("#toast")).to_contain_text("отозвана")
    guest.goto(url)
    expect(guest.locator(".blank")).to_contain_text("отозвана")
    expect(guest.locator("#profile")).not_to_contain_text(SHARED)
    print("Two attachment paths, independent guest and admin views, privacy and link revocation")


def deactivate(admin, category, name, expected):
    admin_action(admin, category)
    row = admin.locator(".admrow").filter(has_text=name)
    row.locator("[data-act=toggle]").click()
    admin.locator("#proceed").click()
    expect(row.locator("[data-act=toggle]")).to_contain_text(expected)


def cleanup(admin, owner, case):
    deactivate(admin, "types", case.kind, "Вернуть")
    deactivate(admin, "banners", case.banner, "Включить")
    admin_action(admin, "menu")
    admin_action(admin, "logout")
    expect(admin.locator("#loginForm")).to_be_visible()
    owner.reload()
    expect(owner.locator(".sky svg.art")).to_be_visible()
    owner.get_by_role("button", name=SHARED).click()
    owner.locator("#change").click()
    owner.locator("#mf-description").fill("Итоги после архивирования")
    owner.locator(".mf [type=submit]").click()
    expect(owner.locator(".one")).to_contain_text("Итоги после архивирования")
    download(owner, PRACTICE)
    owner.locator("#delete").click()
    owner.locator("#proceed").click()
    expect(owner.locator("#newItem")).to_be_visible()
    expect(owner.locator("#materials")).not_to_contain_text(SHARED)
    owner.get_by_role("button", name=PRIVATE).click()
    owner.locator("#delete").click()
    owner.locator("#proceed").click()
    expect(owner.locator(".blank")).to_be_visible()
    print("Admin logout, banner fallback, retained edit and download, material deletion")


def retire_after_failure(admin, case):
    """Leave only this run's catalogue entries inactive even if a UI assertion failed."""
    api = admin.request
    session = api.get(BASE + "api/session").json()
    if session["role"] != "admin":
        return
    for category, name in (("types", case.kind), ("banners", case.banner)):
        state = api.get(BASE + "api/state").json()
        records = state[category]
        match = next((r for r in records if r["name"] == name), None)
        if match and match.get("active"):
            match["active"] = False
            result = api.post(BASE + "api/catalogue", headers={"X-CSRFToken": session["csrf"]},
                              data={"catalogueRevision": state["catalogueRevision"],
                                    "directoryRevision": state["directoryRevision"],
                                    "changes": {category: records}})
            assert result.ok, "QA catalogue cleanup failed"


def run(browser, values):
    OUT.mkdir(parents=True, exist_ok=True)
    reports, pages, errors = [], {}, []

    def log_network(role, response):
        path = urlsplit(response.url).path
        if not path.startswith("/api/"):
            return
        # Never retain URL tokens, bodies, session headers or codes.
        endpoint = path.split("/")[2]
        reports.append((role, response.request.method, endpoint, response.status))
        if response.status >= 400 and not (
            role == "guest" and endpoint == "share" and response.status in {403, 404}
        ):
            errors.append((role, endpoint, response.status))

    def new_page(role):
        page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        page.set_default_timeout(8000)
        page.set_default_navigation_timeout(12000)
        page.on("pageerror", lambda _: errors.append((role, "JavaScript exception")))
        page.on("response", lambda response: log_network(role, response))
        pages[role] = page
        return page

    case = Case.create()
    try:
        admin = new_page("admin")
        role_login(admin, "admin", values["ADMIN_PASSWORD"])
        code = admin_setup(admin, case)
        create_catalogue(admin, case)
        seeded = new_page("read-only")
        session = seeded.request.get(BASE + "api/session").json()
        response = seeded.request.post(BASE + "api/login", headers={"X-CSRFToken": session["csrf"]},
                                       data={"login": "aliya", "password": values["STUDENT_PASSWORD"]})
        assert response.ok, "Read-only fixture login failed"
        reference_profile(seeded, case)
        owner, guest = new_page("owner"), new_page("guest")
        owner.goto(BASE + "#/login")
        owner.locator("#activateMode").click()
        owner.locator("#user").fill(case.login)
        owner.locator("#pass").fill(code)
        expect(owner.locator("#activationPassword")).to_have_count(0)
        owner.locator("#loginForm [type=submit]").click()
        expect(owner.locator("#newItem")).to_be_visible()
        expect(owner.locator("#setPassword")).to_be_visible()
        password_and_access(owner, case)
        url = create_share_link(owner)
        footer_regressions(owner, guest, seeded, BASE, url, case.group, OUT)
        customize(owner, case)
        private_project(owner)
        practice(owner, case)
        shared_portfolio(owner, guest, admin, case, url)
        cleanup(admin, owner, case)
        assert not errors, errors
        print("Docker browser suite passed")
    except Exception:
        for role, page in pages.items():
            if not page.is_closed():
                page.screenshot(path=OUT / f"failure-{role}.png",
                                mask=[page.locator("input, textarea, .dir-credentials")])
        try:
            if pages.get("admin"):
                retire_after_failure(pages["admin"], case)
        except Exception:
            print("QA catalogue cleanup incomplete for", case.login)
        raise
    finally:
        (OUT / "network.json").write_text(json.dumps({"requests": reports, "errors": errors}, indent=2),
                                         encoding="utf-8")


if __name__ == "__main__":
    expect.set_options(timeout=8000)
    values = credentials()
    with sync_playwright() as engine:
        browser = engine.chromium.launch()
        try:
            run(browser, values)
        except Exception as failure:
            # Do not let a navigation/click traceback expose an issued share URL or password.
            message = re.sub(r"(/[a-z]+/share/|#/share/)[^\s]+", "/share/[redacted]", str(failure))
            message = re.sub(r'(?i)fill\([^\n]*', 'fill([redacted])', message)
            for value in values.values():
                message = message.replace(value, "[redacted]")
            raise SystemExit(f"{type(failure).__name__}: {message}") from None
        finally:
            browser.close()