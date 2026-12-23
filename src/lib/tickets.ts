import type {
  AssignedQueue,
  EscalationReason,
  OutboundSyncResult,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TranscriptMessage,
} from "./types";

const VALID_CATEGORIES: TicketCategory[] = [
  "billing",
  "technical_bug",
  "account_access",
  "feature_request",
  "general",
];

const VALID_PRIORITIES: TicketPriority[] = ["p1_urgent", "p2_high", "p3_normal"];

const VALID_TRIGGERS: Array<Exclude<EscalationReason, "none"> | "manual_escalation"> = [
  "low_confidence",
  "billing_dispute",
  "outage_or_bug",
  "security_or_data",
  "human_requested",
  "manual_escalation",
];

export interface NormalizedTicketInput {
  customerName: string;
  customerEmail: string;
  workspaceSlug: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  summary: string;
  details: string;
  triggerReason: Exclude<EscalationReason, "none"> | "manual_escalation";
  confidenceAtEscalation: number | null;
  transcript: TranscriptMessage[];
}

export function validateTicketInput(
  raw: unknown,
): { ok: true; data: NormalizedTicketInput } | { ok: false; fieldErrors: Record<string, string> } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, fieldErrors: { payload: "Request body must be a JSON object." } };
  }

  const body = raw as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const customerName = typeof body.customerName === "string" ? body.customerName.trim() : "";
  if (customerName.length < 2 || customerName.length > 100) {
    fieldErrors.customerName = "Enter your full name (2 to 100 characters).";
  }

  const customerEmail = typeof body.customerEmail === "string" ? body.customerEmail.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) || customerEmail.length > 160) {
    fieldErrors.customerEmail = "Enter a valid work email address.";
  }

  const rawWorkspace = typeof body.workspaceSlug === "string" ? body.workspaceSlug.trim() : "";
  const workspaceSlug =
    rawWorkspace.length > 0 ? rawWorkspace.slice(0, 64) : "unassigned-workspace";

  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  if (subject.length < 4 || subject.length > 140) {
    fieldErrors.subject = "Enter a clear ticket subject (4 to 140 characters).";
  }

  const category = typeof body.category === "string" ? body.category.trim() : "";
  if (!VALID_CATEGORIES.includes(category as TicketCategory)) {
    fieldErrors.category = `Category must be one of: ${VALID_CATEGORIES.join(", ")}.`;
  }

  const priority = typeof body.priority === "string" ? body.priority.trim() : "";
  if (!VALID_PRIORITIES.includes(priority as TicketPriority)) {
    fieldErrors.priority = `Priority must be one of: ${VALID_PRIORITIES.join(", ")}.`;
  }

  const summaryRaw = typeof body.summary === "string" ? body.summary.trim() : "";
  const summary = summaryRaw.length >= 4 ? summaryRaw.slice(0, 300) : subject.slice(0, 300);

  const details = typeof body.details === "string" ? body.details.trim() : "";
  if (details.length < 8 || details.length > 2000) {
    fieldErrors.details = "Describe the issue in at least 8 characters (up to 2,000).";
  }

  const triggerRaw =
    typeof body.triggerReason === "string" ? body.triggerReason.trim() : "manual_escalation";
  const triggerReason = VALID_TRIGGERS.includes(
    triggerRaw as Exclude<EscalationReason, "none"> | "manual_escalation",
  )
    ? (triggerRaw as Exclude<EscalationReason, "none"> | "manual_escalation")
    : "manual_escalation";

  let confidenceAtEscalation: number | null = null;
  if (body.confidenceAtEscalation !== undefined && body.confidenceAtEscalation !== null) {
    const n = Number(body.confidenceAtEscalation);
    if (Number.isFinite(n) && n >= 0 && n <= 1) {
      confidenceAtEscalation = Number(n.toFixed(2));
    }
  }

  const transcript: TranscriptMessage[] = [];
  if (Array.isArray(body.transcript)) {
    for (const item of body.transcript.slice(-20)) {
      if (!item || typeof item !== "object") continue;
      const entry = item as Record<string, unknown>;
      const role = entry.role === "user" || entry.role === "assistant" ? entry.role : null;
      const content = typeof entry.content === "string" ? entry.content.trim().slice(0, 1200) : "";
      if (!role || !content) continue;
      const ts =
        typeof entry.timestamp === "string" && !Number.isNaN(Date.parse(entry.timestamp))
          ? entry.timestamp
          : new Date().toISOString();
      const conf =
        typeof entry.confidence === "number" && Number.isFinite(entry.confidence)
          ? Number(entry.confidence.toFixed(2))
          : undefined;
      transcript.push({ role, content, timestamp: ts, ...(conf !== undefined ? { confidence: conf } : {}) });
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      customerName,
      customerEmail,
      workspaceSlug,
      subject,
      category: category as TicketCategory,
      priority: priority as TicketPriority,
      summary,
      details,
      triggerReason,
      confidenceAtEscalation,
      transcript,
    },
  };
}

