"""Browser checks for Premium 250 scope, quote and legal-rule previews.

Uses synthetic records and an isolated browser context. External resources are
blocked and no message, payment, subscription or legal filing is sent. These
checks exercise the demo interface; they are not server authorization tests.
"""

import argparse
import asyncio
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

import smoke as base


PLAN_KEY = "yonetir-demo-plan-v1"
CASE_KEY = "yonetir-advisory-v1"
CASE_TITLE = "QA Premium kapsamı korunacak dosya"


async def submit(page, kind, values):
    form = page.locator(f"#form-premium-{kind}")
    for name, value in values.items():
        field = form.locator(f'[name="{name}"]')
        if await field.evaluate("el => el.tagName") == "SELECT":
            await field.select_option(value)
        else:
            await field.fill(value)
    await form.locator('[type="submit"]').click()


async def switch_role(page, role):
    await page.set_viewport_size({"width": 1440, "height": 900})
    await base.leave(page, "changeSession")
    await base.enter(page, role)


async def local_records(page):
    return await page.evaluate("""() => Object.fromEntries(
        Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])
    )""")


async def quote_checks(page):
    await base.go(page, "premium")
    await expect(page.locator("#premium-plan")).to_have_value("PLUS")
    quote = page.locator("[data-premium-quote]")
    await expect(quote).to_have_attribute("data-base-cents", "1000000")
    await expect(quote).to_have_attribute("data-finalizable", "false")
    await expect(quote.locator(".premium-total")).to_contain_text("Henüz belirlenmedi")
    await expect(page.locator('[data-action="premiumFinalize"]')).to_be_disabled()
    records_before = await local_records(page)

    for invalid in ("0", "1.5"):
        await submit(page, "quote", {"unitCount": invalid})
        await expect(page.locator('[data-premium-error="quote"]')).to_contain_text("pozitif tam sayı")
        await expect(quote).to_have_count(0)

    await submit(page, "quote", {"unitCount": "40", "taxMode": "excluded", "taxRate": ""})
    await expect(quote).to_have_attribute("data-finalizable", "false")
    await expect(quote).to_contain_text("vergi oranı")
    await submit(page, "quote", {"taxRate": "20"})
    await expect(quote).to_have_attribute("data-finalizable", "true")
    await expect(quote.locator(".premium-total")).to_contain_text("12.000,00 TL")

    await page.locator('[data-action="premiumFinalize"]').click()
    await expect(page.locator("[data-quote-status]")).to_contain_text("İncelemeye hazır örnek teklif")
    # Editing immediately retires the old ready result; recalculation is explicit.
    await page.locator('#form-premium-quote [name="unitCount"]').fill("41")
    await expect(quote).to_have_attribute("data-stale", "true")
    await expect(page.locator("[data-quote-status]")).to_have_count(0)
    await expect(page.locator('[data-action="premiumFinalize"]')).to_be_disabled()
    await submit(page, "quote", {})
    await page.locator('[data-action="premiumFinalize"]').click()
    await expect(quote).to_have_attribute("data-base-cents", "1025000")
    await expect(quote.locator(".premium-total")).to_contain_text("12.300,00 TL")
    await expect(page.locator("[data-quote-status]")).to_contain_text("Abonelik veya fatura oluşturulmadı")
    await page.locator('#form-premium-quote [name="taxMode"]').select_option("unresolved")
    await expect(quote).to_have_attribute("data-stale", "true")
    await expect(page.locator('[data-action="premiumFinalize"]')).to_be_disabled()
    await expect(page.locator("[data-quote-status]")).to_have_count(0)
    await submit(page, "quote", {})
    await expect(quote).to_have_attribute("data-finalizable", "false")
    await expect(quote).to_contain_text("KDV dahil/hariç")
    await expect(page.locator('[data-action="premiumFinalize"]')).to_be_disabled()

    await submit(page, "quote", {"unitCount": "40", "taxMode": "included", "taxRate": "20"})
    await expect(quote.locator(".premium-total")).to_contain_text("10.000,00 TL")
    await page.locator('[data-action="premiumFinalize"]').click()
    await expect(page.locator("[data-quote-status]")).to_contain_text("İncelemeye hazır örnek teklif")
    assert await local_records(page) == records_before, "Quote preview changed financial or case records"

    await page.locator("#premium-plan").select_option("KURUMSAL")
    await expect(quote).to_have_attribute("data-finalizable", "false")
    await expect(quote).to_contain_text("ayrıca belirlenmiş fiyat")
    await expect(quote.locator(".premium-total")).to_contain_text("Henüz belirlenmedi")
    await page.locator("#premium-plan").select_option("PLUS")
    saved = json.loads(await page.evaluate("key => sessionStorage.getItem(key)", PLAN_KEY))
    assert saved == {"planCode": "PLUS", "planVersion": await page.evaluate("YonetirPlans.CURRENT_VERSION")}
    await page.reload()
    await base.go(page, "premium")
    await expect(page.locator("#premium-plan")).to_have_value("PLUS")


