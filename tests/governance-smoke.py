"""End-to-end checks for the PIST Yönetir governance preview.

These checks cover demo behavior only. They do not establish server-side
authorization, authenticated sessions, or the validity of an official record.
"""

import argparse
import asyncio
import csv
import io
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

import smoke as base


MEETING_TITLE = "QA dönem kontrol toplantısı"
EXPENSE_TITLE = "QA ortak alan bakım gideri"
FINDING_TITLE = "QA gider dayanağı kontrolü"
RESPONSE = "Örnek belge özeti eklendi; kayıt ve belge tutarları karşılaştırıldı."
RESOLUTION = "Örnek belge tutarı ile kayıt eşleşiyor; kontrol tamamlandı."
PERIOD = "2026-12"


async def submit(page, form_id, values):
    form = page.locator(f"#{form_id}")
    await expect(form).to_be_visible()
    for name, value in values.items():
        field = form.locator(f'[name="{name}"]')
        if await field.evaluate("el => el.tagName") == "SELECT":
            await field.select_option(value)
        else:
            await field.fill(value)
    await page.locator(f'[form="{form_id}"]').click()
    await expect(form).to_have_count(0)


async def switch_role(page, role):
    await page.set_viewport_size({"width": 1440, "height": 900})
    await base.leave(page, "changeSession")
    await base.enter(page, role)


async def tab(page, name):
    await page.locator(f'[data-action="govTab"][data-id="{name}"]').click()


async def expense_row(page):
    await base.go(page, "governance")
    await tab(page, "expenses")
    row = page.locator("[data-gov-expense]").filter(has_text=EXPENSE_TITLE)
    await expect(row).to_have_count(1)
    return row


async def set_period(page, period):
    picker = page.locator("#governance-period")
    await picker.fill(period)
    await picker.dispatch_event("change")
    await expect(page.locator("#governance-period")).to_have_value(period)


async def create_records(page):
    await base.go(page, "governance")
    await expect(page.locator("#governance-period")).to_have_value(PERIOD)
    initial_total = int(await page.locator(".gov-total-expenses").get_attribute("data-cents"))
    await page.locator('[data-action="govMeeting"]').first.click()
    await submit(page, "form-gov-meeting", {
        "title": MEETING_TITLE,
        "date": "2026-12-12",
        "agenda": "Ortak alan bakım giderinin ve dayanak belgesinin gözden geçirilmesi.",
    })
    await tab(page, "meetings")
    meeting = page.locator("[data-gov-meeting]").filter(has_text=MEETING_TITLE)
    await expect(meeting).to_have_count(1)
    meeting_id = await meeting.get_attribute("data-gov-meeting")
    await meeting.locator('[data-action="govReference"]').click()
    await submit(page, "form-gov-reference", {
        "bookNumber": "DEMO-DEFTER-2026",
        "pageNumber": "12",
        "decisionNumber": "2026/12",
        "note": "Sentetik fiziksel defter referansı; resmî doğrulama değildir.",
    })
    await expect(meeting).to_contain_text("DEMO-DEFTER-2026")

    await page.locator('[data-action="govExpense"]').first.click()
    await submit(page, "form-gov-expense", {
        "title": EXPENSE_TITLE,
        "date": "2026-12-12",
        "supplier": "Örnek Bakım Tedarikçisi",
        "amount": "1.234,56",
        "meetingId": meeting_id,
        "note": "Gerçek ödeme oluşturmaz; uçtan uca kontrol için sentetik kayıt.",
    })
    row = await expense_row(page)
    expense_id = await row.get_attribute("data-gov-expense")
    await expect(row).to_contain_text("1.234,56")
    await expect(page.locator(".gov-total-expenses")).to_have_attribute("data-cents", str(initial_total + 123456))
    await row.locator('[data-action="govDetail"]').click()
    await expect(page.locator(".modal")).to_contain_text(EXPENSE_TITLE)
    await expect(page.locator(".modal")).to_contain_text(MEETING_TITLE)
    await page.keyboard.press("Escape")
    await page.reload()
    row = await expense_row(page)
    await expect(row).to_contain_text("1.234,56")
    return expense_id


