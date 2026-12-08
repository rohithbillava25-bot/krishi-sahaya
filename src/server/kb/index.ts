/**
 * Bundled Knowledge Base loader with startup/build-time Zod validation.
 * Direct static imports ensure Vercel serverless functions bundle /data/kb/*.json reliably.
 */

import { z } from "zod";
import { KnowledgeEntrySchema, type KnowledgeEntry } from "@/server/schemas";

import cerealsMilletsRaw from "../../../data/kb/crops_cereals_millets.json";
import hortPlantationRaw from "../../../data/kb/crops_hort_plantation.json";
import pulsesOilseedsRaw from "../../../data/kb/crops_pulses_oilseeds.json";
import generalPracticesRaw from "../../../data/kb/general_practices.json";
import schemesRaw from "../../../data/kb/schemes.json";

const KnowledgeArraySchema = z.array(KnowledgeEntrySchema);

let cachedEntries: KnowledgeEntry[] | null = null;

export function loadKnowledgeBase(): KnowledgeEntry[] {
  if (cachedEntries) {
    return cachedEntries;
  }

  const rawFiles: Array<{ name: string; data: unknown }> = [
    { name: "crops_cereals_millets.json", data: cerealsMilletsRaw },
    { name: "crops_hort_plantation.json", data: hortPlantationRaw },
    { name: "crops_pulses_oilseeds.json", data: pulsesOilseedsRaw },
    { name: "general_practices.json", data: generalPracticesRaw },
    { name: "schemes.json", data: schemesRaw },
  ];

  const validated: KnowledgeEntry[] = [];
  for (const file of rawFiles) {
    const parsed = KnowledgeArraySchema.safeParse(file.data);
    if (!parsed.success) {
      throw new Error(`Invalid KB file ${file.name}: ${parsed.error.message}`);
    }
    validated.push(...parsed.data);
  }

  cachedEntries = validated;
  return cachedEntries;
}

// Validate immediately on module import so build/startup catches malformed KB data.
loadKnowledgeBase();
