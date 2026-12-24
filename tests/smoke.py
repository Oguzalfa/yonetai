"""Browser smoke checks for the PIST Yönetir static demo."""

import argparse
import asyncio
import re
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect


ROOT = Path(__file__).resolve().parent.parent
ORIGIN = "http://localhost:8080"
WIDTHS = (320, 375, 390, 430, 768, 1024, 1440)
ADMIN_VIEWS = (
    "overview", "units", "dues", "expenses", "annual", "owners", "decisions", "finance", "bank", "tickets", "visitors",
    "moves", "bookings", "news", "polls", "documents", "services", "settings",
    "governance", "audit", "advisory", "premium", "paperwork",
)
TICKET_TITLE = "Saha akışı arıza kaydı"
COMPLETION_NOTE = "Bağlantı düzeltildi ve kontrol edildi."
ASSETS = {
    "/studio.js": ("studio.js", "text/javascript"),
    "/studio.css": ("studio.css", "text/css"),
    "/scan.js": ("scan.js", "text/javascript"),
    "/scan.css": ("scan.css", "text/css"),
    "/": ("index.html", "text/html; charset=utf-8"),
    "/style.css": ("style.css", "text/css; charset=utf-8"),
    "/workspace-theme.css": ("workspace-theme.css", "text/css; charset=utf-8"),
    "/resident-experience.css": ("resident-experience.css", "text/css; charset=utf-8"),
    "/premium-interface.css": ("premium-interface.css", "text/css; charset=utf-8"),
    "/premium-dashboard.css": ("premium-dashboard.css", "text/css; charset=utf-8"),
    "/premium-resident.css": ("premium-resident.css", "text/css; charset=utf-8"),
    "/assets/yonetir-residence.webp": ("assets/yonetir-residence.webp", "image/webp"),
    "/assets/fonts/manrope-regular.woff": ("assets/fonts/manrope-regular.woff", "font/woff"),
    "/assets/fonts/manrope-bold.woff": ("assets/fonts/manrope-bold.woff", "font/woff"),
    "/app.js": ("app.js", "text/javascript; charset=utf-8"),
    "/arrears-workflows.js": ("arrears-workflows.js", "text/javascript; charset=utf-8"),
    "/arrears-ui.js": ("arrears-ui.js", "text/javascript; charset=utf-8"),
    "/arrears.css": ("arrears.css", "text/css; charset=utf-8"),
    "/building-rules.js": ("building-rules.js", "text/javascript; charset=utf-8"),
    "/building-rules-ui.js": ("building-rules-ui.js", "text/javascript; charset=utf-8"),
    "/building-rules.css": ("building-rules.css", "text/css; charset=utf-8"),
    "/governance.js": ("governance.js", "text/javascript; charset=utf-8"),
    "/governance-ui.js": ("governance-ui.js", "text/javascript; charset=utf-8"),
    "/daily-finance-ui.js": ("daily-finance-ui.js", "text/javascript; charset=utf-8"),
    "/daily-finance.css": ("daily-finance.css", "text/css; charset=utf-8"),
    "/annual-plan.js": ("annual-plan.js", "text/javascript; charset=utf-8"),
    "/annual-plan-ui.js": ("annual-plan-ui.js", "text/javascript; charset=utf-8"),
    "/annual-plan.css": ("annual-plan.css", "text/css; charset=utf-8"),
    "/owners-guide-data.js": ("owners-guide-data.js", "text/javascript; charset=utf-8"),
    "/owners-guide-ui.js": ("owners-guide-ui.js", "text/javascript; charset=utf-8"),
    "/owners-guide.css": ("owners-guide.css", "text/css; charset=utf-8"),
    "/building-setup.js": ("building-setup.js", "text/javascript; charset=utf-8"),
    "/building-setup.css": ("building-setup.css", "text/css; charset=utf-8"),
    "/decision-voting.js": ("decision-voting.js", "text/javascript; charset=utf-8"),
    "/decision-voting-ui.js": ("decision-voting-ui.js", "text/javascript; charset=utf-8"),
    "/decision-voting-controller.js": ("decision-voting-controller.js", "text/javascript; charset=utf-8"),
    "/decision-voting-print.js": ("decision-voting-print.js", "text/javascript; charset=utf-8"),
    "/decision-voting.css": ("decision-voting.css", "text/css; charset=utf-8"),
    "/governance.css": ("governance.css", "text/css; charset=utf-8"),
    "/advisory.js": ("advisory.js", "text/javascript; charset=utf-8"),
    "/advisory-ui.js": ("advisory-ui.js", "text/javascript; charset=utf-8"),
    "/advisory-controller.js": ("advisory-controller.js", "text/javascript; charset=utf-8"),
    "/advisory.css": ("advisory.css", "text/css; charset=utf-8"),
    "/plans.js": ("plans.js", "text/javascript; charset=utf-8"),
    "/legal-rules.js": ("legal-rules.js", "text/javascript; charset=utf-8"),
    "/premium.js": ("premium.js", "text/javascript; charset=utf-8"),
    "/premium.css": ("premium.css", "text/css; charset=utf-8"),
    "/document-workflows.js": ("document-workflows.js", "text/javascript; charset=utf-8"),
    "/document-templates.js": ("document-templates.js", "text/javascript; charset=utf-8"),
    "/document-controller.js": ("document-controller.js", "text/javascript; charset=utf-8"),
    "/document-workspace.css": ("document-workspace.css", "text/css; charset=utf-8"),
    "/document-print.css": ("document-print.css", "text/css; charset=utf-8"),
    "/favicon.svg": ("favicon.svg", "image/svg+xml"),
    "/logo.svg": ("logo.svg", "image/svg+xml"),
    "/logo-lockup.svg": ("logo-lockup.svg", "image/svg+xml"),
}


