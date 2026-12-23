"use client";

const CREDENTIALS = [
  {
    type: "httpHeaderAuth",
    node: "Ticket Escalation Webhook",
    purpose: "Validates X-Webhook-Secret matching N8N_WEBHOOK_SECRET",
  },
  {
    type: "googleSheetsOAuth2Api",
    node: "Append Ticket to Google Sheets",
    purpose: "Appends normalized ticket rows to SupportTickets tab",
  },
  {
    type: "gmailOAuth2",
    node: "Send Ticket Receipt Email",
    purpose: "Emails requester with ticket ID and SLA target timestamp",
  },
  {
    type: "slackApi",
    node: "Alert On-Call / Alert Ops on Failure",
    purpose: "Posts P1/Billing escalations (#support-escalations) & errors (#ops-alerts)",
  },
];

const WORKFLOW_STAGES = [
  {
    step: "1",
    title: "Ticket Escalation Webhook",
    detail: "POST /support-ticket-escalation · Header Auth (zero hardcoded secret)",
    tone: "accent",
  },
  {
    step: "2",
    title: "Validate Ticket Payload (Set IIFE) -> Is Ticket Valid?",
    detail: "Checks 8 required fields synchronously. Invalid payloads return HTTP 400 with field details.",
    tone: "neutral",
  },
  {
    step: "3",
    title: "Respond 202 Accepted (Fast-Ack)",
    detail: "Acknowledges POST /api/tickets immediately so the Next.js caller never times out.",
    tone: "high",
  },
  {
    step: "4",
    title: "Append Ticket to Google Sheets -> Send Ticket Receipt Email",
    detail: "Sequential logging + Gmail customer receipt with Luxon-formatted SLA deadline (retry 3x, 5s).",
    tone: "neutral",
  },
  {
    step: "5",
    title: "Is P1 Urgent or Billing? -> Alert Support On-Call in Slack",
    detail: "Routes P1 outages, lockouts, and billing disputes to #support-escalations (retry 3x, 5s).",
    tone: "med",
  },
  {
    step: "Error",
    title: "Unified Async Error Output (main[1]) -> Alert Ops in Slack",
    detail: "All 3 network nodes route continueErrorOutput failures to #ops-alerts with execution ID.",
    tone: "low",
  },
];

function badgeTone(tone: string) {
  if (tone === "accent") return { backgroundColor: "var(--info-bg)", color: "var(--info-fg)" };
  if (tone === "high") return { backgroundColor: "var(--high-bg)", color: "var(--high-fg)" };
  if (tone === "med") return { backgroundColor: "var(--med-bg)", color: "var(--med-fg)" };
  if (tone === "low") return { backgroundColor: "var(--low-bg)", color: "var(--low-fg)" };
  return { backgroundColor: "var(--neutral-bg)", color: "var(--neutral-fg)" };
}

export function N8nBlueprintSection() {
  return (
    <div
      id="n8n-blueprint"
      className="mt-12 border-t pt-12"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h3 className="text-xl font-semibold sm:text-2xl">
            Production n8n Auto-Ticketing Workflow Blueprint
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Importable 10-node workflow JSON with Header Auth, synchronous Set IIFE validation,
            fast-ack 202 response, retries, and unified Slack error alerting on{" "}
            <span className="font-mono-data">main[1]</span>.
          </p>
        </div>

        <a
          href="/api/n8n-export"
          download="support-ticket-workflow.json"
          className="btn-primary inline-flex min-h-[44px] items-center rounded-[4px] px-4 text-sm font-semibold"
        >
          Download support-ticket-workflow.json
        </a>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className="rounded-[6px] border p-5 lg:col-span-7"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <p className="mb-4 text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            Execution Topology (n8n Sequential Execution Model)
          </p>
          <ol className="space-y-3">
            {WORKFLOW_STAGES.map((stage) => (
              <li
                key={stage.title}
                className="flex items-start gap-3 rounded-[4px] border p-3"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <span
                  className="font-mono-data mt-0.5 shrink-0 rounded-[2px] px-2 py-0.5 text-xs font-semibold"
                  style={badgeTone(stage.tone)}
                >
                  {stage.step}
                </span>
                <div>
                  <p className="text-sm font-semibold">{stage.title}</p>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                    {stage.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div
          className="space-y-5 rounded-[6px] border p-5 lg:col-span-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div>
            <p className="mb-2 text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Required Native n8n Credentials (Zero Hardcoded Secrets)
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr
                    className="border-b"
                    style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
                  >
                    <th className="py-2 pr-2 font-semibold">Credential Type</th>
                    <th className="py-2 font-semibold">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                  {CREDENTIALS.map((cred) => (
                    <tr key={cred.type} style={{ borderColor: "var(--border-subtle)" }}>
                      <td className="font-mono-data py-2.5 pr-2 align-top font-semibold">
                        {cred.type}
                      </td>
                      <td className="py-2.5 align-top" style={{ color: "var(--text-secondary)" }}>
                        <strong style={{ color: "var(--text-primary)" }}>{cred.node}:</strong>{" "}
                        {cred.purpose}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
            <p className="mb-2 text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              4-Step Production Setup
            </p>
            <ol
              className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              <li>
                Import <span className="font-mono-data">support-ticket-workflow.json</span> in n8n
                and bind the 4 native credentials above.
              </li>
              <li>
                Replace <span className="font-mono-data">REPLACE_WITH_GOOGLE_SHEET_ID</span> with
                your spreadsheet ID containing a <span className="font-mono-data">SupportTickets</span> tab.
              </li>
              <li>
                Activate the workflow and set <span className="font-mono-data">N8N_WEBHOOK_URL</span>{" "}
                plus <span className="font-mono-data">N8N_WEBHOOK_SECRET</span> in server environment
                variables.
              </li>
              <li>
                Assign an instance-level Error Workflow in n8n Workflow Settings as a secondary
                safety net.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
