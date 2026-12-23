import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getConfig } from "@/app/api/config/route";
import { POST as postChat } from "@/app/api/chat/route";
import { GET as getN8nExport } from "@/app/api/n8n-export/route";
import { GET as getSeed } from "@/app/api/seed/route";
import { POST as postTicket } from "@/app/api/tickets/route";
import { GET as getWidgetScript } from "@/app/widget.js/route";
import { chatRateLimiter, ticketRateLimiter } from "@/lib/rate-limit";

const savedEnv = { ...process.env };

function restoreEnv() {
  for (const key of [
    "GEMINI_API_KEY",
    "OPENAI_API_KEY",
    "SUPPORT_WEBHOOK_SECRET",
    "N8N_WEBHOOK_URL",
    "N8N_WEBHOOK_SECRET",
    "ENABLE_DEMO_TOOLS",
  ]) {
    if (savedEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = savedEnv[key];
    }
  }
}

beforeEach(() => {
  restoreEnv();
  chatRateLimiter.reset();
  ticketRateLimiter.reset();
});

afterEach(() => {
  restoreEnv();
});

describe("Config and Seed API routes", () => {
  it("GET /api/config returns sanitized capabilities without exposing secrets", async () => {
    process.env.SUPPORT_WEBHOOK_SECRET = "super-secret-token";
    const res = await getConfig();
    expect(res.status).toBe(200);
    const bodyText = await res.text();
    expect(bodyText).not.toContain("super-secret-token");
    const json = JSON.parse(bodyText);
    expect(json.mode).toEqual({
      aiEngine: "deterministic",
      ticketAuth: "secret_required",
      outboundSync: "simulation",
      demoToolsEnabled: false,
    });
  });

  it("GET /api/seed returns 10 KB articles, 6 sample tickets, and ISO generatedAt", async () => {
    const res = await getSeed();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.articles).toHaveLength(10);
    expect(json.tickets).toHaveLength(6);
    expect(Number.isNaN(Date.parse(json.generatedAt))).toBe(false);
  });
});

describe("POST /api/chat route", () => {
  it("returns grounded answer with citations for valid Plumbline FAQ question", async () => {
    const req = new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.1" },
      body: JSON.stringify({
        message: "How do I verify webhook HMAC-SHA256 signatures and API key scopes?",
      }),
    });

    const res = await postChat(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.confidence).toBeGreaterThanOrEqual(0.7);
    expect(json.shouldEscalate).toBe(false);
    expect(json.citations[0]?.articleId).toBe("kb_api_hmac");
    expect(json.engine).toBe("deterministic");
  });

  it("returns 400 on short/empty message and 413 on payloads over 48 KB", async () => {
    const badRes = await postChat(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.2" },
        body: JSON.stringify({ message: "a" }),
      }),
    );
    expect(badRes.status).toBe(400);
    const badJson = await badRes.json();
    expect(badJson.fieldErrors.message).toBeDefined();

    const hugeRes = await postChat(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.3" },
        body: JSON.stringify({ message: "x".repeat(50_000) }),
      }),
    );
    expect(hugeRes.status).toBe(413);
  });

  it("honors simulateFailure=true as 503 only when demoToolsEnabled is true (Review Focus #4)", async () => {
    const sim503 = await postChat(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.4" },
        body: JSON.stringify({ message: "How do retainer rollovers work?", simulateFailure: true }),
      }),
    );
    expect(sim503.status).toBe(503);

    process.env.ENABLE_DEMO_TOOLS = "false";
    const ignored = await postChat(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.5" },
        body: JSON.stringify({ message: "How do retainer rollovers work?", simulateFailure: true }),
      }),
    );
    expect(ignored.status).toBe(200);
  });

  it("handles empty published articles safely with 200 and escalation (Review Focus #1)", async () => {
    const res = await postChat(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.6" },
        body: JSON.stringify({ message: "How does SAML SSO work?", articles: [] }),
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.confidence).toBe(0);
    expect(json.shouldEscalate).toBe(true);
    expect(json.suggestedTicket).not.toBeNull();
  });

  it("enforces 30 req/min per-IP rate limit returning 429 with Retry-After", async () => {
    let lastStatus = 200;
    let retryAfter: string | null = null;
    for (let i = 0; i < 31; i++) {
      const res = await postChat(
        new Request("http://localhost:3000/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.77" },
          body: JSON.stringify({ message: "How does SAML SSO work?" }),
        }),
      );
      lastStatus = res.status;
      retryAfter = res.headers.get("retry-after");
    }
    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });
});

