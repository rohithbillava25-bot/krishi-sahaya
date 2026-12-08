/**
 * Clearly labelled DEMO market price & service status tool (never presented as real live data).
 */

import type { DemoMarketItem } from "@/server/schemas";

const DEMO_PRICES: Record<string, { min: number; max: number; modal: number }> = {
  tomato: { min: 900, max: 1600, modal: 1250 },
  onion: { min: 1400, max: 2300, modal: 1850 },
  ragi: { min: 2800, max: 3500, modal: 3150 },
  paddy: { min: 2100, max: 2650, modal: 2350 },
  maize: { min: 1900, max: 2350, modal: 2120 },
  chickpea: { min: 4800, max: 5800, modal: 5300 },
  groundnut: { min: 5200, max: 6400, modal: 5800 },
  sunflower: { min: 4900, max: 5900, modal: 5400 },
};

export function getMandiPricesDemo(crop: string, location = "Mandya"): DemoMarketItem[] {
  let cropKey = (crop || "tomato").toLowerCase();
  if (cropKey === "general" || !(cropKey in DEMO_PRICES)) {
    cropKey = "tomato";
  }
  const row = DEMO_PRICES[cropKey];
  const marketName = `${location} APMC (Sample Demo)`;
  const commodity = cropKey.charAt(0).toUpperCase() + cropKey.slice(1);

  return [
    {
      commodity,
      market: marketName,
      modal_price_inr_per_quintal: row.modal,
      min_price_inr_per_quintal: row.min,
      max_price_inr_per_quintal: row.max,
      unit: "INR / Quintal (DEMO DATA)",
      is_demo: true,
      disclaimer:
        "DEMO DATA ONLY — Illustrative sample values, NOT live APMC rates. " +
        "Verify actual daily rates on https://agmarknet.gov.in/ or at your local APMC mandi.",
    },
  ];
}
