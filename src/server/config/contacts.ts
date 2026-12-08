/**
 * Centralized helpline and emergency contact configuration.
 * Verify helpline numbers periodically against official GoI & GoK directories (see docs/sources.md).
 */

import type { ContactItem } from "@/server/schemas";

export const HELPLINE_DIRECTORY: Record<string, ContactItem> = {
  erss_112: {
    id: "erss_112",
    name: "ERSS National Emergency",
    number: "112",
    tel_uri: "tel:112",
    availability: "24x7",
    category: "emergency",
    description: "Pan-India police, fire, and urgent emergency response.",
    source_url: "https://112.gov.in/",
  },
  ambulance_108: {
    id: "ambulance_108",
    name: "Arogya Kavacha Ambulance (Karnataka)",
    number: "108",
    tel_uri: "tel:108",
    availability: "24x7",
    category: "emergency",
    description: "Free emergency medical & trauma ambulance dispatch in Karnataka.",
    source_url: "https://karunadu.karnataka.gov.in/hfw",
  },
  poison_npic: {
    id: "poison_npic",
    name: "National Poisons Information Centre (AIIMS)",
    number: "1800-116-117",
    tel_uri: "tel:1800116117",
    availability: "24x7 (Toll-Free)",
    category: "emergency",
    description: "Immediate toxicology advice for pesticide or chemical poisoning.",
    source_url: "https://www.aiims.edu/",
  },
  tele_manas: {
    id: "tele_manas",
    name: "Tele-MANAS Mental Health Helpline",
    number: "14416",
    tel_uri: "tel:14416",
    availability: "24x7 (Toll-Free)",
    category: "emergency",
    description: "Free, confidential tele-counseling & crisis support in regional languages.",
    source_url: "https://telemanas.mohfw.gov.in/",
  },
  kisan_call_centre: {
    id: "kisan_call_centre",
    name: "Kisan Call Centre (KCC)",
    number: "1800-180-1551",
    tel_uri: "tel:18001801551",
    availability: "6:00 AM - 10:00 PM Daily (Toll-Free)",
    category: "agri",
    description: "Speak directly with agricultural experts in Kannada, Hindi, or English.",
    source_url: "https://agriwelfare.gov.in/",
  },
};

export function getContactsByIds(contactIds: string[]): ContactItem[] {
  const seen = new Set<string>();
  const items: ContactItem[] = [];
  for (const cid of contactIds) {
    const contact = HELPLINE_DIRECTORY[cid];
    if (contact && !seen.has(cid)) {
      seen.add(cid);
      items.push(contact);
    }
  }
  return items;
}

export function getAllContacts(): ContactItem[] {
  return Object.values(HELPLINE_DIRECTORY);
}