async def mobile_drafts_survive_navigation(page):
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.wait_for_function("document.querySelector('.sidebar:not(.open)').getBoundingClientRect().right <= 0")
    quote_form = page.locator("#form-premium-quote")
    await quote_form.locator('[name="unitCount"]').fill("43")
    await quote_form.locator('[name="taxMode"]').select_option("excluded")
    await quote_form.locator('[name="taxRate"]').fill("17,5")
    await page.locator('#form-premium-uets [name="evidenceReference"]').fill("QA-KORUNAN-TASLAK")
    await page.locator('.mobile-nav [data-action="navToggle"]').click()
    await expect(page.locator(".sidebar.open")).to_have_count(1)
    await page.locator('.overlay-nav.open[data-action="navClose"]').click(position={"x": 380, "y": 100})
    await expect(page.locator(".sidebar.open")).to_have_count(0)
    await expect(quote_form.locator('[name="unitCount"]')).to_have_value("43")
    await expect(quote_form.locator('[name="taxMode"]')).to_have_value("excluded")
    await expect(quote_form.locator('[name="taxRate"]')).to_have_value("17,5")
    await expect(page.locator('#form-premium-uets [name="evidenceReference"]')).to_have_value("QA-KORUNAN-TASLAK")
    await expect(page.locator("[data-premium-quote]")).to_have_attribute("data-stale", "true")
    await expect(page.locator('[data-action="premiumFinalize"]')).to_be_disabled()
    await expect(page.locator("[data-quote-status]")).to_have_count(0)
    await page.set_viewport_size({"width": 1440, "height": 900})


async def lower_plan_preserves_history(page):
    await base.go(page, "advisory")
    await page.locator('[data-action="svcNewCase"]').first.click()
    form = page.locator("#form-svc-newcase")
    await form.locator('[name="title"]').fill(CASE_TITLE)
    await form.locator('[name="unit"]').fill("B-08")
    await form.locator('[name="topic"]').select_option("debt")
    await form.locator('[name="amount"]').fill("100,00")
    await page.locator('[form="form-svc-newcase"]').click()
    await expect(form).to_have_count(0)
    choice = page.locator('[data-action="svcSelect"]').filter(has_text=CASE_TITLE)
    await expect(choice).to_have_count(1)
    case_id = await choice.get_attribute("data-id")
    before = await page.evaluate("key => localStorage.getItem(key)", CASE_KEY)

    await base.go(page, "premium")
    await page.locator("#premium-plan").select_option("TEMEL")
    await base.go(page, "advisory")
    await choice.click()
    await expect(page.locator("#svc-case-detail")).to_contain_text(CASE_TITLE)
    for action in ("svcNewCase", "svcReview", "svcApprove", "svcPayment"):
        await expect(page.locator(f'[data-action="{action}"]')).to_have_count(0)
        await page.evaluate("""({action,id}) => {
            const button=document.createElement('button');
            button.dataset.action=action; button.dataset.id=id;
            document.body.append(button); button.click(); button.remove();
        }""", {"action": action, "id": case_id})
        await expect(page.locator(".modal")).to_have_count(0)
    assert await page.evaluate("key => localStorage.getItem(key)", CASE_KEY) == before

    await base.go(page, "premium")
    await page.locator("#premium-plan").select_option("PLUS")
    await base.go(page, "advisory")
    await expect(choice).to_have_count(1)
    await expect(page.locator('[data-action="svcNewCase"]').first).to_be_visible()
    assert await page.evaluate("key => localStorage.getItem(key)", CASE_KEY) == before


