/**
 * BM25Okapi knowledge base indexer and metadata-aware retriever.
 * Pure TypeScript port of rank_bm25.BM25Okapi + KrishiSahaya agricultural token normalization.
 */

import {
  NORTH_KARNATAKA_DISTRICTS,
  SOUTH_MALNAD_COASTAL_DISTRICTS,
} from "@/server/config/metadata";
import { loadKnowledgeBase } from "@/server/kb";
import type { InterpretationResult, KnowledgeEntry, RetrievedPassage } from "@/server/schemas";

const STOPWORDS = new Set<string>([
  "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
  "for", "from", "get", "how", "i", "if", "in", "is", "it", "me", "my",
  "of", "on", "or", "please", "should", "tell", "that", "the", "this",
  "to", "was", "what", "when", "where", "which", "who", "will", "with", "you",
]);

const SINGULAR_MAP: Record<string, string> = {
  leaves: "leaf",
  spots: "spot",
  crops: "crop",
  schemes: "scheme",
  pests: "pest",
  diseases: "disease",
  prices: "price",
  tomatoes: "tomato",
  onions: "onion",
  borers: "borer",
  aphids: "aphid",
  whiteflies: "whitefly",
  weeds: "weed",
  spraying: "spray",
  sprays: "spray",
  watering: "water",
  irrigating: "irrigate",
  irrigation: "irrigate",
  storing: "storage",
  testing: "test",
  farmers: "farmer",
  pesticides: "pesticide",
  benefits: "benefit",
  claims: "claim",
  loans: "loan",
  seeds: "seed",
  soils: "soil",
  symptoms: "symptom",
};

const SYNONYM_EXPANSIONS: Record<string, string[]> = {
  chana: ["chickpea", "bengal", "gram"],
  kadale: ["chickpea", "bengal", "gram"],
  bhatta: ["paddy", "rice"],
  rice: ["paddy"],
  jola: ["jowar", "sorghum"],
  sorghum: ["jowar"],
  kadlekayi: ["groundnut"],
  peanut: ["groundnut"],
  eerulli: ["onion"],
  kabbu: ["sugarcane"],
  adike: ["arecanut"],
  vime: ["insurance", "pmfby"],
  insurance: ["pmfby", "fasal", "bima"],
  loan: ["kcc", "credit", "card"],
  kcc: ["kisan", "credit", "card"],
  kisan: ["pm", "kisan", "samman"],
  spindle: ["blast", "spot"],
  whitefly: ["curl", "virus"],
  bele: ["price", "crop"],
};

