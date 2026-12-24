"""Focused browser regressions for non-posting arrears calculations.

Uses only local synthetic demo data and intercepted assets. No payment,
notification, legal service or live site is contacted; printing is stubbed.
These checks exercise client behavior, not production authentication.
"""

import argparse
import asyncio
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

import smoke as base


KEY = "yonetir-arrears-v1"
PLAN_KEY = "yonetir-demo-plan-v1"
TITLE = "QA B-21 Aralık gecikme hesabı"
FORM_VALUES = {
    "title": TITLE,
    "unit": "B-21",
    "principal": "4750,00",
    "dueOn": "2026-11-30",
    "startOn": "2026-12-01",
    "asOf": "2026-12-24",
    "ledgerReference": "QA Kasım işletme projesi / B-21",
    "startReference": "QA Bildirim kaydı / 1 Aralık 2026",
    "authorityReference": "QA Karar defteri / 2026-11",
    "methodAcknowledged": True,
}


async def raw(page, key=KEY):
    return await page.evaluate("key => localStorage.getItem(key)", key)


async def record(page, record_id):
    data = json.loads(await raw(page))
    return next(item for item in data["calculations"] if item["id"] == record_id)


async def other_local_records(page):
    return await page.evaluate("""key => Object.fromEntries(
        Object.keys(localStorage).sort().filter(name => name !== key)
        .map(name => [name, localStorage.getItem(name)]))""", KEY)


async def all_storage(page):
    return await page.evaluate("""() => [localStorage, sessionStorage].map(storage =>
        Object.fromEntries(Object.keys(storage).sort().map(key => [key, storage.getItem(key)])))""")


async def fill(page, form_id, values):
    form = page.locator(f"#{form_id}")
    await expect(form).to_be_visible()
    for name, value in values.items():
        field = form.locator(f'[name="{name}"]')
        if isinstance(value, bool):
            await field.set_checked(value)
        else:
            await field.fill(value)


async def submit(page, form_id, values=None):
    await fill(page, form_id, values or {})
    await page.locator(f'button[type="submit"][form="{form_id}"]').click()


async def close_modal(page):
    await page.locator('.modal [aria-label="Kapat"]').click()
    await expect(page.locator(".modal-scrim")).to_have_count(0)


async def switch_role(page, role):
    await page.set_viewport_size({"width": 1440, "height": 1000})
    await base.leave(page, "changeSession")
    await base.enter(page, role)


async def select_record(page, record_id):
    await page.locator(f'[data-action="arrSelect"][data-id="{record_id}"]').click()
    await expect(page.locator(".arr-detail")).to_be_visible()


async def dispatch_control(page, attribute, value, record_id=None):
    # Exercise delegated route/action guards when no corresponding control is
    # rendered. This does not pretend local JavaScript is a security boundary.
    await page.evaluate("""({attribute, value, id}) => {
        const button = document.createElement('button');
        button.setAttribute(attribute, value);
        if (id) button.dataset.id = id;
        document.body.append(button); button.click(); button.remove();
    }""", {"attribute": attribute, "value": value, "id": record_id})


async def widths(page, label):
    for width in (320, 390, 1440):
        await page.set_viewport_size({"width": width, "height": 1000})
        await page.evaluate("window.scrollTo(0, 0)")
        sizes = await page.evaluate("""() => {
            const modal = document.querySelector('.arr-modal');
            const form = document.querySelector('.arr-form');
            const rect = modal && modal.getBoundingClientRect();
            return {
                viewport: innerWidth,
                document: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
                modal: rect ? {left:rect.left, right:rect.right} : null,
                form: form ? {width:form.clientWidth, scroll:form.scrollWidth} : null
            };
        }""")
        assert sizes["document"] <= width + 1, f"{label}: page overflow at {width}: {sizes}"
        if sizes["modal"]:
            assert sizes["modal"]["left"] >= -1 and sizes["modal"]["right"] <= width + 1, f"{label}: dialog clipped: {sizes}"
        if sizes["form"]:
            assert sizes["form"]["scroll"] <= sizes["form"]["width"] + 1, f"{label}: form fields clipped: {sizes}"
    await page.set_viewport_size({"width": 1440, "height": 1000})


