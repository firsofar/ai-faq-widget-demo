"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BrandMark } from "./BrandMark";
import { EmbedStudioSection } from "./EmbedStudioSection";
import { FloatingWidget } from "./FloatingWidget";
import { GroundingInspector } from "./GroundingInspector";
import { KnowledgeBaseManager } from "./KnowledgeBaseManager";
import { N8nBlueprintSection } from "./N8nBlueprintSection";
import {
  SupportChatPanel,
  type TicketSubmitOutcome,
  type TicketSubmitPayload,
} from "./SupportChatPanel";
import { TicketQueueWorkbench } from "./TicketQueueWorkbench";
import { buildSampleSeed, QUICK_TEST_PROMPTS } from "@/lib/seed";
import { stripWebhookSecretFromPayload } from "@/lib/tickets";
import {
  DEFAULT_WIDGET_CONFIG,
  loadDemoSnapshot,
  loadStoredJson,
  removeStoredKeys,
  saveStoredJson,
  STORAGE_KEYS,
} from "@/lib/storage";
import type {
  ApiLogEntry,
  AssignedQueue,
  ChatMessageItem,
  ChatResponsePayload,
  KbArticle,
  RuntimeCapabilities,
  SupportTicket,
  TicketStatus,
  WidgetConfig,
} from "@/lib/types";

interface SupportDeskAppProps {
  initialArticles: KbArticle[];
  initialTickets: SupportTicket[];
  initialCapabilities: RuntimeCapabilities;
}

const NAV_LINKS = [
  { href: "#support-sandbox", label: "Widget Sandbox" },
  { href: "#knowledge-base", label: "Knowledge Base" },
  { href: "#ticket-queue", label: "Ticket Queue" },
  { href: "#embed-studio", label: "Embed & n8n" },
];