async def role_boundaries(page):
    for role in ("advisor", "lawyer", "auditor"):
        await switch_role(page, role)
        await base.go(page, "premium")
        await expect(page.locator("#premium-plan")).to_be_disabled()
        await expect(page.locator('[data-action="premiumFinalize"]')).to_have_count(0)
        before = await page.evaluate("key => sessionStorage.getItem(key)", PLAN_KEY)
        await page.evaluate("""() => {
            const picker=document.getElementById('premium-plan');
            picker.disabled=false; picker.value='TEMEL';
            picker.dispatchEvent(new Event('change',{bubbles:true}));
        }""")
        assert await page.evaluate("key => sessionStorage.getItem(key)", PLAN_KEY) == before
        await base.go(page, "premium")
        await expect(page.locator("#premium-plan")).to_have_value("PLUS")
    for role in ("resident", "field"):
        await switch_role(page, role)
        await expect(page.locator('.sidebar [data-go="premium"]')).to_have_count(0)
        await page.evaluate("""() => {
            const button=document.createElement('button');button.dataset.go='premium';
            document.body.append(button);button.click();button.remove();
        }""")
        await expect(page.locator(".premium-workspace")).to_have_count(0)
    await switch_role(page, "admin")


async def legal_previews(page, artifacts):
    await base.go(page, "premium")
    records_before = await local_records(page)
    await submit(page, "uets", {"arrivedOn": "2026-12-10", "readOn": "2026-12-11", "evidenceReference": ""})
    result = page.locator('[data-premium-result="uets"]')
    await expect(result.locator("[data-uets-due]")).to_have_count(0)
    await expect(result).to_contain_text("delil")
    await submit(page, "uets", {"evidenceReference": "QA-SENTETIK-UETS-DELILI"})
    await expect(result.locator("[data-uets-due]")).to_have_attribute("data-uets-due", "2026-12-15")
    await expect(result.locator("[data-uets-due]")).to_have_text("15 Aralık 2026 gün sonu")
    await expect(result).to_contain_text("11 Aralık 2026")
    await submit(page, "uets", {"readOn": ""})
    await expect(result.locator("strong")).to_have_text("15 Aralık 2026 gün sonu")
    await submit(page, "uets", {"readOn": "2026-12-09"})
    await expect(page.locator('[data-premium-error="uets"]')).to_contain_text("önce olamaz")
    await expect(result).to_have_count(0)
    await submit(page, "uets", {"readOn": "2026-12-11"})

    await submit(page, "project", {
        "projectOn": "2026-12-10", "anchorOn": "2026-12-10", "asOf": "2026-12-18",
        "anchorReference": "QA-SENTETIK-PROJE", "state": "provisional", "approvalReference": "",
    })
    project = page.locator('[data-premium-result="project"]')
    await expect(project).to_contain_text("kendiliğinden onaylamaz")
    await expect(project.locator("[data-project-due]")).to_have_attribute("data-project-due", "2027-03-10")
    await submit(page, "project", {"state": "approved", "approvalReference": ""})
    await expect(project).to_contain_text("kurul kararı dayanağı gerekli")
    await expect(project.locator("[data-project-due]")).to_have_count(0)

    await submit(page, "budget", {
        "kind": "provisional", "projectOn": "2026-12-10", "previousBudget": "10.000,00",
        "proposedBudget": "12.000,00", "ydoRate": "10", "ydoYear": "2025",
        "ydoSourceReference": "QA-SENTETIK-YDO-SENARYOSU", "approvalReference": "",
    })
    budget = page.locator('[data-premium-result="budget"]')
    await expect(budget).to_contain_text("geçici sınırı aşıyor")
    await expect(budget).to_contain_text("11.000,00 TL")
    await submit(page, "budget", {"kind": "assembly_approved", "approvalReference": "QA-SENTETIK-KURUL-KARARI"})
    await expect(budget).to_contain_text("genel tavan olarak uygulanmaz")
    await expect(budget).not_to_contain_text("11.000,00 TL")
    assert await local_records(page) == records_before, "Legal previews changed financial or case records"
    await base.check_widths(page, "Premium quote and legal previews")
    await page.set_viewport_size({"width": 1440, "height": 900})
    await page.evaluate("window.scrollTo(0,0)")
    await page.wait_for_function("window.scrollY === 0")
    await base.screen(page, artifacts, "desktop-premium.png")
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.evaluate("window.scrollTo(0,0)")
    await page.wait_for_function("window.scrollY === 0")
    await base.screen(page, artifacts, "mobile-premium.png")
    await page.set_viewport_size({"width": 1440, "height": 900})