async def auditor_opens_finding(page):
    await switch_role(page, "auditor")
    await expect(page.locator("h1")).to_have_text("Denetim merkezi")
    await expect(page.locator('[data-action="govExpense"]')).to_have_count(0)
    row = await expense_row(page)
    await expect(page.locator('[data-action="govEvidence"]')).to_have_count(0)
    await expect(page.locator('[data-action="govMeeting"]')).to_have_count(0)
    await row.locator('[data-action="govFinding"]').click()
    await submit(page, "form-gov-finding", {
        "title": FINDING_TITLE,
        "description": "Giderin dayanak özeti henüz eklenmemiş; yönetici açıklaması bekleniyor.",
        "priority": "high",
    })
    await base.go(page, "audit")
    finding = page.locator("[data-gov-finding]").filter(has_text=FINDING_TITLE)
    await expect(finding).to_have_count(1)
    await expect(finding.locator('[data-action="govRespond"]')).to_have_count(0)
    return await finding.get_attribute("data-gov-finding")


async def admin_adds_evidence_and_responds(page):
    await switch_role(page, "admin")
    row = await expense_row(page)
    await row.locator('[data-action="govEvidence"]').click()
    await submit(page, "form-gov-evidence", {
        "reference": "QA-FAT-2026-12",
        "title": "QA bakım faturası özeti",
        "amount": "1234,56",
        "body": "Tamamen kurgu belge özeti. Ortak alan bakım kaydının denetim senaryosu.",
    })
    row = await expense_row(page)
    await row.locator('[data-action="govDetail"]').click()
    await expect(page.locator(".modal")).to_contain_text("QA-FAT-2026-12")
    await page.keyboard.press("Escape")
    await base.go(page, "audit")
    finding = page.locator("[data-gov-finding]").filter(has_text=FINDING_TITLE)
    await expect(finding.locator('[data-action="govResolve"]')).to_have_count(0)
    await finding.locator('[data-action="govRespond"]').click()
    await submit(page, "form-gov-respond", {"message": RESPONSE})
    await expect(finding).to_contain_text(RESPONSE)


async def auditor_resolves(page, artifacts):
    await switch_role(page, "auditor")
    finding = page.locator("[data-gov-finding]").filter(has_text=FINDING_TITLE)
    await expect(finding).to_contain_text(RESPONSE)
    await finding.locator('[data-action="govResolve"]').click()
    await submit(page, "form-gov-resolve", {"message": RESOLUTION})
    await expect(finding).to_contain_text(RESOLUTION)
    await expect(finding.locator('[data-action="govResolve"]')).to_have_count(0)
    await page.reload()
    await expect(page.locator("[data-gov-finding]").filter(has_text=FINDING_TITLE)).to_contain_text(RESOLUTION)

    await base.screen(page, artifacts, "desktop-audit.png")
    await base.check_widths(page, "auditor audit centre")
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.wait_for_function("document.querySelector('.sidebar:not(.open)').getBoundingClientRect().right <= 0")
    await base.screen(page, artifacts, "mobile-audit.png")
    await page.set_viewport_size({"width": 1440, "height": 900})

    await base.go(page, "governance")
    await tab(page, "meetings")
    await base.check_widths(page, "meeting and book references")
    await page.set_viewport_size({"width": 1440, "height": 900})
    await tab(page, "history")
    await expect(page.locator(".page")).to_contain_text("Murat Kaya")
    await base.check_widths(page, "governance event history")
    await page.set_viewport_size({"width": 1440, "height": 900})
    await tab(page, "expenses")
    await base.check_widths(page, "governance expenses")
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.wait_for_function("document.querySelector('.sidebar:not(.open)').getBoundingClientRect().right <= 0")
    await base.screen(page, artifacts, "mobile-governance.png")
    await page.set_viewport_size({"width": 1440, "height": 900})

    await set_period(page, "2027-01")
    await expect(page.locator("[data-gov-expense]")).to_have_count(0)
    await expect(page.locator(".gov-empty").first).to_be_visible()
    await base.go(page, "audit")
    await expect(page.locator("[data-gov-finding]")).to_have_count(0)
    await set_period(page, PERIOD)
    await expect(page.locator("[data-gov-finding]").filter(has_text=FINDING_TITLE)).to_contain_text(RESOLUTION)


async def deny_other_roles(page, expense_id):
    for role in ("resident", "field"):
        await switch_role(page, role)
        await expect(page.locator('.sidebar [data-go="governance"]')).to_have_count(0)
        await expect(page.locator('.sidebar [data-go="audit"]')).to_have_count(0)
        for action in ("govExpense", "govMeeting", "govEvidence", "govDetail"):
            await page.evaluate("""({action,id}) => {
                const button = document.createElement('button');
                button.id = 'qa-forged-action';
                button.dataset.action = action;
                button.dataset.id = id;
                button.textContent = 'QA unsupported action';
                document.body.append(button);
                button.click();
            }""", {"action": action, "id": expense_id})
            await expect(page.locator(".modal")).to_have_count(0)
            await page.evaluate("document.getElementById('qa-forged-action')?.remove()")


