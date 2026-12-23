import { clampThreshold } from "./retrieval";

export const DEFAULT_GREETING =
  "Ask about Plumbline billing, SAML SSO, webhooks, or retainer rules. Unanswered or urgent issues open a ticket automatically.";

export interface ParsedEmbedParams {
  greeting: string;
  theme: "light" | "dark";
  threshold: number;
  position: "right" | "left";
}

function readSingle(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return typeof value === "string" ? value : "";
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function parseEmbedParams(
  searchParams: Record<string, string | string[] | undefined>,
): ParsedEmbedParams {
  const rawGreeting = readSingle(searchParams.greeting).replace(/\s+/g, " ").trim();
  const greeting = rawGreeting.length > 0 ? rawGreeting.slice(0, 160) : DEFAULT_GREETING;

  const rawTheme = readSingle(searchParams.theme).trim().toLowerCase();
  const theme: "light" | "dark" = rawTheme === "dark" ? "dark" : "light";

  const rawPosition = readSingle(searchParams.position).trim().toLowerCase();
  const position: "right" | "left" = rawPosition === "left" ? "left" : "right";

  const rawThreshold = readSingle(searchParams.threshold).trim();
  const threshold = rawThreshold ? clampThreshold(Number(rawThreshold)) : 0.42;

  return { greeting, theme, threshold, position };
}
