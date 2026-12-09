"""Browser checks for the local Yönetim Danışmanlığı demonstration.

Synthetic balances, costs and external references exercise the workflow only.
No reminder, notice, legal filing or payment is sent by this test or preview.
"""

import argparse
import asyncio
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

import smoke as base


DEBT_TITLE = "QA örnek aidat takip dosyası"
MANAGEMENT_TITLE = "QA ortak alan yönetim danışmanlığı"
STORE_KEY = "yonetir-advisory-v1"


async def submit(page, kind, values):
    form_id = f"form-svc-{kind}"
    form = page.locator(f"#{form_id}")
    await expect(form).to_be_visible()
    for name, value in values.items():
        field = form.locator(f'[name="{name}"]')
        if await field.evaluate("el => el.type") == "checkbox":
            await field.set_checked(bool(value))
        elif await field.evaluate("el => el.tagName") == "SELECT":
            await field.select_option(value)
        elif await field.get_attribute("readonly") is not None:
            await expect(field).to_have_value(value)
        else:
            await field.fill(value)
    await page.locator(f'[form="{form_id}"]').click()
    await expect(form).to_have_count(0)


async def switch_role(page, role):
    await page.set_viewport_size({"width": 1440, "height": 900})
    await base.leave(page, "changeSession")
    await base.enter(page, role)


async def select_case(page, title):
    await base.go(page, "advisory")
    choice = page.locator('[data-action="svcSelect"]').filter(has_text=title)
    await expect(choice).to_have_count(1)
    case_id = await choice.get_attribute("data-id")
    await choice.click()
    await expect(page.locator("#svc-case-detail")).to_contain_text(title)
    return case_id


async def create_debt_case(page):
    await base.go(page, "advisory")
    await expect(page.locator(".page")).to_contain_text("KURUMSAL")
    await page.locator('[data-action="svcNewCase"]').first.click()
    await submit(page, "newcase", {
        "title": DEBT_TITLE, "unit": "B-08", "topic": "debt", "amount": "9.000,00",
    })
    case_id = await select_case(page, DEBT_TITLE)
    await expect(page.locator("[data-svc-balance]")).to_have_attribute("data-cents", "900000")
    await page.reload()
    await select_case(page, DEBT_TITLE)
    await expect(page.locator("[data-svc-balance]")).to_have_attribute("data-cents", "900000")
    return case_id


async def advisor_checks_and_proposes(page):
    await switch_role(page, "advisor")
    await select_case(page, DEBT_TITLE)
    await page.locator('[data-action="svcReview"]').click()
    await submit(page, "review", {
        "authorityReference": "DEMO-YETKI-2026-12", "ledgerReference": "DEMO-EKSTRE-B08",
        "advisorName": "Deniz Acar", "note": "Sentetik borç dökümü ve yönetim yetkisi kontrol edildi.",
    })
    await page.locator('[data-action="svcReminder"]').click()
    await submit(page, "reminder", {
        "draftText": "ÖRNEK TASLAK: B-08 için kayıtlı 9.000 TL aidatın yönetim tarafından incelenmesini rica ederiz.",
    })
    await expect(page.locator("#svc-case-detail")).to_contain_text("Taslak hazır")
    await expect(page.locator("#svc-case-detail").get_by_text("Gönderildi", exact=True)).to_have_count(0)
    await page.locator('[data-action="svcCost"]').click()
    await submit(page, "cost", {
        "amount": "350,00", "description": "Tamamen sentetik masraf senaryosu; gerçek harç veya avukatlık tarifesi değildir.",
    })
    await expect(page.locator('[data-action="svcApprove"]')).to_have_count(0)


async def admin_approves_legal_scope(page):
    await switch_role(page, "admin")
    await select_case(page, DEBT_TITLE)
    await page.locator('[data-action="svcApprove"]').click()
    await submit(page, "approve", {
        "approvedBudget": "350,00", "approveLegalScope": True,
        "authorityReference": "DEMO-YETKI-2026-12", "lawyerName": "Av. Ece Demir",
    })
    await expect(page.locator('[data-action="svcLegal"]')).to_have_count(0)


async def lawyer_routes_and_records(page):
    await switch_role(page, "lawyer")
    await select_case(page, DEBT_TITLE)
    await expect(page.locator('[data-action="svcPayment"]')).to_have_count(0)
    await page.locator('[data-action="svcLegal"]').click()
    await submit(page, "legal", {
        "route": "enforcement", "note": "Örnek değerlendirme: bu sentetik dosyada doğrudan icra hazırlığı rotası seçildi.",
        "nextDueOn": "2026-12-18",
    })
    await page.locator('[data-action="svcExternal"]').click()
    await submit(page, "external", {
        "kind": "icra", "reference": "DEMO-ICRA-2026-001", "date": "2026-12-10",
        "note": "Yalnızca kurgu dış işlem referansı; gerçek başvuru ya da elektronik gönderim yapılmadı.",
    })
    await expect(page.locator("#svc-case-detail")).to_contain_text("DEMO-ICRA-2026-001")


