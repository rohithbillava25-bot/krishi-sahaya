/**
 * Open-Meteo weather forecast tool with short TTL cache, max 5s timeout, and farm advice.
 */

import type { WeatherDay, WeatherSummary } from "@/server/schemas";

export const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
export const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
export const MAX_WEATHER_TIMEOUT_MS = 5000;

export class WeatherError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WeatherError";
  }
}

export class WeatherLocationNotFoundError extends WeatherError {
  constructor(message: string) {
    super(message);
    this.name = "WeatherLocationNotFoundError";
  }
}

export class WeatherServiceError extends WeatherError {
  readonly isTimeout: boolean;

  constructor(message: string, isTimeout = false) {
    super(message);
    this.name = "WeatherServiceError";
    this.isTimeout = isTimeout;
  }
}

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

export interface WeatherToolOptions {
  timeoutMs?: number;
  cacheTtlSeconds?: number;
  fetchFn?: FetchLike;
}

export class WeatherTool {
  readonly timeoutMs: number;
  readonly cacheTtlSeconds: number;
  private readonly fetchFn: FetchLike;
  private readonly cache = new Map<string, { expiresAt: number; summary: WeatherSummary }>();

  constructor(options: WeatherToolOptions = {}) {
    const requestedTimeout = options.timeoutMs ?? MAX_WEATHER_TIMEOUT_MS;
    this.timeoutMs = Math.min(Math.max(requestedTimeout, 100), MAX_WEATHER_TIMEOUT_MS);
    this.cacheTtlSeconds = options.cacheTtlSeconds ?? 600;
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  }

  clearCache(): void {
    this.cache.clear();
  }

  private async getJson<T = Record<string, unknown>>(
    baseUrl: string,
    params: Record<string, string | number>
  ): Promise<T> {
    const url = new URL(baseUrl);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, String(v));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const resp = await this.fetchFn(url.toString(), {
        method: "GET",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });

      if (!resp.ok) {
        throw new WeatherServiceError(`Weather service error: HTTP ${resp.status}`, false);
      }

