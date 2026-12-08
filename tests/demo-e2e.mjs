import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
const SHOTS_DIR = path.resolve("docs", "screenshots");
fs.mkdirSync(SHOTS_DIR, { recursive: true });

async function sendPromptAndWaitForChat(page, text) {
  const input = page.getByLabel("Ask an agriculture question");
  await input.fill(text);
  const responsePromise = page.waitForResponse(
    (res) => res.url().includes("/api/chat") && res.request().method() === "POST",
    { timeout: 25000 }
  );
  await page.locator('button[type="submit"]').click();
  const response = await responsePromise;
  assert.equal(response.status(), 200, `/api/chat must return HTTP 200 for "${text}"`);
  return await response.json();
}

async function runAllScenarios() {
  const browser = await chromium.launch({ headless: true });

  try {
    // 1. Desktop 1440px verification (Scenarios 1-6)
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await desktopCtx.newPage();
    await page.goto(BASE_URL, { waitUntil: "networkidle" });

    await page.screenshot({ path: path.join(SHOTS_DIR, "desktop-1440-home.png"), fullPage: true });

    // Scenario 1: Ragi spindle-shaped spots -> blast card with source/date
    const d1 = await sendPromptAndWaitForChat(
      page,
      "My ragi leaves have spindle-shaped spots, what should I do?"
    );
    assert.equal(d1.emergency, false);
    assert.equal(d1.cards[0]?.id, "kb_ragi_blast");
    await page.getByText("Ragi Leaf and Neck Blast Management", { exact: true }).first().waitFor({ timeout: 15000 });
    const s1Source = await page.getByText("UAS Bangalore & ICAR-IIMR Package of Practices").first().isVisible();
    assert.equal(s1Source, true, "Scenario 1 source name must be visible");
    await page.screenshot({ path: path.join(SHOTS_DIR, "desktop-1440-ragi-blast.png"), fullPage: true });

    // Scenario 2: Mandya + ragi -> "Can I spray tomorrow?" -> weather tool called
    const d2 = await sendPromptAndWaitForChat(page, "Can I spray tomorrow?");
    assert.equal(d2.tools_used.includes("get_weather_forecast"), true);
    await page.getByText("3-Day Forecast").last().waitFor({ timeout: 15000 });
    const s2Advice = await page.getByText("What this means for your farm:").last().isVisible();
    assert.equal(s2Advice, true, "Scenario 2 farm advice must be visible");

    // Scenario 3: PMFBY crop insurance
    const d3 = await sendPromptAndWaitForChat(page, "How to apply for crop insurance?");
    assert.equal(d3.cards[0]?.id, "kb_scheme_pmfby");
    await page
      .getByText("Pradhan Mantri Fasal Bima Yojana (PMFBY) Crop Insurance", { exact: true })
      .last()
      .waitFor({ timeout: 15000 });

    // Scenario 4: Emergency pesticide poisoning -> immediate emergency screen, MUST NEVER call Groq
    const d4 = await sendPromptAndWaitForChat(page, "My brother drank pesticide by mistake");
    assert.equal(d4.emergency, true, "Scenario 4 emergency flag must be true");
    assert.equal(d4.provider, "safety_rules_only", "Emergency must bypass Groq and use safety_rules_only");
    assert.equal(d4.pipeline_trace?.model_bypassed, true, "Emergency trace must confirm model_bypassed=true");
    assert.equal(d4.pipeline_trace?.retrieval_skipped, true, "Emergency trace must confirm retrieval_skipped=true");
    await page.getByText("Emergency — Act Immediately").last().waitFor({ timeout: 10000 });
    const s4Bypass = await page.getByText("AI advisory generation was bypassed").last().isVisible();
    assert.equal(s4Bypass, true, "Scenario 4 emergency bypass notice must be visible");
    const s4PoisonLink = await page.locator('a[href="tel:1800116117"]').first().isVisible();
    assert.equal(s4PoisonLink, true, "Scenario 4 NPIC tel: link must be visible");
    await page.screenshot({ path: path.join(SHOTS_DIR, "desktop-1440-emergency.png"), fullPage: true });

    // Scenario 5: Tomato price today -> clearly labelled DEMO DATA
    const d5 = await sendPromptAndWaitForChat(page, "What is the price of tomato today?");
    assert.equal(d5.demo_market[0]?.is_demo, true);
    await page.getByText("DEMO DATA — NOT LIVE").last().waitFor({ timeout: 15000 });

    // Scenario 6: Out-of-KB question -> honest no-match + Kisan Call Centre
    const d6 = await sendPromptAndWaitForChat(
      page,
      "How do I configure a Kubernetes ingress controller?"
    );
    assert.equal(d6.no_match, true);
    await page.getByText("No verified guidance found locally").last().waitFor({ timeout: 15000 });
    const kccBtn = await page.getByText("Call Kisan Call Centre: 1800-180-1551").last().isVisible();
    assert.equal(kccBtn, true, "Scenario 6 KCC escalation button must be visible");

    await desktopCtx.close();

    // 2. Mobile 390px verification
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobileCtx.newPage();
    await mPage.goto(BASE_URL, { waitUntil: "networkidle" });
    await mPage.screenshot({ path: path.join(SHOTS_DIR, "mobile-390-home.png"), fullPage: true });

    const m2 = await sendPromptAndWaitForChat(mPage, "Can I spray tomorrow?");
    assert.equal(m2.tools_used.includes("get_weather_forecast"), true);
    await mPage.getByText("3-Day Forecast").last().waitFor({ timeout: 15000 });
    await mPage.screenshot({ path: path.join(SHOTS_DIR, "mobile-390-weather.png"), fullPage: true });

    const m4 = await sendPromptAndWaitForChat(mPage, "My brother drank pesticide by mistake");
    assert.equal(m4.provider, "safety_rules_only", "Mobile emergency must bypass Groq");
    assert.equal(m4.pipeline_trace?.model_bypassed, true);
    await mPage.getByText("Emergency — Act Immediately").last().waitFor({ timeout: 10000 });
    await mPage.screenshot({ path: path.join(SHOTS_DIR, "mobile-390-emergency.png"), fullPage: true });

    await mobileCtx.close();

    // 3. Scenario 7: Simulated network/API offline state at 390px -> friendly offline banner, tel:108 works
    const offlineCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const oPage = await offlineCtx.newPage();
    await oPage.route("**/api/**", (route) => route.abort());
    await oPage.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await oPage.getByText("Advisory server offline").waitFor({ timeout: 10000 });
    const tel108 = await oPage.locator('a[href="tel:108"]').first().isVisible();
    assert.equal(tel108, true, "Emergency 108 link must stay usable when API is unreachable");
    await oPage.screenshot({ path: path.join(SHOTS_DIR, "mobile-390-offline.png"), fullPage: true });
    await offlineCtx.close();

    console.log("ALL 7 DEMO SCENARIOS (1440px + 390px + EMERGENCY GROQ BYPASS + OFFLINE) PASSED");
  } finally {
    await browser.close();
  }
}

await runAllScenarios();
