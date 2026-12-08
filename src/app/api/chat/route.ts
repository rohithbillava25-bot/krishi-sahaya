import { NextRequest, NextResponse } from "next/server";
import { extractClientIp } from "@/server/rate-limit";
import { buildOrchestrator, getSharedRateLimiter } from "@/server/runtime";
import { ChatRequestSchema } from "@/server/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 25;

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);
  const limit = getSharedRateLimiter().check(clientIp);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        detail:
          "Too many requests right now. Please wait a minute and try again, or call Kisan Call Centre (1800-180-1551).",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid chat request payload." },
      { status: 400 }
    );
  }

  const orchestrator = buildOrchestrator();
  const response = await orchestrator.handleChat(parsed.data);
  return NextResponse.json(response);
}
