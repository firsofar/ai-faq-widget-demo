import { describe, expect, it } from "vitest";
import { getRuntimeCapabilities, isDemoToolsEnabled, verifyWebhookSecret } from "@/lib/config";
import { synthesizeWithOptionalLlm } from "@/lib/llm";
import { createRateLimiter } from "@/lib/rate-limit";
import { detectEscalationIntent, retrieveGroundedAnswer } from "@/lib/retrieval";
import { buildDefaultKbArticles } from "@/lib/seed";

describe("Runtime capabilities and webhook secret verification", () => {
  it("defaults demoToolsEnabled to true in zero-env simulation mode and false when live integrations are set", () => {
    expect(getRuntimeCapabilities({})).toEqual({
      aiEngine: "deterministic",
      ticketAuth: "open_demo",
      outboundSync: "simulation",
      demoToolsEnabled: true,
    });

    expect(
      getRuntimeCapabilities({
        GEMINI_API_KEY: "gem-test",
        SUPPORT_WEBHOOK_SECRET: "sec-123",
        N8N_WEBHOOK_URL: "https://n8n.internal.example/webhook/tickets",
      }),
    ).toEqual({
      aiEngine: "gemini",
      ticketAuth: "secret_required",
      outboundSync: "live_n8n",
      demoToolsEnabled: false,
    });

    expect(
      isDemoToolsEnabled({
        N8N_WEBHOOK_URL: "https://n8n.internal.example/webhook/tickets",
        ENABLE_DEMO_TOOLS: "true",
      }),
    ).toBe(true);

    expect(isDemoToolsEnabled({ ENABLE_DEMO_TOOLS: "false" })).toBe(false);
  });

  it("verifies webhook secrets with constant-time equality", () => {
    expect(verifyWebhookSecret("my-secret-value", "my-secret-value")).toBe(true);
    expect(verifyWebhookSecret("wrong", "my-secret-value")).toBe(false);
    expect(verifyWebhookSecret(null, "my-secret-value")).toBe(false);
    expect(verifyWebhookSecret(null, "")).toBe(true);
  });
});

