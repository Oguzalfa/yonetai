"""Integrated browser checks for proposal, online opinion and meeting records.

Only synthetic records in the existing Cinar demo scope are entered. Source
records and the separate Arslan setup draft must remain unchanged. All network
requests are intercepted by smoke.py; printing is stubbed inside the preview.
These checks verify the local demo, not production authentication or legal
validity. Run with: python tests/decision-voting-smoke.py
"""

import argparse
import asyncio
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

import smoke as base


KEY = "yonetir-decision-voting-v1"
PLAN_KEY = "yonetir-demo-plan-v1"
SOURCE_KEYS = (
    "yonetir-annual-plan-v1",
    "yonetir-governance-v1",
    "yonetir-document-workflows-v1",
    "yonetir-building-setup-v1",
)
MEMBER_ID = "demo-resident-elif-kaya"
TITLE = "QA Sentetik yönetici seçimi <em>İşlem</em>"
DESCRIPTION = (
    'Sentetik seçim önerisi. <img id="qa-vote-injection" src="x" '
    'onerror="window.__voteInjected=true">'
)
MEETING_ON = "2026-12-24"
DISSENT = "QA özel karşı oy gerekçesi: önerilen görev kapsamını kabul etmiyorum."
ACTUAL_TEXT = "QA sentetik toplantıda yönetici seçimi üç kabul ve bir ret olarak kaydedildi."
PRIVATE_NAMES = ["QA Gizli Malik İki", "QA Gizli Malik Üç", "QA Gizli Malik Dört"]
PRIVATE_REFS = [
    "QA-PLAN-OZEL-REFERANS",
    "QA-MALIK-OZEL-LISTE",
    "QA-GERCEK-TOPLANTI-REFERANS",
    "QA-DEFTER-OZEL-REFERANS",
]


async def raw(page, key=KEY):
    return await page.evaluate("key => localStorage.getItem(key)", key)


async def sources(page):
    return await page.evaluate(
        "keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)]))",
        list(SOURCE_KEYS),
    )


async def store(page):
    value = await raw(page)
    return json.loads(value) if value is not None else {"version": 1, "revision": 0, "proposals": []}


async def record(page, proposal_id):
    return next(item for item in (await store(page))["proposals"] if item["id"] == proposal_id)


async def summary(page, proposal_id):
    return await page.evaluate(
        """({key, id}) => YonetirDecisionVoting.summarize(
            JSON.parse(localStorage.getItem(key)).proposals.find(item => item.id === id))""",
        {"key": KEY, "id": proposal_id},
    )


async def fill(page, form_id, values):
    form = page.locator(f"#{form_id}")
    for name, value in values.items():
        field = form.locator(f'[name="{name}"]')
        if isinstance(value, bool):
            await field.set_checked(value)
        elif await field.evaluate("el => el.tagName") == "SELECT":
            await field.select_option(str(value))
        else:
            await field.fill(str(value))
    return form


async def submit(page, form_id, values=None):
    form = await fill(page, form_id, values or {})
    await form.locator('[type="submit"]').click()


async def select_record(page, proposal_id):
    if await page.locator('[data-action="voteHome"]').count():
        await page.locator('[data-action="voteHome"]').click()
    await page.locator(f'.vote-record[data-id="{proposal_id}"]').click()
    await expect(page.locator(".vote-detail-header")).to_be_visible()


async def switch_role(page, role):
    await page.set_viewport_size({"width": 1440, "height": 900})
    await base.leave(page, "logout")
    await base.enter(page, role)


async def dispatch_control(page, attribute, value, record_id=None):
    """Exercise delegated UI guards even when the role omits a visible button."""
    await page.evaluate("""({attribute, value, id}) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute(attribute, value);
        if (id) button.dataset.id = id;
        document.body.append(button);
        button.click();
        button.remove();
    }""", {"attribute": attribute, "value": value, "id": record_id})


