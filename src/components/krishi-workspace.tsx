"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import {
  AlertCircle,
  BookOpenCheck,
  Mic,
  MicOff,
  PhoneCall,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  Wheat,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

import { AdvisoryCard } from "@/components/advisory-card";
import { ContactsList, ContactsSheet } from "@/components/contacts-sheet";
import { ContextBar } from "@/components/context-bar";
import { DemoMarketCard } from "@/components/demo-market-card";
import { EmergencyAlert } from "@/components/emergency-alert";
import { WeatherCard } from "@/components/weather-card";

import { LOCALES, type LocaleCode } from "@/i18n";
import {
  BackendOfflineError,
  FALLBACK_CONTACTS,
  FALLBACK_CONTEXT_TYPES,
  FALLBACK_CROPS,
  FALLBACK_DISTRICTS,
  fetchMeta,
  sendChat,
} from "@/lib/api";
import type { ChatMessage, MetaResponse } from "@/lib/types";

interface StarterPrompt {
  label: string;
  message: string;
  location: string;
  crop: string;
  contextType: string;
  badge: string;
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    label: "My ragi leaves have spindle-shaped spots, what should I do?",
    message: "My ragi leaves have spindle-shaped spots, what should I do?",
    location: "Mandya",
    crop: "ragi",
    contextType: "pest_disease",
    badge: "Pest & Disease",
  },
  {
    label: "Can I spray tomorrow in Mandya? (Live Weather)",
    message: "Can I spray tomorrow?",
    location: "Mandya",
    crop: "ragi",
    contextType: "weather",
    badge: "Weather",
  },
  {
    label: "How do I apply for PMFBY crop insurance?",
    message: "How to apply for crop insurance?",
    location: "Dharwad",
    crop: "general",
    contextType: "schemes",
    badge: "Scheme",
  },
  {
    label: "What is the price of tomato today? (Demo)",
    message: "What is the price of tomato today?",
    location: "Kolar",
    crop: "tomato",
    contextType: "service_status",
    badge: "Market Demo",
  },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function KrishiWorkspace() {
  const [locale, setLocale] = React.useState<LocaleCode>("en");
  const labels = LOCALES[locale].messages;

  const [meta, setMeta] = React.useState<MetaResponse>({
    districts: FALLBACK_DISTRICTS,
    crops: FALLBACK_CROPS,
    context_types: FALLBACK_CONTEXT_TYPES,
    contacts: FALLBACK_CONTACTS,
    season: "Rabi / Winter (December)",
  });
  const [backendOnline, setBackendOnline] = React.useState<boolean>(true);
  const [providerMode, setProviderMode] = React.useState<string>("offline");

  const [location, setLocation] = React.useState<string>("Mandya");
  const [crop, setCrop] = React.useState<string>("ragi");
  const [contextType, setContextType] = React.useState<string>("crop_advisory");

  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [contactsOpen, setContactsOpen] = React.useState<boolean>(false);

  const [speechSupported, setSpeechSupported] = React.useState<boolean>(false);
  const [isListening, setIsListening] = React.useState<boolean>(false);
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null);
  const bottomRef = React.useRef<HTMLDivElement | null>(null);

  const loadMetadata = React.useCallback(async () => {
    const res = await fetchMeta();
    setMeta(res.meta);
    setBackendOnline(res.online);
    setProviderMode(res.provider);
    return res.online;
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    void fetchMeta().then((res) => {
      if (cancelled) return;
      setMeta(res.meta);
      setBackendOnline(res.online);
      setProviderMode(res.provider);
    });
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    if (w.SpeechRecognition || w.webkitSpeechRecognition) {
      queueMicrotask(() => {
        if (!cancelled) setSpeechSupported(true);
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const submitQuery = React.useCallback(
    async (
      text: string,
      overrideLocation?: string,
      overrideCrop?: string,
      overrideContext?: string
    ) => {
      const trimmed = text.trim();
      if (!trimmed || isLoading) return;

      const reqLocation = overrideLocation ?? location;
      const reqCrop = overrideCrop ?? crop;
      const reqContext = overrideContext ?? contextType;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: trimmed,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      const historyPayload = messages
        .filter((m) => !m.error)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setIsLoading(true);

      try {
        const res = await sendChat({
          message: trimmed,
          location: reqLocation,
          crop: reqCrop,
          context_type: reqContext,
          history: historyPayload,
        });
        setBackendOnline(true);
        setProviderMode(res.provider);

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          response: res,
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        const isOffline = err instanceof BackendOfflineError;
        if (isOffline) {
          setBackendOnline(false);
        }
        const errMessage =
          err instanceof Error
            ? err.message
            : "Something went wrong while fetching guidance.";

        const errMsg: ChatMessage = {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: "",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          error: errMessage,
          failedRequest: {
            message: trimmed,
            location: reqLocation,
            crop: reqCrop,
            context_type: reqContext,
          },
        };
        setMessages((prev) => [...prev, errMsg]);
      } finally {
        setIsLoading(false);
      }
    },
    [contextType, crop, isLoading, location, messages]
  );

  const handleRetry = (msg: ChatMessage) => {
    if (!msg.failedRequest) return;
    setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    void submitQuery(
      msg.failedRequest.message,
      msg.failedRequest.location,
      msg.failedRequest.crop,
      msg.failedRequest.context_type
    );
  };

  const handleReconnect = async () => {
    const ok = await loadMetadata();
    if (ok) {
      toast.success("Connected to KrishiSahaya advisory server.");
    } else {
      toast.error("Advisory server is still unreachable.");
    }
  };

  const toggleVoiceInput = () => {
    if (!speechSupported) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return;

    const recognition = new Rec();
    recognition.lang = locale === "kn" ? "kn-IN" : locale === "hi" ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      toast.error("Could not capture voice input. Please type your question.");
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F5] text-[#181A17]">
      {/* Top Masthead */}
      <header className="sticky top-0 z-30 border-b border-[#D8D4C8] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#1B5E3A]/25 bg-[#E7F3EC] text-[#1B5E3A]">
              <Wheat className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-xl font-semibold tracking-tight text-[#181A17]">
                {labels.appTitle}
              </h1>
              <p className="truncate text-xs text-[#4B5349]">{labels.appSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language switcher (EN active; KN / HI stubbed UI labels) */}
            <div
              role="group"
              aria-label="Interface language"
              className="hidden items-center rounded-md border border-[#D8D4C8] bg-[#F1EFE8] p-0.5 sm:flex"
            >
              {(Object.keys(LOCALES) as LocaleCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={
                    locale === code
                      ? "rounded px-2.5 py-1 text-xs font-semibold bg-white text-[#1B5E3A] shadow-xs"
                      : "rounded px-2.5 py-1 text-xs font-medium text-[#4B5349] hover:text-[#181A17]"
                  }
                >
                  {LOCALES[code].label}
                </button>
              ))}
            </div>

            {messages.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMessages([])}
                aria-label="Clear conversation"
                className="h-10 border-[#D8D4C8] bg-white text-[#4B5349] hover:bg-[#F1EFE8] hover:text-[#181A17]"
              >
                <Trash2 className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
                <span className="hidden sm:inline">New chat</span>
              </Button>
            )}

            <Button
              variant="outline"
              onClick={() => setContactsOpen(true)}
              className="h-10 border-[#B91C1C]/40 bg-[#FEF2F2] px-3 font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
            >
              <PhoneCall className="mr-1.5 h-4 w-4" aria-hidden="true" />
              <span>{labels.helplinesBtn}</span>
              <span className="ml-1.5 hidden font-mono text-xs sm:inline">(112)</span>
            </Button>
          </div>
        </div>

        {/* Mobile language bar */}
        <div className="flex items-center justify-between border-t border-[#D8D4C8]/60 bg-[#FAF9F5] px-3 py-1.5 sm:hidden">
          <span className="text-[11px] font-medium text-[#4B5349]">{meta.season}</span>
          <div className="flex items-center gap-1">
            {(Object.keys(LOCALES) as LocaleCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={
                  locale === code
                    ? "rounded border border-[#1B5E3A]/30 bg-[#E7F3EC] px-2 py-0.5 text-[11px] font-semibold text-[#14482C]"
                    : "rounded px-2 py-0.5 text-[11px] text-[#4B5349]"
                }
              >
                {LOCALES[code].label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Always-visible Context Selector */}
      <ContextBar
        districts={meta.districts}
        crops={meta.crops}
        contextTypes={meta.context_types}
        location={location}
        crop={crop}
        contextType={contextType}
        season={meta.season}
        labels={labels}
        onLocationChange={setLocation}
        onCropChange={setCrop}
        onContextTypeChange={setContextType}
      />

      {/* Language preview notice for KN/HI */}
      {labels.languageNote && (
        <div className="border-b border-[#D8D4C8] bg-[#E7F3EC]/70 px-4 py-1.5 text-center text-xs font-medium text-[#14482C]">
          {labels.languageNote}
        </div>
      )}

      {/* Friendly Backend Offline Banner */}
      {!backendOnline && (
        <div className="mx-auto mt-3 w-full max-w-6xl px-3 sm:px-6">
          <Alert
            role="status"
            className="border-[#D97706] bg-[#FEF7E6] text-[#78350F]"
          >
            <WifiOff className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <AlertTitle className="font-semibold text-[#78350F]">
              {labels.offlineBannerTitle}
            </AlertTitle>
            <AlertDescription className="mt-1 flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
              <span>{labels.offlineBannerBody}</span>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleReconnect}
                  className="h-9 border-[#D97706]/50 bg-white text-[#78350F] hover:bg-[#FEF7E6]"
                >
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {labels.reconnectBtn}
                </Button>
                <Button
                  size="sm"
                  onClick={() => setContactsOpen(true)}
                  className="h-9 bg-[#B91C1C] text-white hover:bg-[#991B1B]"
                >
                  <PhoneCall className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Open Helplines
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* Main Content Grid */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 px-3 py-4 sm:px-6 lg:grid-cols-[1fr_330px]">
        {/* Left: Chat & Advisory Stream */}
        <div className="flex min-w-0 flex-col">
          <div className="flex-1 space-y-5 pb-4">
            {/* Empty State with Seasonal Starter Prompts */}
            {messages.length === 0 && (
              <div className="space-y-4">
                <Card className="border-[#D8D4C8] bg-white shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-serif text-lg font-semibold text-[#181A17]">
                      {labels.starterHeading}
                    </CardTitle>
                    <p className="text-sm leading-relaxed text-[#4B5349]">
                      {labels.starterSubheading}
                    </p>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {STARTER_PROMPTS.map((sp) => (
                      <button
                        key={sp.label}
                        type="button"
                        onClick={() => {
                          setLocation(sp.location);
                          setCrop(sp.crop);
                          setContextType(sp.contextType);
                          void submitQuery(sp.message, sp.location, sp.crop, sp.contextType);
                        }}
                        className="flex min-h-[56px] flex-col items-start justify-between gap-1.5 rounded-lg border border-[#D8D4C8] bg-[#FAF9F5] p-3.5 text-left transition-colors hover:border-[#1B5E3A] hover:bg-[#E7F3EC]/50"
                      >
                        <Badge
                          variant="outline"
                          className="border-[#D8D4C8] bg-white text-[11px] font-medium text-[#1B5E3A]"
                        >
                          {sp.badge}
                        </Badge>
                        <span className="text-sm font-medium leading-snug text-[#181A17]">
                          {sp.label}
                        </span>
                      </button>
                    ))}
                  </CardContent>
                </Card>

                {/* Quick Emergency Strip on Empty State */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2]/70 px-4 py-3 text-sm text-[#7F1D1D]">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                    <span>
                      <strong>Medical or poisoning emergency?</strong> Call 108, 1800-116-117, or 112 immediately.
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <a
                      href="tel:108"
                      className="inline-flex min-h-[38px] items-center rounded-md bg-[#B91C1C] px-3 py-1 font-mono text-xs font-bold text-white hover:bg-[#991B1B]"
                    >
                      Call 108
                    </a>
                    <a
                      href="tel:112"
                      className="inline-flex min-h-[38px] items-center rounded-md border border-[#B91C1C] bg-white px-3 py-1 font-mono text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2]"
                    >
                      Call 112
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Message Thread */}
            {messages.map((msg) => (
              <div key={msg.id} className="space-y-3">
                {msg.role === "user" ? (
                  <div className="flex justify-end">
                    <div className="max-w-[88%] rounded-xl border border-[#D8D4C8] bg-[#F1EFE8] px-4 py-3 text-[15px] leading-relaxed text-[#181A17] sm:max-w-[78%]">
                      <p>{msg.content}</p>
                      <p className="mt-1 text-right font-mono text-[11px] text-[#4B5349]">
                        {msg.timestamp}
                      </p>
                    </div>
                  </div>
                ) : msg.error ? (
                  <Alert className="border-[#B91C1C]/50 bg-[#FEF2F2] text-[#7F1D1D]">
                    <AlertCircle className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
                    <AlertTitle className="font-semibold">Could not load response</AlertTitle>
                    <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>{msg.error}</span>
                      {msg.failedRequest && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRetry(msg)}
                          className="h-9 border-[#B91C1C]/40 bg-white text-[#B91C1C] hover:bg-[#FEE2E2]"
                        >
                          <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          {labels.retryBtn}
                        </Button>
                      )}
                    </AlertDescription>
                  </Alert>
                ) : msg.response?.emergency ? (
                  <EmergencyAlert
                    reply={msg.response.reply}
                    cards={msg.response.cards}
                    contacts={msg.response.contacts}
                  />
                ) : (
                  <div className="space-y-3">
                    {/* Conversational Lead Summary */}
                    <div className="rounded-xl border border-[#D8D4C8] bg-white px-4 py-3.5">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3A]">
                          <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
                          Verified Advisory Summary
                        </span>
                        <span className="font-mono text-[11px] text-[#4B5349]">{msg.timestamp}</span>
                      </div>
                      <div className="prose prose-sm max-w-none text-[15px] leading-relaxed text-[#181A17]">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    </div>

                    {/* Weather Card */}
                    {msg.response?.weather && <WeatherCard weather={msg.response.weather} />}

                    {/* Demo Market Card */}
                    {msg.response && msg.response.demo_market.length > 0 && (
                      <DemoMarketCard items={msg.response.demo_market} />
                    )}

                    {/* Sourced Advisory Cards */}
                    {msg.response?.cards.map((card) => (
                      <AdvisoryCard
                        key={card.id}
                        card={card}
                        kvkVerifyLabel={labels.kvkVerify}
                      />
                    ))}

                    {/* No-Match Honest Escalation Card */}
                    {msg.response?.no_match && (
                      <Card className="border-[#D97706]/50 bg-[#FEF7E6]/60 shadow-none">
                        <CardHeader className="pb-2">
                          <CardTitle className="font-serif text-[17px] font-semibold text-[#78350F]">
                            {labels.noMatchTitle}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <p className="text-sm leading-relaxed text-[#78350F]">
                            {labels.noMatchHint}
                          </p>
                          <a
                            href="tel:18001801551"
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#1B5E3A] px-4 py-2 font-mono text-sm font-bold text-white hover:bg-[#14482C]"
                          >
                            <PhoneCall className="h-4 w-4" aria-hidden="true" />
                            Call Kisan Call Centre: 1800-180-1551
                          </a>
                        </CardContent>
                      </Card>
                    )}

                    {/* Explainable AI Pipeline Trace (for VTU Viva & Transparency) */}
                    {msg.response?.pipeline_trace && (
                      <Accordion className="rounded-lg border border-[#D8D4C8] bg-white px-4">
                        <AccordionItem value="trace" className="border-b-0">
                          <AccordionTrigger className="py-2.5 text-xs font-medium text-[#4B5349] hover:no-underline">
                            Pipeline trace &amp; tools used ({msg.response.tools_used.join(", ") || "none"})
                          </AccordionTrigger>
                          <AccordionContent>
                            <pre className="overflow-x-auto rounded bg-[#FAF9F5] p-3 font-mono text-[11px] leading-relaxed text-[#181A17]">
                              {JSON.stringify(msg.response.pipeline_trace, null, 2)}
                            </pre>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Loading Skeleton */}
            {isLoading && (
              <Card className="border-[#D8D4C8] bg-white shadow-none" aria-busy="true">
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#1B5E3A]">
                    <span>{labels.sending}</span>
                  </div>
                  <Skeleton className="h-4 w-3/4 bg-[#F1EFE8]" />
                  <Skeleton className="h-4 w-full bg-[#F1EFE8]" />
                  <Skeleton className="h-4 w-2/3 bg-[#F1EFE8]" />
                </CardContent>
              </Card>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Sticky Composer */}
          <div className="sticky bottom-0 z-20 border-t border-[#D8D4C8] bg-[#FAF9F5]/95 pt-3 pb-2 backdrop-blur-sm">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitQuery(input);
              }}
              className="flex items-end gap-2 rounded-xl border border-[#D8D4C8] bg-white p-2 focus-within:border-[#1B5E3A]"
            >
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void submitQuery(input);
                  }
                }}
                placeholder={labels.composerPlaceholder}
                aria-label="Ask an agriculture question"
                rows={2}
                maxLength={1500}
                className="min-h-[48px] max-h-36 flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-[15px] text-[#181A17] shadow-none placeholder:text-[#4B5349]/75 focus-visible:ring-0"
              />

              {speechSupported && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={toggleVoiceInput}
                  aria-label={isListening ? "Stop voice input" : "Start voice input"}
                  className={
                    isListening
                      ? "h-11 w-11 shrink-0 border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]"
                      : "h-11 w-11 shrink-0 border-[#D8D4C8] bg-[#FAF9F5] text-[#4B5349]"
                  }
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>
              )}

              <Button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="h-11 shrink-0 bg-[#1B5E3A] px-4 font-semibold text-white hover:bg-[#14482C] disabled:opacity-50"
              >
                <Send className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
                <span className="hidden sm:inline">{labels.sendBtn}</span>
              </Button>
            </form>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#4B5349]">
              <span>{labels.disclaimer}</span>
              <Badge
                variant="outline"
                data-testid="provider-badge"
                className="border-[#D8D4C8] bg-white font-mono text-[11px] font-medium text-[#1B5E3A]"
              >
                Mode:{" "}
                {providerMode === "offline"
                  ? labels.providerOffline
                  : providerMode === "groq"
                    ? "Groq AI (grounded)"
                    : providerMode === "safety_rules_only"
                      ? "Safety rules only"
                      : providerMode}
              </Badge>
            </div>
          </div>
        </div>

        {/* Desktop Right Panel: Always-visible Helplines & Context */}
        <aside className="hidden space-y-4 lg:block" aria-label="Helplines and farm context">
          <Card className="border-[#D8D4C8] bg-white shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-base font-semibold text-[#181A17]">
                Active Farm Context
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#4B5349]">District</span>
                <span className="font-semibold text-[#181A17]">{location}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5349]">Crop</span>
                <span className="font-semibold text-[#181A17]">
                  {meta.crops.find((c) => c.id === crop)?.label ?? crop}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5349]">Season</span>
                <span className="font-medium text-[#181A17]">{meta.season}</span>
              </div>
            </CardContent>
          </Card>

          <Separator className="bg-[#D8D4C8]" />

          <div>
            <h2 className="mb-2.5 font-serif text-base font-semibold text-[#181A17]">
              Farmer &amp; Emergency Helplines
            </h2>
            <ContactsList contacts={meta.contacts} />
          </div>
        </aside>
      </main>

      {/* Mobile / Button-Triggered Helplines Sheet */}
      <ContactsSheet
        open={contactsOpen}
        onOpenChange={setContactsOpen}
        contacts={meta.contacts}
      />
    </div>
  );
}