describe("Sliding window rate limiter", () => {
  it("allows up to limit requests per window and returns retryAfterSec once exceeded", () => {
    const limiter = createRateLimiter(2, 60_000);
    expect(limiter.check("203.0.113.10", 1_000).allowed).toBe(true);
    expect(limiter.check("203.0.113.10", 2_000).allowed).toBe(true);
    const blocked = limiter.check("203.0.113.10", 3_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(55);
    expect(limiter.check("203.0.113.10", 62_000).allowed).toBe(true);
  });
});

describe("Grounded FAQ retrieval and escalation classifier", () => {
  const defaultArticles = buildDefaultKbArticles(new Date("2026-12-23T12:00:00.000Z"));

  it("answers high-confidence published Plumbline FAQ questions with source citations and no escalation", () => {
    const result = retrieveGroundedAnswer({
      message: "How do I download VAT PDF invoices and add seats mid-year on an annual plan?",
      articles: defaultArticles,
      threshold: 0.42,
    });

    expect(result.confidence).toBeGreaterThanOrEqual(0.7);
    expect(result.confidenceBand).toBe("high");
    expect(result.shouldEscalate).toBe(false);
    expect(result.escalationReason).toBe("none");
    expect(result.citations[0]?.articleId).toBe("kb_billing_vat");
    expect(result.suggestedTicket).toBeNull();
  });

  it("excludes draft articles immediately from retrieval", () => {
    const withDraftVat = defaultArticles.map((article) =>
      article.id === "kb_billing_vat" ? { ...article, status: "draft" as const } : article,
    );
    const result = retrieveGroundedAnswer({
      message: "How do I download VAT GST invoice PDF receipts?",
      articles: withDraftVat,
      threshold: 0.42,
    });

    expect(result.candidates.some((c) => c.articleId === "kb_billing_vat")).toBe(false);
    expect(result.citations.some((c) => c.articleId === "kb_billing_vat")).toBe(false);
  });

  it("handles zero published KB articles safely without NaN and triggers low_confidence escalation (Review Focus #1)", () => {
    const allDrafts = defaultArticles.map((article) => ({ ...article, status: "draft" as const }));
    const result = retrieveGroundedAnswer({
      message: "How do SAML SSO roles work?",
      articles: allDrafts,
      threshold: 0.42,
    });

    expect(Number.isNaN(result.confidence)).toBe(false);
    expect(result.confidence).toBe(0);
    expect(result.confidenceBand).toBe("low");
    expect(result.shouldEscalate).toBe(true);
    expect(result.escalationReason).toBe("low_confidence");
    expect(result.candidates).toHaveLength(0);
    expect(result.suggestedTicket).not.toBeNull();
  });

  it("escalates active duplicate-charge billing disputes to P2 High while still citing the refund policy (Review Focus #2)", () => {
    const result = retrieveGroundedAnswer({
      message: "We were charged twice on our corporate card for our annual renewal and need a refund.",
      articles: defaultArticles,
      threshold: 0.42,
    });

    expect(result.shouldEscalate).toBe(true);
    expect(result.escalationReason).toBe("billing_dispute");
    expect(result.suggestedTicket?.priority).toBe("p2_high");
    expect(result.suggestedTicket?.category).toBe("billing");
    expect(result.citations.some((c) => c.articleId === "kb_billing_refund")).toBe(true);
  });

  it("detects outage bugs, explicit human requests, and unrelated ERP questions cleanly", () => {
    expect(
      detectEscalationIntent("Our workspace webhooks are returning 500 error and down right now"),
    ).toMatchObject({
      triggered: true,
      reason: "outage_or_bug",
      priority: "p1_urgent",
      category: "technical_bug",
    });

    expect(
      detectEscalationIntent("Please open a ticket so I can talk to a human agent"),
    ).toMatchObject({
      triggered: true,
      reason: "human_requested",
      priority: "p3_normal",
    });

    const erp = retrieveGroundedAnswer({
      message: "Can Plumbline connect directly to our on-premise SAP warehouse ERP over VPN?",
      articles: defaultArticles,
      threshold: 0.42,
    });
    expect(erp.confidence).toBeLessThan(0.42);
    expect(erp.shouldEscalate).toBe(true);
    expect(erp.escalationReason).toBe("low_confidence");
    expect(erp.suggestedTicket?.category).toBe("feature_request");
  });
});

describe("Optional live LLM synthesis with graceful fallback (Review Focus #3)", () => {
  const defaultArticles = buildDefaultKbArticles(new Date("2026-12-23T12:00:00.000Z"));

  it("returns deterministic engine cleanly when no LLM API keys are set", async () => {
    const result = await synthesizeWithOptionalLlm({
      message: "How does SAML SSO work?",
      candidates: [],
      articles: defaultArticles,
      fallbackAnswer: "SAML 2.0 SSO is included on Studio and Scale plans.",
      env: {},
    });

    expect(result).toEqual({
      answer: "SAML 2.0 SSO is included on Studio and Scale plans.",
      engine: "deterministic",
      llmFallback: false,
    });
  });

  it("falls back cleanly to deterministic grounded answer with llmFallback=true when Gemini call fails", async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error("Simulated upstream timeout");
    };

    const result = await synthesizeWithOptionalLlm({
      message: "How does SAML SSO work?",
      candidates: [
        {
          articleId: "kb_sso_saml",
          title: defaultArticles[2].title,
          category: defaultArticles[2].category,
          score: 0.88,
          matchedTerms: ["saml", "sso"],
          excerpt: defaultArticles[2].summary,
        },
      ],
      articles: defaultArticles,
      fallbackAnswer: "Deterministic grounded SAML answer.",
      env: { GEMINI_API_KEY: "test-gemini-key" },
      fetchImpl: failingFetch,
    });

    expect(result).toEqual({
      answer: "Deterministic grounded SAML answer.",
      engine: "gemini",
      llmFallback: true,
    });
  });
});