async def widths(page, label, artifacts=None):
    for width in (320, 390, 1440):
        await page.set_viewport_size({"width": width, "height": 900})
        measured = await page.evaluate("""() => ({
            viewport: innerWidth,
            document: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
            overflowing: [...document.querySelectorAll('.vote-workspace *')]
                .filter(el => el.getBoundingClientRect().right > innerWidth + 1)
                .slice(0, 6).map(el => el.className || el.tagName)
        })""")
        assert measured["document"] <= measured["viewport"] + 1, f"{label} at {width}px: {measured}"
        if artifacts:
            artifacts.mkdir(parents=True, exist_ok=True)
            await page.evaluate("window.scrollTo(0, 0)")
            await page.screenshot(path=artifacts / f"{label}-{width}.png", full_page=True, animations="disabled")


async def no_injection(page):
    assert await page.locator("#qa-vote-injection").count() == 0
    assert not await page.evaluate("window.__voteInjected === true")


async def source_bridges(page):
    await base.go(page, "decisions")
    await expect(page.locator(".vote-empty")).to_be_visible()
    assert await raw(page) is None, "Opening the empty workspace must not persist a fake proposal"
    assert await page.locator(".vote-record").count() == 0
    await widths(page, "empty")

    # Existing annual/expense data are source references, not copied financial
    # operations. Leaving the editor without Save must not write a proposal.
    buffered_sources = []
    for destination, action, source_type in (
        ("annual", "voteFromAnnual", "annual"),
        ("expenses", "voteFromExpense", "expense"),
    ):
        await base.go(page, destination)
        before = await sources(page)
        before_voting = await raw(page)
        button = page.locator(f'[data-action="{action}"]').first
        source_id = await button.get_attribute("data-id")
        await button.click()
        await expect(page.locator("#form-voting-editor")).to_be_visible()
        assert await page.locator('#form-voting-editor [name="title"]').input_value()
        assert await page.locator('#form-voting-editor [name="description"]').input_value()
        assert await raw(page) == before_voting, f"{source_type} bridge persisted without Save"
        assert await sources(page) == before, f"{source_type} bridge changed source records"
        assert source_id, f"{source_type} bridge lacks a source record identity"
        buffered_title = f"QA Kaydedilmemiş {source_type} hazırlığı"
        buffered_description = f"QA {source_type} kaynağına ait korunacak metin."
        await fill(page, "form-voting-editor", {"title": buffered_title, "description": buffered_description})
        buffered_sources.append((destination, action, source_id, buffered_title, buffered_description))
        await page.locator('[data-action="voteHome"]').click()

    # Reopening the same source, including after another source was opened,
    # must resume its unsaved buffer rather than silently replace user input.
    for destination, action, source_id, buffered_title, buffered_description in buffered_sources:
        await base.go(page, destination)
        before = await sources(page)
        before_voting = await raw(page)
        await page.locator(f'[data-action="{action}"][data-id="{source_id}"]').click()
        await expect(page.locator('#form-voting-editor [name="title"]')).to_have_value(buffered_title)
        await expect(page.locator('#form-voting-editor [name="description"]')).to_have_value(buffered_description)
        assert await raw(page) == before_voting and await sources(page) == before
        await page.locator('[data-action="voteHome"]').click()

    # A document with deliberately incomplete preparation is still a draft.
    # Creating a proposal from it must neither review nor confirm the document.
    await base.go(page, "paperwork")
    await page.locator('[data-action="docNew"][data-id="meeting_pack"]').click()
    await submit(page, "form-doc-editor", {
        "title": "QA Kaynak evrak taslağı",
        "decisionText": "QA Kaynak öneri metni; toplantı sonucu değildir.",
    })
    await expect(page.locator(".doc-detail-head")).to_be_visible()
    button = page.locator('[data-action="voteFromDocument"]')
    document_id = await button.get_attribute("data-id")
    before = await sources(page)
    before_voting = await raw(page)
    await button.click()
    await expect(page.locator('#form-voting-editor [name="title"]')).to_have_value("QA Kaynak evrak taslağı")
    assert await raw(page) == before_voting
    assert await sources(page) == before
    await submit(page, "form-voting-editor")
    await expect(page.locator(".vote-detail-header h2")).to_have_text("QA Kaynak evrak taslağı")
    proposal = (await store(page))["proposals"][-1]
    assert proposal["fields"]["source"]["type"] == "document"
    assert proposal["fields"]["source"]["id"] == document_id
    assert proposal["status"] == "draft" and not proposal["roster"]
    assert await sources(page) == before, "Saving a linked proposal must not mutate its source"
    before_print = await raw(page)
    await page.locator('[data-action="votePreview"]').click()
    await expect(page.frame_locator("#vote-preview-frame").locator("body")).to_contain_text("TOPLANTI TUTANAĞI TASLAĞI")
    assert await raw(page) == before_print
    await page.locator('[data-action="voteBack"]').click()
    print("PASS: empty start; all three source bridges open unsaved drafts; saving a linked proposal preserves source records and status.")
    return await sources(page)


