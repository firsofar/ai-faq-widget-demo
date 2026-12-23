import { NextResponse } from "next/server";
import { isDemoToolsEnabled, verifyWebhookSecret } from "@/lib/config";
import { getClientIp, ticketRateLimiter } from "@/lib/rate-limit";
import { createSupportTicket, validateTicketInput } from "@/lib/tickets";
import type { OutboundSyncResult } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32 * 1024;

async function forwardTicketToN8n(
  webhookUrl: string,
  webhookSecret: string | undefined,
  canonicalEvent: unknown,
): Promise<OutboundSyncResult> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (webhookSecret?.trim()) {
      headers["X-Webhook-Secret"] = webhookSecret.trim();
    }

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify(canonicalEvent),
    });

    const latencyMs = Math.max(1, Date.now() - startedAt);
    if (!response.ok) {
      return {
        status: "failed",
        target: "n8n",
        latencyMs,
        errorMessage: `n8n responded with HTTP ${response.status}`,
      };
    }

    return {
      status: "forwarded",
      target: "n8n",
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return {
      status: "failed",
      target: "n8n",
      latencyMs,
      errorMessage: isTimeout
        ? "n8n webhook request timed out after 5s"
        : "Failed to reach configured n8n webhook endpoint",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const ip = getClientIp(request);
  const limit = ticketRateLimiter.check(ip);

  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "rate_limit_exceeded",
        message: "Too many ticket submissions from this session. Please wait before retrying.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      },
    );
  }

  const configuredSecret = process.env.SUPPORT_WEBHOOK_SECRET?.trim();
  if (configuredSecret) {
    const providedSecret = request.headers.get("x-webhook-secret");
    if (!verifyWebhookSecret(providedSecret, configuredSecret)) {
      return NextResponse.json(
        {
          error: "unauthorized",
          message: "Missing or invalid X-Webhook-Secret header.",
        },
        { status: 401 },
      );
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "invalid_body", message: "Could not read ticket payload." },
      { status: 400 },
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        error: "payload_too_large",
        message: "Ticket payload exceeds the 32 KB size limit.",
      },
      { status: 413 },
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      {
        error: "validation_error",
        message: "Ticket payload must be valid JSON.",
        fieldErrors: { payload: "Invalid JSON payload." },
      },
      { status: 400 },
    );
  }

  const demoTools = isDemoToolsEnabled(process.env);
  if (
    demoTools &&
    parsedBody &&
    typeof parsedBody === "object" &&
    (parsedBody as Record<string, unknown>).simulateFailure === true
  ) {
    return NextResponse.json(
      {
        error: "upstream_unavailable",
        message:
          "Simulated 503 ticketing outage active. Disable Simulate 503 Outage and click Retry Submission.",
      },
      { status: 503 },
    );
  }

  const validation = validateTicketInput(parsedBody);
  if (!validation.ok) {
    return NextResponse.json(
      {
        error: "validation_error",
        message: "Please fix the highlighted ticket fields before submitting.",
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 },
    );
  }

  const now = new Date();
  const initialSync: OutboundSyncResult = {
    status: "simulated",
    target: "local_simulation",
    latencyMs: Math.max(1, Date.now() - startedAt),
  };

  const ticket = createSupportTicket(validation.data, initialSync, now);
  const canonicalEvent = {
    event: "support.ticket.created",
    receivedAt: now.toISOString(),
    ticket,
  };

  const n8nUrl = process.env.N8N_WEBHOOK_URL?.trim();
  let outboundSync: OutboundSyncResult = initialSync;
  if (n8nUrl) {
    outboundSync = await forwardTicketToN8n(n8nUrl, process.env.N8N_WEBHOOK_SECRET, canonicalEvent);
    ticket.outboundSync = outboundSync;
    ticket.events.push({
      id: `evt_sync_${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: "widget_api",
      message:
        outboundSync.status === "forwarded"
          ? `Forwarded canonical ticket event to n8n webhook (${outboundSync.latencyMs}ms).`
          : `n8n sync failed (${outboundSync.errorMessage ?? "unknown error"}); ticket kept safely in queue.`,
    });
  }

  const latencyMs = Math.max(1, Date.now() - startedAt);
  return NextResponse.json(
    {
      ticket,
      canonicalEvent,
      outboundSync,
      latencyMs,
    },
    { status: 201 },
  );
}
