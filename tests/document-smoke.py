"""Local browser checks for guided paperwork, manual evidence and safe storage.

Only synthetic records are used. All requests are intercepted by smoke.py's
local asset handler; no AI, upload, notice, message or legal filing is sent.
These checks exercise the demo UI, not production server authorization.
"""

import argparse
import asyncio
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

import smoke as base


KEY = "yonetir-document-workflows-v1"
PLAN_KEY = "yonetir-demo-plan-v1"
TITLE = "QA Sentetik toplantı paketi"
PREPARATION = {
    "title": TITLE,
    "buildingName": "QA Örnek Apartmanı",
    "buildingAddress": "Sentetik Test Sokak No: 1, İstanbul",
    "proposerName": "QA Örnek Yönetici",
    "managementPlanReference": "QA-PLAN-01 / toplantı maddesi",
    "planReviewed": True,
    "meetingKind": "ordinary",
    "firstMeetingOn": "2026-11-20",
    "firstMeetingTime": "19:00",
    "venue": "Sentetik toplantı odası",
    "secondMeetingOn": "2026-11-28",
    "secondMeetingTime": "19:00",
    "secondVenue": "Sentetik toplantı odası",
    "noticeOn": "2026-11-01",
    "agenda": "Açılış ve yoklama\nBakım önerisinin görüşülmesi",
    "decisionText": "Bakım önerisinin toplantıda görüşülmesi önerilmektedir.",
    "signers": "QA Örnek Malik | Kat maliki / bölüm 1",
}
ACTUAL_TEXT = "Sentetik toplantıda bakım tekliflerinin ayrıca toplanmasına karar verildi."


async def raw(page):
    return await page.evaluate("key => localStorage.getItem(key)", KEY)


async def record(page, document_id):
    return next(item for item in json.loads(await raw(page))["documents"] if item["id"] == document_id)


async def fill(page, form_id, values):
    form = page.locator(f"#{form_id}")
    for name, value in values.items():
        field = form.locator(f'[name="{name}"]')
        if isinstance(value, bool):
            await field.set_checked(value)
        elif await field.evaluate("el => el.tagName") == "SELECT":
            await field.select_option(value)
        else:
            await field.fill(value)
    return form


async def submit(page, form_id, values):
    form = await fill(page, form_id, values)
    await form.locator('[type="submit"]').click()


async def widths(page, label):
    for width in (320, 390, 1440):
        await page.set_viewport_size({"width": width, "height": 900})
        measured = await page.evaluate("""() => ({
            viewport: innerWidth,
            document: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
            overflowing: [...document.querySelectorAll('.doc-workspace *')]
                .filter(el => el.getBoundingClientRect().right > innerWidth + 1)
                .slice(0, 5).map(el => el.className || el.tagName)
        })""")
        assert measured["document"] <= measured["viewport"] + 1, f"{label} at {width}px: {measured}"


async def mobile_menu_preserves_form(page, form_id, values):
    before = await raw(page)
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.wait_for_function("document.querySelector('.sidebar:not(.open)').getBoundingClientRect().right <= 0")
    await page.locator('.mobile-nav [data-action="navToggle"]').click()
    await expect(page.locator(".sidebar.open")).to_have_count(1)
    await page.locator('.overlay-nav.open[data-action="navClose"]').click(position={"x": 380, "y": 100})
    await expect(page.locator(".sidebar.open")).to_have_count(0)
    for name, value in values.items():
        field = page.locator(f'#{form_id} [name="{name}"]')
        if isinstance(value, bool):
            await expect(field).to_be_checked(checked=value)
        else:
            await expect(field).to_have_value(value)
    assert await raw(page) == before, "Mobile menu persisted an unsaved form"
    await page.set_viewport_size({"width": 1440, "height": 900})


async def locked_meeting_bridge(page):
    before = await raw(page)
    governance_before = await page.evaluate("localStorage.getItem('yonetir-governance-v1')")
    await base.go(page, "governance")
    await page.locator('.gov-tabs [data-action="govTab"][data-id="meetings"]').click()
    await page.locator('[data-action="docFromMeeting"]').first.click()
    await expect(page.locator(".doc-notice")).to_contain_text("güncel Pro / Premium kapsamındadır")
    await expect(page.locator("#toast")).to_contain_text("güncel Pro / Premium kapsamı")
    await expect(page.locator("#form-doc-editor")).to_have_count(0)
    await expect(page.locator('[data-action="docNew"]').first).to_be_disabled()
    assert await raw(page) == before, "Locked meeting bridge created a document"
    assert await page.evaluate("localStorage.getItem('yonetir-governance-v1')") == governance_before