async def create_from_dues(page):
    await base.go(page, "dues")
    row = page.locator(".data-table tbody tr").filter(has_text="B-21")
    await row.locator('[data-action="arrFromDues"]').click()
    await expect(page.locator('#form-arr-edit [name="principal"]')).to_have_value("4750,00")
    await expect(page.locator('#form-arr-edit [name="dueOn"]')).to_have_value("2026-11-30")
    await expect(page.locator('#form-arr-edit [name="startOn"]')).to_have_value("")
    await expect(page.locator('#form-arr-edit [name="startReference"]')).to_have_value("")
    await expect(page.locator('#form-arr-edit [name="methodAcknowledged"]')).not_to_be_checked()
    assert await raw(page) is None, "Opening the aidat bridge must not save a calculation"

    await submit(page, "form-arr-edit", {"asOf": "2026-12-24"})
    await expect(page.locator("[data-arr-error]")).to_contain_text("takvim günü")
    await expect(page.locator('#form-arr-edit [name="principal"]')).to_have_value("4750,00")
    assert await raw(page) is None
    await fill(page, "form-arr-edit", FORM_VALUES)
    await page.locator('[data-action="arrAddPayment"]').click()
    await expect(page.locator('#form-arr-edit [name="startReference"]')).to_have_value(FORM_VALUES["startReference"])
    await fill(page, "form-arr-edit", {
        "paymentDate0": "2026-12-10",
        "paymentAmount0": "1000,00",
        "paymentReference0": "QA-DEKONT-10 / Kasım B-21",
        "allocationAcknowledged": True,
    })
    await page.locator('[data-action="arrPreview"]').click()
    await expect(page.locator("[data-arr-preview]")).to_contain_text("₺158,75")
    await expect(page.locator("[data-arr-preview]")).to_contain_text("₺3.908,75")
    assert await raw(page) is None, "Preview saved a calculation"
    await fill(page, "form-arr-edit", {"title": TITLE + " güncel"})
    await expect(page.locator("[data-arr-preview]")).to_have_count(0)
    await fill(page, "form-arr-edit", {"title": TITLE})
    await page.locator('[data-action="arrPreview"]').click()
    await widths(page, "Filled calculation and preview")
    await expect(page.locator('#form-arr-edit [name="paymentAmount0"]')).to_have_value("1000,00")
    await submit(page, "form-arr-edit")
    await expect(page.locator(".arr-detail-head h2")).to_have_text(TITLE)
    await expect(page.locator(".arr-detail .arr-breakdown")).to_contain_text("₺158,75")
    await widths(page, "Saved calculation")
    saved = json.loads(await raw(page))
    assert saved["revision"] == 1 and len(saved["calculations"]) == 1
    item = saved["calculations"][0]
    calc = item["calculation"]
    assert item["status"] == "draft" and item["review"] is None
    assert item["version"] == 1 and item["history"] == []
    assert calc["compensationCents"] == 15875 and calc["candidateTotalCents"] == 390875
    assert calc["remainingPrincipalCents"] == 375000 and calc["allocatedPaymentCents"] == 100000
    assert [part["days"] for part in calc["segments"]] == [9, 14]
    assert [part["compensationCents"] for part in calc["segments"]] == [7125, 8750]
    assert calc["reviewReady"] and not calc["canExecute"] and not calc["ledgerMutation"]
    await expect(page.locator('[data-action="arrReview"]')).to_have_count(0)
    print("PASS: B-21 bridge requires an explicit start; unsaved previews and allocated partial payment produce 158.75 TL without posting to dues.")
    return item["id"]


async def print_without_mutation(page, record_id):
    await select_record(page, record_id)
    before = await all_storage(page)
    await page.locator('[data-action="arrPrint"]').click()
    frame = page.frame_locator("#arrears-print-preview")
    await expect(frame.locator("body")).to_contain_text("TASLAK · GÖNDERİLMEDİ")
    await expect(frame.locator("body")).to_contain_text("₺158,75")
    await expect(frame.locator("body")).to_contain_text("QA-DEKONT-10 / Kasım B-21")
    await expect(frame.locator("body")).to_contain_text("Resmî tebligat")
    await expect(frame.locator("body")).to_contain_text("/30 yasal zorunluluk olarak kabul edilmemiştir")
    await expect(page.locator("#arrears-print-preview")).to_have_attribute("sandbox", "allow-same-origin allow-modals")
    assert await all_storage(page) == before
    await widths(page, "Print preparation")
    await page.evaluate("""() => {
        window.__arrearsPrintCalls = 0;
        document.querySelector('#arrears-print-preview').contentWindow.print = () => { window.__arrearsPrintCalls++; };
    }""")
    await page.locator('[data-action="arrPrintNow"]').click()
    assert await page.evaluate("window.__arrearsPrintCalls") == 1
    assert await all_storage(page) == before, "Preview or print changed persisted workflow state"
    await close_modal(page)


