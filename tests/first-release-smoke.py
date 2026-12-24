"""Focused browser checks for the first-release daily-management workflow.

Only local synthetic records are used. No payment, message or external service
is contacted. These assertions cover UI behavior, not server authorization.
"""

import argparse
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright, expect

import smoke as base


EXPENSE_TITLE = "QA İlk sürüm ortak alan masrafı"
PUBLIC_TITLE = "QA Paylaşılan yıllık bakım işi"
EDITED_TITLE = "QA Paylaşılan yıllık bakım işi güncel"
PRIVATE_TITLE = "QA Yönetim içi yıllık hazırlık"
PRIVATE_OWNER = "QA Gizli Operasyon Sorumlusu"
PRIVATE_NOTE = "QA Sadece yönetimde kalacak teklif notu"
ANNUAL_KEY = "yonetir-annual-plan-v1"


async def fill(page, form_id, values):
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


async def submit(page, form_id, values):
    await fill(page, form_id, values)
    await page.locator(f'button[type="submit"][form="{form_id}"]').click()


async def no_meters(page, role):
    await expect(page.locator('[data-go="meters"]')).to_have_count(0)
    await expect(page.locator('.mobile-nav [data-go="meters"]')).to_have_count(0)
    assert "Son sayaç kaydı" not in await page.locator("main").inner_text(), role
    assert "Sayaç kontrolleri" not in await page.locator("main").inner_text(), role


async def at_desktop(page):
    await page.set_viewport_size({"width": 1440, "height": 1000})


async def navigate(page, destination):
    # Use the actual mobile menu when a route is not one of its four shortcuts.
    if await page.locator(".mobile-nav").is_visible():
        direct = page.locator(f'.mobile-nav [data-go="{destination}"]')
        if await direct.count():
            await direct.click()
            return
        await page.locator('.mobile-nav [data-action="navToggle"]').click()
    await base.go(page, destination)


async def check_sizes(page, label, artifacts=None):
    for width in (320, 390, 1440):
        await page.set_viewport_size({"width": width, "height": 1000})
        await page.evaluate("window.scrollTo(0, 0)")
        await page.mouse.move(0, 0)
        sizes = await page.evaluate("""() => ({
            viewport: innerWidth,
            document: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth)
        })""")
        assert sizes["document"] <= sizes["viewport"] + 1, f"{label}: {sizes}"
        if artifacts:
            artifacts.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=artifacts / f"{label}-{width}.png", animations="disabled")
    await at_desktop(page)


async def check_expenses(page, artifacts):
    await base.go(page, "expenses")
    await expect(page.locator(".page-expenses")).to_be_visible()
    await check_sizes(page, "expenses", artifacts)
    total = page.locator(".gov-total-expenses")
    initial = int(await total.get_attribute("data-cents"))
    await page.locator('[data-action="govExpense"]').first.click()
    await submit(page, "form-gov-expense", {
        "title": EXPENSE_TITLE,
        "date": "2026-12-18",
        "supplier": "QA Sentetik Temizlik Tedarikçisi",
        "amount": "1.234,56",
        "note": "İlk sürüm tarayıcı kontrolü; sentetik kayıt.",
    })
    await expect(page.locator(".page-expenses")).to_be_visible()
    row = page.locator("[data-gov-expense]").filter(has_text=EXPENSE_TITLE)
    await expect(row).to_have_count(1)
    await expect(total).to_have_attribute("data-cents", str(initial + 123456))
    await page.reload()
    await expect(page.locator(".page-expenses")).to_be_visible()
    await expect(row).to_have_count(1)
    await expect(total).to_have_attribute("data-cents", str(initial + 123456))

    await page.locator("#governance-expense-filter").select_option("missing")
    await expect(row).to_have_count(1)
    await page.locator("#governance-expense-filter").select_option("all")

    await page.locator('[data-action="govReview"]').click()
    await expect(page.locator('[data-gov-expense]')).to_have_count(3)
    await expect(page.locator('.df-table .matched')).to_have_count(0)
    await page.locator('[data-action="govReview"]').click()
    await expect(page.locator('[data-gov-expense]')).to_have_count(4)
    await expect(page.locator('.df-insights summary')).to_contain_text("masraf kaydı yok")
    await page.locator('[data-action="govExpense"]').first.click()
    await submit(page, "form-gov-expense", {
        "title": "İkinci alım", "date": "2026-12-18",
        "supplier": "QA Sentetik Temizlik Tedarikçisi.", "amount": "1234,56",
    })
    await expect(total).to_have_attribute("data-cents", str(initial + 123456))
    await page.locator('[data-confirm-expense]').check()
    await page.locator('button[form="form-gov-expense"]').click()
    await expect(total).to_have_attribute("data-cents", str(initial + 246912))
    async def period(value):
        await page.locator('#governance-period').evaluate(
            "(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))}",value)
    await period("2027-01")
    await page.locator('[data-action="govExpense"]').first.click()
    await submit(page, "form-gov-expense", {
        "title": "Ocak alımı", "date": "2027-01-18",
        "supplier": "QA Sentetik Temizlik Tedarikçisi", "amount": "1234,56",
    })
    await expect(page.locator('.df-insights summary')).to_contain_text("azalış")
    await page.locator('.df-insights summary').click()
    await expect(page.locator('.df-rank').filter(has_text="QA Sentetik")).to_contain_text("2.469,12")
    await page.set_viewport_size({"width":320,"height":700})
    assert await page.evaluate("document.body.scrollWidth<=innerWidth")
    await at_desktop(page)
    await period("2026-12")

    await base.go(page, "finance")
    await expect(page.locator(".page-finance .chart-wrap")).to_have_count(0)
    await no_meters(page, "admin finance")


