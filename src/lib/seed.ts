import type {
  AssignedQueue,
  EscalationReason,
  KbArticle,
  KbCategory,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "./types";

export const KB_CATEGORY_LABELS: Record<KbCategory, string> = {
  billing_invoices: "Billing & Invoices",
  workspaces_sso: "Workspaces & SSO",
  api_webhooks: "API & Webhooks",
  retainers_time: "Retainers & Time Tracking",
};

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  billing: "Billing",
  technical_bug: "Technical Bug",
  account_access: "Account Access",
  feature_request: "Feature Request",
  general: "General Support",
};

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  p1_urgent: "P1 Urgent",
  p2_high: "P2 High",
  p3_normal: "P3 Normal",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
};

export const ASSIGNED_QUEUES: AssignedQueue[] = [
  "Billing Ops",
  "Technical Support",
  "Account Security",
  "Product Escalations",
];

export const TRIGGER_REASON_LABELS: Record<
  Exclude<EscalationReason, "none"> | "manual_escalation",
  string
> = {
  low_confidence: "Low KB confidence",
  billing_dispute: "Billing dispute intent",
  outage_or_bug: "Outage or bug report",
  security_or_data: "Security or access request",
  human_requested: "Customer requested human",
  manual_escalation: "Manual handoff button",
};

export interface QuickTestPrompt {
  id: string;
  label: string;
  outcomeHint: string;
  message: string;
}

export const QUICK_TEST_PROMPTS: QuickTestPrompt[] = [
  {
    id: "vat-invoice",
    label: "Annual invoice & VAT PDFs",
    outcomeHint: "Grounded FAQ reply",
    message: "How do I download VAT PDF invoices and add seats mid-year on an annual plan?",
  },
  {
    id: "saml-sso",
    label: "SAML 2.0 SSO requirements",
    outcomeHint: "Grounded FAQ reply",
    message: "Which Plumbline plans include Okta or Google Workspace SAML SSO?",
  },
  {
    id: "double-charge",
    label: "Duplicate card charge",
    outcomeHint: "Auto-escalates to P2 Billing",
    message: "We were charged twice on our corporate card for our annual renewal and need a refund.",
  },
  {
    id: "erp-connector",
    label: "Custom SAP ERP sync",
    outcomeHint: "Low confidence -> Ticket",
    message: "Can Plumbline connect directly to our on-premise SAP warehouse ERP over VPN?",
  },
];

function offsetMinutes(base: Date, minutes: number): string {
  return new Date(base.getTime() + minutes * 60_000).toISOString();
}

