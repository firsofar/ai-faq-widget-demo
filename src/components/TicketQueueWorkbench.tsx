"use client";

import { useEffect, useMemo, useState } from "react";
import { exportTicketsToCsv } from "@/lib/csv";
import {
  ASSIGNED_QUEUES,
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  TRIGGER_REASON_LABELS,
} from "@/lib/seed";
import { computeTicketSlaState } from "@/lib/tickets";
import type {
  AssignedQueue,
  SupportTicket,
  TicketPriority,
  TicketStatus,
} from "@/lib/types";

interface TicketQueueWorkbenchProps {
  tickets: SupportTicket[];
  selectedTicketId: string | null;
  demoToolsEnabled: boolean;
  onSelectTicket: (ticketId: string) => void;
  onUpdateTicketStatus: (ticketId: string, nextStatus: TicketStatus) => void;
  onSaveTicketTriage: (
    ticketId: string,
    updates: { assignedQueue: AssignedQueue; internalNotes: string },
  ) => void;
  onReloadSampleTickets: () => void;
  onJumpToSandbox: () => void;
}

function priorityBadgeStyle(priority: TicketPriority) {
  if (priority === "p1_urgent") {
    return { backgroundColor: "var(--low-bg)", color: "var(--low-fg)" };
  }
  if (priority === "p2_high") {
    return { backgroundColor: "var(--med-bg)", color: "var(--med-fg)" };
  }
  return { backgroundColor: "var(--info-bg)", color: "var(--info-fg)" };
}

function statusBadgeStyle(status: TicketStatus) {
  if (status === "resolved") {
    return { backgroundColor: "var(--high-bg)", color: "var(--high-fg)" };
  }
  if (status === "in_progress") {
    return { backgroundColor: "var(--info-bg)", color: "var(--info-fg)" };
  }
  return { backgroundColor: "var(--med-bg)", color: "var(--med-fg)" };
}