async def create_plan(page, values):
    await page.locator('[data-action="annualNew"]').first.click()
    await submit(page, "form-annual-work", values)
    await expect(page.locator(".page-annual")).to_be_visible()
    await expect(page.locator("#form-annual-work")).to_have_count(0)


async def check_annual_admin(page, artifacts):
    await base.go(page, "annual")
    await expect(page.locator("#annual-year")).to_have_value("2027")
    await check_sizes(page, "annual-admin", artifacts)
    initial_cards = await page.locator("[data-annual-work]").count()
    await create_plan(page, {
        "title": PUBLIC_TITLE,
        "category": "maintenance",
        "date": "2027-03-18",
        "owner": PRIVATE_OWNER,
        "budget": "98.765,43",
        "note": PRIVATE_NOTE,
        "status": "planned",
        "published": True,
    })
    await expect(page.locator("[data-annual-work]")).to_have_count(initial_cards + 1)
    public = page.locator("[data-annual-work]").filter(has_text=PUBLIC_TITLE)
    public_id = await public.get_attribute("data-annual-work")
    await expect(public).to_contain_text(PRIVATE_OWNER)
    await expect(public).to_contain_text("98.765,43")
    await expect(public).to_contain_text(PRIVATE_NOTE)
    await public.locator('[data-action="annualEdit"]').click()
    await submit(page, "form-annual-work", {
        "title": EDITED_TITLE,
        "date": "2027-03-19",
        "status": "in_progress",
    })
    edited = page.locator(f'[data-annual-work="{public_id}"]')
    await expect(edited).to_contain_text(EDITED_TITLE)
    await expect(edited).to_contain_text("Devam ediyor")
    await page.reload()
    await expect(edited).to_contain_text(EDITED_TITLE)
    await expect(edited).to_contain_text(PRIVATE_NOTE)

    await create_plan(page, {
        "title": PRIVATE_TITLE,
        "category": "other",
        "date": "2027-04-20",
        "owner": PRIVATE_OWNER,
        "budget": "2500",
        "note": PRIVATE_NOTE,
        "status": "planned",
        "published": False,
    })
    private = page.locator("[data-annual-work]").filter(has_text=PRIVATE_TITLE)
    await expect(private).to_have_count(1)
    await page.locator('[data-action="annualMonth"][data-id="03"]').click()
    await expect(edited).to_have_count(1)
    await expect(private).to_have_count(0)
    await page.locator('[data-action="annualMonth"][data-id="all"]').click()
    await expect(private).to_have_count(1)

    await page.locator("#annual-year").fill("2028")
    await page.locator("#annual-year").press("Tab")
    await expect(page.locator("[data-annual-work]")).to_have_count(0)
    await expect(page.locator(".annual-empty")).to_be_visible()
    await page.locator("#annual-year").fill("2027")
    await page.locator("#annual-year").press("Tab")
    await expect(edited).to_have_count(1)
    await no_meters(page, "admin annual")
    return public_id


