import { DEFAULT_GREETING } from "./embed-params";
import type { ApiLogEntry, ChatMessageItem, KbArticle, SupportTicket, WidgetConfig } from "./types";

export const STORAGE_KEYS = {
  articles: "plumbline_demo_kb_v1",
  tickets: "plumbline_demo_tickets_v1",
  chat: "plumbline_demo_chat_v1",
  config: "plumbline_demo_widget_config_v1",
  logs: "plumbline_demo_api_logs_v1",
  theme: "plumbline_demo_theme_v1",
} as const;

export const DEFAULT_WIDGET_CONFIG: WidgetConfig = {
  greeting: DEFAULT_GREETING,
  position: "right",
  embedTheme: "match",
  threshold: 0.42,
};

export function loadStoredJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveStoredJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private-mode storage restrictions cleanly.
  }
}

export function removeStoredKeys(keys: string[]): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of keys) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in sandboxed iframes.
  }
}

export interface PersistedDemoSnapshot {
  articles: KbArticle[] | null;
  tickets: SupportTicket[] | null;
  chat: ChatMessageItem[] | null;
  config: WidgetConfig | null;
  logs: ApiLogEntry[] | null;
}

export function loadDemoSnapshot(): PersistedDemoSnapshot {
  return {
    articles: loadStoredJson<KbArticle[]>(STORAGE_KEYS.articles),
    tickets: loadStoredJson<SupportTicket[]>(STORAGE_KEYS.tickets),
    chat: loadStoredJson<ChatMessageItem[]>(STORAGE_KEYS.chat),
    config: loadStoredJson<WidgetConfig>(STORAGE_KEYS.config),
    logs: loadStoredJson<ApiLogEntry[]>(STORAGE_KEYS.logs),
  };
}