describe("POST /api/tickets route", () => {
  const validTicketPayload = {
    customerName: "Devon Patel",
    customerEmail: "finance@northshore-design.example",
    workspaceSlug: "northshore-design",
    subject: "Duplicate annual renewal charge",
    category: "billing",
    priority: "p2_high",
    summary: "Corporate card charged twice for annual renewal.",
    details: "Two posted charges for $2,040 on corporate Visa ending 4821.",
    triggerReason: "billing_dispute",
    confidenceAtEscalation: 0.81,
  };

  it("creates validated ticket with 201 and enforces 400 validation and 413 payload cap", async () => {
    const okRes = await postTicket(
      new Request("http://localhost:3000/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.11" },
        body: JSON.stringify(validTicketPayload),
      }),
    );
    expect(okRes.status).toBe(201);
    const json = await okRes.json();
    expect(json.ticket.ticketNumber).toMatch(/^PLB-\d{4}$/);
    expect(json.canonicalEvent.event).toBe("support.ticket.created");
    expect(json.outboundSync.status).toBe("simulated");

    const badRes = await postTicket(
      new Request("http://localhost:3000/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.12" },
        body: JSON.stringify({ ...validTicketPayload, customerEmail: "invalid" }),
      }),
    );
    expect(badRes.status).toBe(400);

    const bigRes = await postTicket(
      new Request("http://localhost:3000/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.13" },
        body: JSON.stringify({ ...validTicketPayload, details: "x".repeat(35_000) }),
      }),
    );
    expect(bigRes.status).toBe(413);
  });

  it("enforces X-Webhook-Secret 401 when SUPPORT_WEBHOOK_SECRET is configured", async () => {
    process.env.SUPPORT_WEBHOOK_SECRET = "ticket-shared-secret";
    const unauthorized = await postTicket(
      new Request("http://localhost:3000/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.14" },
        body: JSON.stringify(validTicketPayload),
      }),
    );
    expect(unauthorized.status).toBe(401);

    const authorized = await postTicket(
      new Request("http://localhost:3000/api/tickets", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-secret": "ticket-shared-secret",
          "x-forwarded-for": "198.51.100.15",
        },
        body: JSON.stringify(validTicketPayload),
      }),
    );
    expect(authorized.status).toBe(201);
  });

  it("soft-fails with 201 and outboundSync.status='failed' when N8N_WEBHOOK_URL fails, and ignores simulateFailure when demo tools disabled (Review Focus #4)", async () => {
    process.env.N8N_WEBHOOK_URL = "http://127.0.0.1:1/unreachable-webhook";

    const res = await postTicket(
      new Request("http://localhost:3000/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.16" },
        body: JSON.stringify({ ...validTicketPayload, simulateFailure: true }),
      }),
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.outboundSync.status).toBe("failed");
    expect(json.outboundSync.target).toBe("n8n");
    expect(json.outboundSync.errorMessage).toBeTruthy();
  });
});

describe("Embed script, n8n export endpoint, and n8n workflow JSON integrity", () => {
  it("GET /widget.js returns JavaScript embed loader using dynamic currentScript origin and /embed iframe", async () => {
    const res = await getWidgetScript();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/javascript");
    const code = await res.text();
    expect(code).toContain("currentScript");
    expect(code).toContain("/embed");
    expect(code).toContain("Escape");
    expect(code).not.toContain("localhost:3000");
  });

  it("GET /api/n8n-export streams valid production n8n blueprint with security and error handling rules", async () => {
    const res = await getN8nExport();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("support-ticket-workflow.json");
    const text = await res.text();
    const workflow = JSON.parse(text);

    // Check file exists on disk too
    const filePath = path.join(process.cwd(), "n8n", "support-ticket-workflow.json");
    expect(fs.existsSync(filePath)).toBe(true);

    // Zero hardcoded secrets
    expect(text).not.toMatch(/sk-[a-zA-Z0-9]{16,}/);
    expect(text).not.toMatch(/xoxb-[a-zA-Z0-9-]+/);

    const nodes = workflow.nodes as Array<Record<string, unknown>>;
    const operationalNodes = nodes.filter((n) => n.type !== "n8n-nodes-base.stickyNote");
    const stickyNotes = nodes.filter((n) => n.type === "n8n-nodes-base.stickyNote");
    expect(operationalNodes.length).toBe(10);
    expect(stickyNotes.length).toBe(2);

    const webhook = nodes.find((n) => n.type === "n8n-nodes-base.webhook");
    expect((webhook?.parameters as Record<string, unknown>)?.authentication).toBe("headerAuth");
    expect((webhook?.parameters as Record<string, unknown>)?.responseMode).toBe("responseNode");

    const fallibleNames = [
      "Append Ticket to Google Sheets",
      "Send Ticket Receipt Email",
      "Alert Support On-Call in Slack",
    ];
    for (const nodeName of fallibleNames) {
      const node = nodes.find((n) => n.name === nodeName);
      expect(node?.retryOnFail).toBe(true);
      expect(node?.maxTries).toBe(3);
      expect(node?.waitBetweenTries).toBe(5000);
      expect(node?.onError).toBe("continueErrorOutput");
      const conns = workflow.connections[nodeName]?.main;
      expect(conns?.[1]?.[0]?.node).toBe("Alert Ops on Ticket Sync Failure");
    }

    // Named node references and Luxon DateTime
    expect(text).toContain("$('Ticket Escalation Webhook')");
    expect(text).toContain("DateTime.now().toISO()");
  });
});
