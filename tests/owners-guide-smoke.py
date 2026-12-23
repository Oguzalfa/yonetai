"""Owners guide, isolated building setup and existing paperwork bridges.

All entries are synthetic and local. External requests are intercepted; no
meeting, notice, message, payment or legal filing is performed. These checks
exercise the prototype's interface and scope, not server authorization.
"""

import argparse
import asyncio
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

import smoke as base


SETUP_KEY = "yonetir-building-setup-v1"
DOCUMENT_KEY = "yonetir-document-workflows-v1"
SETUP_ID = "arslan-apartmani-setup"
PRIVATE_ADDRESS = "QA Sentetik Kurulum Sokak No: 16"
PRIVATE_PLAN = "QA-ARSLAN-PLAN-01 / sadece örnek referans"
PRIVATE_AUTHORITY = "QA-ARSLAN-YETKI-01 / sadece örnek referans"


async def stored(page, key):
    return await page.evaluate("key => localStorage.getItem(key)", key)


async def data_without_setup(page):
    return await page.evaluate("""key => Object.fromEntries(
        Object.keys(localStorage).filter(k => k !== key).sort()
            .map(k => [k, localStorage.getItem(k)]))""", SETUP_KEY)


async def navigate(page, destination):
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
        measured = await page.evaluate("""() => ({
            viewport: innerWidth,
            document: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
        })""")
        assert measured["document"] <= measured["viewport"] + 1, f"{label}: {measured}"
        if artifacts:
            artifacts.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=artifacts / f"{label}-{width}.png", animations="disabled")
    await page.set_viewport_size({"width": 1440, "height": 1000})


async def check_sources(page):
    rules = page.locator(".owners-rule")
    await expect(rules).to_have_count(9)
    for index in range(await rules.count()):
        rule = rules.nth(index)
        await rule.locator("summary").click()
        await expect(rule.locator(".owners-rule-body")).to_be_visible()
        source = rule.locator("a")
        await expect(source).to_have_count(1)
        url = urlsplit(await source.get_attribute("href"))
        assert url.scheme == "https" and url.hostname.endswith(".gov.tr"), url
        assert not url.username and not url.password
        await expect(source).to_have_attribute("rel", "noopener noreferrer")
    await check_sizes(page, "owners-expanded-rules")


async def check_setup(page, artifacts):
    before = await data_without_setup(page)
    await base.go(page, "owners")
    await expect(page.locator("h1")).to_have_text("Kat malikleri ve kurallar")
    await expect(page.locator('[data-building-setup]')).to_contain_text("Arslan Apartmanı")
    setup = json.loads(await stored(page, SETUP_KEY))
    assert len(setup["drafts"]) == 1
    draft = setup["drafts"][0]
    assert draft["id"] == SETUP_ID and draft["name"] == "Arslan Apartmanı"
    assert draft["status"] == "draft"
    assert draft["address"] == "" and draft["independentUnitCount"] is None
    assert draft["managementPlanReference"] == "" and draft["authorityReference"] == ""
    assert draft["regime"] == "unconfirmed"
    assert draft["source"] == {"kind": "user_provided_name", "name": "Arslan Apartmanı"}
    assert not any(key in draft for key in ("tenantId", "buildingId", "owners", "manager"))
    assert "Murat Kaya" not in json.dumps(draft, ensure_ascii=False)
    assert await data_without_setup(page) == before, "Setup seed altered existing building records"
    initial = await stored(page, SETUP_KEY)
    await page.reload()
    assert await stored(page, SETUP_KEY) == initial, "Setup seed was duplicated or rewritten"
    await check_sizes(page, "owners-admin", artifacts)
    await check_sources(page)

    await page.locator('[data-action="setupEdit"]').click()
    form = page.locator("#form-building-setup")
    await expect(form.locator('[name="name"]')).to_have_value("Arslan Apartmanı")
    for name in ("address", "independentUnitCount", "managementPlanReference", "authorityReference"):
        await expect(form.locator(f'[name="{name}"]')).to_have_value("")
    await expect(form.locator('[name="regime"]')).to_have_value("unconfirmed")
    await check_sizes(page, "owners-setup-form", artifacts)
    values = {
        "address": PRIVATE_ADDRESS,
        "independentUnitCount": "16",
        "managementPlanReference": PRIVATE_PLAN,
        "authorityReference": PRIVATE_AUTHORITY,
        "regime": "single_building",
    }
    for name, value in values.items():
        field = form.locator(f'[name="{name}"]')
        if name == "regime":
            await field.select_option(value)
        else:
            await field.fill(value)
    await page.locator('button[type="submit"][form="form-building-setup"]').click()
    await expect(form).to_have_count(0)
    await expect(page.locator(".page-owners")).to_be_visible()
    updated = json.loads(await stored(page, SETUP_KEY))["drafts"][0]
    assert updated["address"] == PRIVATE_ADDRESS and updated["independentUnitCount"] == 16
    assert updated["managementPlanReference"] == PRIVATE_PLAN
    assert updated["authorityReference"] == PRIVATE_AUTHORITY
    assert updated["status"] == "draft", "Saving setup marked a real building as activated"
    assert not any(key in updated for key in ("tenantId", "buildingId", "owners", "manager"))
    await page.reload()
    assert json.loads(await stored(page, SETUP_KEY))["drafts"][0] == updated
    assert await data_without_setup(page) == before, "Saving setup altered other modules"

    # The existing demo remains the same building with the same financial scope.
    await expect(page.locator(".property strong")).to_have_text("Çınar Park Sitesi")
    await base.go(page, "expenses")
    await expect(page.locator(".gov-total-expenses")).to_have_attribute("data-cents", "2445000")
    await expect(page.locator("[data-gov-expense]")).to_have_count(3)
    await base.go(page, "annual")
    await expect(page.locator("[data-annual-work]")).to_have_count(7)
    await base.go(page, "owners")


