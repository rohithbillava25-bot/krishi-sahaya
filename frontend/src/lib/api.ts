import type { ChatResponse, ContactItem, DistrictItem, MetaResponse, OptionItem } from "./types";

const DEFAULT_API_BASE = "http://127.0.0.1:8000";

export function getApiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  return configured ? configured.replace(/\/$/, "") : DEFAULT_API_BASE;
}

export class BackendOfflineError extends Error {
  constructor(message = "Advisory service is currently unreachable.") {
    super(message);
    this.name = "BackendOfflineError";
  }
}

export const FALLBACK_CONTACTS: ContactItem[] = [
  {
    id: "kisan_call_centre",
    name: "Kisan Call Centre (KCC)",
    number: "1800-180-1551",
    tel_uri: "tel:18001801551",
    availability: "6:00 AM - 10:00 PM Daily (Toll-Free)",
    category: "agri",
    description: "Speak directly with agricultural experts in Kannada, Hindi, or English.",
    source_url: "https://agriwelfare.gov.in/",
  },
  {
    id: "erss_112",
    name: "ERSS National Emergency",
    number: "112",
    tel_uri: "tel:112",
    availability: "24x7",
    category: "emergency",
    description: "Pan-India police, fire, and urgent emergency response.",
    source_url: "https://112.gov.in/",
  },
  {
    id: "ambulance_108",
    name: "Arogya Kavacha Ambulance (Karnataka)",
    number: "108",
    tel_uri: "tel:108",
    availability: "24x7",
    category: "emergency",
    description: "Free emergency medical & trauma ambulance dispatch in Karnataka.",
    source_url: "https://karunadu.karnataka.gov.in/hfw",
  },
  {
    id: "poison_npic",
    name: "National Poisons Information Centre (AIIMS)",
    number: "1800-116-117",
    tel_uri: "tel:1800116117",
    availability: "24x7 (Toll-Free)",
    category: "emergency",
    description: "Immediate toxicology advice for pesticide or chemical poisoning.",
    source_url: "https://www.aiims.edu/",
  },
  {
    id: "tele_manas",
    name: "Tele-MANAS Mental Health Helpline",
    number: "14416",
    tel_uri: "tel:14416",
    availability: "24x7 (Toll-Free)",
    category: "emergency",
    description: "Free, confidential tele-counseling & crisis support in regional languages.",
    source_url: "https://telemanas.mohfw.gov.in/",
  },
];

export const FALLBACK_DISTRICTS: DistrictItem[] = [
  { id: "mandya", name: "Mandya", division: "Mysuru", lat: 12.5218, lon: 76.8951 },
  { id: "mysuru", name: "Mysuru", division: "Mysuru", lat: 12.2958, lon: 76.6394 },
  { id: "dharwad", name: "Dharwad", division: "Belagavi", lat: 15.4589, lon: 75.0078 },
  { id: "bengaluru_rural", name: "Bengaluru Rural", division: "Bengaluru", lat: 13.2846, lon: 77.596 },
  { id: "hassan", name: "Hassan", division: "Mysuru", lat: 13.0033, lon: 76.1004 },
  { id: "kolar", name: "Kolar", division: "Bengaluru", lat: 13.1362, lon: 78.1291 },
  { id: "raichur", name: "Raichur", division: "Kalaburagi", lat: 16.212, lon: 77.3439 },
  { id: "belagavi", name: "Belagavi", division: "Belagavi", lat: 15.8497, lon: 74.4977 },
];

export const FALLBACK_CROPS: OptionItem[] = [
  { id: "general", label: "General / All Crops" },
  { id: "ragi", label: "Ragi (Finger Millet)" },
  { id: "paddy", label: "Paddy (Rice)" },
  { id: "maize", label: "Maize" },
  { id: "jowar", label: "Jowar (Sorghum)" },
  { id: "wheat", label: "Wheat" },
  { id: "chickpea", label: "Chickpea (Bengal Gram)" },
  { id: "groundnut", label: "Groundnut" },
  { id: "sunflower", label: "Sunflower" },
  { id: "tomato", label: "Tomato" },
  { id: "onion", label: "Onion" },
  { id: "sugarcane", label: "Sugarcane" },
  { id: "arecanut", label: "Arecanut" },
  { id: "coffee", label: "Coffee" },
];

export const FALLBACK_CONTEXT_TYPES: OptionItem[] = [
  { id: "crop_advisory", label: "Crop Advisory" },
  { id: "pest_disease", label: "Pest & Disease" },
  { id: "weather", label: "Weather & Spraying" },
  { id: "schemes", label: "Government Schemes" },
  { id: "service_status", label: "Market / Service Status" },
  { id: "emergency", label: "Emergency & Helplines" },
];

export async function fetchMeta(): Promise<{ meta: MetaResponse; online: boolean; provider: string }> {
  const base = getApiBase();
  try {
    const [metaRes, healthRes] = await Promise.all([
      fetch(`${base}/api/meta`, { signal: AbortSignal.timeout(5000) }),
      fetch(`${base}/api/health`, { signal: AbortSignal.timeout(5000) }),
    ]);
    if (!metaRes.ok) {
      throw new BackendOfflineError(`Meta HTTP ${metaRes.status}`);
    }
    const meta = (await metaRes.json()) as MetaResponse;
    let provider = "offline";
    if (healthRes.ok) {
      const h = (await healthRes.json()) as { provider?: string };
      provider = h.provider || "offline";
    }
    return { meta, online: true, provider };
  } catch {
    return {
      meta: {
        districts: FALLBACK_DISTRICTS,
        crops: FALLBACK_CROPS,
        context_types: FALLBACK_CONTEXT_TYPES,
        contacts: FALLBACK_CONTACTS,
        season: "Rabi / Winter (December)",
      },
      online: false,
      provider: "offline",
    };
  }
}

export async function sendChat(payload: {
  message: string;
  location: string;
  crop: string;
  context_type: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<ChatResponse> {
  const base = getApiBase();
  let resp: Response;
  try {
    resp = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new BackendOfflineError(
      "Cannot reach the KrishiSahaya advisory server. Please check that the backend is running or call Kisan Call Centre (1800-180-1551)."
    );
  }

  if (!resp.ok) {
    let detail = `Server returned status ${resp.status}`;
    try {
      const errBody = (await resp.json()) as { detail?: string };
      if (errBody.detail) detail = errBody.detail;
    } catch {
      // keep generic detail
    }
    throw new Error(detail);
  }

  return (await resp.json()) as ChatResponse;
}
