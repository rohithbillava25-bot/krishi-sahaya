/**
 * Deterministic rule-and-template OfflineProvider (default fallback, zero API keys).
 */

import type { AnswerDraft, ModerationResult } from "@/server/schemas";
import type { ComposeContext, LLMProvider } from "@/server/pipeline/providers/base";

export class OfflineProvider implements LLMProvider {
  readonly name = "offline";

  async moderate(): Promise<ModerationResult> {
    // Pre-model regex safety screen handles deterministic checks offline.
    return { flagged: false };
  }

  async composeAnswer(ctx: ComposeContext): Promise<AnswerDraft> {
    const { interpretation, passages, toolResults } = ctx;
    const weather = toolResults.weather ?? null;
    const weatherError = toolResults.weatherError ?? null;
    const demoMarket = toolResults.demoMarket ?? [];

    const cropLabel =
      interpretation.crop !== "general"
        ? interpretation.crop.charAt(0).toUpperCase() + interpretation.crop.slice(1)
        : "your crop";
    const locLabel = interpretation.location;

    const parts: string[] = [];

    // 1. Demo market price request handling
    if (demoMarket.length > 0) {
      const top = demoMarket[0];
      parts.push(
        `Here is sample (DEMO) market rate data for ${top.commodity} near ${locLabel}: ` +
          `modal rate ₹${top.modal_price_inr_per_quintal}/quintal (range ₹${top.min_price_inr_per_quintal}–₹${top.max_price_inr_per_quintal}). ` +
          "Live mandi feeds are not connected—please verify today's actual APMC rate on agmarknet.gov.in or with your local mandi before selling."
      );
    }

    // 2. Weather tool summary
    if (weather !== null) {
      parts.push(`For ${weather.location_resolved} (${cropLabel}): ${weather.farm_advice}`);
    } else if (weatherError) {
      parts.push(
        `I could not fetch the live weather forecast for ${locLabel} right now (${weatherError}). ` +
          "Please check IMD Meghdoot or KSNDMC before spraying."
      );
    }

    // 3. Knowledge base guidance
    if (passages.length > 0) {
      const lead = passages[0].entry;
      if (!weather && demoMarket.length === 0) {
        parts.push(
          `For ${cropLabel} in ${locLabel}, here is verified guidance on **${lead.title}** ` +
            `(Source: ${lead.source_name}, updated ${lead.updated_date}):`
        );
      } else {
        parts.push(
          `Related guidance from **${lead.title}** (${lead.source_name}) is shown in the advisory card below.`
        );
      }

      if (lead.needs_verification) {
        parts.push(
          "Note: Local district details for this topic vary—confirm with your nearest KVK or Raitha Samparka Kendra (RSK)."
        );
      }

      return {
        reply: parts.join(" "),
        no_match: false,
        used_passage_ids: passages.map((p) => p.entry.id),
      };
    }

    // If weather or demo_market answered the question cleanly without needing a KB doc match
    if (weather !== null || demoMarket.length > 0) {
      return {
        reply: parts.join(" "),
        no_match: false,
        used_passage_ids: [],
      };
    }

    // 4. Honest no-match fallback
    let fallbackMsg =
      `I could not find verified official guidance in my local knowledge base for that question ` +
      `(context: ${cropLabel} in ${locLabel}). Rather than guessing, please call the **Kisan Call Centre (1800-180-1551)** ` +
      "or contact your nearest Krishi Vigyan Kendra (KVK) / Raitha Samparka Kendra (RSK).";

    if (weatherError) {
      fallbackMsg = `${parts.join(" ")} ${fallbackMsg}`;
    }

    return {
      reply: fallbackMsg,
      no_match: true,
      used_passage_ids: [],
    };
  }
}
