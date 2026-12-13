"""Browser-level visual regressions for server-loaded portfolios and forms."""
import json
from pathlib import Path

import fitz
from playwright.sync_api import expect

ROOT = Path(__file__).resolve().parents[2]
REFERENCE = Path(__file__).resolve().parent / "references"
OWNER_SIZES = [
    (1919, 910), (1920, 1080), (1440, 1200), (1280, 720), (1024, 1366),
    (768, 1024), (430, 932), (390, 844), (360, 780), (320, 568),
]
FORM_SIZES = [(1440, 1315), (1920, 1600), (768, 1024), (390, 844), (320, 568)]
LANGUAGES = {"en": "Hotel management", "kk": "Қонақ үй бизнесі", "ru": "Гостиничный бизнес"}


def viewport(page, width=1440, height=900):
    page.set_viewport_size({"width": width, "height": height})


def locale(page, language):
    page.locator(f'[data-locale="{language}"]').click()
    expect(page.locator("html")).to_have_attribute("lang", language)


def visual_references(page, base, out):
    """Read-only demo fixture. Preserve the six approved images unchanged."""
    matches = {}
    for screen, route, ready in [
        ("profile", "profile", "#newItem"),
        ("guest", "preview", ".guestpair"),
    ]:
        page.goto(base + "#/" + route)
        expect(page.locator(ready)).to_be_visible()
        page.evaluate("document.fonts.ready")
        for width in (1920, 1440, 1280, 1080, 1024, 930, 860, 768, 746,
                      700, 600, 560, 480, 430, 390, 375, 360, 320):
            viewport(page, width, 900 if width >= 900 else 844)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (screen, width)
            if width not in (1440, 768, 390):
                continue
            filename = f"{screen}-{width}.png"
            reference = fitz.Pixmap(str(REFERENCE / filename))
            actual = fitz.Pixmap(page.screenshot(path=out / filename, full_page=True))
            matches[filename] = ((reference.width, reference.height) == (actual.width, actual.height)
                                 and reference.samples == actual.samples)
    (out / "references.json").write_text(json.dumps(matches, indent=2), encoding="utf-8")
    assert all(matches.values()), matches
    viewport(page)


def measure(page, lang, section, out, results, *, form=False):
    page.evaluate("document.fonts.ready")
    for width, height in FORM_SIZES if form else OWNER_SIZES:
        viewport(page, width, height)
        row = page.evaluate("""() => {
            const footer = document.querySelector('#profile>footer');
            const rect = footer.getBoundingClientRect();
            const panel = document.querySelector('.mf.stage');
            return {
                bottomGap: document.documentElement.scrollHeight - (rect.bottom + scrollY),
                overlap: footer.previousElementSibling.getBoundingClientRect().bottom - rect.top,
                overflow: document.documentElement.scrollWidth - innerWidth,
                fixed: getComputedStyle(footer).position === 'fixed',
                backgroundGap: panel ? rect.top - panel.getBoundingClientRect().bottom : null
            };
        }""")
        row.update(lang=lang, section=section, width=width, height=height)
        results.append(row)
        if form:
            assert row["backgroundGap"] is not None and abs(row["backgroundGap"]) <= 1, row
        assert abs(row["bottomGap"]) <= 1 and row["overlap"] <= 1, row
        assert not row["overflow"] and not row["fixed"], row
        if (lang, section, width) in {("ru", "preview", 1919), ("en", "profile", 1919),
                                     ("ru", "project", 1440), ("kk", "profile", 390)}:
            page.screenshot(path=out / f"{lang}-{section}-{width}.png", full_page=True)
    viewport(page)


def footer_regressions(owner, guest, reference, base, url, group, out):
    """Check empty profiles, the standalone guest link and each form on the real API."""
    results = []
    for lang, program in LANGUAGES.items():
        owner.goto(base + "#/profile")
        expect(owner.locator("#newItem")).to_be_visible()
        locale(owner, lang)
        expect(owner.locator(".land .by")).to_contain_text(program)
        expect(owner.locator(".land .by")).to_contain_text(group)
        expect(owner.locator("[data-entry]")).to_have_count(0)
        measure(owner, lang, "profile", out, results)
        owner.locator(".tools2 .btn:not(.square)").click()
        expect(owner.locator(".review")).to_be_visible()
        expect(owner.locator(".land .by")).to_contain_text(program)
        expect(owner.locator(".land .by")).not_to_contain_text(group)
        measure(owner, lang, "preview", out, results)
        guest.goto(base + "#/login")
        expect(guest.locator("#loginForm")).to_be_visible()
        locale(guest, lang)
        guest.goto(url)
        expect(guest.locator(".land .by")).to_contain_text(program)
        expect(guest.locator(".land .by")).not_to_contain_text(group)
        expect(guest.locator(".review, #newItem, [data-entry]")).to_have_count(0)
        measure(guest, lang, "share", out, results)
        owner.locator(".review .btn").click()
        owner.locator("#newItem").click()
        for kind in ("project", "certificate", "achievement"):
            owner.locator(f'[data-type="{kind}"]').click()
            expect(owner.locator("#mf-title")).to_be_visible()
            measure(owner, lang, kind, out, results, form=True)
        reference.goto(base + "#/profile")
        expect(reference.locator("#newItem")).to_be_visible()
        locale(reference, lang)
        reference.goto(base + "#/edit/kitap")
        expect(reference.locator("#mf-title")).to_be_visible()
        measure(reference, lang, "edit", out, results, form=True)
    owner.goto(base + "#/profile")
    expect(owner.locator("#newItem")).to_be_visible()
    (out / "footer.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    assert len(results) == 150
    print("150 footer measurements on three languages, including standalone guest URLs")