async def invalid_selection_and_storage_failure(page):
    await base.go(page, "advisory")
    case_id = await page.locator('[data-action="svcSelect"]').filter(has_text=CASE_TITLE).get_attribute("data-id")
    case_bytes = await page.evaluate("key => localStorage.getItem(key)", CASE_KEY)
    invalid = '{"planCode":"PLUS","planVersion":"unknown-version"}'
    await page.evaluate("({key,value}) => sessionStorage.setItem(key,value)", {"key": PLAN_KEY, "value": invalid})
    await page.reload()
    await base.go(page, "premium")
    await expect(page.locator("#premium-plan")).to_have_value("UNAVAILABLE")
    await expect(page.locator(".premium-workspace")).to_contain_text("Önceki kayıt korundu")
    assert await page.evaluate("key => sessionStorage.getItem(key)", PLAN_KEY) == invalid
    for role in ("advisor", "lawyer"):
        await switch_role(page, role)
        search = page.locator("#global-search")
        await search.fill(CASE_TITLE)
        await search.press("Enter")
        await expect(page.locator(".modal [role=alert]")).to_contain_text("Paket seçimi veya kayıt kapsamı doğrulanamadı")
        await page.keyboard.press("Escape")
        await expect(page.locator(".modal")).to_have_count(0)
        await page.evaluate("""id => {
            const button=document.createElement('button');button.dataset.action='svcSelect';button.dataset.id=id;
            document.body.append(button);button.click();button.remove();
        }""", case_id)
        await expect(page.locator("#svc-case-detail")).to_have_count(0)
        assert await page.evaluate("key => localStorage.getItem(key)", CASE_KEY) == case_bytes
        assert await page.evaluate("key => sessionStorage.getItem(key)", PLAN_KEY) == invalid
    await switch_role(page, "admin")
    await base.go(page, "premium")
    await page.locator("#premium-plan").select_option("PLUS")
    before = await page.evaluate("key => sessionStorage.getItem(key)", PLAN_KEY)
    await page.evaluate("""key => {
        window.__qaPremiumSetItem=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){
            if(this===sessionStorage&&k===key) throw new DOMException('Synthetic quota error','QuotaExceededError');
            return window.__qaPremiumSetItem.call(this,k,v);
        };
    }""", PLAN_KEY)
    await page.locator("#premium-plan").select_option("TEMEL")
    await expect(page.locator("#premium-plan")).to_have_value("PLUS")
    await expect(page.locator(".premium-workspace")).to_contain_text("Önceki kapsam korunuyor")
    assert await page.evaluate("key => sessionStorage.getItem(key)", PLAN_KEY) == before
    await page.evaluate("Storage.prototype.setItem=window.__qaPremiumSetItem;delete window.__qaPremiumSetItem")


async def main(args):
    service_requests = []
    async def route_local(route):
        request = route.request
        if request.resource_type in ("xhr", "fetch") or request.method not in ("GET", "HEAD"):
            service_requests.append(f"{request.method} {urlsplit(request.url).path}")
        await base.serve_preview(route)

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True, executable_path=args.chromium_executable)
        context = await browser.new_context(viewport={"width": 1440, "height": 900}, locale="tr-TR", timezone_id="Europe/Istanbul")
        await context.route("**/*", route_local)
        errors = []
        context.on("weberror", lambda error: errors.append(str(error.error)))
        page = await context.new_page()
        page.set_default_timeout(5000)
        await page.goto(base.ORIGIN)
        await base.enter(page, "admin")
        await quote_checks(page)
        await mobile_drafts_survive_navigation(page)
        await lower_plan_preserves_history(page)
        await role_boundaries(page)
        await legal_previews(page, args.artifacts)
        await invalid_selection_and_storage_failure(page)
        assert not errors, f"JavaScript errors: {errors}"
        assert not service_requests, f"Unexpected service requests: {service_requests}"
        await browser.close()
    print("PASS: Premium 250 default/persistence, tax and custom quote gates, stale-preview validation, lower-plan history and role boundaries.")
    print("PASS: UETS calendar/read-date separation, project/budget previews, invalid plan/storage protection and seven viewport widths.")
    print("PASS: mobile menu preserves unsaved form inputs, edits invalidate ready quotes, and invalid plan searches/selections fail safely.")
    print("PASS: previews changed no financial/case records and made no fetch, XHR or non-GET service request.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path)
    parser.add_argument("--artifacts", type=Path)
    asyncio.run(main(parser.parse_args()))