export function SupportDeskApp({
  initialArticles,
  initialTickets,
  initialCapabilities,
}: SupportDeskAppProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [floatingOpen, setFloatingOpen] = useState(false);

  const [capabilities, setCapabilities] = useState<RuntimeCapabilities>(initialCapabilities);
  const [articles, setArticles] = useState<KbArticle[]>(initialArticles);
  const [tickets, setTickets] = useState<SupportTicket[]>(initialTickets);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [widgetConfig, setWidgetConfig] = useState<WidgetConfig>(DEFAULT_WIDGET_CONFIG);
  const [apiLogs, setApiLogs] = useState<ApiLogEntry[]>([]);

  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(
    initialArticles[0]?.id ?? null,
  );
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    initialTickets[0]?.id ?? null,
  );
  const [latestResponse, setLatestResponse] = useState<ChatResponsePayload | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const savedTheme = loadStoredJson<"light" | "dark">(STORAGE_KEYS.theme);
    const resolvedTheme = savedTheme === "dark" ? "dark" : "light";
    setTheme(resolvedTheme);
    document.documentElement.setAttribute("data-theme", resolvedTheme);

    const snap = loadDemoSnapshot();
    if (Array.isArray(snap.articles) && snap.articles.length > 0) {
      setArticles(snap.articles);
      setSelectedArticleId(snap.articles[0]?.id ?? null);
    }
    if (Array.isArray(snap.tickets)) {
      setTickets(snap.tickets);
      setSelectedTicketId(snap.tickets[0]?.id ?? null);
    }
    if (Array.isArray(snap.chat)) {
      setMessages(snap.chat);
    }
    if (snap.config) {
      setWidgetConfig({ ...DEFAULT_WIDGET_CONFIG, ...snap.config });
    }
    if (Array.isArray(snap.logs)) {
      setApiLogs(snap.logs);
    }
    setHydrated(true);

    fetch("/api/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.mode) setCapabilities(data.mode);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveStoredJson(STORAGE_KEYS.articles, articles);
  }, [articles, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveStoredJson(STORAGE_KEYS.tickets, tickets);
  }, [tickets, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveStoredJson(STORAGE_KEYS.chat, messages);
  }, [messages, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveStoredJson(STORAGE_KEYS.config, widgetConfig);
  }, [widgetConfig, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveStoredJson(STORAGE_KEYS.logs, apiLogs);
  }, [apiLogs, hydrated]);

  // Listen for live tickets created inside the same-origin /embed preview iframe.
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; ticket?: SupportTicket } | null;
      if (data?.type === "plumbline:ticket_created" && data.ticket) {
        const incoming = data.ticket;
        setTickets((prev) =>
          prev.some((t) => t.id === incoming.id) ? prev : [incoming, ...prev],
        );
        setSelectedTicketId(incoming.id);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Close mobile menu on Escape.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    saveStoredJson(STORAGE_KEYS.theme, next);
  }

  const pushApiLog = useCallback((entry: Omit<ApiLogEntry, "id" | "timestamp">) => {
    setApiLogs((prev) => [
      {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry,
      },
      ...prev.slice(0, 29),
    ]);
  }, []);

  async function handleSendMessage(message: string) {
    const userMsg: ChatMessageItem = {
      id: `msg_u_${Date.now()}`,
      role: "user",
      content: message,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);
    setChatError(null);
    setLastFailedPrompt(null);

    const startedAt = Date.now();
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          articles,
          threshold: widgetConfig.threshold,
          ...(capabilities.demoToolsEnabled && simulateFailure ? { simulateFailure: true } : {}),
        }),
      });
      const data = await res.json();
      const clientLatency = Math.max(1, Date.now() - startedAt);

      if (!res.ok) {
        setChatError(data?.message ?? `Support chat request failed (HTTP ${res.status}).`);
        setLastFailedPrompt(message);
        pushApiLog({
          endpoint: "/api/chat",
          statusCode: res.status,
          latencyMs: clientLatency,
          summary: data?.message ?? "Chat error response",
        });
        return;
      }

      const payload = data as ChatResponsePayload;
      setLatestResponse(payload);
      const assistantMsg: ChatMessageItem = {
        id: `msg_a_${Date.now()}`,
        role: "assistant",
        content: payload.answer,
        timestamp: new Date().toISOString(),
        confidence: payload.confidence,
        confidenceBand: payload.confidenceBand,
        citations: payload.citations,
        shouldEscalate: payload.shouldEscalate,
        escalationReason: payload.escalationReason,
        suggestedTicket: payload.suggestedTicket,
        feedback: null,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      pushApiLog({
        endpoint: "/api/chat",
        statusCode: 200,
        latencyMs: payload.latencyMs,
        summary: `Score ${payload.confidence.toFixed(2)} (${payload.confidenceBand}) · ${
          payload.shouldEscalate
            ? `Escalated (${payload.escalationReason})`
            : `Grounded via ${payload.citations.length} source(s)`
        }`,
      });
    } catch {
      setChatError("Network error while contacting /api/chat. Check server availability and retry.");
      setLastFailedPrompt(message);
    } finally {
      setIsSending(false);
    }
  }

  async function handleSubmitTicket(
    payload: TicketSubmitPayload,
    sourceMessageId?: string,
  ): Promise<TicketSubmitOutcome> {
    const startedAt = Date.now();
    const { webhookSecret, body: ticketBody } = stripWebhookSecretFromPayload(payload);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (webhookSecret) {
      headers["X-Webhook-Secret"] = webhookSecret;
    }

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...ticketBody,
          transcript: messages.map((m) => ({
            role: m.role,
            content: m.content,
            timestamp: m.timestamp,
            confidence: m.confidence,
          })),
          ...(capabilities.demoToolsEnabled && simulateFailure ? { simulateFailure: true } : {}),
        }),
      });
      const data = await res.json();
      const clientLatency = Math.max(1, Date.now() - startedAt);

      if (!res.ok) {
        pushApiLog({
          endpoint: "/api/tickets",
          statusCode: res.status,
          latencyMs: clientLatency,
          summary: data?.message ?? "Ticket submission failed",
        });
        return {
          ok: false,
          errorMessage: data?.message ?? `Ticket creation failed (HTTP ${res.status}).`,
          fieldErrors: data?.fieldErrors,
        };
      }

      const createdTicket = data.ticket as SupportTicket;
      setTickets((prev) => [createdTicket, ...prev]);
      setSelectedTicketId(createdTicket.id);
      if (sourceMessageId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === sourceMessageId
              ? { ...m, feedback: "escalated", ticketCreatedNumber: createdTicket.ticketNumber }
              : m,
          ),
        );
      }

      pushApiLog({
        endpoint: "/api/tickets",
        statusCode: 201,
        latencyMs: data.latencyMs ?? clientLatency,
        ticketNumber: createdTicket.ticketNumber,
        syncStatus: createdTicket.outboundSync.status,
        summary: `Created ${createdTicket.ticketNumber} (${createdTicket.priority}) · Sync: ${createdTicket.outboundSync.status}`,
      });

      return { ok: true, ticket: createdTicket };
    } catch {
      return {
        ok: false,
        errorMessage: "Network error while contacting /api/tickets. Please retry.",
      };
    }
  }

  function handleResetDemoData() {
    const fresh = buildSampleSeed(new Date());
    removeStoredKeys([
      STORAGE_KEYS.articles,
      STORAGE_KEYS.tickets,
      STORAGE_KEYS.chat,
      STORAGE_KEYS.config,
      STORAGE_KEYS.logs,
    ]);
    setArticles(fresh.articles);
    setTickets(fresh.tickets);
    setMessages([]);
    setWidgetConfig(DEFAULT_WIDGET_CONFIG);
    setApiLogs([]);
    setLatestResponse(null);
    setChatError(null);
    setLastFailedPrompt(null);
    setSimulateFailure(false);
    setSelectedArticleId(fresh.articles[0]?.id ?? null);
    setSelectedTicketId(fresh.tickets[0]?.id ?? null);
  }

  function handleJumpToArticle(articleId: string) {
    setSelectedArticleId(articleId);
    document.getElementById("knowledge-base")?.scrollIntoView({ behavior: "smooth" });
  }

  function handleJumpToTicket(ticketId: string) {
    setSelectedTicketId(ticketId);
    document.getElementById("ticket-queue")?.scrollIntoView({ behavior: "smooth" });
  }

  function handleJumpToTicketNumber(ticketNumber: string) {
    const match = tickets.find((t) => t.ticketNumber === ticketNumber);
    if (match) handleJumpToTicket(match.id);
  }

  // Live Support Ledger computations (never fabricated numbers).
  const ledger = useMemo(() => {
    const openTickets = tickets.filter((t) => t.status !== "resolved");
    const urgentOpen = openTickets.filter((t) => t.priority === "p1_urgent").length;
    const publishedCount = articles.filter((a) => a.status === "published").length;

    const assistantTurns = messages.filter((m) => m.role === "assistant");
    const deflectedTurns = assistantTurns.filter(
      (m) => !m.shouldEscalate && m.feedback !== "escalated",
    ).length;
    const deflectionRate =
      assistantTurns.length > 0
        ? Math.round((deflectedTurns / assistantTurns.length) * 100)
        : null;

    return {
      openCount: openTickets.length,
      urgentOpen,
      publishedCount,
      totalArticles: articles.length,
      totalTurns: assistantTurns.length,
      deflectedTurns,
      deflectionRate,
    };
  }, [tickets, articles, messages]);

  const runtimeLabel =
    capabilities.aiEngine === "deterministic"
      ? capabilities.outboundSync === "live_n8n"
        ? "Grounded FAQ + Live n8n"
        : "Grounded FAQ Mode"
      : `${capabilities.aiEngine === "gemini" ? "Gemini" : "OpenAI"} Grounded${
          capabilities.outboundSync === "live_n8n" ? " + Live n8n" : ""
        }`;

  return (
    <div className="min-h-[100dvh]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span style={{ color: "var(--accent)" }}>
              <BrandMark className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight sm:text-base">
                Plumbline Support
              </p>
              <p
                className="flex items-center gap-1.5 text-[11px] font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      capabilities.outboundSync === "live_n8n"
                        ? "var(--high-fg)"
                        : "var(--accent)",
                  }}
                  aria-hidden="true"
                />
                <span className="truncate">{runtimeLabel}</span>
              </p>
            </div>
          </div>

          <nav aria-label="Primary sections" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[44px] items-center rounded-[4px] px-3 text-sm font-medium transition-colors hover:underline"
                style={{ color: "var(--text-primary)" }}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setFloatingOpen(true)}
              className="btn-primary hidden min-h-[44px] items-center rounded-[4px] px-3.5 text-xs font-semibold sm:inline-flex"
            >
              Open Live Widget
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === "dark"}
              className="btn-secondary min-h-[44px] rounded-[4px] px-3 text-xs font-semibold"
            >
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </button>

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="btn-secondary min-h-[44px] rounded-[4px] px-3 text-xs font-semibold lg:hidden"
            >
              {mobileMenuOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="border-t px-4 py-3 lg:hidden"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-col gap-2">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex min-h-[44px] items-center rounded-[4px] border px-3 text-sm font-semibold"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-page)",
                    color: "var(--text-primary)",
                  }}
                >
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setFloatingOpen(true);
                }}
                className="min-h-[44px] rounded-[4px] px-3 text-sm font-semibold"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
              >
                Open Live Widget
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 pb-28 sm:px-6">
        <section
          aria-labelledby="desk-hero-heading"
          className="grid grid-cols-1 gap-8 py-10 lg:grid-cols-12 lg:items-start lg:py-14"
        >
          <div className="space-y-5 lg:col-span-7">
            <h1
              id="desk-hero-heading"
              className="text-[clamp(1.85rem,3.4vw,2.85rem)] font-bold leading-[1.12]"
            >
              Grounded FAQ Answers with Automatic Ticket Escalation
            </h1>

            <p
              className="max-w-2xl text-base leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Plumbline Support demonstrates an embeddable customer support widget for a B2B SaaS
              help center. Every answer cites active Knowledge Base articles with transparent
              confidence scores, and escalates low-confidence, billing-dispute, or outage queries
              into structured tickets routed through n8n.
            </p>

            <div>
              <p className="mb-2 text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Test a realistic support scenario directly in the sandbox:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {QUICK_TEST_PROMPTS.map((prompt) => (
                  <button
                    key={prompt.id}
                    type="button"
                    disabled={isSending}
                    onClick={() => {
                      document
                        .getElementById("support-sandbox")
                        ?.scrollIntoView({ behavior: "smooth" });
                      void handleSendMessage(prompt.message);
                    }}
                    className="btn-secondary flex min-h-[48px] flex-col justify-center rounded-[4px] px-3.5 py-2 text-left"
                  >
                    <span className="text-xs font-semibold">{prompt.label}</span>
                    <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      {prompt.outcomeHint}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: "var(--bg-muted)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <span>
                <strong style={{ color: "var(--text-primary)" }}>
                  Live Interactive Demo (Self-Initiated Case Study):
                </strong>{" "}
                Preloaded Knowledge Base and sample tickets are isolated to this browser session.
              </span>
              {capabilities.demoToolsEnabled && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetDemoData}
                    className="btn-secondary min-h-[44px] rounded-[4px] px-3 font-semibold"
                  >
                    Reset Demo Data
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTickets([]);
                      setSelectedTicketId(null);
                    }}
                    className="btn-secondary min-h-[44px] rounded-[4px] px-3 font-semibold"
                  >
                    Clear Tickets
                  </button>
                </div>
              )}
            </div>
          </div>

          <div
            aria-label="Live support desk ledger"
            className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-[6px] border lg:col-span-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="p-5" style={{ borderColor: "var(--border-subtle)" }}>
              <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Open Escalated Tickets
              </p>
              <p className="font-mono-data mt-2 text-3xl font-bold">{ledger.openCount}</p>
              <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                {ledger.urgentOpen > 0
                  ? `${ledger.urgentOpen} P1 Urgent active right now`
                  : "Zero P1 Urgent tickets open"}
              </p>
            </div>

            <div className="p-5" style={{ borderColor: "var(--border-subtle)" }}>
              <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Published FAQ Articles
              </p>
              <p className="font-mono-data mt-2 text-3xl font-bold">
                {ledger.publishedCount}
                <span className="text-base font-normal" style={{ color: "var(--text-secondary)" }}>
                  /{ledger.totalArticles}
                </span>
              </p>
              <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                Indexed live in retrieval engine
              </p>
            </div>

            <div className="p-4" style={{ borderColor: "var(--border-subtle)" }}>
              <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Session Deflection Rate
              </p>
              <p className="font-mono-data mt-1.5 text-2xl font-bold">
                {ledger.deflectionRate === null ? "No queries yet" : `${ledger.deflectionRate}%`}
              </p>
              <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                {ledger.totalTurns === 0
                  ? "Computed live from your session turns"
                  : `${ledger.deflectedTurns} of ${ledger.totalTurns} answered without ticket`}
              </p>
            </div>

            <div className="p-4" style={{ borderColor: "var(--border-subtle)" }}>
              <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Escalation Threshold
              </p>
              <p className="font-mono-data mt-1.5 text-2xl font-bold">
                {widgetConfig.threshold.toFixed(2)}
              </p>
              <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                Adjustable in Embed Studio below
              </p>
            </div>
          </div>
        </section>

        <section
          id="support-sandbox"
          aria-labelledby="sandbox-heading"
          className="scroll-mt-20 border-t py-10 sm:py-14"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="mb-6 max-w-2xl">
            <h2 id="sandbox-heading" className="text-2xl font-semibold sm:text-3xl">
              Interactive Support Widget Sandbox
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              This inline chat shares live state with the floating launcher in the corner. Ask a
              question, inspect retrieval scores on the right, or click a cited article to jump
              directly into the Knowledge Base.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <SupportChatPanel
                messages={messages}
                greeting={widgetConfig.greeting}
                threshold={widgetConfig.threshold}
                isSending={isSending}
                chatError={chatError}
                lastFailedPrompt={lastFailedPrompt}
                capabilities={capabilities}
                onSendMessage={handleSendMessage}
                onRetryLastMessage={async () => {
                  if (lastFailedPrompt) await handleSendMessage(lastFailedPrompt);
                }}
                onClearChat={() => {
                  setMessages([]);
                  setLatestResponse(null);
                  setChatError(null);
                  setLastFailedPrompt(null);
                }}
                onMarkHelpful={(msgId) =>
                  setMessages((prev) =>
                    prev.map((m) => (m.id === msgId ? { ...m, feedback: "helpful" } : m)),
                  )
                }
                onSubmitTicket={handleSubmitTicket}
                onSelectCitation={handleJumpToArticle}
                onViewTicket={handleJumpToTicket}
              />
            </div>

            <div className="lg:col-span-5">
              <GroundingInspector
                latestResponse={latestResponse}
                threshold={widgetConfig.threshold}
                demoToolsEnabled={capabilities.demoToolsEnabled}
                simulateFailure={simulateFailure}
                onToggleSimulateFailure={setSimulateFailure}
                onSelectArticle={handleJumpToArticle}
              />
            </div>
          </div>
        </section>

        <KnowledgeBaseManager
          articles={articles}
          selectedArticleId={selectedArticleId}
          demoToolsEnabled={capabilities.demoToolsEnabled}
          onSelectArticle={setSelectedArticleId}
          onToggleStatus={(articleId) =>
            setArticles((prev) =>
              prev.map((a) =>
                a.id === articleId
                  ? {
                      ...a,
                      status: a.status === "published" ? "draft" : "published",
                      updatedAt: new Date().toISOString(),
                    }
                  : a,
              ),
            )
          }
          onSaveArticle={(saved) =>
            setArticles((prev) => {
              const exists = prev.some((a) => a.id === saved.id);
              return exists
                ? prev.map((a) => (a.id === saved.id ? saved : a))
                : [saved, ...prev];
            })
          }
          onDeleteArticle={(articleId) => {
            setArticles((prev) => {
              const next = prev.filter((a) => a.id !== articleId);
              if (selectedArticleId === articleId) {
                setSelectedArticleId(next[0]?.id ?? null);
              }
              return next;
            });
          }}
          onResetArticles={() => {
            const fresh = buildSampleSeed(new Date()).articles;
            setArticles(fresh);
            setSelectedArticleId(fresh[0]?.id ?? null);
          }}
          onTestArticleInWidget={(article) => {
            document.getElementById("support-sandbox")?.scrollIntoView({ behavior: "smooth" });
            void handleSendMessage(`How does ${article.title.toLowerCase()} work?`);
          }}
        />

        <TicketQueueWorkbench
          tickets={tickets}
          selectedTicketId={selectedTicketId}
          demoToolsEnabled={capabilities.demoToolsEnabled}
          onSelectTicket={setSelectedTicketId}
          onUpdateTicketStatus={(ticketId, nextStatus: TicketStatus) => {
            const nowIso = new Date().toISOString();
            setTickets((prev) =>
              prev.map((ticket) => {
                if (ticket.id !== ticketId) return ticket;
                return {
                  ...ticket,
                  status: nextStatus,
                  updatedAt: nowIso,
                  resolvedAt: nextStatus === "resolved" ? nowIso : null,
                  events: [
                    ...ticket.events,
                    {
                      id: `evt_op_${Date.now()}`,
                      timestamp: nowIso,
                      actor: "operator",
                      message: `Operator changed ticket status to ${nextStatus.replace("_", " ")}.`,
                    },
                  ],
                };
              }),
            );
          }}
          onSaveTicketTriage={(
            ticketId,
            updates: { assignedQueue: AssignedQueue; internalNotes: string },
          ) => {
            const nowIso = new Date().toISOString();
            setTickets((prev) =>
              prev.map((ticket) => {
                if (ticket.id !== ticketId) return ticket;
                return {
                  ...ticket,
                  assignedQueue: updates.assignedQueue,
                  internalNotes: updates.internalNotes,
                  updatedAt: nowIso,
                  events: [
                    ...ticket.events,
                    {
                      id: `evt_note_${Date.now()}`,
                      timestamp: nowIso,
                      actor: "operator",
                      message: `Updated queue to ${updates.assignedQueue} and saved internal resolution note.`,
                    },
                  ],
                };
              }),
            );
          }}
          onReloadSampleTickets={() => {
            const fresh = buildSampleSeed(new Date()).tickets;
            setTickets(fresh);
            setSelectedTicketId(fresh[0]?.id ?? null);
          }}
          onJumpToSandbox={() => {
            document.getElementById("support-sandbox")?.scrollIntoView({ behavior: "smooth" });
          }}
        />

        <section
          id="embed-studio"
          aria-labelledby="embed-studio-heading"
          className="scroll-mt-20 border-t py-12 sm:py-16"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <EmbedStudioSection
            config={widgetConfig}
            activeTheme={theme}
            apiLogs={apiLogs}
            onChangeConfig={setWidgetConfig}
            onJumpToTicketNumber={handleJumpToTicketNumber}
          />
          <N8nBlueprintSection />
        </section>
      </main>

      <footer
        className="border-t pb-24 pt-8"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5 text-xs" style={{ color: "var(--text-secondary)" }}>
            <span style={{ color: "var(--accent)" }}>
              <BrandMark className="h-5 w-5" />
            </span>
            <span>
              <strong style={{ color: "var(--text-primary)" }}>Plumbline Support Desk</strong> ·
              Self-Initiated Live Interactive Demo (fictional B2B SaaS help center dataset).
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <a href="#support-sandbox" className="min-h-[44px] inline-flex items-center hover:underline">
              Widget Sandbox
            </a>
            <a href="#knowledge-base" className="min-h-[44px] inline-flex items-center hover:underline">
              Knowledge Base
            </a>
            <a href="#ticket-queue" className="min-h-[44px] inline-flex items-center hover:underline">
              Ticket Queue
            </a>
            <a href="/embed" className="min-h-[44px] inline-flex items-center hover:underline">
              Standalone /embed
            </a>
            <a
              href="/api/n8n-export"
              download="support-ticket-workflow.json"
              className="min-h-[44px] inline-flex items-center hover:underline"
              style={{ color: "var(--accent)" }}
            >
              n8n JSON Blueprint
            </a>
          </div>
        </div>
      </footer>

      <FloatingWidget
        isOpen={floatingOpen}
        position={widgetConfig.position}
        greeting={widgetConfig.greeting}
        threshold={widgetConfig.threshold}
        messages={messages}
        isSending={isSending}
        chatError={chatError}
        lastFailedPrompt={lastFailedPrompt}
        capabilities={capabilities}
        onToggleOpen={setFloatingOpen}
        onSendMessage={handleSendMessage}
        onRetryLastMessage={async () => {
          if (lastFailedPrompt) await handleSendMessage(lastFailedPrompt);
        }}
        onClearChat={() => {
          setMessages([]);
          setLatestResponse(null);
          setChatError(null);
          setLastFailedPrompt(null);
        }}
        onMarkHelpful={(msgId) =>
          setMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, feedback: "helpful" } : m)),
          )
        }
        onSubmitTicket={handleSubmitTicket}
        onSelectCitation={handleJumpToArticle}
        onViewTicket={handleJumpToTicket}
      />
    </div>
  );
}