async def check_paperwork_bridges(page):
    before = await stored(page, DOCUMENT_KEY)
    actions = [
        ("ownerMeeting", "Toplantı yapacağız", False),
        ("ownerElection", "Yönetici seçeceğiz", True),
        ("ownerRules", "Bina kurallarını düzenleyeceğiz", False),
    ]
    for action, heading, election in actions:
        await page.locator(f'[data-action="{action}"]').click()
        await expect(page.locator(".page-paperwork")).to_be_visible()
        form = page.locator("#form-doc-editor")
        await expect(form).to_be_visible()
        await expect(page.locator(".doc-section-head h2")).to_have_text(heading)
        await expect(form.locator('[name="candidateName"]')).to_have_count(1 if election else 0)
        await expect(form.locator('[name="buildingName"]')).to_have_value("")
        await expect(form.locator('[name="buildingAddress"]')).to_have_value("")
        if action == "ownerRules":
            await expect(form).to_contain_text("Görüşülecek kullanım kuralları")
        title = "QA Korunan hazırlık " + action
        await form.locator('[name="title"]').fill(title)
        await base.go(page, "owners")
        await page.locator(f'[data-action="{action}"]').click()
        await expect(form.locator('[name="title"]')).to_have_value(title)
        await expect(form.locator('[name="buildingName"]')).to_have_value("")
        await base.go(page, "owners")
    assert await stored(page, DOCUMENT_KEY) == before, "Opening a preparation automatically persisted a document"

    await base.go(page, "premium")
    await page.locator("#premium-plan").select_option("TEMEL")
    await base.go(page, "owners")
    await page.locator('[data-action="ownerMeeting"]').click()
    await expect(page.locator(".doc-notice")).to_contain_text("güncel Pro / Premium kapsamındadır")
    await expect(page.locator("#form-doc-editor")).to_have_count(0)
    assert await stored(page, DOCUMENT_KEY) == before, "Guide bypassed the current plan capability"
    await base.go(page, "premium")
    await page.locator("#premium-plan").select_option("PLUS")
    await base.go(page, "owners")


async def check_resident(page, artifacts):
    await base.leave(page, "changeSession")
    await base.enter(page, "resident")
    await base.go(page, "owners")
    await expect(page.locator(".owners-guide")).to_be_visible()
    await expect(page.locator("[data-building-setup]")).to_have_count(0)
    await expect(page.locator('[data-action^="owner"]')).to_have_count(0)
    await expect(page.locator('[data-action="setupEdit"]')).to_have_count(0)
    body = await page.locator(".owners-guide").inner_text()
    for private in (PRIVATE_ADDRESS, PRIVATE_PLAN, PRIVATE_AUTHORITY):
        assert private not in body, f"Resident saw private setup text: {private}"
    before = await stored(page, SETUP_KEY)
    document_before = await stored(page, DOCUMENT_KEY)
    for action in ("setupEdit", "ownerMeeting", "ownerElection", "ownerRules"):
        await page.evaluate("""action => {
            const button = document.createElement('button');
            button.dataset.action = action;
            button.id = 'qa-owner-guard';
            document.body.appendChild(button);
        }""", action)
        await page.locator("#qa-owner-guard").dispatch_event("click")
        await page.locator("#qa-owner-guard").evaluate("node => node.remove()")
        await expect(page.locator("#form-building-setup")).to_have_count(0)
        await expect(page.locator("#form-doc-editor")).to_have_count(0)
    assert await stored(page, SETUP_KEY) == before
    assert await stored(page, DOCUMENT_KEY) == document_before
    await check_sizes(page, "owners-resident", artifacts)
    await page.set_viewport_size({"width": 390, "height": 1000})
    await page.locator('.owners-shortcut[data-go="annual"]').click()
    await expect(page.locator(".page-annual")).to_be_visible()
    await navigate(page, "owners")
    await expect(page.locator(".owners-guide")).to_be_visible()
    await page.locator('.owners-shortcut[data-go="documents"]').click()
    await expect(page.locator(".page-documents")).to_be_visible()


async def main(args):
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, executable_path=args.chromium_executable, args=["--no-sandbox"])
        context = await browser.new_context(viewport={"width": 1440, "height": 1000}, locale="tr-TR", timezone_id="Europe/Istanbul", reduced_motion="reduce")
        await context.route("**/*", base.serve_preview)
        page = await context.new_page()
        page.set_default_timeout(7000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        await page.goto(base.ORIGIN)
        await base.enter(page, "admin")
        await check_setup(page, args.artifacts)
        await check_paperwork_bridges(page)
        await check_resident(page, args.artifacts)
        assert not errors, errors
        await browser.close()
    print("PASS: owners guide sources, three paperwork bridges and plan guard; isolated Arslan setup, persistence and unchanged demo scope; resident read-only privacy and 320/390/1440 layouts.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium-executable")
    parser.add_argument("--artifacts", type=Path)
    asyncio.run(main(parser.parse_args()))
