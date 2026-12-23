"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  QUICK_TEST_PROMPTS,
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
} from "@/lib/seed";
import type {
  ChatMessageItem,
  ConfidenceBand,
  RuntimeCapabilities,
  SuggestedTicket,
  SupportTicket,
  TicketCategory,
  TicketPriority,
} from "@/lib/types";

export interface TicketSubmitPayload {
  customerName: string;
  customerEmail: string;
  workspaceSlug: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  summary: string;
  details: string;
  triggerReason: SuggestedTicket["triggerReason"] | "manual_escalation";
  confidenceAtEscalation: number | null;
  webhookSecret?: string;
}

export interface TicketSubmitOutcome {
  ok: boolean;
  ticket?: SupportTicket;
  errorMessage?: string;
  fieldErrors?: Record<string, string>;
}

interface SupportChatPanelProps {
  messages: ChatMessageItem[];
  greeting: string;
  threshold: number;
  isSending: boolean;
  chatError: string | null;
  lastFailedPrompt: string | null;
  capabilities: RuntimeCapabilities;
  compact?: boolean;
  onSendMessage: (message: string) => Promise<void>;
  onRetryLastMessage: () => Promise<void>;
  onClearChat: () => void;
  onMarkHelpful: (messageId: string) => void;
  onSubmitTicket: (
    payload: TicketSubmitPayload,
    sourceMessageId?: string,
  ) => Promise<TicketSubmitOutcome>;
  onSelectCitation?: (articleId: string) => void;
  onViewTicket?: (ticketId: string) => void;
}

function confidenceBadgeStyles(band: ConfidenceBand): {
  bg: string;
  fg: string;
  label: string;
} {
  if (band === "high") {
    return { bg: "var(--high-bg)", fg: "var(--high-fg)", label: "HIGH" };
  }
  if (band === "medium") {
    return { bg: "var(--med-bg)", fg: "var(--med-fg)", label: "MEDIUM" };
  }
  return { bg: "var(--low-bg)", fg: "var(--low-fg)", label: "LOW" };
}