async def prepare_and_publish(page, artifacts):
    await page.locator('[data-action="voteHome"]').click()
    await page.locator('[data-action="voteNew"]').first.click()
    before = await raw(page)
    await fill(page, "form-voting-editor", {
        "title": TITLE,
        "description": DESCRIPTION,
        "decisionType": "manager_election",
        "regime": "single_building",
        "managementPlanReference": PRIVATE_REFS[0],
        "rosterReference": PRIVATE_REFS[1],
        "totalUnits": 4,
        "totalOwners": 4,
        "totalShare": 100,
        "planReviewed": True,
        "rosterReviewed": True,
        "scopeReviewed": True,
    })
    for _ in range(4):
        await page.locator('[data-action="voteAddPerson"]').click()
    names = ["Elif Kaya"] + PRIVATE_NAMES
    for index, name in enumerate(names):
        row = page.locator(f'[data-vote-person="{index}"]')
        await row.locator(".vote-person-details summary").click()
        await fill(page, "form-voting-editor", {
            f"p{index}_name": name,
            f"p{index}_unit": "B-08" if index == 0 else f"QA-{index + 1:02d}",
            f"p{index}_share": 25,
            f"p{index}_memberId": MEMBER_ID if index == 0 else "",
            f"p{index}_ownerId": f"qa-owner-private-{index}",
            f"p{index}_capacity": "owner",
            f"p{index}_legalVotes": 1,
            f"p{index}_authorityReference": "",
        })
    assert await raw(page) == before
    await widths(page, "prepared-editor", artifacts)
    # Shell re-rendering on a mobile menu must preserve captured form values.
    await page.set_viewport_size({"width": 390, "height": 900})
    await page.locator('.mobile-nav [data-action="navToggle"]').click()
    await page.locator('.overlay-nav.open[data-action="navClose"]').click(position={"x": 380, "y": 100})
    await expect(page.locator('#form-voting-editor [name="title"]')).to_have_value(TITLE)
    await expect(page.locator('#form-voting-editor [name="p3_name"]')).to_have_value(PRIVATE_NAMES[-1])
    assert await raw(page) == before
    await page.set_viewport_size({"width": 1440, "height": 900})
    await submit(page, "form-voting-editor")
    await expect(page.locator(".vote-detail-header h2")).to_have_text(TITLE)
    await no_injection(page)
    proposal = (await store(page))["proposals"][-1]
    proposal_id = proposal["id"]
    assert proposal["tenantId"] == "demo-yonetir" and proposal["buildingId"] == "cinar-park"
    assert len(proposal["roster"]) == 4
    assert [row["memberId"] for row in proposal["roster"]] == [MEMBER_ID, "", "", ""]
    assert proposal["meeting"] is None and proposal["minutes"] is None
    before_publish = await raw(page)
    await submit(page, "form-voting-publish")
    await expect(page.locator("#form-voting-publish [data-vote-error]")).to_be_visible()
    assert await raw(page) == before_publish, "Publishing without explicit freeze acknowledgement succeeded"
    await submit(page, "form-voting-publish", {"acknowledgeFrozen": True})
    await expect(page.locator(".vote-detail-header .vote-status")).to_have_class("vote-status vote-status-open")
    assert (await record(page, proposal_id))["status"] == "open"
    print("PASS: explicit admin preparation, account binding and publication; source text is escaped and mobile re-render preserves inputs.")
    return proposal_id