async def unsaved_handoff(page, record_id):
    await select_record(page, record_id)
    before = await raw(page)
    source_records = await other_local_records(page)
    await page.locator('[data-action="arrHandoff"]').click()
    await expect(page.locator("#form-svc-newcase")).to_be_visible()
    await expect(page.locator('#form-svc-newcase [name="amount"]')).to_have_value("3750,00")
    await expect(page.locator('#form-svc-newcase [name="unit"]')).to_have_value("B-21")
    await expect(page.locator("[data-svc-source-summary]")).to_contain_text("₺158,75")
    await expect(page.locator("[data-svc-source-summary]")).to_contain_text("yalnız kalan anapara")
    assert await raw(page) == before and await other_local_records(page) == source_records
    await close_modal(page)
    assert await other_local_records(page) == source_records, "Closing unsaved handoff wrote an advisory record"
    await base.go(page, "arrears")
    print("PASS: advisory handoff remains unsaved and transfers only 3750 TL remaining principal; compensation stays separately labelled.")


async def review_and_revision(page, record_id):
    before = await record(page, record_id)
    await switch_role(page, "advisor")
    await base.go(page, "arrears")
    await select_record(page, record_id)
    await page.locator('[data-action="arrReview"]').click()
    await submit(page, "form-arr-review", {"note": "QA Başlangıç, belgeler ve anapara mahsup varsayımı incelendi.", "confirmAssumptions": True})
    await expect(page.locator(".arr-status.reviewed")).to_have_text("Hesap incelendi")
    reviewed = await record(page, record_id)
    assert reviewed["version"] == 2 and reviewed["status"] == "reviewed"
    assert reviewed["review"]["role"] == "advisor" and reviewed["review"]["version"] == 2
    assert reviewed["calculation"] == before["calculation"] and reviewed["history"][0]["input"] == before["input"]
    await print_without_mutation(page, record_id)
    await switch_role(page, "admin")
    await base.go(page, "arrears")
    await select_record(page, record_id)
    await page.locator('[data-action="arrEdit"]').click()
    await submit(page, "form-arr-edit", {"startReference": "QA Bildirim kaydı / ek belge referansı"})
    await expect(page.locator(".arr-status")).to_have_text("İnceleme bekliyor")
    revised = await record(page, record_id)
    assert revised["version"] == 3 and revised["review"] is None and revised["status"] == "draft"
    assert revised["history"][1]["review"] == reviewed["review"]
    assert revised["history"][1]["input"] == reviewed["input"]
    assert revised["calculation"]["compensationCents"] == 15875
    print("PASS: advisor review is recorded per version; any saved edit clears the current review while preserving earlier evidence and review history. Printing is read-only.")


async def roles_and_plan(page, record_id):
    for role in ("lawyer", "auditor"):
        await switch_role(page, role)
        await base.go(page, "arrears")
        await select_record(page, record_id)
        await expect(page.locator('[data-action="arrNew"], [data-action="arrEdit"], [data-action="arrHandoff"]')).to_have_count(0)
        await expect(page.locator('[data-action="arrReview"]')).to_have_count(1 if role == "lawyer" else 0)
        before = await raw(page)
        for action in ("arrNew", "arrEdit", "arrHandoff"):
            await dispatch_control(page, "data-action", action, record_id)
        await expect(page.locator(".modal")).to_have_count(0)
        assert await raw(page) == before

    for role in ("resident", "field"):
        await switch_role(page, role)
        await expect(page.locator('[data-go="arrears"]')).to_have_count(0)
        before = await raw(page)
        await dispatch_control(page, "data-go", "arrears")
        await dispatch_control(page, "data-action", "arrPrint", record_id)
        await expect(page.locator(".arr-workspace, .arr-modal")).to_have_count(0)
        assert TITLE not in await page.locator("main").inner_text()
        assert await raw(page) == before

    await switch_role(page, "admin")
    version = await page.evaluate("YonetirPlans.CURRENT_VERSION")
    await page.evaluate("({key,version}) => sessionStorage.setItem(key,JSON.stringify({planCode:'TEMEL',planVersion:version}))", {"key": PLAN_KEY, "version": version})
    await page.reload()
    await base.go(page, "arrears")
    await select_record(page, record_id)
    await expect(page.locator(".arr-notice").first).to_contain_text("Bu pakette mevcut hesap kayıtları okunabilir")
    await expect(page.locator('[data-action="arrNew"], [data-action="arrEdit"], [data-action="arrReview"], [data-action="arrHandoff"]')).to_have_count(0)
    before = await raw(page)
    for action in ("arrNew", "arrEdit", "arrReview", "arrHandoff"):
        await dispatch_control(page, "data-action", action, record_id)
    await expect(page.locator(".modal")).to_have_count(0)
    assert await raw(page) == before
    await print_without_mutation(page, record_id)

    await page.evaluate("key => sessionStorage.setItem(key,JSON.stringify({planCode:'PLUS',planVersion:'unknown-version'}))", PLAN_KEY)
    await page.reload()
    await expect(page.locator(".arr-error")).to_be_visible()
    assert await raw(page) == before, "Invalid package selection changed existing records"
    await page.evaluate("key => sessionStorage.removeItem(key)", PLAN_KEY)
    await page.reload()
    await base.go(page, "arrears")
    await select_record(page, record_id)
    print("PASS: lawyer/auditor write boundaries, resident/field route exclusion, Temel retained read/print access and invalid-package fail-closed behavior.")


