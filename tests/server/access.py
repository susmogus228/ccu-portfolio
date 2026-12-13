"""QA-only browser regression for account activation, deletion, and sign-in revocation."""
import json
import secrets
from uuid import UUID

from playwright.sync_api import expect, sync_playwright

from browser import BASE, ROOT, credentials
from layouts import locale, viewport

OUT = ROOT / "work/access"
SIZES = [
    (320, 568), (360, 780), (365, 812), (366, 812), (375, 667), (390, 844), (430, 932), (480, 854),
    (560, 768), (561, 768), (680, 960), (745, 1024), (746, 1024), (768, 1024),
    (779, 1024), (780, 1024), (844, 390), (900, 700), (960, 720), (1024, 768), (1040, 780), (1041, 780), (1080, 810), (1280, 720),
    (1366, 768), (1440, 900), (1919, 910), (1920, 1080), (2560, 1440),
]


def create_test_account(admin):
    """Provision one synthetic student. A pre-existing record must never be selected."""
    api = admin.request
    session = api.get(BASE + "api/session").json()
    sign_in = api.post(BASE + "api/login", headers={"X-CSRFToken": session["csrf"]},
                       data={"login": "admin", "password": credentials()["ADMIN_PASSWORD"]})
    assert sign_in.ok and sign_in.json()["role"] == "admin", "Admin fixture setup failed"
    before = api.get(BASE + "api/state").json()
    login = "qa_access_" + secrets.token_hex(7)
    if any(user["login"] == login for user in before["students"]):
        raise RuntimeError("Fixture login already exists")
    payload = {"login": login, "name": "Тестовый Студент", "groupId": before["groups"][0]["id"],
               "directoryRevision": before["directoryRevision"]}
    created = api.post(BASE + "api/students", headers={"X-CSRFToken": sign_in.json()["csrf"]},
                       data=payload)
    assert created.ok, "Student fixture setup failed"
    record = created.json()
    student = record["student"]
    key = str(UUID(student["id"]))
    if (not record["code"] or student["login"] != login or key != student["id"]
            or any(user["id"] == key for user in before["students"])):
        raise RuntimeError("Refuse to test deletion on an unverified account")
    return key, login, record["code"]


def check_city_motion(page):
    """Check the actual cloud transform and a continuous loop, without a pause control."""
    expect(page.locator(".gate-motion")).to_have_count(0)
    cloud = page.locator(".gate-sky .mist").first
    assert cloud.evaluate("""node => new Promise(resolve => {
        const style = getComputedStyle(node);
        if (style.animationIterationCount !== 'infinite' || style.animationPlayState !== 'running') {
            return resolve(false);
        }
        const start = style.transform;
        const deadline = performance.now() + 4000;
        function nextFrame() {
            if (style.transform !== start) return resolve(true);
            if (performance.now() >= deadline) return resolve(false);
            requestAnimationFrame(nextFrame);
        }
        requestAnimationFrame(nextFrame);
    })"""), "City panorama did not advance"


