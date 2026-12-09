"""Focused regressions for browser storage conflicts and advisory optional notes.

Fault injection changes only disposable browser-context localStorage. The test
does not send external messages, payments, notices or legal filings.
"""

import argparse
import asyncio
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

import smoke as base


MODULES = (
    {
        "page": "governance", "key": "yonetir-governance-v1",
        "action": "govMeeting", "reload": "govReload",
        "form": "form-gov-meeting", "error": "[data-gov-error]",
        "record": "[data-gov-meeting]", "collection": "meetings",
    },
    {
        "page": "advisory", "key": "yonetir-advisory-v1",
        "action": "svcNewCase", "reload": "svcReload",
        "form": "form-svc-newcase", "error": "[data-svc-error]",
        "record": "[data-svc-case]", "collection": "cases",
    },
)
ADVISORY = MODULES[1]


async def storage_raw(page, module):
    return await page.evaluate("key => localStorage.getItem(key)", module["key"])


async def open_draft(page, module, title):
    await page.locator(f'[data-action="{module["action"]}"]').first.click()
    form = page.locator(f'#{module["form"]}')
    await expect(form).to_be_visible()
    await form.locator('[name="title"]').fill(title)
    if module["page"] == "governance":
        await form.locator('[name="date"]').fill("2026-12-10")
        await form.locator('[name="agenda"]').fill("Sentetik depolama koruması kontrolü.")
    else:
        await form.locator('[name="unit"]').fill("B-08")
        await form.locator('[name="topic"]').select_option("debt")
        await form.locator('[name="amount"]').fill("100,00")
    return form


async def submit_draft(page, module):
    await page.locator(f'[form="{module["form"]}"]').click()


async def save_draft(page, module, title):
    form = await open_draft(page, module, title)
    await submit_draft(page, module)
    await expect(form).to_have_count(0)
    await expect(page.locator(module["record"]).filter(has_text=title)).to_have_count(1)


async def start_module(page, module, role="admin"):
    await base.enter(page, role)
    await base.go(page, module["page"])


async def check_empty_startup(page, module):
    # Reload makes the empty value present before either controller is created.
    await page.evaluate("key => localStorage.setItem(key, '')", module["key"])
    await page.reload()
    await start_module(page, module)
    await expect(page.locator("h1")).to_have_text("Kayıtlar açılamadı")
    await expect(page.locator('.page [role="alert"]')).to_contain_text("korundu")
    await expect(page.locator(f'[data-action="{module["action"]}"]')).to_have_count(0)
    assert await storage_raw(page, module) == "", "Empty corruption was replaced by a seed"
    await page.locator(f'[data-action="{module["reload"]}"]').click()
    await expect(page.locator("h1")).to_have_text("Kayıtlar açılamadı")
    assert await storage_raw(page, module) == "", "Retry replaced the original empty bytes"


async def check_changed_raw_during_form(page, module, mutation):
    await start_module(page, module)
    await save_draft(page, module, f'QA başlangıç {module["page"]} {mutation}')
    original = await storage_raw(page, module)
    stored = json.loads(original)
    pending_title = f'QA korunacak taslak {module["page"]} {mutation}'
    form = await open_draft(page, module, pending_title)

    if mutation == "same-revision":
        changed = json.dumps({"revision": stored["revision"]}, separators=(",", ":"))
        # Same-tab writes do not emit a storage event: exact raw comparison must
        # catch this even though the revision is unchanged.
        await page.evaluate(
            "({key,value}) => localStorage.setItem(key,value)",
            {"key": module["key"], "value": changed},
        )
    else:
        changed = None
        await page.evaluate("key => localStorage.removeItem(key)", module["key"])

    await submit_draft(page, module)
    await expect(form).to_be_visible()
    await expect(form.locator('[name="title"]')).to_have_value(pending_title)
    await expect(page.locator(module["error"])).to_contain_text("Formu kapatıp yeniden açın")
    assert await storage_raw(page, module) == changed, f'{module["page"]} overwrote {mutation}'
    await expect(page.locator(module["record"]).filter(has_text=pending_title)).to_have_count(0)

    await page.keyboard.press("Escape")
    await expect(form).to_have_count(0)
    assert await storage_raw(page, module) == changed, "Closing the form changed the stored bytes"
    if mutation == "same-revision":
        await expect(page.locator("h1")).to_have_text("Kayıtlar açılamadı")
    else:
        # A deleted key may be displayed as a fresh demo, but it must stay absent
        # until the user explicitly creates a new record.
        await expect(page.locator(module["record"]).filter(has_text=pending_title)).to_have_count(0)