async def resident_privacy(page, proposal_id, artifacts=None, cast=False):
    await switch_role(page, "resident")
    await base.go(page, "decisions")
    assert await page.locator(".vote-record").count() == 1, "Resident received drafts or unassigned proposals"
    await select_record(page, proposal_id)
    await no_injection(page)
    html = await page.content()
    private_values = PRIVATE_NAMES + PRIVATE_REFS + [DISSENT]
    private_values += [f"qa-owner-private-{i}" for i in range(4)]
    private_values += [f"QA-IMZA-OZEL-{i}" for i in range(4)]
    for value in private_values:
        assert value not in html, f"Private roster/evidence data leaked into resident DOM: {value}"
    for selector in (
        ".vote-roster-read", ".vote-signature-list", ".vote-history",
        "#form-voting-editor", "#form-voting-meeting", "#form-voting-signature", "#form-voting-book",
        '[data-action="votePreview"]', '[data-action="voteClone"]', '[data-action="voteClose"]',
    ):
        assert await page.locator(selector).count() == 0, f"Resident received administrative DOM: {selector}"
    before = await raw(page)
    for action in ("voteClose", "voteEdit", "voteClone"):
        await dispatch_control(page, "data-action", action, proposal_id)
    assert await raw(page) == before, "Resident invoked an administrative mutation"
    if cast:
        opinion = page.locator("#form-voting-opinion")
        await opinion.locator('[name="choice"][value="yes"]').check()
        await page.set_viewport_size({"width": 390, "height": 900})
        await page.locator('.mobile-nav [data-action="navToggle"]').click()
        await page.locator('.overlay-nav.open[data-action="navClose"]').click(position={"x": 380, "y": 100})
        await expect(page.locator('#form-voting-opinion [value="yes"]')).to_be_checked()
        assert await raw(page) == before, "Choosing an opinion or redrawing the menu saved without submission"
        await page.set_viewport_size({"width": 1440, "height": 900})
        await opinion.locator('[type="submit"]').click()
        await expect(page.locator('#form-voting-opinion [value="yes"]')).to_be_checked()
        proposal = await record(page, proposal_id)
        assert len(proposal["opinions"]) == 1
        assert proposal["opinions"][0]["participantId"] == proposal["roster"][0]["id"]
        assert proposal["opinions"][0]["choice"] == "yes"
        assert proposal["meeting"] is None and not proposal["signatures"]
        totals = await summary(page, proposal_id)
        assert totals["online"]["participation"] == {"numerator": 1, "denominator": 1, "percent": 100}
        assert totals["online"]["distribution"]["yes"]["denominator"] == 1
        assert totals["meeting"]["exists"] is False
    else:
        assert await page.locator("#form-voting-opinion").count() == 0
        await expect(page.locator(".vote-workspace")).to_contain_text(ACTUAL_TEXT)
    await widths(page, "resident-open" if cast else "resident-result", artifacts)
    print("PASS: resident sees only the explicitly assigned published proposal; private roster, vote details and evidence are absent from DOM.")


async def print_without_mutation(page, proposal_id, artifacts=None):
    before = await raw(page)
    await page.locator('[data-action="votePreview"]').click()
    await page.wait_for_function("""() => {
        const frame = document.querySelector('#vote-preview-frame');
        return frame && frame.contentDocument && frame.contentDocument.readyState === 'complete'
            && frame.contentDocument.styleSheets.length > 0;
    }""")
    body = page.frame_locator("#vote-preview-frame").locator("body")
    await expect(body).to_contain_text("KAYDEDİLEN TOPLANTI TUTANAĞI")
    await expect(body).to_contain_text(ACTUAL_TEXT)
    await expect(body).to_contain_text(DISSENT)
    await expect(body).to_contain_text("kararın geçerliliğini, imzaları veya uygulama yetkisini doğrulamaz")
    assert await page.frame_locator("#vote-preview-frame").locator("#qa-vote-injection").count() == 0
    await widths(page, "minutes-preview", artifacts)
    await page.evaluate("""() => {
        window.__votePrintCalls = 0;
        document.querySelector('#vote-preview-frame').contentWindow.print = () => { window.__votePrintCalls++; };
    }""")
    await page.locator('[data-action="votePrint"]').click()
    assert await page.evaluate("window.__votePrintCalls") == 1
    assert await raw(page) == before, "Preview/print mutated voting, signatures or book status"
    await page.locator('[data-action="voteBack"]').click()