async def serve_preview(route):
    url = urlsplit(route.request.url)
    asset = ASSETS.get(url.path)
    if url.path.startswith("/marka/"):
        candidate = (ROOT / url.path.lstrip("/")).resolve()
        if candidate.is_relative_to(ROOT / "marka") and candidate.is_file():
            content_types = {".png": "image/png", ".svg": "image/svg+xml"}
            if candidate.suffix in content_types:
                asset = (candidate, content_types[candidate.suffix])
    if f"{url.scheme}://{url.netloc}" != ORIGIN or asset is None:
        await route.abort()
        return
    file, content_type = asset
    await route.fulfill(path=ROOT / file, content_type=content_type)


async def enter(page, role):
    group = "resident" if role == "resident" else "management"
    await page.locator(f'[data-entry-role="{group}"]').click()
    await page.locator(f'[data-demo-role="{role}"]').click()


async def leave(page, action):
    await page.get_by_label("Demo hesap menüsü").click()
    await page.locator(f'[data-action="{action}"]').click()
    await expect(page.locator('[data-entry-role="management"]')).to_be_visible()
    await expect(page.locator(".sidebar")).to_have_count(0)


async def go(page, destination):
    target = page.locator(f'.sidebar .nav-link[data-go="{destination}"]')
    group = target.locator('xpath=ancestor::details')
    if await group.count() and not await group.evaluate('(node) => node.open'):
        await group.locator('summary').click()
    await target.click()


async def check_widths(page, label):
    for width in WIDTHS:
        await page.set_viewport_size({"width": width, "height": 844})
        overflow = await page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        assert not overflow, f"Horizontal overflow on {label} at {width}px"


async def make_booking(page, booking_date):
    await page.locator('[data-action="newBooking"]').first.click()
    form = page.locator("#form-booking")
    await form.locator('[name="resource"]').select_option("Spor Salonu")
    await form.locator('[name="date"]').fill(booking_date)
    await form.locator('[name="time"]').select_option("12:00")
    await form.locator('[name="note"]').fill("Rol akışı kontrolü")
    await page.locator('[form="form-booking"]').click()