async def admin_records_payments(page):
    await switch_role(page, "admin")
    await select_case(page, DEBT_TITLE)
    await page.locator('[data-action="svcPayment"]').click()
    form = page.locator("#form-svc-payment")
    await form.locator('[name="amount"]').fill("9000,01")
    await form.locator('[name="reference"]').fill("DEMO-FAZLA-ODEME")
    await form.locator('[name="date"]').fill("2026-12-10")
    await page.locator('[form="form-svc-payment"]').click()
    await expect(form).to_be_visible()
    await expect(page.locator("[data-svc-error]")).not_to_be_empty()
    await submit(page, "payment", {
        "amount": "3.000,00", "reference": "DEMO-ODEME-001", "date": "2026-12-10",
    })
    await expect(page.locator("[data-svc-balance]")).to_have_attribute("data-cents", "600000")
    await page.locator('[data-action="svcPayment"]').click()
    await submit(page, "payment", {
        "amount": "6.000,00", "reference": "DEMO-ODEME-002", "date": "2026-12-10",
    })
    await expect(page.locator("[data-svc-balance]")).to_have_attribute("data-cents", "0")
    await expect(page.locator('[data-action="svcClose"]')).to_have_count(0)


async def lawyer_closes(page, artifacts, case_id):
    await switch_role(page, "lawyer")
    await select_case(page, DEBT_TITLE)
    await page.locator('[data-action="svcClose"]').click()
    await submit(page, "close", {
        "closureNote": "Sentetik ödemelerin tamamı kayda alındı. Örnek hukuki takip incelemesi kapatıldı.",
    })
    await expect(page.locator("#svc-case-detail")).to_have_attribute("data-stage", "closed")
    await expect(page.locator('[data-action="svcClose"]')).to_have_count(0)
    await page.reload()
    await select_case(page, DEBT_TITLE)
    await expect(page.locator("#svc-case-detail")).to_have_attribute("data-stage", "closed")
    await base.screen(page, artifacts, "desktop-advisory-lawyer.png")
    await base.check_widths(page, "lawyer advisory workflow")
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.wait_for_function("document.querySelector('.sidebar:not(.open)').getBoundingClientRect().right <= 0")
    await page.locator("#advisory-case").select_option("advisory-demo-management")
    await expect(page.locator("[data-svc-balance]")).to_have_count(0)
    await page.locator("#advisory-case").select_option(case_id)
    await expect(page.locator("#svc-case-detail")).to_contain_text(DEBT_TITLE)
    await expect(page.locator("#svc-case-detail")).to_have_attribute("data-stage", "closed")
    await base.screen(page, artifacts, "mobile-advisory-lawyer.png")
    await page.set_viewport_size({"width": 1440, "height": 900})


async def management_topic(page, artifacts):
    await switch_role(page, "admin")
    await base.go(page, "advisory")
    await page.locator('[data-action="svcNewCase"]').first.click()
    await submit(page, "newcase", {
        "title": MANAGEMENT_TITLE, "unit": "B-08", "topic": "management", "amount": "",
    })
    await switch_role(page, "advisor")
    await select_case(page, MANAGEMENT_TITLE)
    await expect(page.locator("[data-svc-balance]")).to_have_count(0)
    await expect(page.locator('[data-action="svcPayment"]')).to_have_count(0)
    await expect(page.locator('[data-action="svcApprove"]')).to_have_count(0)
    await page.locator('[data-action="svcReview"]').click()
    await submit(page, "review", {
        "authorityReference": "DEMO-YONETIM-YETKI",
        "advisorName": "Deniz Acar", "note": "Örnek ortak alan iş planı yönetime sunuldu; parasal işlem yok.",
    })
    await page.locator('[data-action="svcClose"]').click()
    await submit(page, "close", {"closureNote": "Yönetim sorusuna yanıt verildi ve öneriler örnek kayda alındı."})
    await expect(page.locator("#svc-case-detail")).to_have_attribute("data-stage", "closed")
    await base.check_widths(page, "nonmonetary management case")
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.wait_for_function("document.querySelector('.sidebar:not(.open)').getBoundingClientRect().right <= 0")
    await base.screen(page, artifacts, "mobile-advisory-management.png")
    await page.set_viewport_size({"width": 1440, "height": 900})