async def check_advisory_real_second_tab(page, context, base_url):
    await start_module(page, ADVISORY)
    await save_draft(page, ADVISORY, "QA iki sekme başlangıcı")
    pending_title = "QA ilk sekmede korunan dosya"
    form = await open_draft(page, ADVISORY, pending_title)
    await page.evaluate("""key => {
        window.__qaAdvisoryStorageEventSeen = false;
        window.addEventListener('storage', event => {
            if (event.key === key) window.__qaAdvisoryStorageEventSeen = true;
        });
    }""", ADVISORY["key"])

    second = await context.new_page()
    await second.goto(base_url)
    await start_module(second, ADVISORY)
    second_title = "QA ikinci sekmenin saklanan dosyası"
    await save_draft(second, ADVISORY, second_title)
    committed = await storage_raw(second, ADVISORY)
    await page.wait_for_function("window.__qaAdvisoryStorageEventSeen === true")

    await submit_draft(page, ADVISORY)
    await expect(form).to_be_visible()
    await expect(form.locator('[name="title"]')).to_have_value(pending_title)
    await expect(page.locator(ADVISORY["error"])).to_contain_text("Dosya kayıtları değişti")
    assert await storage_raw(page, ADVISORY) == committed, "Stale form overwrote the other tab"

    await page.keyboard.press("Escape")
    await expect(page.locator(ADVISORY["record"]).filter(has_text=second_title)).to_have_count(1)
    await expect(page.locator(ADVISORY["record"]).filter(has_text=pending_title)).to_have_count(0)
    await save_draft(page, ADVISORY, pending_title)
    recovered = json.loads(await storage_raw(page, ADVISORY))
    committed_store = json.loads(committed)
    assert recovered["revision"] == committed_store["revision"] + 1
    assert len(recovered["cases"]) == len(committed_store["cases"]) + 1
    titles = {item["title"] for item in recovered["cases"]}
    assert {second_title, pending_title} <= titles, "Recovery lost a successfully saved case"
    await second.close()


async def check_optional_advisory_next_action(page):
    await start_module(page, ADVISORY, "advisor")
    case_id = "advisory-demo-b21"
    await page.locator(f'[data-action="svcSelect"][data-id="{case_id}"]').click()
    await page.locator('[data-action="svcNote"]').click()
    form = page.locator("#form-svc-note")
    next_action = form.locator('[name="nextAction"]')
    original_next_action = await next_action.input_value()
    assert original_next_action, "Regression fixture needs an existing next action"
    message = "QA isteğe bağlı sonraki adım boş bırakıldı; mevcut iş korunmalı."
    await form.locator('[name="message"]').fill(message)
    await next_action.fill("")
    await page.locator('[form="form-svc-note"]').click()
    await expect(form).to_have_count(0)
    await expect(page.locator("#svc-case-detail")).to_contain_text(message)
    await expect(page.locator(".svc-next p")).to_have_text(original_next_action)
    saved = json.loads(await storage_raw(page, ADVISORY))
    case = next(item for item in saved["cases"] if item["id"] == case_id)
    assert case["nextAction"] == original_next_action
    assert case["notes"][-1]["message"] == message
    assert case["notes"][-1]["nextAction"] == original_next_action
    await page.reload()
    await page.locator(f'[data-action="svcSelect"][data-id="{case_id}"]').click()
    await expect(page.locator("#svc-case-detail")).to_contain_text(message)
    await expect(page.locator(".svc-next p")).to_have_text(original_next_action)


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
        errors = []

        async def scenario(check, *values):
            context = await browser.new_context(
                viewport={"width": 1440, "height": 900}, locale="tr-TR", timezone_id="Europe/Istanbul",
            )
            context.on("weberror", lambda error: errors.append(str(error.error)))
            await context.route("**/*", only_local_requests if args.local_url else base.serve_preview)
            page = await context.new_page()
            page.set_default_timeout(5000)
            await page.goto(base_url)
            try:
                if check is check_advisory_real_second_tab:
                    await check(page, context, base_url)
                else:
                    await check(page, *values)
            finally:
                await context.close()

        for module in MODULES:
            await scenario(check_empty_startup, module)
            for mutation in ("same-revision", "deleted-key"):
                await scenario(check_changed_raw_during_form, module, mutation)
            print(f'PASS: {module["page"]} empty startup, same-revision corruption and deleted-key overwrite protection.')
        await scenario(check_advisory_real_second_tab)
        print("PASS: advisory real second-tab conflict preserves both records after form recovery.")
        await scenario(check_optional_advisory_next_action)
        print("PASS: advisory note accepts an empty optional next action and preserves the previous action.")
        assert not errors, f"JavaScript errors: {errors}"
        await browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path)
    parser.add_argument("--local-url")
    asyncio.run(main(parser.parse_args()))
