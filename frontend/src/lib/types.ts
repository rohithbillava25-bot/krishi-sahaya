export interface OptionItem {
  id: string;
  label: string;
}

export interface DistrictItem {
  id: string;
  name: string;
  division: string;
  lat: number;
  lon: number;
}

export interface ContactItem {
  id: string;
  name: string;
  number: string;
  tel_uri: string;
  availability: string;
  category: "emergency" | "agri";
  description: string;
  source_url: string;
}

export interface AdvisoryCard {
  id: string;
  title: string;
  steps: string[];
  source_name: string;
  source_url: string;
  date: string;
  crop: string;
  topic: string;
  needs_verification: boolean;
  verify_note: string;
}

export interface WeatherDay {
  date: string;
  temp_min_c: number;
  temp_max_c: number;
  precipitation_prob_max: number;
  precipitation_sum_mm: number;
  wind_speed_max_kmh: number;
}

export interface WeatherSummary {
  location_resolved: string;
  latitude: number;
  longitude: number;
  days: WeatherDay[];
  farm_advice: string;
  source_name: string;
  source_url: string;
  fetched_at: string;
  cached: boolean;
}

export interface DemoMarketItem {
  commodity: string;
  market: string;
  modal_price_inr_per_quintal: number;
  min_price_inr_per_quintal: number;
  max_price_inr_per_quintal: number;
  unit: string;
  is_demo: boolean;
  disclaimer: string;
}

export interface ChatResponse {
  reply: string;
  cards: AdvisoryCard[];
  contacts: ContactItem[];
  weather: WeatherSummary | null;
  demo_market: DemoMarketItem[];
  emergency: boolean;
  emergency_category?: string | null;
  no_match: boolean;
  tools_used: string[];
  provider: string;
  disclaimer: string;
  pipeline_trace?: Record<string, unknown>;
}

export interface MetaResponse {
  districts: DistrictItem[];
  crops: OptionItem[];
  context_types: OptionItem[];
  contacts: ContactItem[];
  season: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  response?: ChatResponse;
  error?: string;
  failedRequest?: {
    message: string;
    location: string;
    crop: string;
    context_type: string;
  };
}