async def screen(page, artifacts, filename):
    if artifacts:
        artifacts.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=artifacts / filename, full_page=True, animations="disabled")


async def check_management(page, artifacts):
    await expect(page.locator("h1")).to_have_text("Yönetim merkezi")
    await expect(page.locator(".work-stat").nth(0)).to_contain_text("₺31.250")
    await expect(page.locator(".work-stat").nth(2)).to_contain_text("24.450")
    await expect(page.locator(".work-percentage")).to_contain_text("%58")
    await page.locator('.work-stat[data-action="dashboardDues"][data-id="Gecikti"]').click()
    await expect(page.locator(".data-table tbody tr")).to_have_count(2)
    await expect(page.locator(".data-table tbody")).to_contain_text("B-21")
    await expect(page.locator(".data-table tbody")).to_contain_text("C-21")
    for destination in ADMIN_VIEWS:
        await go(page, destination)
        await expect(page.locator("h1")).to_have_count(1)

    await go(page, "overview")
    await screen(page, artifacts, "desktop-dashboard.png")
    await page.locator('[data-action="newOperation"]').click()
    await expect(page.locator(".quick-modal-btn")).to_have_count(5)
    await page.keyboard.press("Escape")
    await expect(page.locator(".modal")).to_have_count(0)

    await go(page, "bank")
    await page.locator('[data-action="matchBank"]').first.click()
    await expect(page.get_by_text("Eşleştirildi", exact=True).first).to_be_visible()
    await go(page, "overview")
    await expect(page.locator(".work-stat").nth(0)).to_contain_text("₺35.750")
    await expect(page.locator(".work-percentage")).to_contain_text("%66")
    await expect(page.locator(".work-count")).to_have_text("6")

    search = page.locator("#global-search")
    await search.fill("asansör")
    await search.press("Enter")
    await page.locator('.search-results [data-go="tickets"]').first.click()
    await expect(page.locator("h1")).to_have_text("Talepler ve İşler")

    await go(page, "moves")
    await page.locator('[data-action="newMove"]').first.click()
    await page.locator('#form-move [name="date"]').fill((date.today() + timedelta(days=12)).isoformat())
    await page.locator('#form-move [name="note"]').fill("Duman testi taşınma kaydı")
    await page.locator('[form="form-move"]').click()
    await expect(page.get_by_text("Duman testi taşınma kaydı")).to_be_visible()

    await go(page, "documents")
    await page.locator('[data-action="newDocument"]').click()
    await page.locator('#form-document [name="title"]').fill("Bakım özeti")
    await page.locator('#form-document [name="body"]').fill("Talep incelendi ve bakım planlandı.")
    await page.locator('[form="form-document"]').click()
    await expect(page.get_by_text("Bakım özeti", exact=True)).to_be_visible()


