import { NextResponse } from "next/server";
import { isDemoToolsEnabled } from "@/lib/config";
import { synthesizeWithOptionalLlm } from "@/lib/llm";
import { chatRateLimiter, getClientIp } from "@/lib/rate-limit";
import { clampThreshold, retrieveGroundedAnswer } from "@/lib/retrieval";
import { buildDefaultKbArticles } from "@/lib/seed";
import type { KbArticle, KbCategory, KbStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 48 * 1024;
const VALID_CATEGORIES = new Set<KbCategory>([
  "billing_invoices",
  "workspaces_sso",
  "api_webhooks",
  "retainers_time",
]);

function sanitizeClientArticles(raw: unknown): KbArticle[] {
  if (!Array.isArray(raw)) return buildDefaultKbArticles();

  const cleaned: KbArticle[] = [];
  for (const entry of raw.slice(0, 25)) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id.trim().slice(0, 64) : "";
    const title = typeof item.title === "string" ? item.title.trim().slice(0, 160) : "";
    const summary = typeof item.summary === "string" ? item.summary.trim().slice(0, 500) : "";
    const content = typeof item.content === "string" ? item.content.trim().slice(0, 3000) : "";
    const category = VALID_CATEGORIES.has(item.category as KbCategory)
      ? (item.category as KbCategory)
      : "billing_invoices";
    const status: KbStatus = item.status === "draft" ? "draft" : "published";
    const keywords = Array.isArray(item.keywords)
      ? item.keywords
          .filter((k): k is string => typeof k === "string")
          .map((k) => k.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 20)
      : [];

    if (!id || !title || !content) continue;
    cleaned.push({
      id,
      title,
      category,
      keywords,
      summary: summary || content.slice(0, 220),
      content,
      status,
      updatedAt:
        typeof item.updatedAt === "string" ? item.updatedAt : new Date().toISOString(),
      isDefault: Boolean(item.isDefault),
    });
  }

  return cleaned;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const ip = getClientIp(request);
  const limit = chatRateLimiter.check(ip);

  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "rate_limit_exceeded",
        message: "Too many chat requests from this browser session. Wait a moment and retry.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      },
    );
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "invalid_body", message: "Could not read request body." },
      { status: 400 },
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        error: "payload_too_large",
        message: "Chat request exceeds the 48 KB size limit.",
      },
      { status: 413 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Expected object");
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      {
        error: "validation_error",
        message: "Request body must be valid JSON.",
        fieldErrors: { payload: "Invalid JSON payload." },
      },
      { status: 400 },
    );
  }

  const demoTools = isDemoToolsEnabled(process.env);
  if (demoTools && body.simulateFailure === true) {
    return NextResponse.json(
      {
        error: "upstream_unavailable",
        message:
          "Simulated 503 outage active. Disable Simulate 503 Outage in the Grounding Inspector and retry your question.",
      },
      { status: 503 },
    );
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 2 || message.length > 1000) {
    return NextResponse.json(
      {
        error: "validation_error",
        message: "Question must be between 2 and 1,000 characters.",
        fieldErrors: { message: "Enter a question between 2 and 1,000 characters." },
      },
      { status: 400 },
    );
  }

  const articles =
    body.articles === undefined ? buildDefaultKbArticles() : sanitizeClientArticles(body.articles);
  const threshold = clampThreshold(body.threshold ?? 0.42);

  const retrieval = retrieveGroundedAnswer({ message, articles, threshold });
  const synthesis = await synthesizeWithOptionalLlm({
    message,
    candidates: retrieval.candidates,
    articles,
    fallbackAnswer: retrieval.answer,
    env: process.env,
  });

  const latencyMs = Math.max(1, Date.now() - startedAt);

  return NextResponse.json(
    {
      ...retrieval,
      answer: synthesis.answer,
      engine: synthesis.engine,
      llmFallback: synthesis.llmFallback,
      latencyMs,
    },
    { status: 200 },
  );
}