export function tokenize(text: string, expandSynonyms = false): string[] {
  const rawTokens = (text ?? "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const tokens: string[] = [];
  for (const tok of rawTokens) {
    if (STOPWORDS.has(tok) || tok.length <= 1) {
      continue;
    }
    const norm = SINGULAR_MAP[tok] ?? tok;
    tokens.push(norm);
    if (expandSynonyms && SYNONYM_EXPANSIONS[norm]) {
      tokens.push(...SYNONYM_EXPANSIONS[norm]);
    }
  }
  return tokens;
}

class BM25Okapi {
  private readonly corpusSize: number;
  private readonly avgdl: number;
  private readonly docFreqs: Array<Map<string, number>>;
  private readonly docLens: number[];
  private readonly idf: Map<string, number>;
  private readonly k1: number;
  private readonly b: number;
  private readonly epsilon: number;

  constructor(corpus: string[][], k1 = 1.5, b = 0.75, epsilon = 0.25) {
    this.corpusSize = corpus.length;
    this.k1 = k1;
    this.b = b;
    this.epsilon = epsilon;
    this.docFreqs = [];
    this.docLens = [];
    this.idf = new Map<string, number>();

    let totalLen = 0;
    const nd = new Map<string, number>();

    for (const doc of corpus) {
      this.docLens.push(doc.length);
      totalLen += doc.length;

      const frequencies = new Map<string, number>();
      for (const word of doc) {
        frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
      }
      this.docFreqs.push(frequencies);

      for (const word of frequencies.keys()) {
        nd.set(word, (nd.get(word) ?? 0) + 1);
      }
    }

    this.avgdl = this.corpusSize > 0 ? totalLen / this.corpusSize : 0;

    if (nd.size > 0) {
      let idfSum = 0;
      const negativeIdfs: string[] = [];
      for (const [word, freq] of nd.entries()) {
        const idfVal = Math.log(this.corpusSize - freq + 0.5) - Math.log(freq + 0.5);
        this.idf.set(word, idfVal);
        idfSum += idfVal;
        if (idfVal < 0) {
          negativeIdfs.push(word);
        }
      }
      const averageIdf = idfSum / nd.size;
      const eps = this.epsilon * averageIdf;
      for (const word of negativeIdfs) {
        this.idf.set(word, eps);
      }
    }
  }

  getScores(query: string[]): number[] {
    const scores = new Array<number>(this.corpusSize).fill(0);
    if (this.corpusSize === 0 || this.avgdl === 0) {
      return scores;
    }

    for (const q of query) {
      const idfVal = this.idf.get(q) ?? 0;
      if (idfVal === 0) continue;

      for (let i = 0; i < this.corpusSize; i += 1) {
        const qFreq = this.docFreqs[i].get(q) ?? 0;
        if (qFreq === 0) continue;
        const denom =
          qFreq + this.k1 * (1 - this.b + (this.b * this.docLens[i]) / this.avgdl);
        scores[i] += idfVal * ((qFreq * (this.k1 + 1)) / denom);
      }
    }

    return scores;
  }
}

export class KnowledgeRetriever {
  readonly entries: KnowledgeEntry[];
  readonly minScore: number;
  private readonly bm25: BM25Okapi | null;

  constructor(entries: KnowledgeEntry[], minScore = 5.0) {
    this.entries = entries;
    this.minScore = minScore;
    const corpusTokens = entries.map((e) => KnowledgeRetriever.entryTokens(e));
    this.bm25 = corpusTokens.length > 0 ? new BM25Okapi(corpusTokens) : null;
  }

  static fromBundledKB(minScore = 5.0): KnowledgeRetriever {
    return new KnowledgeRetriever(loadKnowledgeBase(), minScore);
  }

  private static entryTokens(entry: KnowledgeEntry): string[] {
    const parts = [
      entry.title,
      entry.title, // slight weight via repetition for title match
      entry.crop,
      entry.topic,
      entry.season,
      entry.region,
      entry.summary,
      entry.keywords.join(" "),
      entry.steps.join(" "),
    ];
    return tokenize(parts.join(" "), false);
  }

  search(interpretation: InterpretationResult, topK = 3): RetrievedPassage[] {
    if (!this.bm25 || this.entries.length === 0) {
      return [];
    }

    const queryTokens = tokenize(interpretation.normalized_query, true);
    if (queryTokens.length === 0) {
      return [];
    }

    const rawScores = this.bm25.getScores(queryTokens);
    const locLower = interpretation.location.toLowerCase();
    const scored: RetrievedPassage[] = [];

    for (let i = 0; i < this.entries.length; i += 1) {
      const entry = this.entries[i];
      const bm25Val = rawScores[i];
      if (bm25Val < 4.5) {
        // Gate metadata boosting on genuine lexical overlap so out-of-domain queries stay no-match
        continue;
      }

      let boost = 0;
      if (interpretation.crop !== "general") {
        if (entry.crop === interpretation.crop) {
          boost += 1.1;
        } else if (entry.crop !== "general") {
          boost -= 0.35;
        }
      }

      if (entry.topic === interpretation.topic) {
        boost += 0.5;
      }

      const regionLower = entry.region.toLowerCase();
      if (NORTH_KARNATAKA_DISTRICTS.has(locLower) && regionLower.includes("north")) {
        boost += 0.35;
      } else if (
        SOUTH_MALNAD_COASTAL_DISTRICTS.has(locLower) &&
        (regionLower.includes("south") ||
          regionLower.includes("malnad") ||
          regionLower.includes("coastal"))
      ) {
        boost += 0.35;
      }

      const boosted = bm25Val + boost;
      if (boosted >= this.minScore) {
        scored.push({
          entry,
          bm25_score: Number(bm25Val.toFixed(4)),
          boosted_score: Number(boosted.toFixed(4)),
        });
      }
    }

    scored.sort((a, b) => b.boosted_score - a.boosted_score);
    return scored.slice(0, topK);
  }
}