async def check_export(page, expense_id):
    await switch_role(page, "auditor")
    await base.go(page, "governance")
    total_cents = int(await page.locator(".gov-total-expenses").get_attribute("data-cents"))
    async with page.expect_download() as pending:
        await page.locator('[data-action="govExport"]').first.click()
    download = await pending.value
    path = await download.path()
    contents = Path(path).read_text(encoding="utf-8-sig")
    rows = list(csv.reader(io.StringIO(contents), delimiter=";"))
    header = rows[0]
    id_column = header.index("Gider kimliği")
    amount_column = header.index("Kayıt tutarı (TL)")
    expense = next(row for row in rows[1:] if len(row) > id_column and row[id_column] == expense_id)
    assert expense[amount_column] == "1234,56", f"Unexpected exported amount: {expense}"
    assert "QA-FAT-2026-12" in expense, "The evidence reference is missing from the exported record"
    assert MEETING_TITLE in expense, "The meeting link is missing from the exported record"
    total = next(row for row in rows[1:] if len(row) > id_column and row[id_column] == "TOPLAM")
    expected_total = f"{total_cents // 100},{total_cents % 100:02d}"
    assert total[amount_column] == expected_total, f"CSV and visible period total differ: {total}"


async def check_storage_write_failure(page):
    await switch_role(page, "admin")
    await base.go(page, "governance")
    before = await page.evaluate("localStorage.getItem('yonetir-governance-v1')")
    await page.evaluate("""() => {
        window.__qaOriginalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
            if (key === 'yonetir-governance-v1') throw new DOMException('QA storage quota', 'QuotaExceededError');
            return window.__qaOriginalSetItem.call(this, key, value);
        };
    }""")
    await page.locator('[data-action="govExpense"]').first.click()
    form = page.locator("#form-gov-expense")
    await form.locator('[name="title"]').fill("QA kaydedilemeyen gider")
    await form.locator('[name="date"]').fill("2026-12-13")
    await form.locator('[name="supplier"]').fill("Örnek Tedarikçi")
    await form.locator('[name="amount"]').fill("100,01")
    await page.locator('[form="form-gov-expense"]').click()
    await expect(form).to_be_visible()
    await expect(page.locator("[data-gov-error]")).not_to_be_empty()
    after = await page.evaluate("localStorage.getItem('yonetir-governance-v1')")
    assert after == before, "Failed persistence changed the stored governance state"
    await page.evaluate("Storage.prototype.setItem = window.__qaOriginalSetItem; delete window.__qaOriginalSetItem;")
    await page.keyboard.press("Escape")
    await expect(page.locator("[data-gov-expense]").filter(has_text="QA kaydedilemeyen gider")).to_have_count(0)


async def check_stale_tab(page, context, base_url):
    await page.locator('[data-action="govExpense"]').first.click()
    form = page.locator("#form-gov-expense")
    await form.locator('[name="title"]').fill("QA eski sekme taslağı")
    await form.locator('[name="date"]').fill("2026-12-13")
    await form.locator('[name="supplier"]').fill("Örnek Tedarikçi")
    await form.locator('[name="amount"]').fill("100,01")
    second = await context.new_page()
    await second.goto(base_url)
    await base.enter(second, "admin")
    await base.go(second, "governance")
    await second.locator('[data-action="govExpense"]').first.click()
    await submit(second, "form-gov-expense", {
        "title": "QA diğer sekmenin kaydı", "date": "2026-12-13",
        "supplier": "Örnek Tedarikçi", "amount": "200,02",
    })
    await page.locator('[form="form-gov-expense"]').click()
    await expect(form).to_be_visible()
    await expect(page.locator("[data-gov-error]")).to_contain_text("başka bir sekmede")
    await expect(form.locator('[name="title"]')).to_have_value("QA eski sekme taslağı")
    await page.keyboard.press("Escape")
    await page.locator('[data-action="govExpense"]').first.click()
    await page.keyboard.press("Escape")
    await expect(page.locator("[data-gov-expense]").filter(has_text="QA diğer sekmenin kaydı")).to_have_count(1)
    await expect(page.locator("[data-gov-expense]").filter(has_text="QA eski sekme taslağı")).to_have_count(0)
    await second.close()