async def storage_conflicts(page, context, record_id):
    before = await raw(page)
    await page.locator('[data-action="arrEdit"]').click()
    await fill(page, "form-arr-edit", {"title": "QA Kota hatasında korunacak hesap"})
    await page.evaluate("""key => {
        window.__arrearsOriginalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function(k,v) {
            if (this === localStorage && k === key) throw new DOMException('Synthetic quota failure','QuotaExceededError');
            return window.__arrearsOriginalSetItem.call(this,k,v);
        };
    }""", KEY)
    try:
        await submit(page, "form-arr-edit")
        await expect(page.locator("[data-arr-error]")).to_contain_text("formdaki bilgiler korunuyor")
        await expect(page.locator('#form-arr-edit [name="title"]')).to_have_value("QA Kota hatasında korunacak hesap")
        await expect(page.locator('#form-arr-edit [name="paymentAmount0"]')).to_have_value("1000,00")
        assert await raw(page) == before
    finally:
        await page.evaluate("Storage.prototype.setItem = window.__arrearsOriginalSetItem; delete window.__arrearsOriginalSetItem")
    await submit(page, "form-arr-edit")
    await expect(page.locator(".arr-detail-head h2")).to_have_text("QA Kota hatasında korunacak hesap")

    await page.locator('[data-action="arrEdit"]').click()
    await fill(page, "form-arr-edit", {"title": "QA Çakışmada korunacak hesap"})
    second = await context.new_page()
    second.set_default_timeout(7000)
    await second.goto(base.ORIGIN)
    await base.enter(second, "admin")
    await base.go(second, "arrears")
    await select_record(second, record_id)
    await second.locator('[data-action="arrEdit"]').click()
    await submit(second, "form-arr-edit", {"title": "QA İkinci sekmeden kaydedilen hesap"})
    await expect(second.locator(".arr-detail-head h2")).to_have_text("QA İkinci sekmeden kaydedilen hesap")
    concurrent = await raw(second)
    await submit(page, "form-arr-edit")
    await expect(page.locator("[data-arr-error]")).to_contain_text("başka bir sekmede değişti")
    await expect(page.locator('#form-arr-edit [name="title"]')).to_have_value("QA Çakışmada korunacak hesap")
    await expect(page.locator('#form-arr-edit [name="paymentAmount0"]')).to_have_value("1000,00")
    assert await raw(page) == concurrent, "Stale form overwrote the other tab"
    await close_modal(page)
    await expect(page.locator(".arr-detail-head h2")).to_have_text("QA İkinci sekmeden kaydedilen hesap")
    await second.close()

    await page.locator('[data-action="arrEdit"]').click()
    await fill(page, "form-arr-edit", {"title": "QA Aynı sekme çakışmasında korunacak"})
    changed = concurrent + " "
    await page.evaluate("([key,value]) => localStorage.setItem(key,value)", [KEY, changed])
    await submit(page, "form-arr-edit")
    await expect(page.locator("[data-arr-error]")).to_contain_text("başka bir sekmede değişti")
    await expect(page.locator('#form-arr-edit [name="title"]')).to_have_value("QA Aynı sekme çakışmasında korunacak")
    assert await raw(page) == changed, "Raw-byte mismatch without a storage event was overwritten"
    await close_modal(page)
    for invalid in ("{broken-json", "{}"):
        await page.evaluate("([key,value]) => localStorage.setItem(key,value)", [KEY, invalid])
        await page.reload()
        await expect(page.locator(".arr-error")).to_contain_text("Mevcut veri değiştirilmedi")
        await dispatch_control(page, "data-action", "arrNew")
        await expect(page.locator("#form-arr-edit")).to_have_count(0)
        assert await raw(page) == invalid
    await page.evaluate("([key,value]) => localStorage.setItem(key,value)", [KEY, concurrent])
    await page.reload()
    await expect(page.locator(".arr-detail")).to_be_visible()
    print("PASS: quota errors retain inputs and allow retry; real cross-tab and same-tab stale writes are blocked; corrupt data remain untouched.")


