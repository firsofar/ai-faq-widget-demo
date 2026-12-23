"use client";

import { useEffect, useRef } from "react";
import { BrandMark } from "./BrandMark";
import {
  SupportChatPanel,
  type TicketSubmitOutcome,
  type TicketSubmitPayload,
} from "./SupportChatPanel";
import type { ChatMessageItem, RuntimeCapabilities } from "@/lib/types";

interface FloatingWidgetProps {
  isOpen: boolean;
  position: "right" | "left";
  greeting: string;
  threshold: number;
  messages: ChatMessageItem[];
  isSending: boolean;
  chatError: string | null;
  lastFailedPrompt: string | null;
  capabilities: RuntimeCapabilities;
  onToggleOpen: (open: boolean) => void;
  onSendMessage: (message: string) => Promise<void>;
  onRetryLastMessage: () => Promise<void>;
  onClearChat: () => void;
  onMarkHelpful: (messageId: string) => void;
  onSubmitTicket: (
    payload: TicketSubmitPayload,
    sourceMessageId?: string,
  ) => Promise<TicketSubmitOutcome>;
  onSelectCitation: (articleId: string) => void;
  onViewTicket: (ticketId: string) => void;
}

export function FloatingWidget({
  isOpen,
  position,
  greeting,
  threshold,
  messages,
  isSending,
  chatError,
  lastFailedPrompt,
  capabilities,
  onToggleOpen,
  onSendMessage,
  onRetryLastMessage,
  onClearChat,
  onMarkHelpful,
  onSubmitTicket,
  onSelectCitation,
  onViewTicket,
}: FloatingWidgetProps) {
  const launcherRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onToggleOpen(false);
        launcherRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onToggleOpen]);

  const anchorClass = position === "left" ? "left-4 sm:left-5 items-start" : "right-4 sm:right-5 items-end";

  return (
    <div className={`fixed bottom-4 z-40 flex flex-col gap-3 sm:bottom-5 ${anchorClass}`}>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Floating Plumbline Support Widget"
          className="widget-elevation flex w-[min(410px,calc(100vw-24px))] max-h-[min(600px,80dvh)] flex-col overflow-hidden rounded-[8px] border"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-control)",
          }}
        >
          <div
            className="flex items-center justify-between gap-2 px-4 py-2.5"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <div className="flex items-center gap-2">
              <BrandMark className="h-5 w-5" />
              <span className="text-sm font-semibold">Plumbline Floating Widget</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleOpen(false);
                launcherRef.current?.focus();
              }}
              aria-label="Close floating support widget"
              className="min-h-[44px] min-w-[44px] rounded-[4px] border border-current/40 px-2.5 text-xs font-semibold"
            >
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            <SupportChatPanel
              messages={messages}
              greeting={greeting}
              threshold={threshold}
              isSending={isSending}
              chatError={chatError}
              lastFailedPrompt={lastFailedPrompt}
              capabilities={capabilities}
              compact
              onSendMessage={onSendMessage}
              onRetryLastMessage={onRetryLastMessage}
              onClearChat={onClearChat}
              onMarkHelpful={onMarkHelpful}
              onSubmitTicket={onSubmitTicket}
              onSelectCitation={(articleId) => {
                onToggleOpen(false);
                onSelectCitation(articleId);
              }}
              onViewTicket={(ticketId) => {
                onToggleOpen(false);
                onViewTicket(ticketId);
              }}
            />
          </div>
        </div>
      )}

      <button
        ref={launcherRef}
        type="button"
        aria-expanded={isOpen}
        onClick={() => onToggleOpen(!isOpen)}
        className="btn-primary widget-elevation inline-flex min-h-[48px] items-center gap-2.5 rounded-[8px] px-4 py-2.5 text-sm font-semibold"
      >
        <BrandMark className="h-5 w-5" />
        <span>{isOpen ? "Close Support" : "Ask Plumbline Support"}</span>
      </button>
    </div>
  );
}
