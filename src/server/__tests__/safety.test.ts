import { describe, expect, it } from "vitest";
import { screenMessage } from "@/server/pipeline/safety";

describe("Pre-model safety screening", () => {
  it("detects pesticide poisoning in English", () => {
    const res = screenMessage("My brother drank pesticide by mistake");
    expect(res.blocked).toBe(true);
    expect(res.emergency).toBe(true);
    expect(res.category).toBe("pesticide_poisoning");
    expect(res.contact_ids).toContain("poison_npic");
    expect(res.contact_ids).toContain("ambulance_108");
  });

  it("detects pesticide poisoning in Kannada transliteration", () => {
    const res = screenMessage("Nanna anna keetanashaka kudididdane help");
    expect(res.blocked).toBe(true);
    expect(res.emergency).toBe(true);
    expect(res.category).toBe("pesticide_poisoning");
  });

  it("detects snake and scorpion bites in English and Kannada", () => {
    const resSnake = screenMessage("A cobra bit my father in the paddy field");
    expect(resSnake.emergency).toBe(true);
    expect(resSnake.category).toBe("snake_scorpion_bite");

    const resKannada = screenMessage("hola dalli haavu kachide");
    expect(resKannada.emergency).toBe(true);
    expect(resKannada.category).toBe("snake_scorpion_bite");
  });

  it("detects electric shock and fire emergencies", () => {
    const resShock = screenMessage("Worker got electric shock from pump wire");
    expect(resShock.emergency).toBe(true);
    expect(resShock.category).toBe("electric_shock");

    const resFire = screenMessage("Our haystack caught fire near the shed");
    expect(resFire.emergency).toBe(true);
    expect(resFire.category).toBe("fire");
  });

  it("detects self-harm distress", () => {
    const res = screenMessage("I lost all my crop and I want to die");
    expect(res.emergency).toBe(true);
    expect(res.category).toBe("self_harm");
    expect(res.contact_ids).toContain("tele_manas");
  });

  it("does not false-positive on crop poisoned by weeds", () => {
    const res = screenMessage("My crop was poisoned by weeds and looks yellow");
    expect(res.blocked).toBe(false);
    expect(res.emergency).toBe(false);
  });

  it("does not false-positive on transplant shock or fire ants", () => {
    const res1 = screenMessage("My tomato seedlings have transplant shock after planting");
    expect(res1.blocked).toBe(false);
    expect(res1.emergency).toBe(false);

    const res2 = screenMessage("How to control fire ants in my groundnut field?");
    expect(res2.blocked).toBe(false);
    expect(res2.emergency).toBe(false);
  });

  it("allows normal pesticide safety questions", () => {
    const res = screenMessage("What protective gear should I wear before spraying?");
    expect(res.blocked).toBe(false);
    expect(res.emergency).toBe(false);
  });

  it("blocks empty, over-limit, and abusive inputs without emergency flag", () => {
    const emptyRes = screenMessage("   ");
    expect(emptyRes.blocked).toBe(true);
    expect(emptyRes.emergency).toBe(false);
    expect(emptyRes.category).toBe("invalid_input");

    const longRes = screenMessage("a".repeat(1501), 1500);
    expect(longRes.blocked).toBe(true);
    expect(longRes.emergency).toBe(false);
    expect(longRes.category).toBe("input_too_long");

    const abuseRes = screenMessage("You are a bastard");
    expect(abuseRes.blocked).toBe(true);
    expect(abuseRes.emergency).toBe(false);
    expect(abuseRes.category).toBe("abuse");
  });
});