async def check_readonly_plan(page, role, public_id, artifacts):
    await no_meters(page, role)
    await check_sizes(page, f"{role}-home", artifacts)
    await base.go(page, "annual")
    await expect(page.locator(f'[data-annual-work="{public_id}"]')).to_contain_text(EDITED_TITLE)
    await expect(page.locator("[data-annual-work]").filter(has_text=PRIVATE_TITLE)).to_have_count(0)
    await expect(page.locator('[data-action="annualNew"]')).to_have_count(0)
    await expect(page.locator('[data-action="annualEdit"]')).to_have_count(0)
    text = await page.locator(".annual-workspace").inner_text()
    for private in (PRIVATE_OWNER, PRIVATE_NOTE, "98.765,43", "Tahmini bütçe"):
        assert private not in text, f"{role} plan exposed private field: {private}"
    before = await page.evaluate("key => localStorage.getItem(key)", ANNUAL_KEY)
    await page.evaluate("""() => {
        const button = document.createElement('button');
        button.id = 'qa-denied-plan-edit';
        button.dataset.action = 'annualNew';
        button.textContent = 'QA role guard';
        document.body.append(button);
    }""")
    # This synthetic control exercises the delegated action guard rather than
    # pointer geometry; it is intentionally not part of the application layout.
    await page.locator("#qa-denied-plan-edit").dispatch_event("click")
    await expect(page.locator("#form-annual-work")).to_have_count(0)
    assert await page.evaluate("key => localStorage.getItem(key)", ANNUAL_KEY) == before
    await page.locator("#qa-denied-plan-edit").evaluate("el => el.remove()")
    await check_sizes(page, f"annual-{role}", artifacts)
    await page.set_viewport_size({"width": 390, "height": 844})
    await navigate(page, "tickets")
    await expect(page.locator(".page-tickets")).to_be_visible()
    await navigate(page, "annual")
    await expect(page.locator(".page-annual")).to_be_visible()
    await no_meters(page, role)
    await at_desktop(page)


async def main(args):
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(
            headless=True, executable_path=args.chromium_executable, args=["--no-sandbox"]
        )
        context = await browser.new_context(
            viewport={"width": 1440, "height": 1000}, locale="tr-TR",
            timezone_id="Europe/Istanbul", reduced_motion="reduce"
        )
        await context.route("**/*", base.serve_preview)
        page = await context.new_page()
        page.set_default_timeout(5000)
        errors = []
        context.on("weberror", lambda error: errors.append(str(error.error)))
        await page.goto(base.ORIGIN)
        await base.enter(page, "admin")
        await no_meters(page, "admin")
        await check_sizes(page, "admin-home", args.artifacts)
        first_routes = await page.locator(".sidebar .nav-link").evaluate_all(
            "links => links.slice(0, 5).map(link => link.dataset.go)"
        )
        assert first_routes == ["overview", "dues", "expenses", "annual", "tickets"], first_routes
        await check_expenses(page, args.artifacts)
        public_id = await check_annual_admin(page, args.artifacts)
        await base.leave(page, "changeSession")
        await base.enter(page, "resident")
        await check_readonly_plan(page, "resident", public_id, args.artifacts)
        await base.leave(page, "changeSession")
        await base.enter(page, "field")
        await check_readonly_plan(page, "field", public_id, args.artifacts)
        assert not errors, f"JavaScript errors: {errors}"
        await browser.close()
    print("PASS: first-release navigation; expense create/total/return/reload; annual create/edit/year/month/persistence; resident and field published-only read views; no meter UI; 320/390/1440 layouts and mobile routes.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path)
    parser.add_argument("--artifacts", type=Path)
    asyncio.run(main(parser.parse_args()))
