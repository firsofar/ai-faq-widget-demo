"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "./BrandMark";
import {
  SupportChatPanel,
  type TicketSubmitOutcome,
  type TicketSubmitPayload,
} from "./SupportChatPanel";
import { buildDefaultKbArticles, buildSampleTickets } from "@/lib/seed";
import { loadStoredJson, saveStoredJson, STORAGE_KEYS } from "@/lib/storage";
import { stripWebhookSecretFromPayload } from "@/lib/tickets";
import type {
  ChatMessageItem,
  ChatResponsePayload,
  KbArticle,
  RuntimeCapabilities,
  SupportTicket,
} from "@/lib/types";

interface EmbedClientProps {
  greeting: string;
  theme: "light" | "dark";
  threshold: number;
  isEmbedded: boolean;
}

const DEFAULT_CAPABILITIES: RuntimeCapabilities = {
  aiEngine: "deterministic",
  ticketAuth: "open_demo",
  outboundSync: "simulation",
  demoToolsEnabled: true,
};

export function EmbedClient({ greeting, theme, threshold, isEmbedded }: EmbedClientProps) {
  const [articles, setArticles] = useState<KbArticle[]>(() => buildDefaultKbArticles());
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<RuntimeCapabilities>(DEFAULT_CAPABILITIES);

  useEffect(() => {
    const storedKb = loadStoredJson<KbArticle[]>(STORAGE_KEYS.articles);
    if (Array.isArray(storedKb) && storedKb.length > 0) {
      setArticles(storedKb);
    }

    fetch("/api/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.mode) setCapabilities(data.mode);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEmbedded) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "plumbline:close_widget" }, "*");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isEmbedded]);

  async function handleSendMessage(message: string) {
    const userMsg: ChatMessageItem = {
      id: `emb_u_${Date.now()}`,
      role: "user",
      content: message,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);
    setChatError(null);
    setLastFailedPrompt(null);

    // Refresh same-origin KB edits before querying so live edits reflect inside /embed immediately.
    const latestKb = loadStoredJson<KbArticle[]>(STORAGE_KEYS.articles) ?? articles;
    setArticles(latestKb);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, articles: latestKb, threshold }),
      });

      const data = await res.json();
      if (!res.ok) {
        setChatError(data?.message ?? `Chat request failed (${res.status}).`);
        setLastFailedPrompt(message);
        return;
      }

      const payload = data as ChatResponsePayload;
      const assistantMsg: ChatMessageItem = {
        id: `emb_a_${Date.now()}`,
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
    } catch {
      setChatError("Network error while reaching /api/chat.");
      setLastFailedPrompt(message);
    } finally {
      setIsSending(false);
    }
  }

  async function handleSubmitTicket(
    payload: TicketSubmitPayload,
    sourceMessageId?: string,
  ): Promise<TicketSubmitOutcome> {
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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          errorMessage: data?.message ?? `Ticket creation failed (${res.status}).`,
          fieldErrors: data?.fieldErrors,
        };
      }

      const createdTicket = data.ticket as SupportTicket;
      if (sourceMessageId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === sourceMessageId
              ? { ...m, feedback: "escalated", ticketCreatedNumber: createdTicket.ticketNumber }
              : m,
          ),
        );
      }

      // Sync same-origin localStorage queue (initializing sample baseline if first visit) and notify host pages.
      const existingTickets = loadStoredJson<SupportTicket[]>(STORAGE_KEYS.tickets);
      const baseTickets = Array.isArray(existingTickets)
        ? existingTickets
        : buildSampleTickets(new Date());
      saveStoredJson(STORAGE_KEYS.tickets, [createdTicket, ...baseTickets]);

      if (typeof window !== "undefined" && window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: "plumbline:ticket_created", ticket: createdTicket },
          "*",
        );
      }

      return { ok: true, ticket: createdTicket };
    } catch {
      return { ok: false, errorMessage: "Network error while submitting ticket." };
    }
  }

  return (
    <div
      data-theme={theme}
      className="flex min-h-[100dvh] flex-col"
      style={{ backgroundColor: "var(--bg-page)", color: "var(--text-primary)" }}
    >
      {!isEmbedded && (
        <header
          className="border-b px-4 py-3"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span style={{ color: "var(--accent)" }}>
                <BrandMark className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-base font-semibold leading-tight">
                  Plumbline Standalone Embed Widget
                </h1>
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  Live route served inside third-party iframes and /widget.js
                </p>
              </div>
            </div>
            <a
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[4px] border px-3 text-xs font-semibold"
              style={{
                borderColor: "var(--border-control)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
              }}
            >
              Back to Support Desk
            </a>
          </div>
        </header>
      )}

      <main
        className={
          isEmbedded
            ? "flex flex-1 flex-col p-2"
            : "mx-auto flex w-full max-w-2xl flex-1 flex-col p-4 sm:p-6"
        }
      >
        <SupportChatPanel
          messages={messages}
          greeting={greeting}
          threshold={threshold}
          isSending={isSending}
          chatError={chatError}
          lastFailedPrompt={lastFailedPrompt}
          capabilities={capabilities}
          compact={isEmbedded}
          onSendMessage={handleSendMessage}
          onRetryLastMessage={async () => {
            if (lastFailedPrompt) {
              await handleSendMessage(lastFailedPrompt);
            }
          }}
          onClearChat={() => {
            setMessages([]);
            setChatError(null);
            setLastFailedPrompt(null);
          }}
          onMarkHelpful={(msgId) =>
            setMessages((prev) =>
              prev.map((m) => (m.id === msgId ? { ...m, feedback: "helpful" } : m)),
            )
          }
          onSubmitTicket={handleSubmitTicket}
        />
      </main>
    </div>
  );
}