def login_layouts(page):
    page.goto(BASE + "#/login")
    expect(page.locator("#loginForm")).to_be_visible()
    page.emulate_media(reduced_motion="no-preference")
    measurements = []
    for lang in ("ru", "kk", "en"):
        viewport(page)
        locale(page, lang)
        for mode in ("login", "activate"):
            toggle = page.locator(f"#{mode}Mode")
            toggle.click()
            expect(toggle).to_have_attribute("aria-pressed", "true")
            expect(page.locator("#loginForm [type=submit]")).to_be_visible()
            expect(page.locator("#activationPassword, #revealNew, .gate-motion")).to_have_count(0)
            expect(page.locator("#loginForm input")).to_have_count(2)
            expect(page.locator("#pass")).to_have_attribute("name", "code" if mode == "activate" else "password")
            if mode == "activate":
                expect(page.locator("#pass")).to_have_attribute("autocomplete", "one-time-code")
            page.evaluate("document.fonts.ready")
            for w, h in SIZES:
                viewport(page, w, h)
                box = page.evaluate("""() => {
                    const root = document.documentElement;
                    const controls = [...document.querySelectorAll(
                        '#loginForm, #loginForm input, #loginForm label, #loginForm button, ' +
                        '#loginMode, #activateMode, #gateInfo, .gate-story h1, header .brand, footer .wrap'
                    )].filter(e => e.getClientRects().length);
                    const clipped = controls.filter(e => {
                        const r = e.getBoundingClientRect();
                        return r.left < -1 || r.right > innerWidth + 1 ||
                            (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1);
                    }).map(e => e.id || e.tagName);
                    const footer = document.querySelector('#profile>footer');
                    return {
                        overflow: root.scrollWidth - innerWidth,
                        footerGap: footer ? root.scrollHeight - scrollY -
                            footer.getBoundingClientRect().bottom : null,
                        clipped
                    };
                }""")
                box.update(width=w, height=h, language=lang, mode=mode)
                measurements.append(box)
                if lang == "ru" and w in {1919, 390}:
                    check_city_motion(page)
                    # Only capture the empty forms, before any credentials are entered.
                    if page.locator("#loginForm input").evaluate_all("els => els.some(el => el.value)"):
                        raise RuntimeError("Refuse to capture a populated form")
                    page.evaluate("Promise.all([...document.images].filter(i => i.currentSrc).map(i => i.decode()))")
                    page.evaluate("scrollTo(0, 0)")
                    page.screenshot(path=OUT / f"{mode}-{w}.png", animations="allow")
                    if page.evaluate("document.documentElement.scrollHeight > innerHeight"):
                        page.screenshot(path=OUT / f"{mode}-{w}-full.png", full_page=True, animations="allow")
    (OUT / "layouts.json").write_text(json.dumps(measurements, indent=2), encoding="utf-8")
    defects = [row for row in measurements if row["overflow"] or row["clipped"]
               or (row["footerGap"] is not None and abs(row["footerGap"]) > 1)]
    assert not defects, defects[:3]
    viewport(page)
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator(".gate-motion")).to_have_count(0)
    expect(page.locator(".gate-sky .mist").first).to_have_css("transform", "none")
    sky = page.locator(".gate-sky")
    animations = sky.evaluate("""async node => {
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        return node.getAnimations({subtree:true}).map(a=>a.animationName)
    }""")
    assert not animations, animations[:5]
    locale(page, "ru")
    print(f"Sign-in and first access: {len(measurements)} RU/KK/EN viewport checks")


def sign_in(page, login, password, status):
    page.locator("#loginMode").click()
    page.locator("#user").fill(login)
    page.locator("#pass").fill(password)
    with page.expect_response(BASE + "api/login") as response:
        page.locator("#loginForm [type=submit]").click()
    assert response.value.status == status, ("sign-in", response.value.status, status)


def activate(page, login, code):
    page.locator("#activateMode").click()
    page.locator("#user").fill(login)
    page.locator("#pass").fill(code)
    expect(page.locator("#loginForm [name=password], #activationPassword")).to_have_count(0)
    with page.expect_response(BASE + "api/activate") as response:
        page.locator("#loginForm [type=submit]").click()
    assert response.value.ok, ("activation", response.value.status)
    assert set(response.value.request.post_data_json) == {"login", "code"}
    assert response.value.json()["needsPassword"] is True
    expect(page.locator("#newItem")).to_be_visible()
    expect(page.locator(".land .name")).to_contain_text("Тестовый Студент")
    expect(page.locator("#passwordForm")).to_be_hidden()
    expect(page.locator("#setPassword")).to_be_visible()
    page.reload()
    expect(page.locator("#passwordNotice")).to_be_visible()
    expect(page.locator("#newItem")).to_be_visible()
    page.locator(".who").click()
    page.locator("[data-account=exit]").click()
    expect(page.locator("#proceed")).to_be_visible()
    page.locator(".popActions [data-close]").click()
    expect(page.locator("#proceed")).to_be_hidden()
    expect(page.locator("#setPassword")).to_be_visible()
    print("Code-only profile access survived reload and a cancelled sign-out")


