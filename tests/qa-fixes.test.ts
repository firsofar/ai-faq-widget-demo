import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getN8nExport } from "@/app/api/n8n-export/route";
import { POST as postTicket } from "@/app/api/tickets/route";
import { GET as getWidgetScript } from "@/app/widget.js/route";
import { escapeHtmlAttr } from "@/lib/embed-params";
import { synthesizeWithOptionalLlm } from "@/lib/llm";
import { ticketRateLimiter } from "@/lib/rate-limit";
import { retrieveGroundedAnswer } from "@/lib/retrieval";
import { buildDefaultKbArticles } from "@/lib/seed";
import { stripWebhookSecretFromPayload } from "@/lib/tickets";

const savedEnv = { ...process.env };

beforeEach(() => {
  ticketRateLimiter.reset();
});

afterEach(() => {
  for (const key of ["N8N_WEBHOOK_URL", "SUPPORT_WEBHOOK_SECRET", "ENABLE_DEMO_TOOLS"]) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("QA Audit Fix Regression Suite", () => {
  it("Critical #1: strips webhookSecret before JSON serialization so secrets stay header-only", () => {
    const { webhookSecret, body } = stripWebhookSecretFromPayload({
      customerName: "Avery Cole",
      customerEmail: "ops@cedar.example",
      subject: "Test",
      webhookSecret: "top-secret-header-token",
    });

    expect(webhookSecret).toBe("top-secret-header-token");
    expect("webhookSecret" in body).toBe(false);
    expect(JSON.stringify(body)).not.toContain("top-secret-header-token");
  });

  it("Important #3: /widget.js waits for DOMContentLoaded, sandboxes iframe, and listens for plumbline:close_widget", async () => {
    const res = await getWidgetScript();
    const code = await res.text();
    expect(code).toContain("DOMContentLoaded");
    expect(code).toContain("sandbox");
    expect(code).toContain("allow-scripts allow-forms allow-same-origin");
    expect(code).toContain("plumbline:close_widget");
    expect(code).toContain("event.origin !== origin");
  });

  it("Important #4: escapeHtmlAttr escapes &, double quotes, <, and > for safe script tags", () => {
    expect(escapeHtmlAttr('Hi & "</script><img src=x>"')).toBe(
      "Hi &amp; &quot;&lt;/script&gt;&lt;img src=x&gt;&quot;",
    );
  });

  it("Important #5: n8n Gmail sets appendAttribution=false and SLA timestamps convert via .toUTC()", async () => {
    const res = await getN8nExport();
    const workflow = JSON.parse(await res.text()) as {
      nodes: Array<{ name: string; parameters: Record<string, unknown> }>;
    };

    const gmail = workflow.nodes.find((n) => n.name === "Send Ticket Receipt Email");
    expect((gmail?.parameters.options as Record<string, unknown>)?.appendAttribution).toBe(false);
    expect(String(gmail?.parameters.message)).toContain(".toUTC().toFormat(");

    const slack = workflow.nodes.find((n) => n.name === "Alert Support On-Call in Slack");
    expect(String(slack?.parameters.text)).toContain(".toUTC().toFormat(");
  });

  it("Important #7: short 2-3 char queries produce valid >=4 char ticket subject and >=8 char summary", () => {
    const articles = buildDefaultKbArticles(new Date("2026-12-23T12:00:00.000Z"));
    const result = retrieveGroundedAnswer({
      message: "ERP?",
      articles,
      threshold: 0.42,
    });

    expect(result.shouldEscalate).toBe(true);
    expect(result.suggestedTicket).not.toBeNull();
    expect(result.suggestedTicket!.subject.length).toBeGreaterThanOrEqual(4);
    expect(result.suggestedTicket!.summary.length).toBeGreaterThanOrEqual(8);
  });

  it("Important #8: POST /api/tickets sanitizes n8n network errors without leaking internal N8N_WEBHOOK_URL", async () => {
    process.env.N8N_WEBHOOK_URL = "http://127.0.0.1:1/secret-internal-path-xyz";
    const res = await postTicket(
      new Request("http://localhost:3000/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.88" },
        body: JSON.stringify({
          customerName: "Devon Patel",
          customerEmail: "finance@northshore-design.example",
          workspaceSlug: "northshore-design",
          subject: "Duplicate annual renewal charge",
          category: "billing",
          priority: "p2_high",
          summary: "Corporate card charged twice for annual renewal.",
          details: "Two posted charges for $2,040 on corporate Visa ending 4821.",
          triggerReason: "billing_dispute",
        }),
      }),
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.outboundSync.status).toBe("failed");
    expect(json.outboundSync.errorMessage).toBe("Failed to reach configured n8n webhook endpoint");
    expect(json.outboundSync.errorMessage).not.toContain("secret-internal-path-xyz");
  });

  it("Security polish: Gemini LLM call sends API key via x-goog-api-key header instead of URL query string", async () => {
    let seenUrl = "";
    let seenHeader: string | null = null;
    const mockFetch: typeof fetch = async (input, init) => {
      seenUrl = String(input);
      const headers = new Headers(init?.headers);
      seenHeader = headers.get("x-goog-api-key");
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Grounded Gemini reply." }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const articles = buildDefaultKbArticles(new Date("2026-12-23T12:00:00.000Z"));
    const result = await synthesizeWithOptionalLlm({
      message: "How does SAML SSO work?",
      candidates: [
        {
          articleId: "kb_sso_saml",
          title: articles[2].title,
          category: articles[2].category,
          score: 0.9,
          matchedTerms: ["saml", "sso"],
          excerpt: articles[2].summary,
        },
      ],
      articles,
      fallbackAnswer: "Fallback",
      env: { GEMINI_API_KEY: "gem-secret-key-99" },
      fetchImpl: mockFetch,
    });

    expect(result.answer).toBe("Grounded Gemini reply.");
    expect(seenUrl).not.toContain("gem-secret-key-99");
    expect(seenHeader).toBe("gem-secret-key-99");
  });

  it("Important #6: globals.css wires --accent-hover into interactive button hover states", () => {
    const css = fs.readFileSync(
      path.join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(css).toContain("var(--accent-hover)");
  });
});
