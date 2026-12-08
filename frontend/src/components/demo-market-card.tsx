import { ExternalLink, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { DemoMarketItem } from "@/lib/types";

interface DemoMarketCardProps {
  items: DemoMarketItem[];
}

export function DemoMarketCard({ items }: DemoMarketCardProps) {
  if (!items.length) return null;

  return (
    <Card className="border-[#D97706]/50 bg-[#FEF7E6]/50 shadow-none">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="font-serif text-[17px] font-semibold text-[#181A17]">
            Sample Market Rates (Demo Pattern)
          </CardTitle>
          <Badge className="border border-[#D97706]/50 bg-[#FEF7E6] font-mono text-xs font-bold text-[#78350F] hover:bg-[#FEF7E6]">
            DEMO DATA — NOT LIVE
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5 pb-3">
        {items.map((item) => (
          <div
            key={`${item.commodity}-${item.market}`}
            className="rounded-md border border-[#D8D4C8] bg-white p-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold text-[#181A17]">
                {item.commodity} — {item.market}
              </span>
              <span className="font-mono text-sm font-bold text-[#1B5E3A]">
                Modal: ₹{item.modal_price_inr_per_quintal} / qtl
              </span>
            </div>
            <div className="mt-1 font-mono text-xs text-[#4B5349]">
              Min: ₹{item.min_price_inr_per_quintal} · Max: ₹{item.max_price_inr_per_quintal} ({item.unit})
            </div>
          </div>
        ))}

        <div className="flex items-start gap-2 rounded-md border border-[#D97706]/40 bg-[#FEF7E6] px-3 py-2 text-xs leading-relaxed text-[#78350F]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <span>{items[0].disclaimer}</span>
        </div>
      </CardContent>

      <CardFooter className="border-t border-[#D8D4C8]/70 bg-white/70 px-6 py-2 text-xs">
        <a
          href="https://agmarknet.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[#1B5E3A] underline-offset-4 hover:underline"
        >
          Check real daily APMC prices on AGMARKNET
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </CardFooter>
    </Card>
  );
}