export function buildDefaultKbArticles(referenceDate: Date = new Date()): KbArticle[] {
  const daysAgo = (d: number) => offsetMinutes(referenceDate, -d * 1440);

  return [
    {
      id: "kb_billing_vat",
      title: "Annual subscriptions, prorated seat upgrades, and VAT/GST invoice PDFs",
      category: "billing_invoices",
      keywords: [
        "annual",
        "invoice",
        "vat",
        "gst",
        "tax",
        "pdf",
        "receipt",
        "prorated",
        "seat",
        "upgrade",
        "billing",
      ],
      summary:
        "Workspace Owners and Finance Managers can download tax-compliant VAT or GST invoice PDFs from Settings > Billing > Invoices, and mid-cycle seat additions are prorated automatically.",
      content:
        "Plumbline bills annual plans upfront at a 15 percent discount compared with monthly billing. Adding paid team seats mid-year creates a single prorated invoice for the remaining days in your annual term. To include a company VAT, GST, or EIN tax ID on every future and past PDF receipt, open Settings > Billing > Tax Details, save your registration number, and select Regenerate PDF on any paid invoice. Guest Reviewers never count toward paid seats.",
      status: "published",
      updatedAt: daysAgo(4),
      isDefault: true,
    },
    {
      id: "kb_billing_refund",
      title: "Refund eligibility window and duplicate-charge billing disputes",
      category: "billing_invoices",
      keywords: [
        "refund",
        "duplicate",
        "charge",
        "charged",
        "twice",
        "dispute",
        "cancel",
        "credit",
        "renewal",
        "billing",
      ],
      summary:
        "New annual subscriptions qualify for a full refund within 14 calendar days of initial purchase, while duplicate charges or renewal disputes are verified and reversed by Billing Ops.",
      content:
        "First-time annual upgrades can be refunded in full within 14 days if fewer than 10 client invoices have been issued in the workspace. Monthly renewals are non-refundable once the billing period begins, though downgrading stops future charges immediately. If your corporate card shows a duplicate charge or an unexpected renewal, do not file a card chargeback before contacting support: open a P2 Billing ticket with your workspace slug and the last four digits of the card so Billing Ops can issue a direct Stripe reversal within one business day.",
      status: "published",
      updatedAt: daysAgo(3),
      isDefault: true,
    },
    {
      id: "kb_sso_saml",
      title: "Configuring SAML 2.0 SSO with Okta, Google Workspace, and Microsoft Entra ID",
      category: "workspaces_sso",
      keywords: [
        "saml",
        "sso",
        "okta",
        "google",
        "entra",
        "azure",
        "identity",
        "studio",
        "scale",
        "scim",
        "login",
      ],
      summary:
        "SAML 2.0 Single Sign-On is included on Studio and Scale plans with pre-built templates for Okta, Google Workspace, and Microsoft Entra ID.",
      content:
        "The Starter plan uses email/password and Google OAuth sign-in. SAML 2.0 SSO is available on Studio (10 seat minimum) and Scale plans. In Settings > Security > Single Sign-On, copy the Workspace ACS URL and Entity ID into your identity provider, then upload the IdP metadata XML. Plumbline maps email, firstName, lastName, and optional plumblineRole attributes during sign-in. Automatic SCIM seat deprovisioning is included on the Scale plan. Owners always retain an emergency password recovery link in case an IdP certificate expires.",
      status: "published",
      updatedAt: daysAgo(6),
      isDefault: true,
    },
    {
      id: "kb_roles_permissions",
      title: "Workspace roles: Owner, Finance Manager, Project Lead, and Guest Reviewer",
      category: "workspaces_sso",
      keywords: [
        "roles",
        "permissions",
        "owner",
        "finance",
        "project",
        "lead",
        "guest",
        "reviewer",
        "seats",
        "access",
      ],
      summary:
        "Plumbline divides workspace access across four roles: Owner, Finance Manager, Project Lead, and free Guest Reviewer.",
      content:
        "Owners control billing, SSO configuration, API keys, and workspace deletion. Finance Managers can issue client invoices, edit retainer rates, approve timesheets, and export accounting reports, without accessing security or SSO settings. Project Leads manage assigned client retainers, log and review team hours, and view project budgets, while billing totals remain hidden unless enabled per project. Guest Reviewers are free client-side contacts who can view shared milestone timelines and comment on draft timesheets without consuming a paid seat.",
      status: "published",
      updatedAt: daysAgo(9),
      isDefault: true,
    },
    {
      id: "kb_api_hmac",
      title: "Creating scoped API keys and verifying webhook HMAC-SHA256 signatures",
      category: "api_webhooks",
      keywords: [
        "api",
        "key",
        "token",
        "webhook",
        "hmac",
        "sha256",
        "signature",
        "header",
        "secret",
        "verify",
      ],
      summary:
        "Generate read or write scoped API keys under Settings > Developer and verify outbound webhooks using the X-Plumbline-Signature HMAC-SHA256 header.",
      content:
        "Plumbline API keys carry explicit scopes (invoices:read, invoices:write, time:read, retainers:read) and rotate cleanly with a 24-hour dual-key grace period. Every outbound webhook request includes X-Plumbline-Timestamp (Unix seconds) and X-Plumbline-Signature formatted as v1=<hex>. Compute HMAC-SHA256 over the raw string `${timestamp}.${rawBody}` using your endpoint signing secret, reject timestamps older than 5 minutes to prevent replay attacks, and compare digests with constant-time equality.",
      status: "published",
      updatedAt: daysAgo(2),
      isDefault: true,
    },
    {
      id: "kb_api_limits",
      title: "REST API rate limits, cursor pagination, and webhook retry backoff",
      category: "api_webhooks",
      keywords: [
        "rate",
        "limit",
        "429",
        "pagination",
        "cursor",
        "retry",
        "backoff",
        "webhook",
        "timeout",
        "rest",
      ],
      summary:
        "The Plumbline REST API allows 120 requests per minute per workspace token, uses cursor pagination, and retries failed webhook deliveries 5 times over 6 hours.",
      content:
        "Rate limits are tracked per workspace with X-RateLimit-Remaining and Retry-After response headers when HTTP 429 is returned. List endpoints accept limit (default 50, maximum 200) and starting_after cursor parameters rather than page numbers. Outbound webhooks expect an HTTP 2xx acknowledgment within 5 seconds. Non-2xx responses or timeouts retry automatically using exponential backoff (1m, 5m, 30m, 2h, 3h24m). After 5 consecutive failures, Plumbline marks the endpoint degraded and notifies Workspace Owners by email.",
      status: "published",
      updatedAt: daysAgo(5),
      isDefault: true,
    },
    {
      id: "kb_retainer_rollover",
      title: "Setting monthly retainer rollover caps and budget overage alerts",
      category: "retainers_time",
      keywords: [
        "retainer",
        "rollover",
        "cap",
        "hours",
        "overage",
        "alert",
        "budget",
        "threshold",
        "monthly",
        "client",
      ],
      summary:
        "Configure unused retainer hours to expire monthly or roll over with a custom cap, and trigger automatic team alerts at 75%, 90%, and 100% budget burn.",
      content:
        "Inside any active client retainer, open Retainer Rules to choose either Use-It-Or-Lose-It or Capped Rollover (for example, carry up to 10 unused hours into the following month, expiring after 60 days). Budget alerts notify the assigned Project Lead and Finance Manager via email or Slack webhook when logged billable hours cross 75 percent, 90 percent, and 100 percent of the monthly allocation. Hours logged past 100 percent can be flagged automatically as Billable Overage at your contract overage rate.",
      status: "published",
      updatedAt: daysAgo(7),
      isDefault: true,
    },
    {
      id: "kb_accounting_export",
      title: "Exporting approved timesheets and invoices to Xero, QuickBooks Online, and CSV",
      category: "retainers_time",
      keywords: [
        "export",
        "xero",
        "quickbooks",
        "csv",
        "timesheet",
        "accounting",
        "sync",
        "invoice",
        "bookkeeping",
      ],
      summary:
        "Plumbline syncs approved invoices and billable time entries directly to Xero and QuickBooks Online, and exports RFC 4180 CSV ledgers on all plans.",
      content:
        "Connect Xero or QuickBooks Online under Settings > Integrations to map Plumbline service items to your chart of accounts and tax codes. Only invoices marked Approved or Sent sync to accounting; draft invoices remain local until finalized. Sync runs every 15 minutes or on demand via Sync Now. Teams on Starter, Studio, or Scale can also export filtered timesheets and invoice registers to formula-safe CSV for custom payroll or BI pipelines.",
      status: "published",
      updatedAt: daysAgo(8),
      isDefault: true,
    },
    {
      id: "kb_archive_retention",
      title: "Archiving inactive client workspaces and data retention timelines",
      category: "workspaces_sso",
      keywords: [
        "archive",
        "retention",
        "delete",
        "gdpr",
        "export",
        "inactive",
        "backup",
        "compliance",
        "storage",
      ],
      summary:
        "Archived projects remain read-only forever at no extra seat cost, while deleted workspaces enter a 30-day recovery hold before permanent erasure.",
      content:
        "Archiving a completed client retainer locks time entry edits while keeping all historical invoices, milestone comments, and PDF receipts searchable in reports. Archiving does not reduce workspace storage quotas or require active seats for former contributors. When a Workspace Owner schedules full workspace deletion, Plumbline generates a downloadable JSON and CSV archive, holds records in cold recovery storage for 30 days, and purges primary database rows and backups after day 30. Expedited GDPR erasure before 30 days requires verified Owner sign-off through Account Security.",
      status: "published",
      updatedAt: daysAgo(11),
      isDefault: true,
    },
    {
      id: "kb_2fa_recovery",
      title: "Two-factor authentication recovery and locked workspace owner handoff",
      category: "workspaces_sso",
      keywords: [
        "2fa",
        "mfa",
        "authenticator",
        "recovery",
        "locked",
        "owner",
        "handoff",
        "reset",
        "backup",
        "code",
      ],
      summary:
        "Users locked out of their authenticator app can sign in with one of their 10 backup codes, or have a Workspace Owner reset 2FA from Member Settings.",
      content:
        "Each Plumbline user receives 10 single-use recovery codes when enabling TOTP two-factor authentication. If a standard team member loses both their phone and backup codes, any Workspace Owner can click Reset 2FA on their profile under Settings > Team. If the sole Workspace Owner is locked out without recovery codes, our Account Security team requires a P1 Account Access ticket verified via the billing email on file plus a recent invoice transaction reference before issuing a temporary 2FA reset.",
      status: "published",
      updatedAt: daysAgo(1),
      isDefault: true,
    },
  ];
}

