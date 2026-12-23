import type {
  ChatResponsePayload,
  ConfidenceBand,
  EscalationCheck,
  EscalationReason,
  KbArticle,
  RetrievalCandidate,
  SuggestedTicket,
  TicketCategory,
  TicketPriority,
} from "./types";

const STOPWORDS = new Set([
  "a",
  "about",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "by",
  "can",
  "could",
  "directly",
  "do",
  "does",
  "for",
  "from",
  "get",
  "have",
  "help",
  "how",
  "i",
  "if",
  "in",
  "include",
  "into",
  "is",
  "it",
  "me",
  "my",
  "need",
  "of",
  "on",
  "or",
  "our",
  "over",
  "please",
  "plumbline",
  "should",
  "so",
  "that",
  "the",
  "their",
  "them",
  "there",
  "this",
  "to",
  "us",
  "use",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "will",
  "with",
  "work",
  "works",
  "would",
  "you",
  "your",
]);

const DOMAIN_SYNONYMS: Record<string, string[]> = {
  sso: ["saml", "okta", "entra", "identity"],
  saml: ["sso", "okta", "entra"],
  okta: ["saml", "sso"],
  entra: ["saml", "sso", "azure"],
  invoice: ["invoices", "receipt", "vat", "gst", "billing", "pdf"],
  invoices: ["invoice", "receipt", "vat", "gst", "pdf"],
  vat: ["gst", "tax", "invoice", "pdf"],
  gst: ["vat", "tax", "invoice"],
  receipt: ["invoice", "pdf", "billing"],
  refund: ["charge", "charged", "duplicate", "dispute", "credit"],
  charge: ["charged", "duplicate", "refund", "billing"],
  charged: ["charge", "duplicate", "refund"],
  duplicate: ["twice", "refund", "charge", "dispute"],
  twice: ["duplicate", "refund", "charge"],
  seat: ["seats", "user", "license", "member", "prorated"],
  seats: ["seat", "prorated", "upgrade"],
  webhook: ["webhooks", "hmac", "signature", "secret"],
  webhooks: ["webhook", "hmac", "signature"],
  hmac: ["signature", "sha256", "webhook"],
  retainer: ["retainers", "rollover", "overage", "budget", "hours"],
  rollover: ["retainer", "cap", "unused"],
  timesheet: ["timesheets", "xero", "quickbooks", "csv", "export"],
  timesheets: ["timesheet", "xero", "quickbooks", "csv"],
  "2fa": ["mfa", "authenticator", "totp", "recovery", "locked"],
  mfa: ["2fa", "authenticator", "recovery"],
  locked: ["2fa", "recovery", "owner"],
  archive: ["archived", "retention", "delete", "gdpr"],
  plan: ["plans", "starter", "studio", "scale", "annual"],
  plans: ["plan", "starter", "studio", "scale"],
};

