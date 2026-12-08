import { NextResponse } from "next/server";
import { getSettings } from "@/server/config/settings";
import { resolveProviderWithFallback } from "@/server/pipeline/providers/factory";
import { getSharedRetriever } from "@/server/runtime";
import { HealthResponseSchema } from "@/server/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const settings = getSettings();
  const retriever = getSharedRetriever();
  const { provider } = resolveProviderWithFallback(settings);

  const payload = HealthResponseSchema.parse({
    status: "ok",
    provider: provider.name,
    kb_entries_loaded: retriever.entries.length,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json(payload);
}