export function TicketQueueWorkbench({
  tickets,
  selectedTicketId,
  demoToolsEnabled,
  onSelectTicket,
  onUpdateTicketStatus,
  onSaveTicketTriage,
  onReloadSampleTickets,
  onJumpToSandbox,
}: TicketQueueWorkbenchProps) {
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "all">("all");
  const [search, setSearch] = useState("");
  const [assignedQueue, setAssignedQueue] = useState<AssignedQueue>("Technical Support");
  const [internalNotes, setInternalNotes] = useState("");
  const [triageNotice, setTriageNotice] = useState<string | null>(null);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (statusFilter !== "all" && ticket.status !== statusFilter) return false;
      if (priorityFilter !== "all" && ticket.priority !== priorityFilter) return false;
      if (!q) return true;
      const hay = `${ticket.ticketNumber} ${ticket.customerName} ${ticket.customerEmail} ${ticket.workspaceSlug} ${ticket.subject} ${ticket.summary}`.toLowerCase();
      return hay.includes(q);
    });
  }, [tickets, statusFilter, priorityFilter, search]);

  const selectedTicket =
    tickets.find((t) => t.id === selectedTicketId) ?? filteredTickets[0] ?? tickets[0] ?? null;

  useEffect(() => {
    if (selectedTicket) {
      setAssignedQueue(selectedTicket.assignedQueue);
      setInternalNotes(selectedTicket.internalNotes);
    }
  }, [selectedTicket?.id, selectedTicket?.assignedQueue, selectedTicket?.internalNotes]);

  useEffect(() => {
    setTriageNotice(null);
  }, [selectedTicket?.id]);

  function handleExportCsv() {
    const target = filteredTickets.length > 0 ? filteredTickets : tickets;
    if (target.length === 0) return;
    const csv = exportTicketsToCsv(target);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `plumbline-support-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section
      id="ticket-queue"
      aria-labelledby="ticket-queue-heading"
      className="scroll-mt-20 border-t py-12 sm:py-16"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="ticket-queue-heading" className="text-2xl font-semibold sm:text-3xl">
            Auto-Ticketing Triage Queue
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Every escalated conversation lands here with its priority SLA, trigger reason, full
            captured chat transcript, and outbound n8n sync status.
          </p>
        </div>

        <button
          type="button"
          disabled={filteredTickets.length === 0}
          onClick={handleExportCsv}
          className="btn-secondary min-h-[44px] rounded-[4px] px-4 text-xs font-semibold"
        >
          Export Formula-Safe CSV ({filteredTickets.length})
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tickets by status">
          {(["all", "open", "in_progress", "resolved"] as const).map((status) => {
            const count =
              status === "all"
                ? tickets.length
                : tickets.filter((t) => t.status === status).length;
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(status)}
                className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                style={
                  active
                    ? {
                        backgroundColor: "var(--accent)",
                        color: "var(--accent-ink)",
                        borderColor: "var(--accent)",
                      }
                    : {
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-primary)",
                        borderColor: "var(--border-control)",
                      }
                }
              >
                {status === "all" ? "All Tickets" : TICKET_STATUS_LABELS[status]}{" "}
                <span className="font-mono-data">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div>
            <label htmlFor="ticket-priority-filter" className="sr-only">
              Filter tickets by priority
            </label>
            <select
              id="ticket-priority-filter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TicketPriority | "all")}
              className="min-h-[44px] w-full px-3 text-sm sm:w-44"
            >
              <option value="all">All Priorities</option>
              <option value="p1_urgent">P1 Urgent (1h SLA)</option>
              <option value="p2_high">P2 High (4h SLA)</option>
              <option value="p3_normal">P3 Normal (24h SLA)</option>
            </select>
          </div>
          <div>
            <label htmlFor="ticket-search-input" className="sr-only">
              Search support tickets
            </label>
            <input
              id="ticket-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, workspace, email..."
              className="min-h-[44px] w-full px-3 text-sm sm:w-60"
            />
          </div>
        </div>
      </div>

      {tickets.length === 0 ? (
        <div
          className="mt-6 rounded-[6px] border p-6 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <p className="text-base font-semibold">No support tickets in this browser session yet.</p>
          <p className="mt-1" style={{ color: "var(--text-secondary)" }}>
            Trigger an auto-escalation from the support widget above, or reload the 6 time-anchored
            sample tickets to test triage workflows.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onJumpToSandbox}
              className="min-h-[44px] rounded-[4px] px-4 text-xs font-semibold"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              Ask Widget & Escalate
            </button>
            {demoToolsEnabled && (
              <button
                type="button"
                onClick={onReloadSampleTickets}
                className="min-h-[44px] rounded-[4px] border px-4 text-xs font-semibold"
                style={{
                  borderColor: "var(--border-control)",
                  backgroundColor: "var(--bg-page)",
                  color: "var(--text-primary)",
                }}
              >
                Reload 6 Sample Tickets
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {filteredTickets.length === 0 ? (
              <div
                className="rounded-[6px] border p-6 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <p className="font-semibold">No tickets match the active status or search filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setPriorityFilter("all");
                    setSearch("");
                  }}
                  className="mt-3 min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                  style={{
                    borderColor: "var(--border-control)",
                    backgroundColor: "var(--bg-page)",
                    color: "var(--text-primary)",
                  }}
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <>
                <div
                  className="hidden overflow-x-auto rounded-[6px] border md:block"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr
                        className="border-b text-xs font-semibold"
                        style={{
                          backgroundColor: "var(--bg-muted)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <th className="px-3.5 py-3">Priority & SLA</th>
                        <th className="px-3.5 py-3">Ticket & Requester</th>
                        <th className="px-3.5 py-3">Category & Trigger</th>
                        <th className="px-3.5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                      {filteredTickets.map((ticket) => {
                        const selected = selectedTicket?.id === ticket.id;
                        const sla = computeTicketSlaState(ticket);
                        return (
                          <tr
                            key={ticket.id}
                            className={selected ? "plumbline-active" : ""}
                            style={{
                              backgroundColor: selected ? "var(--bg-page)" : "var(--bg-surface)",
                              borderColor: "var(--border-subtle)",
                            }}
                          >
                            <td className="px-3.5 py-3 align-top">
                              <span
                                className="font-mono-data inline-block rounded-[2px] px-2 py-0.5 text-[11px] font-semibold"
                                style={priorityBadgeStyle(ticket.priority)}
                              >
                                {TICKET_PRIORITY_LABELS[ticket.priority]}
                              </span>
                              <p
                                className="font-mono-data mt-1 text-[11px]"
                                style={{
                                  color:
                                    sla.status === "overdue"
                                      ? "var(--low-fg)"
                                      : "var(--text-secondary)",
                                }}
                              >
                                {sla.label}
                              </p>
                            </td>
                            <td className="px-3.5 py-3 align-top">
                              <button
                                type="button"
                                onClick={() => onSelectTicket(ticket.id)}
                                className="min-h-[44px] w-full text-left"
                              >
                                <p className="font-mono-data text-xs font-semibold" style={{ color: "var(--accent)" }}>
                                  {ticket.ticketNumber}
                                </p>
                                <p className="font-semibold leading-snug">{ticket.subject}</p>
                                <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                                  {ticket.customerName} · {ticket.workspaceSlug}
                                </p>
                              </button>
                            </td>
                            <td className="px-3.5 py-3 align-top text-xs">
                              <p className="font-semibold">
                                {TICKET_CATEGORY_LABELS[ticket.category]}
                              </p>
                              <p className="mt-0.5" style={{ color: "var(--text-secondary)" }}>
                                {TRIGGER_REASON_LABELS[ticket.triggerReason]}
                              </p>
                            </td>
                            <td className="px-3.5 py-3 align-top">
                              <span
                                className="inline-block rounded-[2px] px-2 py-0.5 text-xs font-semibold"
                                style={statusBadgeStyle(ticket.status)}
                              >
                                {TICKET_STATUS_LABELS[ticket.status]}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className="space-y-3 md:hidden">
                  {filteredTickets.map((ticket) => {
                    const selected = selectedTicket?.id === ticket.id;
                    const sla = computeTicketSlaState(ticket);
                    return (
                      <li
                        key={ticket.id}
                        className={`rounded-[6px] border p-4 ${selected ? "plumbline-active" : ""}`}
                        style={{
                          backgroundColor: selected ? "var(--bg-page)" : "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket.id)}
                          className="min-h-[44px] w-full text-left"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className="font-mono-data rounded-[2px] px-2 py-0.5 text-[11px] font-semibold"
                              style={priorityBadgeStyle(ticket.priority)}
                            >
                              {TICKET_PRIORITY_LABELS[ticket.priority]}
                            </span>
                            <span
                              className="rounded-[2px] px-2 py-0.5 text-xs font-semibold"
                              style={statusBadgeStyle(ticket.status)}
                            >
                              {TICKET_STATUS_LABELS[ticket.status]}
                            </span>
                          </div>
                          <p className="font-mono-data mt-2 text-xs font-semibold" style={{ color: "var(--accent)" }}>
                            {ticket.ticketNumber} · {sla.label}
                          </p>
                          <p className="mt-1 text-sm font-semibold">{ticket.subject}</p>
                          <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                            {ticket.customerName} ({ticket.workspaceSlug}) ·{" "}
                            {TRIGGER_REASON_LABELS[ticket.triggerReason]}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          {selectedTicket && (
            <aside
              aria-label="Selected support ticket inspector"
              className="rounded-[6px] border p-5 lg:col-span-5"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p
                    className="font-mono-data text-xs font-semibold"
                    style={{ color: "var(--accent)" }}
                  >
                    {selectedTicket.ticketNumber} ·{" "}
                    {computeTicketSlaState(selectedTicket).label}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold leading-snug">
                    {selectedTicket.subject}
                  </h3>
                </div>
                <span
                  className="rounded-[2px] px-2.5 py-1 text-xs font-semibold"
                  style={statusBadgeStyle(selectedTicket.status)}
                >
                  {TICKET_STATUS_LABELS[selectedTicket.status]}
                </span>
              </div>

              <div
                className="mt-4 grid grid-cols-1 gap-2 rounded-[4px] border p-3 text-xs sm:grid-cols-2"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div>
                  <p style={{ color: "var(--text-secondary)" }}>Requester</p>
                  <p className="font-semibold">{selectedTicket.customerName}</p>
                  <p className="font-mono-data break-all" style={{ color: "var(--text-secondary)" }}>
                    {selectedTicket.customerEmail}
                  </p>
                </div>
                <div>
                  <p style={{ color: "var(--text-secondary)" }}>Workspace & Trigger</p>
                  <p className="font-mono-data font-semibold">{selectedTicket.workspaceSlug}</p>
                  <p style={{ color: "var(--text-secondary)" }}>
                    {TRIGGER_REASON_LABELS[selectedTicket.triggerReason]}
                    {selectedTicket.confidenceAtEscalation !== null
                      ? ` (${selectedTicket.confidenceAtEscalation.toFixed(2)})`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {selectedTicket.status === "open" && (
                  <button
                    type="button"
                    onClick={() => onUpdateTicketStatus(selectedTicket.id, "in_progress")}
                    className="btn-primary min-h-[44px] rounded-[4px] px-4 text-xs font-semibold"
                  >
                    Start Triage
                  </button>
                )}
                {selectedTicket.status !== "resolved" ? (
                  <button
                    type="button"
                    onClick={() => onUpdateTicketStatus(selectedTicket.id, "resolved")}
                    className="min-h-[44px] rounded-[4px] border px-4 text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--high-bg)",
                      color: "var(--high-fg)",
                      borderColor: "var(--high-fg)",
                    }}
                  >
                    Mark Resolved
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUpdateTicketStatus(selectedTicket.id, "open")}
                    className="min-h-[44px] rounded-[4px] border px-4 text-xs font-semibold"
                    style={{
                      borderColor: "var(--border-control)",
                      backgroundColor: "var(--bg-page)",
                      color: "var(--text-primary)",
                    }}
                  >
                    Reopen Ticket
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Escalation Summary & Details
                </p>
                <p className="font-medium">{selectedTicket.summary}</p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {selectedTicket.details}
                </p>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">Outbound Automation Sync</span>
                  <span
                    className="font-mono-data rounded-[2px] px-2 py-0.5 font-semibold"
                    style={
                      selectedTicket.outboundSync.status === "failed"
                        ? { backgroundColor: "var(--low-bg)", color: "var(--low-fg)" }
                        : { backgroundColor: "var(--neutral-bg)", color: "var(--neutral-fg)" }
                    }
                  >
                    {selectedTicket.outboundSync.status === "forwarded"
                      ? `Forwarded to n8n (${selectedTicket.outboundSync.latencyMs}ms)`
                      : selectedTicket.outboundSync.status === "failed"
                        ? `n8n Sync Failed`
                        : `Local Simulation (${selectedTicket.outboundSync.latencyMs}ms)`}
                  </span>
                </div>
                {selectedTicket.outboundSync.errorMessage && (
                  <p className="mt-1 text-xs" style={{ color: "var(--low-fg)" }}>
                    {selectedTicket.outboundSync.errorMessage}
                  </p>
                )}
              </div>

              {selectedTicket.transcript.length > 0 && (
                <div className="mt-4">
                  <p className="mb-1.5 text-xs font-semibold">
                    Captured Chat Transcript ({selectedTicket.transcript.length})
                  </p>
                  <div
                    className="max-h-40 space-y-2 overflow-y-auto rounded-[4px] border p-3 text-xs"
                    style={{
                      backgroundColor: "var(--bg-page)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {selectedTicket.transcript.map((turn, idx) => (
                      <div key={`${selectedTicket.id}-turn-${idx}`}>
                        <span className="font-semibold">
                          {turn.role === "user" ? "Customer" : "Assistant"}:
                        </span>{" "}
                        <span style={{ color: "var(--text-secondary)" }}>{turn.content}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSaveTicketTriage(selectedTicket.id, { assignedQueue, internalNotes });
                  setTriageNotice("Triage assignment and internal note saved to this session.");
                }}
                className="mt-4 space-y-3 border-t pt-4"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <div>
                  <label htmlFor="triage-queue-select" className="mb-1 block text-xs font-semibold">
                    Assigned Queue
                  </label>
                  <select
                    id="triage-queue-select"
                    value={assignedQueue}
                    onChange={(e) => setAssignedQueue(e.target.value as AssignedQueue)}
                    className="min-h-[44px] w-full px-3 text-sm"
                  >
                    {ASSIGNED_QUEUES.map((queue) => (
                      <option key={queue} value={queue}>
                        {queue}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="triage-notes-input" className="mb-1 block text-xs font-semibold">
                    Internal Resolution Note
                  </label>
                  <textarea
                    id="triage-notes-input"
                    rows={2}
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    placeholder="Record Stripe reversal ID, verification note, or engineering handoff"
                    className="w-full p-3 text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="btn-secondary min-h-[44px] rounded-[4px] px-4 text-xs font-semibold"
                  >
                    Save Triage Update
                  </button>
                  {triageNotice && (
                    <span
                      role="status"
                      className="text-xs font-medium"
                      style={{ color: "var(--high-fg)" }}
                    >
                      {triageNotice}
                    </span>
                  )}
                </div>
              </form>

              <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
                <p className="mb-2 text-xs font-semibold">Audit Trail</p>
                <ol className="space-y-1.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                  {selectedTicket.events.map((evt) => (
                    <li key={evt.id}>
                      <span className="font-mono-data font-medium">
                        {evt.timestamp.slice(11, 19)} UTC
                      </span>{" "}
                      · {evt.message}
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          )}
        </div>
      )}
    </section>
  );
}
