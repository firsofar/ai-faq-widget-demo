import type { SupportTicket } from "./types";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n\t]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const TICKET_CSV_HEADERS = [
  "ticket_number",
  "status",
  "priority",
  "category",
  "trigger_reason",
  "assigned_queue",
  "customer_name",
  "customer_email",
  "workspace_slug",
  "subject",
  "summary",
  "confidence_at_escalation",
  "outbound_sync_status",
  "created_at",
  "sla_due_at",
  "resolved_at",
  "internal_notes",
] as const;

export function exportTicketsToCsv(tickets: SupportTicket[]): string {
  const rows: string[] = [TICKET_CSV_HEADERS.join(",")];
  for (const ticket of tickets) {
    const cells = [
      ticket.ticketNumber,
      ticket.status,
      ticket.priority,
      ticket.category,
      ticket.triggerReason,
      ticket.assignedQueue,
      ticket.customerName,
      ticket.customerEmail,
      ticket.workspaceSlug,
      ticket.subject,
      ticket.summary,
      ticket.confidenceAtEscalation === null ? "" : ticket.confidenceAtEscalation.toFixed(2),
      ticket.outboundSync.status,
      ticket.createdAt,
      ticket.slaDueAt,
      ticket.resolvedAt ?? "",
      ticket.internalNotes,
    ];
    rows.push(cells.map(escapeCsvCell).join(","));
  }
  return rows.join("\r\n");
}
