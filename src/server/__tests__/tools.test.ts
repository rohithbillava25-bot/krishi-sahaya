import { describe, expect, it } from "vitest";
import { getHelplineContacts } from "@/server/tools/contacts";
import { getMandiPricesDemo } from "@/server/tools/demo-market";
import {
  MAX_WEATHER_TIMEOUT_MS,
  WeatherLocationNotFoundError,
  WeatherServiceError,
  WeatherTool,
  type FetchLike,
} from "@/server/tools/weather";

function makeMockWeatherFetch(opts: {
  rainProb?: number;
  wind?: number;
  emptyGeo?: boolean;
  timeout?: boolean;
} = {}): FetchLike {
  const rainProb = opts.rainProb ?? 10;
  const wind = opts.wind ?? 8.0;

  return async (input) => {
    if (opts.timeout) {
      const err = new Error("The operation was aborted due to timeout");
      err.name = "TimeoutError";
      throw err;
    }

    const url = String(input);
    if (url.includes("geocoding-api.open-meteo.com")) {
      if (opts.emptyGeo) {
        return new Response(JSON.stringify({ results: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          results: [
            {
              name: "Mandya",
              latitude: 12.5218,
              longitude: 76.8951,
              country_code: "IN",
              country: "India",
              admin1: "Karnataka",
            },
          ],
        }),
        { status: 200 }
      );
    }

    return new Response(
      JSON.stringify({
        daily: {
          time: ["2026-12-07", "2026-12-08", "2026-12-09"],
          temperature_2m_max: [29.0, 28.5, 29.2],
          temperature_2m_min: [17.0, 16.8, 17.5],
          precipitation_probability_max: [rainProb, rainProb, 5],
          precipitation_sum: [rainProb >= 60 ? 8.5 : 0.0, 0.0, 0.0],
          wind_speed_10m_max: [wind, wind, 7.0],
        },
      }),
      { status: 200 }
    );
  };
}

describe("Weather, Helpline, and Demo Market tools", () => {
  it("caps weather timeout at 5s max", () => {
    const tool = new WeatherTool({ timeoutMs: 20_000 });
    expect(tool.timeoutMs).toBe(MAX_WEATHER_TIMEOUT_MS);
  });

  it("fetches dry window weather and serves subsequent request from TTL cache", async () => {
    const tool = new WeatherTool({
      fetchFn: makeMockWeatherFetch({ rainProb: 10, wind: 8.0 }),
      cacheTtlSeconds: 600,
    });

    const first = await tool.getWeatherForecast("Mandya", 3);
    expect(first.location_resolved).toBe("Mandya, Karnataka, India");
    expect(first.days).toHaveLength(3);
    expect(first.farm_advice.toLowerCase()).toContain("morning spraying");
    expect(first.cached).toBe(false);

    const second = await tool.getWeatherForecast("Mandya", 3);
    expect(second.cached).toBe(true);
  });

  it("advises delaying spraying when rain probability is high", async () => {
    const tool = new WeatherTool({
      fetchFn: makeMockWeatherFetch({ rainProb: 75, wind: 9.0 }),
    });
    const res = await tool.getWeatherForecast("Mandya", 3);
    expect(res.farm_advice.toLowerCase()).toContain("delay");
  });

  it("throws WeatherLocationNotFoundError on empty geocoding results", async () => {
    const tool = new WeatherTool({
      fetchFn: makeMockWeatherFetch({ emptyGeo: true }),
    });
    await expect(tool.getWeatherForecast("NoSuchVillageXYZ", 3)).rejects.toThrow(
      WeatherLocationNotFoundError
    );
  });

  it("throws WeatherServiceError on timeout", async () => {
    const tool = new WeatherTool({
      fetchFn: makeMockWeatherFetch({ timeout: true }),
    });
    await expect(tool.getWeatherForecast("Mandya", 3)).rejects.toThrow(
      WeatherServiceError
    );
  });

  it("returns helpline contacts and clearly labelled demo market data", () => {
    const agri = getHelplineContacts("crop_advisory");
    expect(agri.some((c) => c.number === "1800-180-1551")).toBe(true);

    const emergency = getHelplineContacts("emergency");
    expect(emergency.some((c) => c.number === "1800-116-117")).toBe(true);

    const demo = getMandiPricesDemo("tomato", "Mandya");
    expect(demo).toHaveLength(1);
    expect(demo[0].is_demo).toBe(true);
    expect(demo[0].disclaimer).toContain("DEMO DATA ONLY");
  });
});