async def check_resident(page, artifacts):
    await expect(page.locator('.sidebar [data-go="resident"]')).to_have_attribute("aria-current", "page")
    await expect(page.locator(".sidebar [data-go='bank']")).to_have_count(0)

    await go(page, "documents")
    await expect(page.get_by_text("Bakım özeti", exact=True)).to_be_visible()
    await go(page, "polls")
    await page.locator("[data-vote]").first.click()
    await expect(page.get_by_text("Katıldınız")).to_be_visible()
    await expect(page.locator("[data-vote]")).to_have_count(0)

    await go(page, "dues")
    dues = page.locator("section").filter(has=page.get_by_role("heading", name="Dönem aidatı"))
    original_status = await dues.locator(".pill").text_content()
    await page.locator('[data-action="pay"]').click()
    await page.locator('[data-action="simulatePay"]').click()
    await expect(page.get_by_text("Demo onayı", exact=True)).to_be_visible()
    await expect(dues.locator(".pill")).to_have_text(original_status)

    await expect(page.locator('.sidebar [data-go="meters"]')).to_have_count(0)

    await go(page, "visitors")
    await page.locator('[data-action="newVisitor"]').click()
    visitor = page.locator("#form-visitor")
    await expect(visitor.locator('[name="unit"]')).to_have_value("B-08")
    await visitor.locator('[name="name"]').fill("Demo Ziyaretçi")
    await page.locator('[form="form-visitor"]').click()
    invite = page.get_by_role("row").filter(has_text="Demo Ziyaretçi")
    await expect(invite.get_by_role("cell").nth(3)).to_have_text(re.compile(r"^\d{6}$"))

    await go(page, "tickets")
    await page.locator('[data-action="newTicket"]').click()
    await page.locator('#form-ticket [name="title"]').fill(TICKET_TITLE)
    await page.locator('#form-ticket [name="desc"]').fill("B-08 için yeni bir örnek teknik talep.")
    await page.locator('[form="form-ticket"]').click()
    await expect(page.locator(".news-card").filter(has_text=TICKET_TITLE)).to_contain_text("Yeni")

    await go(page, "bookings")
    booking_date = (date.today() + timedelta(days=7)).isoformat()
    await make_booking(page, booking_date)
    booking = page.locator(".record-row").filter(has_text="Rol akışı kontrolü")
    await expect(booking).to_contain_text("Onay bekliyor")
    await make_booking(page, booking_date)
    await expect(page.locator("#toast")).to_contain_text("zaten var")
    await page.keyboard.press("Escape")
    await expect(booking).to_have_count(1)

    await go(page, "resident")
    await check_widths(page, "resident home")
    await page.set_viewport_size({"width": 390, "height": 844})
    await screen(page, artifacts, "mobile-resident.png")
    await page.locator('.mobile-nav [data-action="navToggle"]').click()
    await expect(page.locator(".sidebar.open")).to_have_count(1)
    await go(page, "bookings")
    await expect(page.locator(".sidebar.open")).to_have_count(0)
    await expect(page.locator("h1")).to_contain_text("Rezervasyon")
    await screen(page, artifacts, "mobile-reservations.png")
    await page.set_viewport_size({"width": 1440, "height": 900})


async def assign_ticket(page):
    await go(page, "tickets")
    ticket = page.locator(".kanban-card").filter(has_text=TICKET_TITLE)
    await ticket.locator('[data-action="assignTicket"]').click()
    await page.locator('#form-ticket-assign [name="owner"]').select_option("Teknik Ekip")
    await page.locator('[form="form-ticket-assign"]').click()
    await expect(ticket).to_contain_text("Teknik Ekip")


async def check_field(page):
    await expect(page.locator('.sidebar [data-go="field"]')).to_have_attribute("aria-current", "page")
    await expect(page.locator(".sidebar [data-go='bank']")).to_have_count(0)
    await go(page, "tickets")
    ticket = page.locator(".kanban-card").filter(has_text=TICKET_TITLE)
    await ticket.get_by_role("button", name="İşe Başla").click()
    await ticket.get_by_role("button", name="Tamamla").click()
    await page.locator('#form-ticket-complete [name="note"]').fill(COMPLETION_NOTE)
    await page.locator('[form="form-ticket-complete"]').click()
    await expect(page.locator(".activity").filter(has_text=TICKET_TITLE)).to_contain_text(COMPLETION_NOTE)