async def actual_meeting_and_evidence(page, proposal_id, artifacts):
    await switch_role(page, "admin")
    await base.go(page, "decisions")
    await select_record(page, proposal_id)
    published = await record(page, proposal_id)
    await page.locator('[data-action="voteClose"]').click()
    await expect(page.locator("#form-voting-meeting")).to_be_visible()
    closed = await record(page, proposal_id)
    assert closed["status"] == "closed" and closed["meeting"] is None
    assert closed["fields"] == published["fields"] and closed["roster"] == published["roster"]
    for person in closed["roster"]:
        await expect(page.locator(f'#form-voting-meeting [name="a_{person["id"]}_attendance"]')).to_have_value("unknown")
        await expect(page.locator(f'#form-voting-meeting [name="a_{person["id"]}_vote"]')).to_have_value("unrecorded")
    frozen = await raw(page)
    await dispatch_control(page, "data-action", "voteEdit", proposal_id)
    assert await page.locator("#form-voting-editor").count() == 0
    assert await raw(page) == frozen, "Closed proposal text was editable"

    meeting_values = {
        "meetingOn": MEETING_ON,
        "round": "first",
        "venue": "QA sentetik toplantı odası",
        "reference": PRIVATE_REFS[2],
        "procedureReviewed": True,
        "actualMeetingConfirmed": True,
    }
    for index, person in enumerate(closed["roster"]):
        meeting_values[f'a_{person["id"]}_attendance'] = "present"
        meeting_values[f'a_{person["id"]}_vote'] = "no" if index == 0 else "yes"
        meeting_values[f'a_{person["id"]}_dissent'] = DISSENT if index == 0 else ""
    await fill(page, "form-voting-meeting", meeting_values)
    await widths(page, "meeting-form", artifacts)
    await submit(page, "form-voting-meeting")
    await expect(page.locator("#form-voting-minutes")).to_be_visible()
    proposal = await record(page, proposal_id)
    assert proposal["status"] == "meeting_recorded"
    assert proposal["opinions"][0]["choice"] == "yes" and proposal["meeting"]["rows"][0]["vote"] == "no"
    totals = await summary(page, proposal_id)
    assert totals["meeting"]["yesOfPresent"] == {"numerator": 3, "denominator": 4, "percent": 75}
    assert totals["meeting"]["yesShareOfTotal"] == {"numerator": 75, "denominator": 100, "percent": 75}
    assert totals["meeting"]["ownerAttendance"] == {"numerator": 4, "denominator": 4, "percent": 100}
    assert totals["meeting"]["distribution"]["yes"]["denominator"] == 4
    assert totals["assessment"]["outcome"] == "threshold_met", totals["assessment"]
    assert totals["assessment"]["binding"] is False and totals["assessment"]["canExecute"] is False
    await expect(page.locator(".vote-formal-metrics")).to_contain_text("3 / 4 oy")
    await expect(page.locator(".vote-formal-metrics")).to_contain_text("75 / 100 pay")

    await submit(page, "form-voting-minutes", {"decisionText": ACTUAL_TEXT, "acknowledgeRecordedResult": True})
    await expect(page.locator("#form-voting-signature")).to_be_visible()
    proposal = await record(page, proposal_id)
    minutes = proposal["minutes"]
    assert proposal["status"] == "minuted" and not proposal["signatures"] and proposal["bookReference"] is None
    assert minutes["snapshot"]["meeting"] == proposal["meeting"]
    assert minutes["snapshot"]["roster"] == proposal["roster"]
    assert minutes["canExecute"] is False and minutes["signaturesNotVerified"] is True
    await print_without_mutation(page, proposal_id, artifacts)

    # Record the three yes-voters first: the dissenting participant's signature
    # remains necessary, and the book form must not become available early.
    participants = proposal["roster"]
    for index in (1, 2, 3):
        assert await page.locator("#form-voting-book").count() == 0
        await submit(page, "form-voting-signature", {
            "participantId": participants[index]["id"],
            "reference": f"QA-IMZA-OZEL-{index}",
            "signedOn": MEETING_ON,
            "acknowledgeEvidenceOnly": True,
        })
    totals = await summary(page, proposal_id)
    assert totals["signatures"]["required"] == 4 and totals["signatures"]["missing"] == 1
    assert await page.locator("#form-voting-book").count() == 0
    await expect(page.locator('#form-voting-signature [name="participantId"]')).to_have_value(participants[0]["id"])
    await submit(page, "form-voting-signature", {
        "participantId": participants[0]["id"],
        "reference": "QA-IMZA-OZEL-0",
        "signedOn": MEETING_ON,
        "acknowledgeEvidenceOnly": True,
    })
    await expect(page.locator("#form-voting-book")).to_be_visible()
    await submit(page, "form-voting-book", {
        "bookNumber": "QA Sentetik karar defteri",
        "pageNumber": "7",
        "decisionNumber": "QA-2026-12",
        "entryOn": MEETING_ON,
        "reference": PRIVATE_REFS[3],
        "acknowledgeEvidenceOnly": True,
    })
    proposal = await record(page, proposal_id)
    assert proposal["status"] == "book_reference_recorded"
    assert len(proposal["signatures"]) == 4 and proposal["bookReference"]["evidenceOnly"] is True
    assert proposal["minutes"] == minutes, "Evidence recording changed the finalized minutes snapshot"
    assert len(proposal["history"]) == proposal["version"] - 1
    await widths(page, "completed-record", artifacts)
    print("PASS: online votes never prefill meeting rows; real 3/4 and 75/100 denominators, immutable minutes, print without writes, dissenting signatory and book prerequisites.")


