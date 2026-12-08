import { AlertTriangle, Calendar, ExternalLink, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { AdvisoryCard as AdvisoryCardType } from "@/lib/types";

interface AdvisoryCardProps {
  card: AdvisoryCardType;
  kvkVerifyLabel: string;
}

const TOPIC_LABELS: Record<string, string> = {
  crop_advisory: "Crop Advisory",
  pest_disease: "Pest & Disease",
  weather: "Spraying & Weather",
  schemes: "Government Scheme",
  service_status: "Service / Market",
  emergency: "Emergency",
};

export function AdvisoryCard({ card, kvkVerifyLabel }: AdvisoryCardProps) {
  return (
    <Card className="border-[#D8D4C8] bg-white shadow-none">
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className="bg-[#E7F3EC] text-xs font-semibold text-[#14482C] hover:bg-[#E7F3EC]">
            {card.crop === "general" ? "All Crops" : card.crop.toUpperCase()}
          </Badge>
          <Badge
            variant="outline"
            className="border-[#D8D4C8] bg-[#FAF9F5] text-xs font-medium text-[#4B5349]"
          >
            {TOPIC_LABELS[card.topic] ?? card.topic}
          </Badge>
          {card.needs_verification && (
            <Badge className="border border-[#D97706]/40 bg-[#FEF7E6] text-xs font-medium text-[#78350F] hover:bg-[#FEF7E6]">
              Confirm local details
            </Badge>
          )}
        </div>
        <CardTitle className="font-serif text-[17px] leading-snug font-semibold text-[#181A17]">
          {card.title}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-3 pb-3">
        <ol className="space-y-2 text-[15px] leading-relaxed text-[#181A17]">
          {card.steps.map((step, index) => (
            <li key={index} className="flex gap-2.5">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F1EFE8] font-mono text-xs font-semibold text-[#1B5E3A]"
              >
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div
          className={
            card.needs_verification
              ? "flex items-start gap-2 rounded-md border border-[#D97706]/40 bg-[#FEF7E6] px-3 py-2 text-xs leading-relaxed text-[#78350F]"
              : "flex items-start gap-2 rounded-md border border-[#D8D4C8] bg-[#FAF9F5] px-3 py-2 text-xs leading-relaxed text-[#4B5349]"
          }
        >
          {card.needs_verification ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          ) : (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3A]" aria-hidden="true" />
          )}
          <span>{kvkVerifyLabel}</span>
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D8D4C8]/70 bg-[#FAF9F5]/70 px-6 py-2.5 text-xs text-[#4B5349]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium text-[#181A17]">{card.source_name}</span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4B5349]">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {card.date}
          </span>
        </div>
        <a
          href={card.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[#1B5E3A] underline-offset-4 hover:underline"
        >
          Official source
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </CardFooter>
    </Card>
  );
}
