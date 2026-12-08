import { CloudRain, Droplets, Sun, Wind } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { WeatherSummary } from "@/lib/types";

interface WeatherCardProps {
  weather: WeatherSummary;
}

export function WeatherCard({ weather }: WeatherCardProps) {
  return (
    <Card className="border-[#D8D4C8] bg-white shadow-none">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 font-serif text-[17px] font-semibold text-[#181A17]">
            <Sun className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <span>{weather.location_resolved} — 3-Day Forecast</span>
          </CardTitle>
          <Badge
            variant="outline"
            className="border-[#D8D4C8] bg-[#FAF9F5] font-mono text-[11px] text-[#4B5349]"
          >
            {weather.cached ? "Cached live data" : "Live Open-Meteo"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pb-3">
        {/* Highlighted 1-line "what this means for your farm" callout */}
        <div className="rounded-md border border-[#1B5E3A]/30 bg-[#E7F3EC] px-3.5 py-2.5 text-[14px] leading-relaxed font-medium text-[#14482C]">
          <span className="font-bold">What this means for your farm: </span>
          {weather.farm_advice}
        </div>

        {/* Daily forecast grid */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {weather.days.map((day) => (
            <div
              key={day.date}
              className="rounded-md border border-[#D8D4C8] bg-[#FAF9F5] p-3"
            >
              <div className="font-mono text-xs font-semibold text-[#181A17]">{day.date}</div>
              <div className="mt-1.5 font-mono text-base font-bold text-[#181A17]">
                {Math.round(day.temp_min_c)}°–{Math.round(day.temp_max_c)}°C
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-[#4B5349]">
                <span className="inline-flex items-center gap-1">
                  <CloudRain className="h-3.5 w-3.5 text-[#1B5E3A]" aria-hidden="true" />
                  {day.precipitation_prob_max}%
                </span>
                <span className="inline-flex items-center gap-1">
                  <Droplets className="h-3.5 w-3.5 text-[#1B5E3A]" aria-hidden="true" />
                  {day.precipitation_sum_mm.toFixed(1)}mm
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="h-3.5 w-3.5 text-[#4B5349]" aria-hidden="true" />
                  {Math.round(day.wind_speed_max_kmh)} km/h
                </span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D8D4C8]/70 bg-[#FAF9F5]/70 px-6 py-2 text-xs text-[#4B5349]">
        <span>Source: {weather.source_name}</span>
        <span className="font-mono text-[11px]">{weather.fetched_at}</span>
      </CardFooter>
    </Card>
  );
}
