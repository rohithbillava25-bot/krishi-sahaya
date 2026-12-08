import { NextResponse } from "next/server";
import { getAllContacts } from "@/server/config/contacts";
import { CONTEXT_TYPES, CROPS, KARNATAKA_DISTRICTS } from "@/server/config/metadata";
import { MetaResponseSchema } from "@/server/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const payload = MetaResponseSchema.parse({
    districts: KARNATAKA_DISTRICTS,
    crops: CROPS,
    context_types: CONTEXT_TYPES,
    contacts: getAllContacts(),
    season: "Rabi / Winter (December)",
  });

  return NextResponse.json(payload);
}