function normalizeToken(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.length > 4 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

export function tokenize(input: string): string[] {
  const raw = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((word) => word.length >= 2 && !STOPWORDS.has(word));

  return Array.from(new Set(raw));
}

function buildBigrams(input: string): string[] {
  const words = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const bigrams: string[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]} ${words[i + 1]}`);
  }
  return bigrams;
}

export interface EscalationIntentResult {
  triggered: boolean;
  reason: EscalationReason;
  category: TicketCategory;
  priority: TicketPriority;
  detail: string;
}

export function detectEscalationIntent(message: string): EscalationIntentResult {
  const lower = message.toLowerCase();

  if (
    /\b(outage|service down|webhooks? (are |is )?down|500 error|502 error|503 error|cannot log ?in|can'?t log ?in|production bug|broken|failing with 5\d\d)\b/i.test(
      lower,
    )
  ) {
    return {
      triggered: true,
      reason: "outage_or_bug",
      category: "technical_bug",
      priority: "p1_urgent",
      detail: "Detected active outage, 5xx failure, or blocking workspace bug.",
    };
  }

  if (
    /\b(locked out|lost (my )?(2fa|mfa|authenticator|phone)|security incident|data breach|gdpr erasure|expedited deletion|unauthorized access)\b/i.test(
      lower,
    )
  ) {
    return {
      triggered: true,
      reason: "security_or_data",
      category: "account_access",
      priority: "p1_urgent",
      detail: "Detected account security, lockout, or compliance erasure request.",
    };
  }

  if (
    /\b(charged twice|double charge|duplicate charge|billing dispute|need a refund|request a refund|reverse (the |a )?charge|overcharged|wrong amount charged|unauthorized charge)\b/i.test(
      lower,
    )
  ) {
    return {
      triggered: true,
      reason: "billing_dispute",
      category: "billing",
      priority: "p2_high",
      detail: "Detected active refund or duplicate-charge dispute requiring Billing Ops.",
    };
  }

  if (
    /\b(talk to (a )?human|speak (to|with) (a )?(human|person|agent|support|billing)|open a ticket|create a ticket|escalate|real person|human agent)\b/i.test(
      lower,
    )
  ) {
    const isBilling = /\b(billing|invoice|vat|refund|charge)\b/i.test(lower);
    return {
      triggered: true,
      reason: "human_requested",
      category: isBilling ? "billing" : "general",
      priority: isBilling ? "p2_high" : "p3_normal",
      detail: "Customer explicitly requested a human support agent or support ticket.",
    };
  }

  return {
    triggered: false,
    reason: "none",
    category: "general",
    priority: "p3_normal",
    detail: "No billing dispute, outage, lockout, or human-handoff trigger detected.",
  };
}

function inferLowConfidenceCategory(message: string): TicketCategory {
  const lower = message.toLowerCase();
  if (/\b(invoice|vat|gst|billing|payment|card|refund|price|pricing)\b/i.test(lower)) {
    return "billing";
  }
  if (/\b(sso|saml|login|password|2fa|role|permission|access)\b/i.test(lower)) {
    return "account_access";
  }
  if (/\b(error|bug|crash|timeout|broken|fail|500)\b/i.test(lower)) {
    return "technical_bug";
  }
  if (/\b(sap|erp|netsuite|connector|integration|roadmap|on-premise|docker|custom|vpn|feature)\b/i.test(lower)) {
    return "feature_request";
  }
  return "general";
}

function buildSubjectFromMessage(message: string, reason: Exclude<EscalationReason, "none">): string {
  const cleaned = message.replace(/\s+/g, " ").trim().replace(/[?!.]+$/, "");
  const prefix =
    reason === "billing_dispute"
      ? "Billing dispute: "
      : reason === "outage_or_bug"
        ? "Urgent issue: "
        : reason === "security_or_data"
          ? "Account security request: "
          : "Support request: ";
  if (cleaned.length < 4) {
    return `${prefix}${cleaned || "general inquiry"}`;
  }
  if (cleaned.length <= 72) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  const maxBody = 76 - prefix.length;
  return `${prefix}${cleaned.slice(0, maxBody).trim()}...`;
}

function scoreArticle(queryTokens: string[], queryBigrams: string[], article: KbArticle): RetrievalCandidate {
  const titleTokens = new Set(tokenize(article.title).flatMap((t) => [t, normalizeToken(t)]));
  const keywordTokens = new Set(
    article.keywords.flatMap((kw) => tokenize(kw)).flatMap((t) => [t, normalizeToken(t)]),
  );
  const summaryTokens = new Set(tokenize(article.summary).flatMap((t) => [t, normalizeToken(t)]));
  const contentTokens = new Set(tokenize(article.content).flatMap((t) => [t, normalizeToken(t)]));
  const combinedText = `${article.title} ${article.summary} ${article.content}`.toLowerCase();

  let weightedHits = 0;
  let maxPossible = 0;
  const matchedTerms: string[] = [];

  for (const rawToken of queryTokens) {
    const norm = normalizeToken(rawToken);
    const synonyms = DOMAIN_SYNONYMS[rawToken] ?? DOMAIN_SYNONYMS[norm] ?? [];
    maxPossible += 3.0;

    let tokenScore = 0;
    if (titleTokens.has(rawToken) || titleTokens.has(norm)) {
      tokenScore = Math.max(tokenScore, 3.0);
    }
    if (keywordTokens.has(rawToken) || keywordTokens.has(norm)) {
      tokenScore = Math.max(tokenScore, 2.75);
    }
    if (summaryTokens.has(rawToken) || summaryTokens.has(norm)) {
      tokenScore = Math.max(tokenScore, 2.1);
    }
    if (contentTokens.has(rawToken) || contentTokens.has(norm)) {
      tokenScore = Math.max(tokenScore, 1.65);
    }

    if (tokenScore === 0 && synonyms.length > 0) {
      for (const syn of synonyms) {
        const synNorm = normalizeToken(syn);
        if (titleTokens.has(syn) || titleTokens.has(synNorm) || keywordTokens.has(syn)) {
          tokenScore = Math.max(tokenScore, 2.0);
          break;
        }
        if (summaryTokens.has(syn) || contentTokens.has(syn)) {
          tokenScore = Math.max(tokenScore, 1.3);
        }
      }
    }

    if (tokenScore > 0) {
      weightedHits += tokenScore;
      matchedTerms.push(rawToken);
    }
  }

  let bigramBonus = 0;
  for (const bg of queryBigrams) {
    if (combinedText.includes(bg)) {
      bigramBonus += 0.1;
    }
  }
  bigramBonus = Math.min(0.2, bigramBonus);

  const coverageRatio = queryTokens.length > 0 ? matchedTerms.length / queryTokens.length : 0;
  const rawRatio = maxPossible > 0 ? weightedHits / maxPossible : 0;

  // Calibrated blend so strong multi-term domain FAQ queries score 0.72-0.96,
  // while single-word coincidental hits on off-topic prompts stay below 0.35.
  let finalScore = rawRatio * 0.72 + coverageRatio * 0.28 + bigramBonus;
  if (matchedTerms.length <= 1 && queryTokens.length >= 4) {
    finalScore *= 0.65;
  }
  finalScore = Number(Math.max(0, Math.min(0.98, finalScore)).toFixed(2));

  return {
    articleId: article.id,
    title: article.title,
    category: article.category,
    score: finalScore,
    matchedTerms: Array.from(new Set(matchedTerms)),
    excerpt: article.summary,
  };
}

export function clampThreshold(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0.42;
  return Number(Math.max(0.25, Math.min(0.7, num)).toFixed(2));
}

export function retrieveGroundedAnswer(params: {
  message: string;
  articles: KbArticle[];
  threshold?: number;
}): Omit<ChatResponsePayload, "engine" | "llmFallback" | "latencyMs"> {
  const thresholdUsed = clampThreshold(params.threshold ?? 0.42);
  const publishedArticles = params.articles.filter((article) => article.status === "published");
  const queryTokens = tokenize(params.message);
  const queryBigrams = buildBigrams(params.message);
  const intent = detectEscalationIntent(params.message);

  const scored = publishedArticles
    .map((article) => scoreArticle(queryTokens, queryBigrams, article))
    .sort((a, b) => b.score - a.score);

  const candidates = scored.slice(0, 3);
  const topCandidate = candidates[0] ?? null;
  const confidence = topCandidate ? topCandidate.score : 0;

  const confidenceBand: ConfidenceBand =
    confidence >= 0.7 ? "high" : confidence >= thresholdUsed ? "medium" : "low";

  const citations = candidates
    .filter((c) => c.score >= Math.min(thresholdUsed, 0.3) && c.score > 0)
    .slice(0, 2)
    .map((c) => ({
      articleId: c.articleId,
      title: c.title,
      category: c.category,
      score: c.score,
    }));

  const belowThreshold = publishedArticles.length === 0 || confidence < thresholdUsed;
  const shouldEscalate = intent.triggered || belowThreshold;

  const escalationReason: EscalationReason = intent.triggered
    ? intent.reason
    : belowThreshold
      ? "low_confidence"
      : "none";

  const escalationChecks: EscalationCheck[] = [
    {
      label: "Published KB availability",
      passed: publishedArticles.length > 0,
      detail:
        publishedArticles.length > 0
          ? `${publishedArticles.length} published articles indexed`
          : "No published Knowledge Base articles available",
    },
    {
      label: `Confidence >= ${thresholdUsed.toFixed(2)}`,
      passed: !belowThreshold,
      detail:
        publishedArticles.length === 0
          ? "Top score 0.00 (no published articles)"
          : `Top match scored ${confidence.toFixed(2)} (${confidenceBand})`,
    },
    {
      label: "Policy / high-risk intent check",
      passed: !intent.triggered,
      detail: intent.detail,
    },
  ];

  const topArticle = topCandidate
    ? publishedArticles.find((article) => article.id === topCandidate.articleId)
    : undefined;
  const secondCitation = citations[1]
    ? publishedArticles.find((article) => article.id === citations[1].articleId)
    : undefined;

  let answer: string;
  if (publishedArticles.length === 0) {
    answer =
      "No published articles are currently active in the Plumbline Knowledge Base. I prepared a support ticket below so a specialist can answer your request directly.";
  } else if (intent.triggered) {
    const policyLead =
      topArticle && confidence >= 0.3
        ? `Based on "${topArticle.title}": ${topArticle.summary} `
        : "";
    const handoffLine =
      intent.reason === "billing_dispute"
        ? "Because billing disputes and duplicate-charge reversals require verifying your workspace ledger, I opened a pre-filled P2 Billing ticket below."
        : intent.reason === "outage_or_bug"
          ? "This appears to be an active service or webhook issue that requires engineering logs. I prepared a P1 Urgent Technical Support ticket below."
          : intent.reason === "security_or_data"
            ? "Account lockouts and compliance requests require identity verification from Account Security. Please submit the pre-filled P1 ticket below."
            : "I prepared a support ticket below so a human support specialist can follow up directly.";
    answer = `${policyLead}${handoffLine}`.trim();
  } else if (belowThreshold) {
    const partialNote =
      topArticle && confidence >= 0.2
        ? ` The closest article ("${topArticle.title}") scored ${confidence.toFixed(2)}, which is below the ${thresholdUsed.toFixed(2)} grounding threshold.`
        : "";
    answer = `I did not find a confirmed answer for this question in the active Plumbline Knowledge Base.${partialNote} Submit the pre-filled support ticket below so our team can give you an accurate answer without guessing.`;
  } else if (topArticle) {
    const secondaryNote =
      secondCitation && citations[1] && citations[1].score >= thresholdUsed
        ? ` Related reference (${secondCitation.title}): ${secondCitation.summary}`
        : "";
    answer = `${topArticle.summary} ${topArticle.content}${secondaryNote}`;
  } else {
    answer =
      "I could not verify an answer from the current Knowledge Base. Please submit the support ticket form below.";
  }

  let suggestedTicket: SuggestedTicket | null = null;
  if (shouldEscalate && escalationReason !== "none") {
    const category = intent.triggered
      ? intent.category
      : inferLowConfidenceCategory(params.message);
    const priority = intent.triggered ? intent.priority : "p3_normal";
    suggestedTicket = {
      subject: buildSubjectFromMessage(params.message, escalationReason),
      category,
      priority,
      summary:
        escalationReason === "low_confidence"
          ? `Unanswered support question (top KB score ${confidence.toFixed(2)} < ${thresholdUsed.toFixed(2)}): "${params.message.trim().slice(0, 180)}"`
          : `${intent.detail} Customer query: "${params.message.trim().slice(0, 180)}"`,
      triggerReason: escalationReason,
    };
  }

  return {
    answer,
    confidence,
    confidenceBand,
    thresholdUsed,
    citations,
    candidates,
    shouldEscalate,
    escalationReason,
    escalationChecks,
    suggestedTicket,
  };
}