      return (await resp.json()) as T;
    } catch (err) {
      if (err instanceof WeatherError) {
        throw err;
      }
      if (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")) {
        throw new WeatherServiceError("Weather service timed out", true);
      }
      if (err instanceof SyntaxError) {
        throw new WeatherServiceError("Invalid JSON received from weather service", false);
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes("timed out") || msg.toLowerCase().includes("timeout")) {
        throw new WeatherServiceError("Weather service timed out", true);
      }
      throw new WeatherServiceError(`Weather service error: ${msg}`, false);
    } finally {
      clearTimeout(timer);
    }
  }

  static deriveFarmAdvice(days: WeatherDay[]): string {
    if (days.length === 0) {
      return "Check local conditions before spraying or irrigating.";
    }

    const nextTwo = days.slice(0, 2);
    const maxRainProb = Math.max(...nextTwo.map((d) => d.precipitation_prob_max));
    const totalRainMm = nextTwo.reduce((acc, d) => acc + d.precipitation_sum_mm, 0);
    const maxWind = Math.max(...nextTwo.map((d) => d.wind_speed_max_kmh));
    const minTemp = Math.min(...nextTwo.map((d) => d.temp_min_c));

    if (maxRainProb >= 60 || totalRainMm >= 5.0) {
      return (
        `Rain is likely over the next 48 hours (up to ${maxRainProb}% chance, ${totalRainMm.toFixed(1)} mm). ` +
        "Delay pesticide/fungicide spraying and fertilizer top-dressing so inputs do not wash off, " +
        "and keep field drains clear."
      );
    }
    if (maxWind >= 20.0) {
      return (
        `Wind speeds may reach ${maxWind.toFixed(0)} km/h. Avoid spraying during windy afternoon hours ` +
        "to prevent chemical drift; spray only during calm early morning hours if needed."
      );
    }
    if (maxRainProb >= 30 || totalRainMm >= 1.5) {
      return (
        `Light rain is possible (${maxRainProb}% chance). Prefer morning spraying only if skies ` +
        "stay clear for 4–6 hours, and monitor morning dew for leaf spots."
      );
    }
    if (minTemp <= 14.0) {
      return (
        `Dry weather with cool nights (down to ${minTemp.toFixed(1)}°C) and low rain risk (${maxRainProb}%). ` +
        "Good window for morning spraying before 10 AM and light evening/morning irrigation for winter crops."
      );
    }
    return (
      `Dry, calm conditions expected (rain chance ${maxRainProb}%, wind up to ${maxWind.toFixed(0)} km/h). ` +
      "Suitable window for morning spraying before 10 AM, harvesting/drying, or scheduled irrigation."
    );
  }

  async getWeatherForecast(location: string, days = 3): Promise<WeatherSummary> {
    const cleanLoc = (location ?? "").trim();
    if (!cleanLoc) {
      throw new WeatherLocationNotFoundError("Please provide a valid district or town name.");
    }

    const clampedDays = Math.max(1, Math.min(Math.trunc(days), 7));
    const cacheKey = `${cleanLoc.toLowerCase()}::${clampedDays}`;
    const now = Date.now();

    const cachedItem = this.cache.get(cacheKey);
    if (cachedItem && now < cachedItem.expiresAt) {
      return { ...cachedItem.summary, cached: true };
    }

    const geoData = await this.getJson<{
      results?: Array<{
        name?: string;
        latitude: number;
        longitude: number;
        country_code?: string;
        country?: string;
        admin1?: string;
      }>;
    }>(GEOCODING_URL, {
      name: cleanLoc,
      count: 5,
      language: "en",
      format: "json",
    });

    const results = geoData.results ?? [];
    if (results.length === 0) {
      throw new WeatherLocationNotFoundError(`Could not find location '${cleanLoc}'.`);
    }

    const chosen =
      results.find((r) => String(r.country_code ?? "").toUpperCase() === "IN") ?? results[0];

    const lat = Number(chosen.latitude);
    const lon = Number(chosen.longitude);
    const admin1 = chosen.admin1 ?? "";
    const country = chosen.country ?? "";
    const resolvedParts = [String(chosen.name ?? cleanLoc)];
    if (admin1 && admin1.toLowerCase() !== resolvedParts[0].toLowerCase()) {
      resolvedParts.push(String(admin1));
    }
    if (country) {
      resolvedParts.push(String(country));
    }
    const resolvedName = resolvedParts.join(", ");

    const forecastData = await this.getJson<{
      daily?: {
        time?: string[];
        temperature_2m_max?: Array<number | null>;
        temperature_2m_min?: Array<number | null>;
        precipitation_probability_max?: Array<number | null>;
        precipitation_sum?: Array<number | null>;
        wind_speed_10m_max?: Array<number | null>;
      };
    }>(FORECAST_URL, {
      latitude: lat,
      longitude: lon,
      daily:
        "temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max",
      timezone: "auto",
      forecast_days: clampedDays,
    });

    const daily = forecastData.daily ?? {};
    const dates = daily.time ?? [];
    const tMax = daily.temperature_2m_max ?? [];
    const tMin = daily.temperature_2m_min ?? [];
    const pProb = daily.precipitation_probability_max ?? [];
    const pSum = daily.precipitation_sum ?? [];
    const wind = daily.wind_speed_10m_max ?? [];

    const weatherDays: WeatherDay[] = dates.slice(0, clampedDays).map((dt, idx) => ({
      date: String(dt),
      temp_min_c: tMin[idx] != null ? Number(tMin[idx]) : 0.0,
      temp_max_c: tMax[idx] != null ? Number(tMax[idx]) : 0.0,
      precipitation_prob_max: pProb[idx] != null ? Math.trunc(Number(pProb[idx])) : 0,
      precipitation_sum_mm: pSum[idx] != null ? Number(pSum[idx]) : 0.0,
      wind_speed_max_kmh: wind[idx] != null ? Number(wind[idx]) : 0.0,
    }));

    const fetchedAt = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

    const summary: WeatherSummary = {
      location_resolved: resolvedName,
      latitude: lat,
      longitude: lon,
      days: weatherDays,
      farm_advice: WeatherTool.deriveFarmAdvice(weatherDays),
      source_name: "Open-Meteo Forecast API",
      source_url: "https://open-meteo.com/",
      fetched_at: fetchedAt,
      cached: false,
    };

    this.cache.set(cacheKey, {
      expiresAt: now + this.cacheTtlSeconds * 1000,
      summary,
    });

    return summary;
  }
}
