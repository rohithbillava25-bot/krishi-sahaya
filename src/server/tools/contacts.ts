/**
 * Helpline contact lookup tool.
 */

import { getContactsByIds } from "@/server/config/contacts";
import type { ContactItem } from "@/server/schemas";

export function getHelplineContacts(topic: string): ContactItem[] {
  const topicNorm = (topic ?? "").toLowerCase();
  if (topicNorm === "emergency") {
    return getContactsByIds([
      "erss_112",
      "ambulance_108",
      "poison_npic",
      "tele_manas",
      "kisan_call_centre",
    ]);
  }
  return getContactsByIds(["kisan_call_centre", "erss_112"]);
}