async def clone_and_permissions(page, proposal_id):
    await resident_privacy(page, proposal_id)
    await switch_role(page, "admin")
    await base.go(page, "decisions")
    await select_record(page, proposal_id)
    parent = await record(page, proposal_id)
    await page.locator('[data-action="voteClone"]').click()
    await expect(page.locator("#form-voting-editor")).to_be_visible()
    cloned = (await store(page))["proposals"][-1]
    assert cloned["id"] != proposal_id and cloned["parentId"] == proposal_id
    assert cloned["status"] == "draft" and cloned["fields"] == parent["fields"]
    assert not cloned["opinions"] and not cloned["opinionHistory"] and not cloned["signatures"]
    assert cloned["meeting"] is None and cloned["minutes"] is None and cloned["bookReference"] is None
    assert await record(page, proposal_id) == parent, "New preparation changed the previous complete record/history"

    for role in ("auditor", "lawyer"):
        await switch_role(page, role)
        await base.go(page, "decisions")
        assert await page.locator('[data-action="voteNew"]').count() == 0
        await select_record(page, proposal_id)
        assert await page.locator('form[id^="form-voting-"]').count() == 0
        assert await page.locator('[data-action="voteClone"]').count() == 0
        before = await raw(page)
        for action in ("voteNew", "voteClone", "voteClose"):
            await dispatch_control(page, "data-action", action, proposal_id)
        assert await raw(page) == before
        await select_record(page, proposal_id)
        await print_without_mutation(page, proposal_id)

    await switch_role(page, "advisor")
    await base.go(page, "decisions")
    await select_record(page, cloned["id"])
    await expect(page.locator('[data-action="voteEdit"]')).to_be_visible()
    assert await page.locator("#form-voting-publish").count() == 0
    before = await raw(page)
    await dispatch_control(page, "data-action", "voteClose", cloned["id"])
    assert await raw(page) == before

    await switch_role(page, "field")
    assert await page.locator('.sidebar [data-go="decisions"]').count() == 0
    await dispatch_control(page, "data-go", "decisions")
    assert await page.locator(".vote-workspace").count() == 0

    await switch_role(page, "admin")
    current_version = await page.evaluate("YonetirPlans.CURRENT_VERSION")
    for plan in (
        {"planCode": "TEMEL", "planVersion": current_version},
        {"planCode": "PLUS", "planVersion": "2026-12-10"},
        {"planCode": "PLUS", "planVersion": "unknown-version"},
    ):
        await page.evaluate("({key, plan}) => sessionStorage.setItem(key, JSON.stringify(plan))", {"key": PLAN_KEY, "plan": plan})
        await page.reload()
        if await page.locator('[data-entry-role="management"]').count():
            await base.enter(page, "admin")
        await base.go(page, "decisions")
        await expect(page.locator(".vote-notice")).to_contain_text("Pro / Premium")
        assert await page.locator('[data-action="voteNew"]').count() == 0
        await select_record(page, proposal_id)
        assert await page.locator('form[id^="form-voting-"]').count() == 0
        assert await page.locator('[data-action="voteClone"]').count() == 0
        before = await raw(page)
        for action in ("voteClone", "voteClose", "voteNew"):
            await dispatch_control(page, "data-action", action, proposal_id)
        assert await raw(page) == before
        await select_record(page, proposal_id)
        await print_without_mutation(page, proposal_id)
    await page.evaluate("key => sessionStorage.removeItem(key)", PLAN_KEY)
    await page.reload()
    if await page.locator('[data-entry-role="management"]').count():
        await base.enter(page, "admin")
    await base.go(page, "decisions")
    await expect(page.locator('[data-action="voteNew"]').first).to_be_visible()
    print("PASS: new draft preserves previous history; advisor preparation, auditor/lawyer read-only, field exclusion, basic/old/unknown-package mutation gates and retained output access.")