def set_first_password(page, login, password):
    for w, h in [(390, 844), (1919, 910)]:
        viewport(page, w, h)
        expect(page.locator("#setPassword")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.screenshot(path=OUT / f"first-profile-{w}.png", animations="disabled")
    page.locator("#setPassword").click()
    expect(page.locator("#currentPassword")).to_have_count(0)
    expect(page.locator("#newPassword")).to_be_focused()
    page.screenshot(path=OUT / "set-password.png", animations="disabled")
    page.locator("#newPassword").fill(password)
    page.locator("#repeatPassword").fill(password)
    with page.expect_response(BASE + "api/password") as response:
        page.locator("#passwordForm [type=submit]").click()
    assert response.value.ok, ("first password", response.value.status)
    assert set(response.value.request.post_data_json) == {"password"}
    assert response.value.json()["needsPassword"] is False
    expect(page.locator("#passwordForm")).to_be_hidden()
    expect(page.locator("#passwordNotice")).to_have_count(0)
    page.locator(".who").click()
    page.locator("[data-account=exit]").click()
    expect(page.locator("#loginForm")).to_be_visible()
    sign_in(page, login, password, 200)
    expect(page.locator("#newItem")).to_be_visible()
    print("First access in Chromium and a fresh login with the new password passed")


def change_password(page, login, current):
    page.locator(".who").click()
    page.locator("[data-account=help]").click()
    page.locator("#helpPassword").click()
    expect(page.locator("#currentPassword")).to_be_focused()
    page.keyboard.press("Escape")
    page.locator(".who").click()
    page.locator("[data-account=password]").click()
    expect(page.locator("#currentPassword")).to_be_visible()
    page.screenshot(path=OUT / "password.png",animations="disabled")
    updated = "New!" + secrets.token_hex(12)
    for attempt, accepted in ((secrets.token_hex(18), False), (current, True)):
        page.locator("#currentPassword").fill(attempt)
        page.locator("#newPassword").fill(updated)
        page.locator("#repeatPassword").fill(updated)
        with page.expect_response(BASE + "api/password") as request:
            page.locator("#passwordForm [type=submit]").click()
        assert set(request.value.request.post_data_json) == {"current", "password"}
        if not accepted:
            assert request.value.status in (400, 403), ("incorrect current password", request.value.status)
            expect(page.locator("#passwordError")).to_be_visible()
        else:
            assert request.value.ok, ("password change", request.value.status)
            expect(page.locator("#passwordForm")).to_be_hidden()
    page.locator(".who").click()
    page.locator("[data-account=exit]").click()
    expect(page.locator("#loginForm")).to_be_visible()
    sign_in(page, login, current, 401)
    expect(page.locator("#loginError")).to_be_visible()
    sign_in(page, login, updated, 200)
    expect(page.locator("#newItem")).to_be_visible()
    print("Self-service password change, incorrect current password, old and new logins passed")
    return updated


def delete_account(admin, key, login):
    admin.goto(BASE + "#/admin/students")
    admin.locator("#dir-search").fill(login)
    row = admin.locator(f'[data-student="{key}"]')
    expect(row).to_contain_text(login)
    row.click()
    expect(admin.locator("#dir-login")).to_have_value(login)
    admin.locator("#dir-delete").click()
    confirm = admin.locator("#dir-delete-confirm")
    expect(confirm).to_be_disabled()
    expect(admin.locator("#dir-delete-form")).to_contain_text(login)
    admin.locator("#dir-delete-cancel").click()
    expect(admin.locator("#dir-delete")).to_be_focused()
    expect(admin.locator("#dir-login")).to_have_value(login)
    admin.locator("#dir-delete").click()
    field = admin.locator("#dir-delete-login")
    expect(field).to_have_value("")
    # Only the synthetic test login appears in the confirmation screen.
    for width, height in [(1919, 910), (390, 844)]:
        viewport(admin, width, height)
        dialog = admin.locator(".cc-admin dialog[open]")
        expect(dialog).to_be_visible()
        assert dialog.evaluate("d => d.scrollWidth <= d.clientWidth + 1")
        dialog.screenshot(path=OUT / f"delete-{width}.png", animations="disabled")
    for wrong in (login.upper(), login + " ", login[:-1]):
        field.fill(wrong)
        field.blur()  # A partial prefix reports a mismatch only after leaving the field.
        expect(confirm).to_be_disabled()
        expect(admin.locator("#dir-delete-mismatch")).to_be_visible()
    remaining = admin.request.get(BASE + "api/state").json()["students"]
    if not any(u["id"] == key and u["login"] == login for u in remaining):
        raise RuntimeError("Cancellation or invalid confirmation changed the test account")
    field.fill(login)
    expect(confirm).to_be_enabled()
    with admin.expect_response(BASE + "api/delete") as response:
        confirm.click()
    assert response.value.ok, ("deletion", response.value.status)
    expect(admin.locator("#dir-delete-form")).to_be_hidden()
    expect(admin.locator("#toast")).to_contain_text("Аккаунт студента удалён")
    admin.locator("#dir-search").fill(login)
    expect(admin.locator("#dir-empty-add")).to_be_visible()
    expect(row).to_have_count(0)
    assert all(u["id"] != key for u in admin.request.get(BASE + "api/state").json()["students"])
    print("Deletion cancelled, incorrect confirmations blocked, correct confirmation accepted")


def check_revocation(student, login, password):
    student.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(student.locator("#loginForm")).to_be_visible()
    student.reload()
    expect(student.locator("#loginForm")).to_be_visible()
    expect(student.locator(".land, #newItem")).to_have_count(0)
    assert student.request.get(BASE + "api/session").json()["role"] is None
    sign_in(student, login, password, 401)
    expect(student.locator("#loginError")).to_be_visible()
    expect(student.locator("#newItem")).to_have_count(0)
    print("Deleted account lost its session and cannot sign back in")


def run(browser):
    admin, student = [browser.new_page(reduced_motion="reduce") for _ in range(2)]
    errors = []
    for page in (admin, student):
        page.on("pageerror", lambda _: errors.append("JavaScript error"))
        page.set_default_timeout(8000)
    login_layouts(student)
    key, login, code = create_test_account(admin)
    password = "Qa!" + secrets.token_hex(12)
    # Issued codes must not act as passwords on the normal sign-in form.
    sign_in(student, login, code, 401)
    expect(student.locator("#loginError")).to_be_visible()
    expect(student.locator("#newItem")).to_have_count(0)
    print("Temporary code rejected by regular login")
    activate(student, login, code)
    set_first_password(student, login, password)
    password = change_password(student, login, password)
    delete_account(admin, key, login)
    check_revocation(student, login, password)
    assert not errors, errors


if __name__ == "__main__":
    if BASE not in {"http://127.0.0.1:4174/", "http://localhost:4174/"}:
        raise SystemExit("Only the QA server on local port 4174 is supported.")
    OUT.mkdir(parents=True, exist_ok=True)
    expect.set_options(timeout=8000)
    with sync_playwright() as engine:
        browser = engine.chromium.launch()
        try:
            run(browser)
        except Exception as failure:
            # Avoid emitting Playwright call logs for any populated password fields.
            import traceback
            where = traceback.extract_tb(failure.__traceback__)
            step = next(frame for frame in reversed(where) if frame.filename.endswith("access.py"))
            summary = type(failure).__name__
            if step.name in ("login_layouts", "delete_account"):
                summary += " " + str(failure).split("Call log:")[0][:500]
            raise SystemExit(f"Access test failed in {step.name} at line {step.lineno}: {summary}") from None
        finally:
            browser.close()