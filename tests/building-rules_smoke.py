"""Focused, local-only checks for building rules and private warning records.

The browser uses intercepted repository assets and synthetic records. This tests
the demo UI, not production authorization or a legally effective notification.
"""

import argparse
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright, expect

import smoke as base


KEY = "yonetir-building-rules-v1"
TITLE = "QA Ortak alan kullanım metni"
BODY = "QA sentetik belge metni: ortak alan kullanımındaki bildirimler yönetimce incelenir."
EDITED_TITLE = "QA Yeni sürüm ortak alan metni"
EDITED_BODY = "QA yalnız taslakta duran ve henüz yayınlanmayan yeni içerik."
SUMMARY = "QA B-08 için incelenecek ortak alan bildirimi."
OTHER_SUMMARY = "QA A-03 için kişiye özel başka dosyanın özeti."
PRIVATE_EVIDENCE = "QA-PRIVATE-EVIDENCE-ONLY-MANAGEMENT"
PRIVATE_REVIEW = "QA-PRIVATE-REVIEW-ONLY-MANAGEMENT"
PRIVATE_APPROVAL = "QA-PRIVATE-SHARE-APPROVAL"
WARNING = "QA uyarı taslağı: bildirilen konu hakkında açıklamanızı yönetime iletebilirsiniz."
REPLY = "QA B-08 açıklaması: bildirime ilişkin inceleme talep ediyorum."
RESOLUTION = "QA ilgili açıklama incelendi; uygulamadaki bildirim kaydı kapatıldı."


async def raw(page):
    return await page.evaluate("key => localStorage.getItem(key)", KEY)


async def other_stores(page):
    return await page.evaluate("""key => Object.fromEntries(
        Object.keys(localStorage).filter(k => k !== key).sort().map(k => [k, localStorage.getItem(k)])
    )""", KEY)


async def submit(page, kind, values):
    form_id = f"form-br-{kind}"
    form = page.locator(f"#{form_id}")
    await expect(form).to_be_visible()
    for name, value in values.items():
        field = form.locator(f'[name="{name}"]')
        if isinstance(value, bool):
            await field.set_checked(value)
        elif await field.evaluate("el => el.tagName") == "SELECT":
            await field.select_option(value)
        else:
            await field.fill(value)
    await page.locator(f'button[type="submit"][form="{form_id}"]').click()
    await expect(form).to_have_count(0)


async def switch(page, role):
    await page.set_viewport_size({"width": 1440, "height": 1000})
    await base.leave(page, "changeSession")
    await base.enter(page, role)
    await base.go(page, "rules")
    await expect(page.locator(".building-rules h1")).to_have_text("Apartman kuralları")


async def sizes(page, label, artifacts=None):
    for width in (320, 390, 1440):
        await page.set_viewport_size({"width": width, "height": 1000})
        await page.mouse.move(0, 0)
        result = await page.evaluate("""() => ({viewport: innerWidth,
            width: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth)})""")
        assert result["width"] <= result["viewport"] + 1, f"{label}: {result}"
        if width < 700:
            form_metrics = await page.locator(".br-modal .field input, .br-modal .field select, .br-modal .field textarea").evaluate_all("""els => els.map(el => ({
                font: parseFloat(getComputedStyle(el).fontSize),
                height: el.getBoundingClientRect().height
            }))""")
            assert all(m["font"] >= 16 and m["height"] >= 44 for m in form_metrics), form_metrics
        button_metrics = await page.locator(".building-rules .btn, .br-tabs button, .br-modal .btn, .br-modal .close-icon").evaluate_all("""els => els
            .filter(el => el.getBoundingClientRect().width > 0)
            .map(el => ({text: el.textContent, height: el.getBoundingClientRect().height}))""")
        assert all(m["height"] >= 44 for m in button_metrics), button_metrics
        if artifacts:
            artifacts.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=artifacts / f"{label}-{width}.png", animations="disabled")
    await page.set_viewport_size({"width": 1440, "height": 1000})