async def preview(page):
    await page.locator('[data-action="docPreview"]').click()
    await page.wait_for_function("""() => {
        const frame = document.querySelector('#doc-preview-frame');
        return frame && frame.contentDocument.readyState === 'complete'
            && frame.contentDocument.styleSheets.length > 0;
    }""")
    return page.frame_locator("#doc-preview-frame").locator("body")


async def select_document(page, document_id):
    await page.locator(f'[data-action="docSelect"][data-id="{document_id}"]').click()


async def switch_role(page, role):
    await page.set_viewport_size({"width": 1440, "height": 900})
    await base.leave(page, "changeSession")
    await base.enter(page, role)


async def admin_workflow(page):
    await base.go(page, "paperwork")
    await widths(page, "Paperwork home")
    await page.locator('[data-action="docNew"][data-id="meeting_pack"]').click()
    await fill(page, "form-doc-editor", PREPARATION)
    await mobile_menu_preserves_form(page, "form-doc-editor", PREPARATION)
    await widths(page, "Filled preparation form")
    await submit(page, "form-doc-editor", {})
    await expect(page.locator(".doc-detail-head h2")).to_have_text(TITLE)
    document_id = json.loads(await raw(page))["documents"][0]["id"]
    initial = await record(page, document_id)
    assert initial["status"] == "draft" and not initial["fields"]["actualDecisionConfirmed"]
    assert all(initial[field] is None for field in ("review", "decisionConfirmation", "signedCopy", "bookReference"))

    body = await preview(page)
    await expect(body).to_contain_text("TASLAK DOSYA")
    await expect(body).to_contain_text(PREPARATION["buildingName"])
    await expect(body.locator(".document-watermark")).to_have_text("TASLAK")
    await widths(page, "A4 preview container")
    before_print = await page.evaluate("""() => [localStorage, sessionStorage].map(storage =>
        Object.fromEntries(Object.keys(storage).sort().map(key => [key, storage.getItem(key)])))""")
    await page.evaluate("""() => {
        window.__documentPrintCalls = 0;
        document.querySelector('#doc-preview-frame').contentWindow.print =
            () => { window.__documentPrintCalls += 1; };
    }""")
    await page.locator('[data-action="docPrint"]').click()
    assert await page.evaluate("window.__documentPrintCalls") == 1
    assert await page.evaluate("""() => [localStorage, sessionStorage].map(storage =>
        Object.fromEntries(Object.keys(storage).sort().map(key => [key, storage.getItem(key)])))""") == before_print
    await page.locator('[data-action="docBack"]').click()

    await page.locator('[data-action="docEdit"]').click()
    await page.locator("#form-doc-editor details summary").click()
    await submit(page, "form-doc-editor", {
        "actualMeetingOn": "2026-11-20", "actualMeetingRound": "first",
        "minutesReference": "QA-TUTANAK-01", "decisionNumber": "QA-2026-01",
        "decisionText": ACTUAL_TEXT, "eligibleVotes": "10", "presentVotes": "8",
        "yesVotes": "6", "noVotes": "1", "abstainVotes": "1",
    })
    assert not (await record(page, document_id))["fields"]["actualDecisionConfirmed"]
    await submit(page, "form-doc-review", {"acknowledgeDraft": True})
    assert not (await record(page, document_id))["fields"]["actualDecisionConfirmed"]
    await submit(page, "form-doc-confirm", {"acknowledgeActualDecision": True})
    assert (await record(page, document_id))["fields"]["actualDecisionConfirmed"]
    signed_values = {
        "reference": "QA-IMZALI-01", "signedOn": "2026-11-20", "acknowledgeEvidenceOnly": True,
    }
    await fill(page, "form-doc-signed", signed_values)
    await mobile_menu_preserves_form(page, "form-doc-signed", signed_values)
    await submit(page, "form-doc-signed", {})
    await submit(page, "form-doc-book", {
        "bookNumber": "QA-NOTER-DEFTER-01", "pageNumber": "12",
        "bookDecisionNumber": "QA-2026-01", "entryOn": "2026-11-21", "acknowledgeEvidenceOnly": True,
    })
    completed = await record(page, document_id)
    assert completed["status"] == "book_reference_recorded"
    await widths(page, "Completed evidence detail")
    await page.locator('[data-action="docEdit"]').click()
    await submit(page, "form-doc-editor", {"title": TITLE + " / yeni içerik", "decisionText": "QA yeniden incelenecek içerik."})
    revised = await record(page, document_id)
    assert revised["revision"] == completed["revision"] + 1 and revised["status"] == "draft"
    assert not revised["fields"]["actualDecisionConfirmed"]
    assert all(revised[field] is None for field in ("review", "decisionConfirmation", "signedCopy", "bookReference"))
    archive = revised["history"][-1]
    for field in ("fields", "review", "decisionConfirmation", "signedCopy", "bookReference"):
        assert archive[field] == completed[field], f"Archived {field} changed"
    stored_revision = await raw(page)
    await page.locator(".doc-history summary").click()
    await page.locator('[data-action="docHistory"]').last.click()
    old_copy = page.frame_locator("#doc-preview-frame").locator("body")
    await expect(old_copy).to_contain_text(ACTUAL_TEXT)
    await expect(old_copy).to_contain_text("KULLANICI BEYANINA DAYALI KARAR KAYDI")
    await expect(old_copy.locator(".document-watermark")).to_have_count(0)
    assert await raw(page) == stored_revision, "Old-copy preview mutated the current document"
    await page.locator('[data-action="docBack"]').click()
    print("PASS: admin preparation, draft preview, print without mutation, actual decision, signature/book references and preserved revision history; mobile menu retains preparation and signature fields.")
    return document_id


