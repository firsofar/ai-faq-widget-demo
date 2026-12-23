import crypto from "node:crypto";
import type { RuntimeCapabilities } from "./types";

export function isDemoToolsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const explicit = env.ENABLE_DEMO_TOOLS?.trim().toLowerCase();
  if (explicit === "true") return true;
  if (explicit === "false") return false;

  const hasSecret = Boolean(env.SUPPORT_WEBHOOK_SECRET?.trim());
  const hasN8n = Boolean(env.N8N_WEBHOOK_URL?.trim());
  return !hasSecret && !hasN8n;
}

export function getRuntimeCapabilities(
  env: Record<string, string | undefined> = process.env,
): RuntimeCapabilities {
  const hasGemini = Boolean(env.GEMINI_API_KEY?.trim());
  const hasOpenAi = Boolean(env.OPENAI_API_KEY?.trim());
  const aiEngine: RuntimeCapabilities["aiEngine"] = hasGemini
    ? "gemini"
    : hasOpenAi
      ? "openai"
      : "deterministic";

  const ticketAuth: RuntimeCapabilities["ticketAuth"] = env.SUPPORT_WEBHOOK_SECRET?.trim()
    ? "secret_required"
    : "open_demo";

  const outboundSync: RuntimeCapabilities["outboundSync"] = env.N8N_WEBHOOK_URL?.trim()
    ? "live_n8n"
    : "simulation";

  return {
    aiEngine,
    ticketAuth,
    outboundSync,
    demoToolsEnabled: isDemoToolsEnabled(env),
  };
}

export function verifyWebhookSecret(
  provided: string | null,
  expected: string | undefined,
): boolean {
  const cleanExpected = expected?.trim() ?? "";
  if (!cleanExpected) return true;
  if (!provided) return false;

  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(cleanExpected, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}