async def select_case(page, case_id):
    await page.locator('[data-action="brTabCases"]').click()
    await page.locator(f'[data-action="brCaseSelect"][data-id="{case_id}"]').click()
    await expect(page.locator(".br-detail-grid")).to_be_visible()


async def private_absent(page, include_draft=False):
    html = await page.locator(".building-rules").inner_html()
    values = [PRIVATE_EVIDENCE, PRIVATE_REVIEW, PRIVATE_APPROVAL, OTHER_SUMMARY]
    if include_draft:
        values.append(WARNING)
    for value in values:
        assert value not in html, f"Resident markup exposed private value: {value}"
    await expect(page.locator(".br-internal")).to_have_count(0)


async def main(args):
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True, executable_path=args.chromium_executable, args=["--no-sandbox"])
        context = await browser.new_context(viewport={"width": 1440, "height": 1000}, locale="tr-TR", timezone_id="Europe/Istanbul", reduced_motion="reduce")
        await context.route("**/*", base.serve_preview)
        page = await context.new_page()
        page.set_default_timeout(5000)
        errors = []
        context.on("weberror", lambda error: errors.append(str(error.error)))
        await page.goto(base.ORIGIN)
        await base.enter(page, "admin")
        await base.go(page, "rules")
        await expect(page.locator(".br-empty")).to_contain_text("İlk kuralı dayanağıyla hazırlayın")
        assert await raw(page) is None, "Opening rules must not seed fictional building rules"
        baseline = await other_stores(page)
        await sizes(page, "rules-empty", args.artifacts)

        await page.locator('[data-action="brRuleNew"]').first.click()
        await sizes(page, "rule-form", args.artifacts)
        await submit(page, "rule", {"title": TITLE, "category": "common_area", "body": BODY,
            "basisType": "management_plan", "basisReference": "QA sentetik yönetim planı, madde 4", "basisDate": "2026-01-12"})
        await expect(page.locator(".br-rule")).to_contain_text("Taslak")
        await page.reload()
        await expect(page.locator(".br-rule h2")).to_have_text(TITLE)
        await switch(page, "resident")
        await expect(page.locator(".br-rule")).to_have_count(0)
        await expect(page.locator(".br-empty")).to_contain_text("Henüz paylaşılmış kural yok")
        await expect(page.locator('[data-action="brRuleNew"]')).to_have_count(0)

        await switch(page, "admin")
        await page.locator('[data-action="brRulePublish"]').click()
        await submit(page, "publish", {"reviewReference": "QA belge inceleme kaydı", "authorityReference": "QA yönetim yetki belgesi", "documentChecked": True})
        await expect(page.locator(".br-rule")).to_contain_text("Yayında")
        await sizes(page, "rule-published", args.artifacts)
        await page.locator('[data-action="brTabCases"]').click()
        await page.locator('[data-action="brIncidentNew"]').click()
        await submit(page, "incident", {"unit": "B-08", "summary": SUMMARY, "evidenceReference": PRIVATE_EVIDENCE})
        own_id = await page.evaluate("key => JSON.parse(localStorage.getItem(key)).incidents[0].id", KEY)
        await expect(page.locator(".br-detail-grid")).to_contain_text(SUMMARY)
        await page.locator('[data-action="brReview"]').click()
        await submit(page, "review", {"note": PRIVATE_REVIEW})
        await page.locator('[data-action="brWarning"]').click()
        await submit(page, "warning", {"text": WARNING})
        await sizes(page, "rule-incident-admin", args.artifacts)

        before_print = await raw(page)
        await page.locator('[data-action="brPreviewWarning"]').click()
        await expect(page.frame_locator("#br-warning-preview").locator("body")).to_contain_text("GÖNDERİLMEMİŞ UYARI TASLAĞI")
        await expect(page.frame_locator("#br-warning-preview").locator("article")).to_have_text(WARNING)
        await page.locator("#br-warning-preview").evaluate("iframe => { iframe.contentWindow.print = () => { iframe.dataset.qaPrinted = 'yes'; }; }")
        await page.locator('[data-action="brPrintWarning"]').click()
        await expect(page.locator("#br-warning-preview")).to_have_attribute("data-qa-printed", "yes")
        assert await raw(page) == before_print, "Printing may not create sent/served/penalty state"
        await page.keyboard.press("Escape")

        await page.locator('[data-action="brCaseBack"]').click()
        await page.locator('[data-action="brIncidentNew"]').click()
        await submit(page, "incident", {"unit": "A-03", "summary": OTHER_SUMMARY, "evidenceReference": "QA foreign-unit private reference"})
        await switch(page, "resident")
        await expect(page.locator(".br-rule h2")).to_have_text(TITLE)
        await page.locator('[data-action="brTabCases"]').click()
        await expect(page.locator(".br-case-row")).to_have_count(1)
        await page.locator(f'[data-action="brCaseSelect"][data-id="{own_id}"]').click()
        await private_absent(page, include_draft=True)
        await expect(page.locator(".br-detail-grid")).to_contain_text(SUMMARY)
        await expect(page.locator('[data-action="brPreviewWarning"]')).to_have_count(0)
        await page.locator('[data-action="brReply"]').first.click()
        await submit(page, "reply", {"text": REPLY, "evidenceReference": "QA kendi açıklamamın belge referansı"})
        await expect(page.locator(".br-detail-grid")).to_contain_text(REPLY)
        await sizes(page, "rule-incident-resident", args.artifacts)

        await switch(page, "admin")
        await select_case(page, own_id)
        await expect(page.locator(".br-detail-grid")).to_contain_text(REPLY)
        await page.locator('[data-action="brShare"]').click()
        await submit(page, "share", {"reviewReference": PRIVATE_APPROVAL, "confirmed": True})
        await expect(page.locator(".br-detail-head")).to_contain_text("Uygulamada paylaşıldı")
        await switch(page, "resident")
        await select_case(page, own_id)
        await expect(page.locator(".br-detail-grid")).to_contain_text(WARNING)
        await private_absent(page)
        await page.reload()
        await expect(page.locator(".building-rules")).to_be_visible()
        await select_case(page, own_id)
        await expect(page.locator(".br-detail-grid")).to_contain_text(REPLY)
        await private_absent(page)

        await switch(page, "admin")
        await page.locator('[data-action="brRuleEdit"]').click()
        await submit(page, "rule", {"title": EDITED_TITLE, "body": EDITED_BODY})
        await expect(page.locator(".br-rule h2")).to_have_text(EDITED_TITLE)
        await expect(page.locator(".br-rule")).to_contain_text("Yeni taslak var")
        await switch(page, "resident")
        await expect(page.locator(".br-rule h2")).to_have_text(TITLE)
        assert EDITED_BODY not in await page.locator(".building-rules").inner_html()

        await switch(page, "admin")
        await select_case(page, own_id)
        await page.locator('[data-action="brClose"]').click()
        await submit(page, "close", {"resolution": RESOLUTION})
        await switch(page, "resident")
        await select_case(page, own_id)
        await expect(page.locator(".br-detail-head")).to_contain_text("Kapatıldı")
        await expect(page.locator(".br-detail-grid")).to_contain_text(RESOLUTION)
        await expect(page.locator('[data-action="brReply"]')).to_have_count(0)
        await private_absent(page)
        await switch(page, "field")
        await expect(page.locator(".br-rule h2")).to_have_text(TITLE)
        await expect(page.locator('[data-action="brTabCases"]')).to_have_count(0)
        await expect(page.locator('[data-action="brRuleEdit"]')).to_have_count(0)
        assert await other_stores(page) == baseline, "Rule workflows changed an unrelated source store / building draft"
        assert not errors, f"JavaScript errors: {errors}"
        await browser.close()
    print("PASS: empty rules; draft/save/reload; source-backed publication; old published version retained; private incident/evidence/review/draft; own-unit reply; explicit in-app warning share; print without mutation; closure; field read-only; source stores unchanged; 320/390/1440 layouts, 16px mobile fields and 44px actions.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path)
    parser.add_argument("--artifacts", type=Path)
    asyncio.run(main(parser.parse_args()))
