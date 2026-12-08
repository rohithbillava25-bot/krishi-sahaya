/**
 * Provider interface and error classes so OfflineProvider and GroqProvider plug in cleanly.
 */

import type {
  AnswerDraft,
  ChatHistoryItem,
  ContactItem,
  DemoMarketItem,
  InterpretationResult,
  ModerationResult,
  RetrievedPassage,
  WeatherSummary,
} from "@/server/schemas";

export class ProviderConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderConfigurationError";
  }
}

export class ProviderRuntimeError extends Error {
  readonly statusCode?: number;
  readonly isTimeout: boolean;

  constructor(message: string, options: { statusCode?: number; isTimeout?: boolean } = {}) {
    super(message);
    this.name = "ProviderRuntimeError";
    this.statusCode = options.statusCode;
    this.isTimeout = options.isTimeout ?? false;
  }
}

export interface ToolResultsBundle {
  weather?: WeatherSummary | null;
  weatherError?: string | null;
  demoMarket?: DemoMarketItem[];
  contacts?: ContactItem[];
}

export interface ComposeContext {
  question: string;
  interpretation: InterpretationResult;
  passages: RetrievedPassage[];
  toolResults: ToolResultsBundle;
  history?: ChatHistoryItem[];
}

export interface LLMProvider {
  readonly name: string;
  moderate(text: string): Promise<ModerationResult>;
  composeAnswer(ctx: ComposeContext): Promise<AnswerDraft>;
}