async def check_remote_meters(page, scope, units):
    await go(page, "meters")
    panel = page.locator(f'#remote-meter-sample[data-scope="{scope}"]')
    async with page.expect_response(f"**/api/meter-readings?scope={scope}") as pending:
        await panel.locator('[data-action="loadRemoteMeters"]').click()
    response = await pending.value
    assert response.ok, f"Meter API returned {response.status} for {scope}"
    await expect(panel.locator("#remote-meter-status")).to_contain_text("Örnek sayaç paketi alındı")
    await expect(panel.locator(".remote-meter-meta")).to_contain_text("DEMO-GW-01")
    rows = panel.locator("tr[data-reading-unit]")
    displayed_units = await rows.evaluate_all("(rows) => rows.map((row) => row.dataset.readingUnit)")
    assert set(displayed_units) == units, f"Unexpected {scope} meter units: {displayed_units}"
    await expect(panel.locator('tr[data-reading-status="review"]').first).to_be_visible()


async def main(args):
    base_url = args.local_url or ORIGIN
    base_origin = urlsplit(base_url)

    async def only_local_requests(route):
        url = urlsplit(route.request.url)
        if (url.scheme, url.netloc) == (base_origin.scheme, base_origin.netloc):
            await route.continue_()
        else:
            await route.abort()

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True, executable_path=args.chromium_executable)
        context = await browser.new_context(viewport={"width": 1440, "height": 900}, locale="tr-TR", timezone_id="Europe/Istanbul")
        await context.route("**/*", only_local_requests if args.local_url else serve_preview)
        page = await context.new_page()
        page.set_default_timeout(5000)
        errors = []
        context.on("weberror", lambda error: errors.append(str(error.error)))
        await page.goto(base_url)
        await expect(page.locator('[data-demo-role="admin"]')).to_be_visible()
        await expect(page.locator('[data-demo-role="field"]')).to_be_visible()
        await check_widths(page, "demo entry")
        await enter(page, "admin")
        await page.reload()
        await expect(page.locator("h1")).to_have_text("Yönetim merkezi")
        new_tab = await context.new_page()
        await new_tab.goto(base_url)
        await expect(new_tab.locator('[data-demo-role="admin"]')).to_be_visible()
        await new_tab.close()

        await check_management(page, args.artifacts)
        if args.local_url and await page.locator('.sidebar [data-go="meters"]').count():
            await check_remote_meters(page, "site", {"A-03", "B-08", "C-21"})
        await leave(page, "changeSession")
        await enter(page, "resident")
        await check_resident(page, args.artifacts)
        if args.local_url and await page.locator('.sidebar [data-go="meters"]').count():
            await check_remote_meters(page, "resident", {"B-08"})
        await leave(page, "logout")
        await page.reload()
        await expect(page.locator('[data-entry-role="resident"]')).to_be_visible()
        await expect(page.locator(".sidebar")).to_have_count(0)

        await enter(page, "admin")
        await go(page, "bookings")
        booking = page.locator(".record-row").filter(has_text="Rol akışı kontrolü")
        await booking.locator('[data-action="approveBooking"]').click()
        await expect(booking).to_contain_text("Onaylandı")
        await assign_ticket(page)
        await leave(page, "changeSession")
        await enter(page, "field")
        await check_field(page)
        await leave(page, "changeSession")
        await enter(page, "resident")
        await go(page, "bookings")
        await expect(booking).to_contain_text("Onaylandı")
        await go(page, "tickets")
        ticket = page.locator(".news-card").filter(has_text=TICKET_TITLE)
        await expect(ticket).to_contain_text("Tamamlandı")
        await expect(ticket).to_contain_text(COMPLETION_NOTE)
        await leave(page, "logout")
        assert not errors, f"JavaScript errors: {errors}"
        await browser.close()
        print("PASS: three demo roles, sessions, resident actions, management approvals, field handoff, mobile navigation and seven viewport widths.")
        if args.local_url:
            print("PASS: application flows loaded from the local HTTP server. Meter UI is excluded from the first release.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path, help="Path to an existing Chromium-compatible browser.")
    parser.add_argument("--artifacts", type=Path, help="Directory for optional screenshots.")
    parser.add_argument("--local-url", help="Local Node demo URL for meter API and browser integration checks.")
    asyncio.run(main(parser.parse_args()))