async def roles_and_plans(page, document_id):
    await switch_role(page, "advisor")
    await base.go(page, "paperwork")
    await page.locator('[data-action="docNew"][data-id="meeting_pack"]').click()
    await submit(page, "form-doc-editor", {**PREPARATION, "title": "QA Danışman hazırlığı"})
    await expect(page.locator('[data-action="docEdit"]')).to_be_visible()
    await expect(page.locator('form[id^="form-doc-"]')).to_have_count(0)
    for role in ("auditor", "lawyer"):
        await switch_role(page, role)
        await base.go(page, "paperwork")
        await expect(page.locator('[data-action="docNew"]').first).to_be_disabled()
        await select_document(page, document_id)
        await expect(page.locator('[data-action="docEdit"]')).to_have_count(0)
        await expect(page.locator('form[id^="form-doc-"]')).to_have_count(0)
        before = await raw(page)
        await preview(page)
        assert await raw(page) == before
    for role in ("resident", "field"):
        await switch_role(page, role)
        await expect(page.locator('[data-go="paperwork"]')).to_have_count(0)
        before = await raw(page)
        await page.evaluate("""() => {
            const button = document.createElement('button');
            button.dataset.go = 'paperwork'; document.body.append(button);
            button.click(); button.remove();
        }""")
        await expect(page.locator(".doc-workspace")).to_have_count(0)
        assert await raw(page) == before
    await switch_role(page, "admin")
    await base.go(page, "premium")
    await page.locator("#premium-plan").select_option("TEMEL")
    before = await raw(page)
    await locked_meeting_bridge(page)
    await expect(page.locator('[data-action="docNew"]').first).to_be_disabled()
    await select_document(page, document_id)
    await expect(page.locator('[data-action="docEdit"]')).to_have_count(0)
    await preview(page)
    assert await raw(page) == before
    old_plan = json.dumps({"planCode": "PLUS", "planVersion": "2026-12-10"})
    await page.evaluate("([key,value]) => sessionStorage.setItem(key,value)", [PLAN_KEY, old_plan])
    await page.reload()
    await expect(page.locator('[data-action="docNew"]').first).to_be_disabled()
    assert await page.evaluate("key => sessionStorage.getItem(key)", PLAN_KEY) == old_plan
    await locked_meeting_bridge(page)
    await base.go(page, "premium")
    await page.locator('[data-action="premiumUpgrade"]').click()
    await base.go(page, "paperwork")
    await expect(page.locator('[data-action="docNew"]').first).to_be_enabled()
    assert await raw(page) == before
    print("PASS: advisor preparation, auditor/lawyer read access, resident/field route exclusion, Temel history and explicit old-version upgrade; both locked meeting bridges show scope guidance without writing records.")