async def fractional_dues_bridge(browser, local_only, errors):
    # Isolated legacy fixtures expose binary-float multiplication errors:
    # 4750.1 * 100 is 475010.00000000006; 0.29 * 100 is 28.999999999999996.
    # The bridge must interpret the decimal source and leave its bytes alone.
    context = await browser.new_context(viewport={"width": 1440, "height": 1000}, locale="tr-TR", timezone_id="Europe/Istanbul")
    await context.route("**/*", local_only)
    context.on("weberror", lambda error: errors.append(str(error.error)))
    page = await context.new_page()
    page.set_default_timeout(7000)
    fixtures = [
        {"id": 701, "unit": "QA-701", "name": "QA Sentetik kayıt", "block": "QA Blok", "amount": 4750.1, "status": "Gecikti", "date": "30.11.2026"},
        {"id": 702, "unit": "QA-702", "name": "QA Sentetik kayıt", "block": "QA Blok", "amount": 0.29, "status": "Gecikti", "date": "30.11.2026"},
    ]
    try:
        await page.goto(base.ORIGIN)
        await page.evaluate("rows => localStorage.setItem('ya-v14-units',JSON.stringify(rows))", fixtures)
        await page.reload()
        await base.enter(page, "admin")
        before = await raw(page, "ya-v14-units")
        for unit_id, expected in ((701, "4750,10"), (702, "0,29")):
            await base.go(page, "dues")
            await page.locator(f'[data-action="arrFromDues"][data-id="{unit_id}"]').click()
            await expect(page.locator('#form-arr-edit [name="principal"]')).to_have_value(expected)
            await expect(page.locator('#form-arr-edit [name="startOn"]')).to_have_value("")
            assert await raw(page) is None
            assert await raw(page, "ya-v14-units") == before
            await close_modal(page)
    finally:
        await context.close()
    print("PASS: legacy numeric dues of 4750.1 TL and 0.29 TL transfer to exact 4750,10 / 0,29 form amounts without changing source records.")


async def run(args):
    service_requests = []

    async def local_only(route):
        request = route.request
        url = urlsplit(request.url)
        if request.resource_type in ("xhr", "fetch") or request.method not in ("GET", "HEAD"):
            service_requests.append(f"{request.method} {request.url}")
        if f"{url.scheme}://{url.netloc}" != base.ORIGIN:
            await route.abort()
            return
        await base.serve_preview(route)

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True, executable_path=str(args.chromium_executable))
        context = await browser.new_context(viewport={"width": 1440, "height": 1000}, locale="tr-TR", timezone_id="Europe/Istanbul")
        await context.route("**/*", local_only)
        errors = []
        context.on("weberror", lambda error: errors.append(str(error.error)))
        page = await context.new_page()
        page.set_default_timeout(7000)
        try:
            await page.goto(base.ORIGIN)
            await base.enter(page, "admin")
            sources = await other_local_records(page)
            calculation_id = await create_from_dues(page)
            await unsaved_handoff(page, calculation_id)
            await review_and_revision(page, calculation_id)
            await roles_and_plan(page, calculation_id)
            await storage_conflicts(page, context, calculation_id)
            assert await other_local_records(page) == sources, "Arrears workflow mutated dues, bank, advisory, building or other source data"
            await fractional_dues_bridge(browser, local_only, errors)
            assert not errors, f"JavaScript errors: {errors}"
            assert not service_requests, f"Unexpected service requests: {service_requests}"
        finally:
            await browser.close()
    print("PASS: focused arrears browser checks at 320/390/1440px; no service request, uncaught JavaScript error or financial posting; no screenshots written.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path, default=Path("/tmp/chromium"))
    asyncio.run(run(parser.parse_args()))