async def quota_and_concurrency(page, context):
    before = await raw(page)
    await page.locator('[data-action="voteNew"]').first.click()
    await fill(page, "form-voting-editor", {
        "title": "QA Kota hatasında korunacak",
        "description": "QA kaybolmaması gereken taslak metni.",
    })
    await page.evaluate("""key => {
        window.__voteOriginalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function(name, value) {
            if (name === key) throw new DOMException('Synthetic quota failure', 'QuotaExceededError');
            return window.__voteOriginalSetItem.call(this, name, value);
        };
    }""", KEY)
    try:
        await submit(page, "form-voting-editor")
        await expect(page.locator("#form-voting-editor [data-vote-error]")).to_contain_text("İşlem kaydedilmedi")
        await expect(page.locator('#form-voting-editor [name="title"]')).to_have_value("QA Kota hatasında korunacak")
        await expect(page.locator('#form-voting-editor [name="description"]')).to_have_value("QA kaybolmaması gereken taslak metni.")
        assert await raw(page) == before, "Quota failure changed the previous persisted store"
    finally:
        await page.evaluate("Storage.prototype.setItem = window.__voteOriginalSetItem; delete window.__voteOriginalSetItem")
    await submit(page, "form-voting-editor")
    await expect(page.locator(".vote-detail-header h2")).to_have_text("QA Kota hatasında korunacak")
    draft_id = (await store(page))["proposals"][-1]["id"]
    await page.locator('[data-action="voteEdit"]').click()
    await fill(page, "form-voting-editor", {"title": "QA Birinci sekmenin korunacak formu"})

    second = await context.new_page()
    second.set_default_timeout(6000)
    await second.goto(base.ORIGIN)
    await base.enter(second, "admin")
    await base.go(second, "decisions")
    await select_record(second, draft_id)
    await second.locator('[data-action="voteEdit"]').click()
    await submit(second, "form-voting-editor", {"title": "QA İkinci sekmenin kaydedilmiş sürümü"})
    await expect(second.locator(".vote-detail-header h2")).to_have_text("QA İkinci sekmenin kaydedilmiş sürümü")
    concurrent = await raw(second)
    await expect(page.locator('[data-action="voteReload"]').first).to_be_visible()
    await expect(page.locator('#form-voting-editor [type="submit"]')).to_be_disabled()
    await expect(page.locator('#form-voting-editor [name="title"]')).to_have_value("QA Birinci sekmenin korunacak formu")
    assert await raw(page) == concurrent
    await second.close()
    await page.locator('[data-action="voteReload"]').first.click()
    await expect(page.locator('[data-action="voteRecoverDraft"]')).to_be_visible()
    await expect(page.locator('#form-voting-editor [type="submit"]')).to_be_disabled()
    await expect(page.locator('#form-voting-editor [name="title"]')).to_have_value("QA Birinci sekmenin korunacak formu")
    assert await raw(page) == concurrent, "Reload silently replaced or saved the conflicting form"
    await page.locator('[data-action="voteRecoverDraft"]').click()
    await submit(page, "form-voting-editor")
    await expect(page.locator(".vote-detail-header h2")).to_have_text("QA Birinci sekmenin korunacak formu")
    assert (await record(page, draft_id))["fields"]["title"] == "QA İkinci sekmenin kaydedilmiş sürümü"
    assert (await store(page))["proposals"][-1]["id"] != draft_id
    print("PASS: quota failure preserves the previous store/form and retries; a real stale tab cannot overwrite the newer version and may recover into a separate draft.")