export function SupportChatPanel({
  messages,
  greeting,
  threshold,
  isSending,
  chatError,
  lastFailedPrompt,
  capabilities,
  compact = false,
  onSendMessage,
  onRetryLastMessage,
  onClearChat,
  onMarkHelpful,
  onSubmitTicket,
  onSelectCitation,
  onViewTicket,
}: SupportChatPanelProps) {
  const idPrefix = useId();
  const [input, setInput] = useState("");
  const [activeEscalation, setActiveEscalation] = useState<{
    sourceMessageId?: string;
    suggested: SuggestedTicket;
    confidence: number | null;
  } | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [workspaceSlug, setWorkspaceSlug] = useState("");
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<TicketCategory>("general");
  const [priority, setPriority] = useState<TicketPriority>("p3_normal");
  const [details, setDetails] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [lastCreatedTicket, setLastCreatedTicket] = useState<SupportTicket | null>(null);

  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const lastEscalatedMsgIdRef = useRef<string | null>(null);

  // Reset inline escalation state when chat is cleared/reset from any control, or open pre-filled form on new escalation.
  useEffect(() => {
    if (messages.length === 0) {
      setActiveEscalation(null);
      setLastCreatedTicket(null);
      setTicketError(null);
      setFieldErrors({});
      lastEscalatedMsgIdRef.current = null;
      return;
    }

    const latest = messages[messages.length - 1];
    if (
      latest &&
      latest.role === "assistant" &&
      latest.shouldEscalate &&
      latest.suggestedTicket &&
      !latest.ticketCreatedNumber &&
      lastEscalatedMsgIdRef.current !== latest.id
    ) {
      lastEscalatedMsgIdRef.current = latest.id;
      const lastUser = [...messages].reverse().find((m) => m.role === "user");
      const userDetails =
        lastUser && lastUser.content.trim().length >= 8
          ? lastUser.content.trim()
          : latest.suggestedTicket.summary;
      setActiveEscalation({
        sourceMessageId: latest.id,
        suggested: latest.suggestedTicket,
        confidence: latest.confidence ?? null,
      });
      setSubject(latest.suggestedTicket.subject);
      setCategory(latest.suggestedTicket.category);
      setPriority(latest.suggestedTicket.priority);
      setDetails(userDetails);
      setTicketError(null);
      setFieldErrors({});
      setLastCreatedTicket(null);
    }
  }, [messages]);

  useEffect(() => {
    if (messages.length === 0 && !activeEscalation && !lastCreatedTicket) return;
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [messages.length, activeEscalation, lastCreatedTicket]);

  async function handleComposerSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = input.trim();
    if (trimmed.length < 2 || isSending) return;
    setInput("");
    setLastCreatedTicket(null);
    await onSendMessage(trimmed);
  }

  function openManualEscalation(msg: ChatMessageItem) {
    const prevUser = [...messages]
      .slice(0, messages.findIndex((m) => m.id === msg.id) + 1)
      .reverse()
      .find((m) => m.role === "user");

    const fallbackSubject = prevUser
      ? `Follow-up needed: ${prevUser.content.slice(0, 64)}`
      : "Support specialist follow-up requested";

    const suggested: SuggestedTicket = msg.suggestedTicket ?? {
      subject: fallbackSubject,
      category: "general",
      priority: "p3_normal",
      summary: prevUser
        ? `Customer requested human handoff for: "${prevUser.content.slice(0, 180)}"`
        : "Customer requested human support follow-up from the FAQ widget.",
      triggerReason: "human_requested",
    };

    setActiveEscalation({
      sourceMessageId: msg.id,
      suggested,
      confidence: msg.confidence ?? null,
    });
    setSubject(suggested.subject);
    setCategory(suggested.category);
    setPriority(suggested.priority);
    setDetails(
      prevUser && prevUser.content.trim().length >= 8
        ? prevUser.content.trim()
        : suggested.summary,
    );
    setTicketError(null);
    setFieldErrors({});
    setLastCreatedTicket(null);
  }

  async function handleTicketFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!activeEscalation || isCreatingTicket) return;

    setIsCreatingTicket(true);
    setTicketError(null);
    setFieldErrors({});

    const outcome = await onSubmitTicket(
      {
        customerName,
        customerEmail,
        workspaceSlug,
        subject,
        category,
        priority,
        summary: activeEscalation.suggested.summary,
        details,
        triggerReason: activeEscalation.suggested.triggerReason,
        confidenceAtEscalation: activeEscalation.confidence,
        ...(webhookSecret.trim() ? { webhookSecret: webhookSecret.trim() } : {}),
      },
      activeEscalation.sourceMessageId,
    );

    setIsCreatingTicket(false);

    if (!outcome.ok) {
      setTicketError(outcome.errorMessage ?? "Could not create support ticket.");
      setFieldErrors(outcome.fieldErrors ?? {});
      return;
    }

    if (outcome.ticket) {
      setLastCreatedTicket(outcome.ticket);
      setActiveEscalation(null);
      setCustomerName("");
      setCustomerEmail("");
      setWorkspaceSlug("");
      setDetails("");
      setWebhookSecret("");
    }
  }

  return (
    <div
      className="flex flex-col rounded-[6px] border"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
        height: compact ? "100%" : undefined,
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
        style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-muted)" }}
      >
        <div>
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Plumbline Support Assistant
          </p>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Threshold{" "}
            <span className="font-mono-data font-medium">{threshold.toFixed(2)}</span>
            {" · "}Grounded in published Knowledge Base articles
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveEscalation(null);
            setLastCreatedTicket(null);
            setTicketError(null);
            setFieldErrors({});
            lastEscalatedMsgIdRef.current = null;
            onClearChat();
          }}
          className="btn-secondary min-h-[44px] rounded-[4px] px-3 text-xs font-semibold"
        >
          Clear Chat
        </button>
      </div>

      <div
        ref={logContainerRef}
        role="log"
        aria-live="polite"
        aria-label="Support conversation"
        className={`flex-1 space-y-4 overflow-y-auto px-4 py-4 ${
          compact ? "min-h-[240px]" : "max-h-[460px] min-h-[340px]"
        }`}
      >
        <div
          className="rounded-[6px] border p-3.5 text-sm leading-relaxed"
          style={{
            backgroundColor: "var(--bg-page)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          <p className="mb-1 text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            Support Desk
          </p>
          <p>{greeting}</p>
          {messages.length === 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_TEST_PROMPTS.slice(0, compact ? 2 : 4).map((prompt) => (
                <button
                  key={prompt.id}
                  type="button"
                  disabled={isSending}
                  onClick={() => void onSendMessage(prompt.message)}
                  className="min-h-[44px] rounded-[4px] border px-3 py-1.5 text-left text-xs font-medium transition-colors"
                  style={{
                    borderColor: "var(--border-control)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                  }}
                >
                  {prompt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {messages.map((msg) => {
          const isUser = msg.role === "user";
          const badge =
            !isUser && msg.confidenceBand ? confidenceBadgeStyles(msg.confidenceBand) : null;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[92%] rounded-[6px] border p-3.5 text-sm leading-relaxed ${
                  !isUser && msg.citations && msg.citations.length > 0 ? "plumbline-active" : ""
                }`}
                style={
                  isUser
                    ? {
                        backgroundColor: "var(--accent)",
                        color: "var(--accent-ink)",
                        borderColor: "var(--accent)",
                      }
                    : {
                        backgroundColor: "var(--bg-page)",
                        color: "var(--text-primary)",
                        borderColor: "var(--border-subtle)",
                      }
                }
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="text-xs font-semibold"
                    style={{
                      color: isUser ? "var(--accent-ink)" : "var(--text-secondary)",
                    }}
                  >
                    {isUser ? "You" : "Plumbline Assistant"}
                  </span>
                  {badge && msg.confidence !== undefined && (
                    <span
                      className="font-mono-data rounded-[2px] px-2 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: badge.bg, color: badge.fg }}
                    >
                      {badge.label} {msg.confidence.toFixed(2)}
                    </span>
                  )}
                </div>

                <p className="whitespace-pre-wrap">{msg.content}</p>

                {!isUser && msg.citations && msg.citations.length > 0 && (
                  <div
                    className="mt-3 border-t pt-2.5"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <p
                      className="mb-1.5 text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Cited Knowledge Base sources:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {msg.citations.map((cite) =>
                        onSelectCitation ? (
                          <button
                            key={cite.articleId}
                            type="button"
                            onClick={() => onSelectCitation(cite.articleId)}
                            className="min-h-[44px] rounded-[4px] border px-2.5 py-1 text-left text-xs font-medium underline-offset-2 hover:underline"
                            style={{
                              borderColor: "var(--border-control)",
                              backgroundColor: "var(--bg-surface)",
                              color: "var(--accent)",
                            }}
                          >
                            {cite.title}{" "}
                            <span className="font-mono-data">({cite.score.toFixed(2)})</span>
                          </button>
                        ) : (
                          <span
                            key={cite.articleId}
                            className="rounded-[4px] border px-2.5 py-1 text-xs font-medium"
                            style={{
                              borderColor: "var(--border-subtle)",
                              backgroundColor: "var(--bg-surface)",
                              color: "var(--text-primary)",
                            }}
                          >
                            {cite.title}{" "}
                            <span className="font-mono-data">({cite.score.toFixed(2)})</span>
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                )}

                {!isUser && msg.ticketCreatedNumber && (
                  <div
                    className="mt-3 rounded-[4px] px-3 py-2 text-xs font-semibold"
                    style={{ backgroundColor: "var(--high-bg)", color: "var(--high-fg)" }}
                  >
                    Ticket <span className="font-mono-data">{msg.ticketCreatedNumber}</span>{" "}
                    created and routed to the support triage queue.
                  </div>
                )}

                {!isUser && !msg.ticketCreatedNumber && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onMarkHelpful(msg.id)}
                      aria-pressed={msg.feedback === "helpful"}
                      className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                      style={
                        msg.feedback === "helpful"
                          ? {
                              backgroundColor: "var(--high-bg)",
                              color: "var(--high-fg)",
                              borderColor: "var(--high-fg)",
                            }
                          : {
                              backgroundColor: "var(--bg-surface)",
                              color: "var(--text-primary)",
                              borderColor: "var(--border-control)",
                            }
                      }
                    >
                      {msg.feedback === "helpful" ? "Marked Helpful" : "Helpful"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openManualEscalation(msg)}
                      className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--accent)",
                        borderColor: "var(--border-control)",
                      }}
                    >
                      Still need a human
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isSending && (
          <div
            role="status"
            className="rounded-[6px] border px-3.5 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: "var(--bg-muted)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            Searching published Plumbline articles and scoring confidence...
          </div>
        )}

        {chatError && (
          <div
            role="alert"
            className="rounded-[6px] border p-3.5 text-sm"
            style={{
              backgroundColor: "var(--low-bg)",
              borderColor: "var(--low-fg)",
              color: "var(--low-fg)",
            }}
          >
            <p className="font-semibold">Support request failed</p>
            <p className="mt-1">{chatError}</p>
            {lastFailedPrompt && (
              <button
                type="button"
                onClick={() => void onRetryLastMessage()}
                className="mt-2.5 min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                style={{
                  borderColor: "var(--low-fg)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--low-fg)",
                }}
              >
                Retry Question
              </button>
            )}
          </div>
        )}

        {lastCreatedTicket && (
          <div
            role="status"
            className="rounded-[6px] border p-3.5 text-sm"
            style={{
              backgroundColor: "var(--high-bg)",
              borderColor: "var(--high-fg)",
              color: "var(--high-fg)",
            }}
          >
            <p className="font-semibold">
              Ticket <span className="font-mono-data">{lastCreatedTicket.ticketNumber}</span>{" "}
              confirmed ({TICKET_PRIORITY_LABELS[lastCreatedTicket.priority]})
            </p>
            <p className="mt-1 text-xs">
              Routed to {lastCreatedTicket.assignedQueue}. Outbound sync:{" "}
              <span className="font-mono-data">{lastCreatedTicket.outboundSync.status}</span>.
            </p>
            {onViewTicket && (
              <button
                type="button"
                onClick={() => onViewTicket(lastCreatedTicket.id)}
                className="mt-2.5 min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                style={{
                  borderColor: "var(--high-fg)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--high-fg)",
                }}
              >
                View in Ticket Queue
              </button>
            )}
          </div>
        )}

        {activeEscalation && (
          <form
            onSubmit={handleTicketFormSubmit}
            noValidate
            className="space-y-3 rounded-[6px] border p-4"
            style={{
              backgroundColor: "var(--bg-page)",
              borderColor: "var(--accent)",
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                  Create Support Ticket
                </p>
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  Pre-filled from conversation context. Submit to log in the triage queue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveEscalation(null)}
                className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                style={{
                  borderColor: "var(--border-control)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                }}
              >
                Dismiss
              </button>
            </div>

            {ticketError && (
              <div
                role="alert"
                className="rounded-[4px] border px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--low-bg)",
                  borderColor: "var(--low-fg)",
                  color: "var(--low-fg)",
                }}
              >
                {ticketError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${idPrefix}-name`}
                  className="mb-1 block text-xs font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Full Name
                </label>
                <input
                  id={`${idPrefix}-name`}
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name"
                  aria-invalid={Boolean(fieldErrors.customerName)}
                  aria-describedby={fieldErrors.customerName ? `${idPrefix}-name-err` : undefined}
                  className="min-h-[44px] w-full px-3 text-sm"
                />
                {fieldErrors.customerName && (
                  <p
                    id={`${idPrefix}-name-err`}
                    className="mt-1 text-xs font-medium"
                    style={{ color: "var(--low-fg)" }}
                  >
                    {fieldErrors.customerName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-email`}
                  className="mb-1 block text-xs font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Work Email
                </label>
                <input
                  id={`${idPrefix}-email`}
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="name@company.com"
                  aria-invalid={Boolean(fieldErrors.customerEmail)}
                  aria-describedby={
                    fieldErrors.customerEmail ? `${idPrefix}-email-err` : undefined
                  }
                  className="min-h-[44px] w-full px-3 text-sm"
                />
                {fieldErrors.customerEmail && (
                  <p
                    id={`${idPrefix}-email-err`}
                    className="mt-1 text-xs font-medium"
                    style={{ color: "var(--low-fg)" }}
                  >
                    {fieldErrors.customerEmail}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor={`${idPrefix}-workspace`}
                  className="mb-1 block text-xs font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Workspace Slug (Optional)
                </label>
                <input
                  id={`${idPrefix}-workspace`}
                  type="text"
                  value={workspaceSlug}
                  onChange={(e) => setWorkspaceSlug(e.target.value)}
                  placeholder="studio-slug"
                  className="min-h-[44px] w-full px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-category`}
                  className="mb-1 block text-xs font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Category
                </label>
                <select
                  id={`${idPrefix}-category`}
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TicketCategory)}
                  className="min-h-[44px] w-full px-3 text-sm"
                >
                  {Object.entries(TICKET_CATEGORY_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-priority`}
                  className="mb-1 block text-xs font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Priority
                </label>
                <select
                  id={`${idPrefix}-priority`}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TicketPriority)}
                  className="min-h-[44px] w-full px-3 text-sm"
                >
                  {Object.entries(TICKET_PRIORITY_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-subject`}
                className="mb-1 block text-xs font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Subject
              </label>
              <input
                id={`${idPrefix}-subject`}
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                aria-invalid={Boolean(fieldErrors.subject)}
                aria-describedby={fieldErrors.subject ? `${idPrefix}-subject-err` : undefined}
                className="min-h-[44px] w-full px-3 text-sm"
              />
              {fieldErrors.subject && (
                <p
                  id={`${idPrefix}-subject-err`}
                  className="mt-1 text-xs font-medium"
                  style={{ color: "var(--low-fg)" }}
                >
                  {fieldErrors.subject}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-details`}
                className="mb-1 block text-xs font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Issue Details
              </label>
              <textarea
                id={`${idPrefix}-details`}
                rows={3}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Add workspace details, invoice ID, or error context"
                aria-invalid={Boolean(fieldErrors.details)}
                aria-describedby={fieldErrors.details ? `${idPrefix}-details-err` : undefined}
                className="w-full p-3 text-sm"
              />
              {fieldErrors.details && (
                <p
                  id={`${idPrefix}-details-err`}
                  className="mt-1 text-xs font-medium"
                  style={{ color: "var(--low-fg)" }}
                >
                  {fieldErrors.details}
                </p>
              )}
            </div>

            {capabilities.ticketAuth === "secret_required" && (
              <div>
                <label
                  htmlFor={`${idPrefix}-secret`}
                  className="mb-1 block text-xs font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  X-Webhook-Secret Header (Required by Server)
                </label>
                <input
                  id={`${idPrefix}-secret`}
                  type="password"
                  value={webhookSecret}
                  onChange={(e) => setWebhookSecret(e.target.value)}
                  placeholder="Enter configured webhook secret"
                  className="min-h-[44px] w-full px-3 text-sm"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={isCreatingTicket}
                className="btn-primary min-h-[44px] rounded-[4px] px-4 text-sm font-semibold"
              >
                {isCreatingTicket ? "Creating Support Ticket..." : "Create Support Ticket"}
              </button>
              <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Validates on <span className="font-mono-data">POST /api/tickets</span> and attaches
                chat transcript.
              </span>
            </div>
          </form>
        )}

      </div>

      <form
        onSubmit={handleComposerSubmit}
        className="border-t p-3"
        style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface)" }}
      >
        <label
          htmlFor={`${idPrefix}-question`}
          className="sr-only"
        >
          Ask a Plumbline support question
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={`${idPrefix}-question`}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about VAT invoices, SAML SSO, webhooks, or refunds..."
            className="min-h-[44px] flex-1 px-3 text-sm"
          />
          <button
            type="submit"
            disabled={isSending || input.trim().length < 2}
            className="btn-primary min-h-[44px] shrink-0 rounded-[4px] px-4 text-sm font-semibold"
          >
            {isSending ? "Checking..." : "Ask Support"}
          </button>
        </div>
      </form>
    </div>
  );
}