async def verify_role_scope(page, case_id):
    for role in ("auditor", "resident", "field"):
        await switch_role(page, role)
        await expect(page.locator('.sidebar [data-go="advisory"]')).to_have_count(0)
        for action in ("svcSelect", "svcNewCase", "svcPayment", "svcLegal", "svcExternal"):
            await page.evaluate("""({action,id}) => {
                const button=document.createElement('button');
                button.id='qa-forged-advisory';button.dataset.action=action;button.dataset.id=id;
                document.body.append(button);button.click();
            }""", {"action": action, "id": case_id})
            await expect(page.locator(".modal")).to_have_count(0)
            await expect(page.locator("#svc-case-detail")).to_have_count(0)
            await page.evaluate("document.getElementById('qa-forged-advisory')?.remove()")
    for role in ("advisor", "lawyer"):
        await switch_role(page, role)
        await expect(page.locator('.sidebar [data-go="governance"]')).to_have_count(0)
        await expect(page.locator('.sidebar [data-go="bank"]')).to_have_count(0)
        await expect(page.locator('.sidebar [data-go="advisory"]')).to_have_count(1)
        for action in ("newDues", "newNews", "newDocument"):
            await page.evaluate("""action => {
                const button=document.createElement('button');
                button.id='qa-forged-legacy';button.dataset.action=action;
                document.body.append(button);button.click();
            }""", action)
            await expect(page.locator(".modal")).to_have_count(0)
            await page.evaluate("document.getElementById('qa-forged-legacy')?.remove()")


async def storage_guards(page):
    await switch_role(page, "admin")
    await base.go(page, "advisory")
    before = await page.evaluate("key => localStorage.getItem(key)", STORE_KEY)
    await page.evaluate("""key => {
        window.__qaAdvisorySetItem=Storage.prototype.setItem;
        Storage.prototype.setItem=function(name,value){
            if(name===key) throw new DOMException('QA quota','QuotaExceededError');
            return window.__qaAdvisorySetItem.call(this,name,value);
        };
    }""", STORE_KEY)
    await page.locator('[data-action="svcNewCase"]').first.click()
    form=page.locator("#form-svc-newcase")
    await form.locator('[name="title"]').fill("QA saklanamayan dosya")
    await form.locator('[name="unit"]').fill("B-08")
    await form.locator('[name="topic"]').select_option("debt")
    await form.locator('[name="amount"]').fill("100,00")
    await page.locator('[form="form-svc-newcase"]').click()
    await expect(form).to_be_visible()
    await expect(page.locator("[data-svc-error]")).not_to_be_empty()
    assert await page.evaluate("key => localStorage.getItem(key)", STORE_KEY) == before
    await page.evaluate("Storage.prototype.setItem=window.__qaAdvisorySetItem;delete window.__qaAdvisorySetItem")
    await page.keyboard.press("Escape")
    await expect(page.locator('[data-action="svcSelect"]').filter(has_text="QA saklanamayan dosya")).to_have_count(0)


async def main(args):
    base_url=args.local_url or base.ORIGIN
    base_origin=urlsplit(base_url)

    async def only_local_requests(route):
        url=urlsplit(route.request.url)
        if (url.scheme,url.netloc)==(base_origin.scheme,base_origin.netloc):
            await route.continue_()
        else:
            await route.abort()

    async with async_playwright() as playwright:
        browser=await playwright.chromium.launch(headless=True,executable_path=args.chromium_executable)
        context=await browser.new_context(viewport={"width":1440,"height":900},locale="tr-TR",timezone_id="Europe/Istanbul")
        await context.route("**/*",only_local_requests if args.local_url else base.serve_preview)
        errors=[]
        context.on("weberror",lambda error:errors.append(str(error.error)))
        page=await context.new_page()
        page.set_default_timeout(5000)
        await page.goto(base_url)
        await expect(page.locator('[data-demo-role="advisor"]')).to_be_visible()
        await expect(page.locator('[data-demo-role="lawyer"]')).to_be_visible()
        await base.enter(page,"admin")
        case_id=await create_debt_case(page)
        await advisor_checks_and_proposes(page)
        await admin_approves_legal_scope(page)
        await lawyer_routes_and_records(page)
        await admin_records_payments(page)
        await lawyer_closes(page,args.artifacts,case_id)
        await management_topic(page,args.artifacts)
        await verify_role_scope(page,case_id)
        await storage_guards(page)
        assert not errors,f"JavaScript errors: {errors}"
        await browser.close()
    print("PASS: debt intake → advisor review/draft/cost → admin scope approval → lawyer route/manual reference → partial/full payment → lawyer closure.")
    print("PASS: nonmonetary management case, six-role boundaries, quota failure preservation and seven viewport widths. No external action was sent.")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable",type=Path)
    parser.add_argument("--artifacts",type=Path)
    parser.add_argument("--local-url")
    asyncio.run(main(parser.parse_args()))
