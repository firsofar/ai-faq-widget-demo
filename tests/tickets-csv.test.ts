import { describe, expect, it } from "vitest";
import { exportTicketsToCsv } from "@/lib/csv";
import { parseEmbedParams } from "@/lib/embed-params";
import {
  computeTicketSlaState,
  createSupportTicket,
  validateTicketInput,
} from "@/lib/tickets";

describe("Ticket input validation and creation", () => {
  it("rejects missing or invalid ticket fields with field-level errors", () => {
    const result = validateTicketInput({
      customerName: "A",
      customerEmail: "not-an-email",
      subject: "Hi",
      category: "invalid_cat",
      priority: "p9",
      summary: "x",
      details: "",
      triggerReason: "low_confidence",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.customerName).toBeDefined();
      expect(result.fieldErrors.customerEmail).toBeDefined();
      expect(result.fieldErrors.subject).toBeDefined();
      expect(result.fieldErrors.category).toBeDefined();
      expect(result.fieldErrors.priority).toBeDefined();
      expect(result.fieldErrors.details).toBeDefined();
    }
  });

  it("creates canonical tickets with accurate priority SLA deadlines and queue routing", () => {
    const valid = validateTicketInput({
      customerName: "Devon Patel",
      customerEmail: "finance@northshore-design.example",
      workspaceSlug: "  ",
      subject: "Duplicate annual invoice charge",
      category: "billing",
      priority: "p2_high",
      summary: "Card charged twice on renewal",
      details: "Two identical $2,040 charges appeared on card ending 4821.",
      triggerReason: "billing_dispute",
      confidenceAtEscalation: 0.81,
      transcript: Array.from({ length: 25 }, (_, i) => ({
        role: i % 2 === 0 ? "user" : "assistant",
        content: `Turn ${i + 1}`,
        timestamp: "2026-12-23T10:00:00.000Z",
      })),
    });

    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.workspaceSlug).toBe("unassigned-workspace");
      expect(valid.data.transcript).toHaveLength(20);

      const now = new Date("2026-12-23T12:00:00.000Z");
      const ticket = createSupportTicket(
        valid.data,
        { status: "simulated", target: "local_simulation", latencyMs: 14 },
        now,
      );

      expect(ticket.ticketNumber).toMatch(/^PLB-\d{4}$/);
      expect(ticket.assignedQueue).toBe("Billing Ops");
      expect(Date.parse(ticket.slaDueAt) - now.getTime()).toBe(14_400_000);

      expect(computeTicketSlaState(ticket, new Date("2026-12-23T12:30:00.000Z")).status).toBe(
        "on_track",
      );
      expect(computeTicketSlaState(ticket, new Date("2026-12-23T15:30:00.000Z")).status).toBe(
        "due_soon",
      );
      expect(computeTicketSlaState(ticket, new Date("2026-12-23T17:00:00.000Z")).status).toBe(
        "overdue",
      );
      const resolvedOnTime = {
        ...ticket,
        status: "resolved" as const,
        resolvedAt: "2026-12-23T15:00:00.000Z",
      };
      expect(computeTicketSlaState(resolvedOnTime, now).status).toBe("resolved_on_time");
    }
  });
});

describe("Formula-safe RFC 4180 CSV export and embed param sanitization (Review Focus #5)", () => {
  it("neutralizes spreadsheet formula triggers and quotes commas and double quotes", () => {
    const valid = validateTicketInput({
      customerName: '=CMD("calc")',
      customerEmail: "ops@example.example",
      workspaceSlug: "@evil-macro",
      subject: '+SUM(A1:A5), "urgent"',
      category: "technical_bug",
      priority: "p1_urgent",
      summary: "-1+1 summary",
      details: "Line 1\nLine 2",
      triggerReason: "outage_or_bug",
    });
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const ticket = createSupportTicket(
      valid.data,
      { status: "simulated", target: "local_simulation", latencyMs: 10 },
      new Date("2026-12-23T12:00:00.000Z"),
    );
    ticket.internalNotes = "\t=HYPERLINK(\"https://bad.example\")";

    const csv = exportTicketsToCsv([ticket]);
    const lines = csv.split("\r\n");
    expect(lines[0]).toContain("ticket_number,status,priority,category");
    const row = lines[1];
    expect(row).toContain(`"'=CMD(""calc"")"`);
    expect(row).toContain("'@evil-macro");
    expect(row).toContain(`"'+SUM(A1:A5), ""urgent"""`);
    expect(row).toContain("'-1+1 summary");
    expect(row).toContain(`"'\t=HYPERLINK(""https://bad.example"")"`);
  });

  it("clamps threshold, allowlists theme/position, and sanitizes greeting length in /embed params", () => {
    const parsedHigh = parseEmbedParams({
      threshold: "999",
      theme: "neon-purple",
      position: "top-center",
      greeting: "A".repeat(250),
    });
    expect(parsedHigh.threshold).toBe(0.7);
    expect(parsedHigh.theme).toBe("light");
    expect(parsedHigh.position).toBe("right");
    expect(parsedHigh.greeting.length).toBeLessThanOrEqual(160);

    const parsedLow = parseEmbedParams({
      threshold: "0.01",
      theme: "dark",
      position: "left",
      greeting: "Need help with billing?",
    });
    expect(parsedLow.threshold).toBe(0.25);
    expect(parsedLow.theme).toBe("dark");
    expect(parsedLow.position).toBe("left");
    expect(parsedLow.greeting).toBe("Need help with billing?");
  });
});