async def malformed_storage(browser, local_only, errors):
    for invalid in ("{broken-json", json.dumps({"version": 1, "revision": 1, "proposals": [{"id": "bad"}]})):
        context = await browser.new_context(viewport={"width": 1440, "height": 900}, locale="tr-TR", timezone_id="Europe/Istanbul")
        await context.route("**/*", local_only)
        context.on("weberror", lambda error: errors.append(str(error.error)))
        await context.add_init_script(
            "if (window.top === window && location.origin === " + json.dumps(base.ORIGIN) + ") "
            "localStorage.setItem(" + json.dumps(KEY) + ", " + json.dumps(invalid) + ")"
        )
        page = await context.new_page()
        page.set_default_timeout(6000)
        await page.goto(base.ORIGIN)
        await base.enter(page, "admin")
        await base.go(page, "decisions")
        await expect(page.locator(".vote-workspace [data-vote-error]")).to_contain_text("kayıtlar korundu")
        assert await page.locator('[data-action="voteNew"]').count() == 0
        assert await page.locator('form[id^="form-voting-"]').count() == 0
        await page.locator('[data-action="voteReload"]').click()
        assert await raw(page) == invalid, "Invalid storage was reset or overwritten"
        await context.close()
    print("PASS: malformed JSON and invalid stored shape remain untouched and block writes with an explicit recovery notice.")


async def main(args):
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
        context = await browser.new_context(viewport={"width": 1440, "height": 900}, locale="tr-TR", timezone_id="Europe/Istanbul")
        await context.route("**/*", local_only)
        errors = []
        context.on("weberror", lambda error: errors.append(str(error.error)))
        page = await context.new_page()
        page.set_default_timeout(6000)
        try:
            await page.goto(base.ORIGIN)
            await base.enter(page, "admin")
            source_snapshot = await source_bridges(page)
            proposal_id = await prepare_and_publish(page, args.artifacts)
            await resident_privacy(page, proposal_id, args.artifacts, cast=True)
            await actual_meeting_and_evidence(page, proposal_id, args.artifacts)
            await clone_and_permissions(page, proposal_id)
            await quota_and_concurrency(page, context)
            assert await sources(page) == source_snapshot, "Voting workflow changed source data or Arslan's separate setup draft"
            if args.artifacts:
                fixture = await page.evaluate("""() => ({
                    localStorage: Object.fromEntries(Object.keys(localStorage).map(key => [key, localStorage.getItem(key)])),
                    sessionStorage: Object.fromEntries(Object.keys(sessionStorage).map(key => [key, sessionStorage.getItem(key)]))
                })""")
                (args.artifacts / "synthetic-fixture.json").write_text(json.dumps(fixture, ensure_ascii=False, indent=2), encoding="utf-8")
            await malformed_storage(browser, local_only, errors)
            assert not errors, f"JavaScript errors: {errors}"
            assert not service_requests, f"Unexpected service requests: {service_requests}"
        except Exception:
            if args.artifacts:
                args.artifacts.mkdir(parents=True, exist_ok=True)
                await page.screenshot(path=args.artifacts / "failure.png", full_page=True, animations="disabled")
                (args.artifacts / "failure.html").write_text(await page.content(), encoding="utf-8")
            if errors:
                print("JavaScript errors:", errors)
            raise
        finally:
            await browser.close()
    print("PASS: voting end-to-end browser smoke; 320/390/1440px, no unhandled JavaScript error, no service request, no Arslan or source-data mutation.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium-executable", type=Path, default=Path("/tmp/chromium"))
    parser.add_argument("--artifacts", type=Path)
    asyncio.run(main(parser.parse_args()))