async def storage_failures(page, context, document_id):
    valid = await raw(page)
    for invalid in ("{broken-json", "{}"):
        await page.evaluate("([key,value]) => localStorage.setItem(key,value)", [KEY, invalid])
        await page.reload()
        await expect(page.locator(".doc-error")).to_contain_text("Önceki kayıtlar korundu")
        await expect(page.locator('[data-action="docNew"]')).to_have_count(0)
        assert await raw(page) == invalid
    await page.evaluate("([key,value]) => localStorage.setItem(key,value)", [KEY, valid])
    await page.reload()
    await page.locator('[data-action="docNew"][data-id="meeting_pack"]').click()
    await fill(page, "form-doc-editor", {"title": "QA Kota hatasında korunacak", "buildingName": "QA Kaybolmayan bina"})
    await page.evaluate("""key => {
        window.__documentOriginalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function(k,v) {
            if (this === localStorage && k === key) throw new DOMException('Synthetic quota error','QuotaExceededError');
            return window.__documentOriginalSetItem.call(this,k,v);
        };
    }""", KEY)
    try:
        await submit(page, "form-doc-editor", {})
        await expect(page.locator("#form-doc-editor [data-doc-error]")).to_contain_text("formdaki bilgiler korunuyor")
        await expect(page.locator('#form-doc-editor [name="title"]')).to_have_value("QA Kota hatasında korunacak")
        await expect(page.locator('#form-doc-editor [name="buildingName"]')).to_have_value("QA Kaybolmayan bina")
        assert await raw(page) == valid
    finally:
        await page.evaluate("Storage.prototype.setItem = window.__documentOriginalSetItem; delete window.__documentOriginalSetItem")
    await submit(page, "form-doc-editor", {})
    await expect(page.locator(".doc-detail-head h2")).to_have_text("QA Kota hatasında korunacak")

    await page.locator('[data-action="docHome"]').click()
    await select_document(page, document_id)
    await page.locator('[data-action="docEdit"]').click()
    await fill(page, "form-doc-editor", {"title": "QA Çakışmada korunacak", "decisionText": "QA yerel kaydedilmemiş içerik."})
    second = await context.new_page()
    second.set_default_timeout(5000)
    await second.goto(base.ORIGIN)
    await base.enter(second, "admin")
    await base.go(second, "paperwork")
    await second.locator('[data-action="docNew"][data-id="meeting_pack"]').click()
    await submit(second, "form-doc-editor", {"title": "QA İkinci sekmenin kaydı"})
    await expect(second.locator(".doc-detail-head h2")).to_have_text("QA İkinci sekmenin kaydı")
    concurrent = await raw(second)
    await submit(page, "form-doc-editor", {})
    await expect(page.locator("#form-doc-editor [data-doc-error]")).to_contain_text("Kayıtlar değişti")
    await expect(page.locator('#form-doc-editor [name="title"]')).to_have_value("QA Çakışmada korunacak")
    await expect(page.locator('#form-doc-editor [name="decisionText"]')).to_have_value("QA yerel kaydedilmemiş içerik.")
    assert await raw(page) == concurrent, "Stale form overwrote the second tab's successful record"
    await second.close()
    print("PASS: malformed/invalid storage preserved, quota failure retains inputs and retry works; a real second tab cannot be overwritten by a stale form.")


async def main(args):
    service_requests = []

    async def local_only(route):
        request = route.request
        url = urlsplit(request.url)
        if request.resource_type in ("xhr", "fetch") or request.method not in ("GET", "HEAD"):
            service_requests.append(f"{request.method} {request.url}")
        # The existing shell declares Google Fonts. Block these, like every
        # other external asset, without treating an aborted stylesheet as an API.
        if f"{url.scheme}://{url.netloc}" != base.ORIGIN:
            await route.abort()
            return
        await base.serve_preview(route)

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True, executable_path=str(args.chromium_executable))
        context = await browser.new_context(viewport={"width": 1440, "height": 900}, locale="tr-TR", timezone_id="Europe/Istanbul")
        await context.route("**/*", local_only)
        errors = []
        context.on("weberror", lambda error: errors.append(str(error.error)))
        page = await context.new_page()
        page.set_default_timeout(5000)
        await page.goto(base.ORIGIN)
        await base.enter(page, "admin")
        document_id = await admin_workflow(page)
        await roles_and_plans(page, document_id)
        await storage_failures(page, context, document_id)
        assert not errors, f"JavaScript errors: {errors}"
        assert not service_requests, f"Unexpected service requests: {service_requests}"
        await browser.close()
    print("PASS: 320/390/1440px home, filled editor, preview and evidence layouts; no JavaScript error or service request; all external assets blocked.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path, default=Path("/tmp/chromium"))
    asyncio.run(main(parser.parse_args()))