export function defaultQueueForCategory(category: TicketCategory): AssignedQueue {
  switch (category) {
    case "billing":
      return "Billing Ops";
    case "account_access":
      return "Account Security";
    case "feature_request":
      return "Product Escalations";
    case "technical_bug":
    case "general":
    default:
      return "Technical Support";
  }
}

export function slaHoursForPriority(priority: TicketPriority): number {
  switch (priority) {
    case "p1_urgent":
      return 1;
    case "p2_high":
      return 4;
    case "p3_normal":
    default:
      return 24;
  }
}

export function createSupportTicket(
  input: NormalizedTicketInput,
  outboundSync: OutboundSyncResult,
  now: Date = new Date(),
): SupportTicket {
  const bytes = new Uint8Array(5);
  globalThis.crypto.getRandomValues(bytes);
  const randomSuffix = Array.from(bytes.slice(0, 3), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const numPart = 4100 + (((bytes[3] << 8) | bytes[4]) % 5800);
  const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
  const createdAt = now.toISOString();
  const slaDueAt = new Date(
    now.getTime() + slaHoursForPriority(input.priority) * 3_600_000,
  ).toISOString();

  return {
    id: `tkt_${dateStamp}_${randomSuffix}`,
    ticketNumber: `PLB-${numPart}`,
    subject: input.subject,
    category: input.category,
    priority: input.priority,
    status: "open",
    assignedQueue: defaultQueueForCategory(input.category),
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    workspaceSlug: input.workspaceSlug,
    summary: input.summary,
    details: input.details,
    triggerReason: input.triggerReason,
    confidenceAtEscalation: input.confidenceAtEscalation,
    transcript: input.transcript,
    createdAt,
    slaDueAt,
    updatedAt: createdAt,
    resolvedAt: null,
    internalNotes: "",
    outboundSync,
    isSample: false,
    events: [
      {
        id: `evt_${randomSuffix}_1`,
        timestamp: createdAt,
        actor: "widget_api",
        message: `Ticket created via ${input.triggerReason} escalation and routed to ${defaultQueueForCategory(input.category)}.`,
      },
    ],
  };
}

export function stripWebhookSecretFromPayload<T extends { webhookSecret?: string }>(
  payload: T,
): { webhookSecret: string | undefined; body: Omit<T, "webhookSecret"> } {
  const { webhookSecret, ...body } = payload;
  const trimmed = typeof webhookSecret === "string" ? webhookSecret.trim() : "";
  return {
    webhookSecret: trimmed || undefined,
    body,
  };
}

export function computeTicketSlaState(
  ticket: SupportTicket,
  now: Date = new Date(),
): {
  status: "overdue" | "due_soon" | "on_track" | "resolved_on_time" | "resolved_late";
  label: string;
} {
  const dueMs = Date.parse(ticket.slaDueAt);

  if (ticket.status === "resolved") {
    const resolvedMs = ticket.resolvedAt ? Date.parse(ticket.resolvedAt) : Date.parse(ticket.updatedAt);
    if (!Number.isNaN(resolvedMs) && !Number.isNaN(dueMs) && resolvedMs <= dueMs) {
      return { status: "resolved_on_time", label: "Resolved on time" };
    }
    return { status: "resolved_late", label: "Resolved after SLA" };
  }

  const diffMin = Math.round((dueMs - now.getTime()) / 60_000);
  if (diffMin < 0) {
    const pastMin = Math.abs(diffMin);
    const formatted =
      pastMin >= 60 ? `${Math.floor(pastMin / 60)}h ${pastMin % 60}m` : `${pastMin}m`;
    return { status: "overdue", label: `Past SLA by ${formatted}` };
  }
  if (diffMin <= 60) {
    return { status: "due_soon", label: `Due in ${Math.max(1, diffMin)}m` };
  }
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return {
    status: "on_track",
    label: mins > 0 ? `Due in ${hours}h ${mins}m` : `Due in ${hours}h`,
  };
}