async def check_corrupt_storage(page):
    original = await page.evaluate("localStorage.getItem('yonetir-governance-v1')")
    corrupt = '{"version":1,"revision":1,"meetings":[],"expenses":[null],"findings":[],"events":[]}'
    await page.evaluate("value => localStorage.setItem('yonetir-governance-v1', value)", corrupt)
    await page.reload()
    await expect(page.locator("h1")).to_have_text("Kayıtlar açılamadı")
    await expect(page.locator('[role="alert"]')).to_contain_text("korundu")
    assert await page.evaluate("localStorage.getItem('yonetir-governance-v1')") == corrupt
    await page.locator('[data-action="govReload"]').click()
    assert await page.evaluate("localStorage.getItem('yonetir-governance-v1')") == corrupt
    await base.go(page, "tickets")
    await expect(page.locator("h1")).to_have_text("Arıza & İş Emirleri")
    await page.evaluate("value => localStorage.setItem('yonetir-governance-v1', value)", original)
    await base.go(page, "governance")
    await page.locator('[data-action="govReload"]').click()
    await expect(page.locator("h1")).to_have_text("Kararlar ve defter")
    await expect(page.locator("[data-gov-expense]").filter(has_text=EXPENSE_TITLE)).to_have_count(1)


async def check_auditor_navigation_search_and_keyboard(page):
    await switch_role(page, "auditor")
    await base.go(page, "settings")
    await page.get_by_role("button", name="Gider Kayıtları", exact=True).click()
    await expect(page.locator("h1")).to_have_text("Kararlar ve defter")

    search = page.locator("#global-search")
    await search.fill("asansör")
    await search.press("Enter")
    await expect(page.locator(".search-results")).to_contain_text("Asansör periyodik bakımı")
    await page.locator('#form-search [name="q"]').fill("elektrik")
    await page.locator('[form="form-search"]').click()
    await expect(page.locator(".search-results")).to_contain_text("Ortak alan elektrik gideri")
    await expect(page.locator(".search-results")).not_to_contain_text("Asansör periyodik bakımı")
    await page.keyboard.press("Escape")
    await expect(page.locator("#main-content")).to_be_focused()

    row = page.locator("[data-gov-expense]").filter(has_text="Asansör periyodik bakımı")
    await row.locator('[data-action="govFinding"]').click()
    first_control = page.locator(".modal .close-icon")
    last_control = page.locator('[form="form-gov-finding"]')
    await last_control.focus()
    await page.keyboard.press("Tab")
    await expect(first_control).to_be_focused()
    await page.keyboard.press("Shift+Tab")
    await expect(last_control).to_be_focused()
    title = page.locator('#form-gov-finding [name="title"]')
    await title.focus()
    await page.keyboard.press("Control+k")
    await expect(title).to_be_focused()
    await expect(search).not_to_be_focused()
    await page.keyboard.press("Escape")
    await expect(page.locator(".modal")).to_have_count(0)
    await expect(page.locator("#main-content")).to_be_focused()


async def main(args):
    base_url = args.local_url or base.ORIGIN
    base_origin = urlsplit(base_url)

    async def only_local_requests(route):
        url = urlsplit(route.request.url)
        if (url.scheme, url.netloc) == (base_origin.scheme, base_origin.netloc):
            await route.continue_()
        else:
            await route.abort()

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True, executable_path=args.chromium_executable)
        context = await browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True, locale="tr-TR", timezone_id="Europe/Istanbul")
        await context.route("**/*", only_local_requests if args.local_url else base.serve_preview)
        errors = []
        context.on("weberror", lambda error: errors.append(str(error.error)))
        page = await context.new_page()
        page.set_default_timeout(5000)
        await page.goto(base_url)
        await expect(page.locator('[data-demo-role="auditor"]')).to_be_visible()
        await base.enter(page, "admin")
        expense_id = await create_records(page)
        await auditor_opens_finding(page)
        await admin_adds_evidence_and_responds(page)
        await auditor_resolves(page, args.artifacts)
        await deny_other_roles(page, expense_id)
        await check_export(page, expense_id)
        await check_storage_write_failure(page)
        await check_stale_tab(page, context, base_url)
        await check_corrupt_storage(page)
        await check_auditor_navigation_search_and_keyboard(page)
        assert not errors, f"JavaScript errors: {errors}"
        await browser.close()
    print("PASS: meeting → expense → book reference → auditor finding → evidence/response → resolution; persistence, period filtering, demo role guards, CSV reconciliation and seven viewport widths.")
    print("PASS: failed storage writes, stale tab conflicts and malformed stored records preserve existing data.")
    print("PASS: auditor settings shortcut, refreshed search results and modal keyboard focus containment.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path)
    parser.add_argument("--artifacts", type=Path)
    parser.add_argument("--local-url")
    asyncio.run(main(parser.parse_args()))