export function buildSampleTickets(referenceDate: Date = new Date()): SupportTicket[] {
  const created1 = offsetMinutes(referenceDate, -35);
  const created2 = offsetMinutes(referenceDate, -120);
  const created3 = offsetMinutes(referenceDate, -50);
  const created4 = offsetMinutes(referenceDate, -300);
  const created5 = offsetMinutes(referenceDate, -1080);
  const resolved5 = offsetMinutes(referenceDate, -960);
  const created6 = offsetMinutes(referenceDate, -1680);
  const resolved6 = offsetMinutes(referenceDate, -1320);

  return [
    {
      id: "tkt_sample_4012",
      ticketNumber: "PLB-4012",
      subject: "Outbound webhook delivery timeouts on EU studio workspace",
      category: "technical_bug",
      priority: "p1_urgent",
      status: "open",
      assignedQueue: "Technical Support",
      customerName: "Maren Lindholm",
      customerEmail: "ops@redwood-studio.example",
      workspaceSlug: "redwood-studio",
      summary:
        "Customer reports invoice.approved webhooks timing out with 500 errors for the past 40 minutes.",
      details:
        "Our n8n listener stopped receiving invoice.approved events at 09:40 UTC and Plumbline logs show repeated 500 errors even though our endpoint responds in 180ms.",
      triggerReason: "outage_or_bug",
      confidenceAtEscalation: 0.58,
      transcript: [
        {
          role: "user",
          content:
            "Our workspace webhook deliveries are failing with 500 errors and events are down right now.",
          timestamp: offsetMinutes(referenceDate, -37),
        },
        {
          role: "assistant",
          content:
            "This sounds like an active webhook delivery outage that requires engineering diagnostics. I have prepared a P1 Urgent Technical Support ticket so our team can inspect your workspace delivery logs immediately.",
          timestamp: offsetMinutes(referenceDate, -36),
          confidence: 0.58,
        },
      ],
      createdAt: created1,
      slaDueAt: offsetMinutes(new Date(created1), 60),
      updatedAt: created1,
      resolvedAt: null,
      internalNotes: "",
      outboundSync: {
        status: "simulated",
        target: "local_simulation",
        latencyMs: 18,
      },
      isSample: true,
      events: [
        {
          id: "evt_4012_1",
          timestamp: created1,
          actor: "sample_seed",
          message: "Sample P1 Urgent ticket created via outage_or_bug escalation rule.",
        },
      ],
    },
    {
      id: "tkt_sample_4011",
      ticketNumber: "PLB-4011",
      subject: "Duplicate annual renewal charge on corporate Visa card",
      category: "billing",
      priority: "p2_high",
      status: "open",
      assignedQueue: "Billing Ops",
      customerName: "Devon Patel",
      customerEmail: "finance@northshore-design.example",
      workspaceSlug: "northshore-design",
      summary:
        "Two identical $2,040 annual Studio renewal charges posted within 4 minutes; customer requests reversal.",
      details:
        "Card ending 4821 shows two posted charges for invoice #INV-2026-8841. Please reverse the duplicate payment and confirm our active term.",
      triggerReason: "billing_dispute",
      confidenceAtEscalation: 0.81,
      transcript: [
        {
          role: "user",
          content: "We were charged twice on our corporate card for our annual renewal and need a refund.",
          timestamp: offsetMinutes(referenceDate, -122),
        },
        {
          role: "assistant",
          content:
            "According to our Refund & Billing Dispute Policy, duplicate charges are reversed directly by Billing Ops within one business day. Because this requires inspecting your payment ledger, I prepared a P2 Billing ticket below.",
          timestamp: offsetMinutes(referenceDate, -121),
          confidence: 0.81,
        },
      ],
      createdAt: created2,
      slaDueAt: offsetMinutes(new Date(created2), 240),
      updatedAt: created2,
      resolvedAt: null,
      internalNotes: "",
      outboundSync: {
        status: "simulated",
        target: "local_simulation",
        latencyMs: 21,
      },
      isSample: true,
      events: [
        {
          id: "evt_4011_1",
          timestamp: created2,
          actor: "sample_seed",
          message: "Sample P2 High ticket created via billing_dispute escalation rule.",
        },
      ],
    },
    {
      id: "tkt_sample_4010",
      ticketNumber: "PLB-4010",
      subject: "Sole workspace owner lost 2FA device during quarterly billing close",
      category: "account_access",
      priority: "p1_urgent",
      status: "in_progress",
      assignedQueue: "Account Security",
      customerName: "Hanna Kovacs",
      customerEmail: "admin@harbor-arch.example",
      workspaceSlug: "harbor-arch",
      summary:
        "Sole Owner lost authenticator device and backup codes; requesting verified temporary 2FA reset.",
      details:
        "Invoice #INV-2026-7392 paid last week from this billing email. Need emergency 2FA reset before 17:00 CET client close.",
      triggerReason: "security_or_data",
      confidenceAtEscalation: 0.77,
      transcript: [
        {
          role: "user",
          content: "I am the sole owner and got locked out of 2FA without backup codes.",
          timestamp: offsetMinutes(referenceDate, -53),
        },
        {
          role: "assistant",
          content:
            "Sole Workspace Owner 2FA resets require identity verification by Account Security using your billing email and a recent invoice reference. Submit the ticket below for priority review.",
          timestamp: offsetMinutes(referenceDate, -52),
          confidence: 0.77,
        },
      ],
      createdAt: created3,
      slaDueAt: offsetMinutes(new Date(created3), 60),
      updatedAt: offsetMinutes(referenceDate, -20),
      resolvedAt: null,
      internalNotes: "Billing email and invoice reference verified; sending one-time reset link.",
      outboundSync: {
        status: "simulated",
        target: "local_simulation",
        latencyMs: 16,
      },
      isSample: true,
      events: [
        {
          id: "evt_4010_1",
          timestamp: created3,
          actor: "sample_seed",
          message: "Sample P1 Urgent ticket created via security_or_data escalation rule.",
        },
        {
          id: "evt_4010_2",
          timestamp: offsetMinutes(referenceDate, -20),
          actor: "sample_seed",
          message: "Moved to In Progress by Account Security after verifying invoice transaction reference.",
        },
      ],
    },
    {
      id: "tkt_sample_4009",
      ticketNumber: "PLB-4009",
      subject: "Native NetSuite ERP retainer sync availability",
      category: "feature_request",
      priority: "p3_normal",
      status: "open",
      assignedQueue: "Product Escalations",
      customerName: "Tomasz Zielinski",
      customerEmail: "systems@meridian-labs.example",
      workspaceSlug: "meridian-labs",
      summary:
        "Unanswered integration inquiry asking whether a native NetSuite ERP connector exists beyond Xero and QuickBooks.",
      details:
        "We are evaluating Scale for 35 consultants and need to know if NetSuite SuiteTalk sync is on the roadmap or best handled via Plumbline webhooks + n8n.",
      triggerReason: "low_confidence",
      confidenceAtEscalation: 0.28,
      transcript: [
        {
          role: "user",
          content: "Does Plumbline offer a native NetSuite SuiteTalk ERP connector?",
          timestamp: offsetMinutes(referenceDate, -302),
        },
        {
          role: "assistant",
          content:
            "I did not find a confirmed answer about a native NetSuite connector in the active Knowledge Base (top confidence 0.28). I have prepared a ticket so our Product Escalations team can reply with accurate roadmap details.",
          timestamp: offsetMinutes(referenceDate, -301),
          confidence: 0.28,
        },
      ],
      createdAt: created4,
      slaDueAt: offsetMinutes(new Date(created4), 1440),
      updatedAt: created4,
      resolvedAt: null,
      internalNotes: "",
      outboundSync: {
        status: "simulated",
        target: "local_simulation",
        latencyMs: 19,
      },
      isSample: true,
      events: [
        {
          id: "evt_4009_1",
          timestamp: created4,
          actor: "sample_seed",
          message: "Sample P3 Normal ticket created via low_confidence escalation (score 0.28).",
        },
      ],
    },
    {
      id: "tkt_sample_4008",
      ticketNumber: "PLB-4008",
      subject: "Update EU VAT ID on previously issued Q4 annual PDF invoice",
      category: "billing",
      priority: "p2_high",
      status: "resolved",
      assignedQueue: "Billing Ops",
      customerName: "Claire Beaumont",
      customerEmail: "accounts@birch-media.example",
      workspaceSlug: "birch-media",
      summary: "Customer needed Billing Ops to confirm VAT number update on an already closed accounting period PDF.",
      details: "Added FR VAT ID in Tax Details and requested verification that regenerated PDF carries the updated legal entity name.",
      triggerReason: "human_requested",
      confidenceAtEscalation: 0.84,
      transcript: [
        {
          role: "user",
          content: "Can I speak to billing support to verify our legal entity name on a regenerated VAT PDF?",
          timestamp: offsetMinutes(referenceDate, -1082),
        },
        {
          role: "assistant",
          content:
            "You can update VAT details under Settings > Billing > Tax Details and click Regenerate PDF. Since you requested a human confirmation, I opened a Billing ticket form below.",
          timestamp: offsetMinutes(referenceDate, -1081),
          confidence: 0.84,
        },
      ],
      createdAt: created5,
      slaDueAt: offsetMinutes(new Date(created5), 240),
      updatedAt: resolved5,
      resolvedAt: resolved5,
      internalNotes: "Verified legal entity name and emailed updated VAT PDF copy.",
      outboundSync: {
        status: "simulated",
        target: "local_simulation",
        latencyMs: 15,
      },
      isSample: true,
      events: [
        {
          id: "evt_4008_1",
          timestamp: created5,
          actor: "sample_seed",
          message: "Sample P2 High ticket created via human_requested escalation.",
        },
        {
          id: "evt_4008_2",
          timestamp: resolved5,
          actor: "sample_seed",
          message: "Marked Resolved on time after confirming regenerated VAT invoice.",
        },
      ],
    },
    {
      id: "tkt_sample_4007",
      ticketNumber: "PLB-4007",
      subject: "Okta SAML group attribute mapping for Finance Manager role",
      category: "account_access",
      priority: "p3_normal",
      status: "resolved",
      assignedQueue: "Technical Support",
      customerName: "Nadia Okafor",
      customerEmail: "it@slate-collective.example",
      workspaceSlug: "slate-collective",
      summary: "Confirmed exact case-sensitive string value for plumblineRole SAML attribute.",
      details: "Needed confirmation whether Okta claim value should be finance_manager or Finance Manager.",
      triggerReason: "low_confidence",
      confidenceAtEscalation: 0.39,
      transcript: [
        {
          role: "user",
          content: "What exact SAML claim string value maps to Finance Manager in Okta?",
          timestamp: offsetMinutes(referenceDate, -1682),
        },
      ],
      createdAt: created6,
      slaDueAt: offsetMinutes(new Date(created6), 1440),
      updatedAt: resolved6,
      resolvedAt: resolved6,
      internalNotes: "Confirmed attribute value `finance_manager` and added mapping snippet to customer thread.",
      outboundSync: {
        status: "simulated",
        target: "local_simulation",
        latencyMs: 17,
      },
      isSample: true,
      events: [
        {
          id: "evt_4007_1",
          timestamp: created6,
          actor: "sample_seed",
          message: "Sample P3 Normal ticket created via low_confidence escalation (score 0.39).",
        },
        {
          id: "evt_4007_2",
          timestamp: resolved6,
          actor: "sample_seed",
          message: "Marked Resolved on time by Technical Support.",
        },
      ],
    },
  ];
}

export function buildSampleSeed(referenceDate: Date = new Date()): {
  articles: KbArticle[];
  tickets: SupportTicket[];
  generatedAt: string;
} {
  return {
    articles: buildDefaultKbArticles(referenceDate),
    tickets: buildSampleTickets(referenceDate),
    generatedAt: referenceDate.toISOString(),
  };
}
