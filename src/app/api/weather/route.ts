import { NextRequest, NextResponse } from "next/server";
import { getSharedWeatherTool } from "@/server/runtime";
import {
  WeatherLocationNotFoundError,
  WeatherServiceError,
} from "@/server/tools/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const location = (searchParams.get("location") ?? "").trim();
  if (!location) {
    return NextResponse.json(
      { detail: "Query parameter 'location' is required." },
      { status: 400 }
    );
  }

  const rawDays = searchParams.get("days");
  let days = 3;
  if (rawDays !== null) {
    const parsedDays = Number(rawDays);
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 7) {
      return NextResponse.json(
        { detail: "Query parameter 'days' must be an integer between 1 and 7." },
        { status: 400 }
      );
    }
    days = parsedDays;
  }

  try {
    const summary = await getSharedWeatherTool().getWeatherForecast(location, days);
    return NextResponse.json(summary);
  } catch (err) {
    if (err instanceof WeatherLocationNotFoundError) {
      return NextResponse.json({ detail: err.message }, { status: 404 });
    }
    if (err instanceof WeatherServiceError) {
      const status = err.isTimeout ? 504 : 502;
      return NextResponse.json({ detail: err.message }, { status });
    }
    return NextResponse.json(
      { detail: "Weather lookup failed unexpectedly." },
      { status: 502 }
    );
  }
}
