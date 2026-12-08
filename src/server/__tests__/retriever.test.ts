import { describe, expect, it } from "vitest";
import { interpretQuery } from "@/server/pipeline/interpreter";
import { KnowledgeRetriever } from "@/server/pipeline/retriever";

describe("BM25 KnowledgeRetriever", () => {
  it("loads and validates >= 20 KB entries", () => {
    const retriever = KnowledgeRetriever.fromBundledKB();
    expect(retriever.entries.length).toBeGreaterThanOrEqual(20);
  });

  it("ranks kb_ragi_blast first for spindle-shaped spots", () => {
    const retriever = KnowledgeRetriever.fromBundledKB();
    const interp = interpretQuery(
      "My ragi leaves have spindle-shaped spots, what should I do?",
      "Mandya",
      "ragi",
      "pest_disease"
    );
    const results = retriever.search(interp, 3);
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].entry.id).toBe("kb_ragi_blast");
  });

  it("boosts by selected crop context even without explicit crop word", () => {
    const retriever = KnowledgeRetriever.fromBundledKB();
    const interp = interpretQuery(
      "My leaves have spindle-shaped spots",
      "Mandya",
      "ragi",
      "pest_disease"
    );
    const results = retriever.search(interp, 3);
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].entry.id).toBe("kb_ragi_blast");
  });

  it("retrieves PMFBY scheme guidance", () => {
    const retriever = KnowledgeRetriever.fromBundledKB();
    const interp = interpretQuery(
      "How do I apply for PMFBY crop insurance?",
      "Dharwad",
      "general",
      "schemes"
    );
    const results = retriever.search(interp, 3);
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].entry.id).toBe("kb_scheme_pmfby");
  });

  it("returns no match for out-of-domain queries even when crop is selected", () => {
    const retriever = KnowledgeRetriever.fromBundledKB();
    const interp1 = interpretQuery(
      "Who won the 2024 Formula 1 Grand Prix championship?",
      "Mandya",
      "ragi",
      "crop_advisory"
    );
    expect(retriever.search(interp1, 3)).toEqual([]);

    const interp2 = interpretQuery(
      "How do I renew my international passport at the regional office?",
      "Bengaluru Urban",
      "general",
      "crop_advisory"
    );
    expect(retriever.search(interp2, 3)).toEqual([]);
  });
});
