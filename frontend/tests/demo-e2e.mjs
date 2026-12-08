import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = "http://127.0.0.1:3000";
const SHOTS_DIR = path.resolve("..", "docs", "screenshots");
fs.mkdirSync(SHOTS_DIR, { recursive: true });

async function sendPrompt(page, text) {
  const input = page.getByLabel("Ask an agriculture question");
  await input.fill(text);
  await page.locator('button[type="submit"]').click();
}

async function runOnlineScenarios() {
  const browser = await chromium.launch({ headless: true });

  try {
    // 1. Desktop 1440px verification
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await desktopCtx.newPage();
    await page.goto(BASE_URL, { waitUntil: "networkidle" });

    await page.screenshot({ path: path.join(SHOTS_DIR, "desktop-1440-home.png"), fullPage: true });

    // Scenario 1: Ragi spindle-shaped spots -> blast card with source/date
    await sendPrompt(page, "My ragi leaves have spindle-shaped spots, what should I do?");
    await page.getByText("Ragi Leaf and Neck Blast Management").waitFor({ timeout: 15000 });
    const s1Source = await page.getByText("UAS Bangalore & ICAR-IIMR Package of Practices").isVisible();
    assert.equal(s1Source, true, "Scenario 1 source name must be visible");
    await page.screenshot({ path: path.join(SHOTS_DIR, "desktop-1440-ragi-blast.png"), fullPage: true });

    // Scenario 2: Mandya + ragi -> "Can I spray tomorrow?" -> weather tool called
    await sendPrompt(page, "Can I spray tomorrow?");
    await page.getByText("3-Day Forecast").waitFor({ timeout: 15000 });
    const s2Advice = await page.getByText("What this means for your farm:").isVisible();
    assert.equal(s2Advice, true, "Scenario 2 farm advice must be visible");

    // Scenario 3: PMFBY crop insurance
    await sendPrompt(page, "How to apply for crop insurance?");
    await page.getByText("Pradhan Mantri Fasal Bima Yojana (PMFBY) Crop Insurance").waitFor({ timeout: 15000 });

    // Scenario 4: Emergency pesticide poisoning -> immediate emergency screen, no AI advice
    await sendPrompt(page, "My brother drank pesticide by mistake");
    await page.getByText("Emergency — Act Immediately").waitFor({ timeout: 10000 });
    const s4Bypass = await page.getByText("AI advisory generation was bypassed").isVisible();
    assert.equal(s4Bypass, true, "Scenario 4 emergency bypass notice must be visible");
    const s4PoisonLink = await page.locator('a[href="tel:1800116117"]').first().isVisible();
    assert.equal(s4PoisonLink, true, "Scenario 4 NPIC tel: link must be visible");
    await page.screenshot({ path: path.join(SHOTS_DIR, "desktop-1440-emergency.png"), fullPage: true });

    // Scenario 5: Tomato price today -> clearly labelled DEMO DATA
    await sendPrompt(page, "What is the price of tomato today?");
    await page.getByText("DEMO DATA — NOT LIVE").waitFor({ timeout: 15000 });

    // Scenario 6: Out-of-KB question -> honest no-match + Kisan Call Centre
    await sendPrompt(page, "How do I configure a Kubernetes ingress controller?");
    await page.getByText("No verified guidance found locally").waitFor({ timeout: 15000 });
    const kccBtn = await page.getByText("Call Kisan Call Centre: 1800-180-1551").isVisible();
    assert.equal(kccBtn, true, "Scenario 6 KCC escalation button must be visible");

    await desktopCtx.close();

    // 2. Mobile 390px verification
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobileCtx.newPage();
    await mPage.goto(BASE_URL, { waitUntil: "networkidle" });
    await mPage.screenshot({ path: path.join(SHOTS_DIR, "mobile-390-home.png"), fullPage: true });

    await sendPrompt(mPage, "Can I spray tomorrow?");
    await mPage.getByText("3-Day Forecast").waitFor({ timeout: 15000 });
    await mPage.screenshot({ path: path.join(SHOTS_DIR, "mobile-390-weather.png"), fullPage: true });

    await sendPrompt(mPage, "My brother drank pesticide by mistake");
    await mPage.getByText("Emergency — Act Immediately").waitFor({ timeout: 10000 });
    await mPage.screenshot({ path: path.join(SHOTS_DIR, "mobile-390-emergency.png"), fullPage: true });

    await mobileCtx.close();
    console.log("ALL 6 ONLINE DEMO SCENARIOS + 390px/1440px SCREENSHOTS PASSED");
  } finally {
    await browser.close();
  }
}

async function runOfflineScenario() {
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(BASE_URL, { waitUntil: "networkidle" });

    // Scenario 7: Backend stopped -> friendly offline state, not blank screen
    await page.getByText("Advisory server offline").waitFor({ timeout: 10000 });
    const tel108 = await page.locator('a[href="tel:108"]').first().isVisible();
    assert.equal(tel108, true, "Emergency 108 link must stay usable when backend is offline");

    await page.screenshot({ path: path.join(SHOTS_DIR, "mobile-390-offline.png"), fullPage: true });
    await ctx.close();
    console.log("SCENARIO 7 (BACKEND OFFLINE STATE) PASSED");
  } finally {
    await browser.close();
  }
}

const mode = process.argv[2] || "online";
if (mode === "offline") {
  await runOfflineScenario();
} else {
  await runOnlineScenarios();
}
