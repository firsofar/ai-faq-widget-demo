# Plumbline Support Desk: Grounded FAQ Widget & Auto-Ticketing (Live Interactive Demo)

> **Transparency Notice:** Plumbline Support Desk is a self-initiated portfolio case study and live interactive demo showcasing a B2B SaaS customer support assistant, Knowledge Base manager, automatic ticket escalation workbench, standalone embeddable widget (`/embed` + `/widget.js`), and an importable production n8n workflow. All sample articles and tickets use fictional data with RFC 2606 `.example` addresses.

## What This Demo Proves

1. **Grounded FAQ Chat Widget (3 Real Surfaces):**
   - Inline interactive **Support Widget Sandbox** on `/` paired with a live **Grounding & Escalation Inspector** showing top 3 retrieved articles, match scores against the live threshold, and escalation rules.
   - Live **Floating Bottom-Right/Left Widget** synced 1:1 with the session state and closable with `Escape`.
   - Genuine standalone **`/embed`** route plus a vanilla JS **`/widget.js`** loader script that any third-party website can include with a single `<script>` or `<iframe>` tag.
2. **Transparent Retrieval & Deterministic 3-Path Auto-Ticketing:**
   - Runs immediately out of the box with zero API keys using server-side weighted token and SaaS synonym retrieval (`POST /api/chat`), and upgrades cleanly to strictly grounded **Gemini** (`gemini-2.5-flash`) or **OpenAI** (`gpt-4o-mini`) synthesis with automatic deterministic fallback when configured via `.env`.
   - Triggers inline ticket creation (`POST /api/tickets`) whenever confidence falls below the live threshold (default `0.42`), a high-risk intent is detected (billing dispute/duplicate charge, active outage/5xx bug, security/2FA lockout, or explicit human request), or the visitor clicks **Still need a human**.
3. **Live Knowledge Base & Auto-Ticketing Triage Queue:**
   - Search, edit, add, or toggle any of the 10 Plumbline B2B SaaS articles between `Published` and `Draft` to watch widget retrieval and escalation react immediately.
   - Manage escalated tickets with SLA countdowns (`P1: 1h`, `P2: 4h`, `P3: 24h`), captured chat transcripts, status transitions, internal notes, audit trail, and RFC 4180 formula-safe CSV export.
4. **Production n8n Ticket Workflow (`n8n/support-ticket-workflow.json`):**
   - Downloadable directly from `GET /api/n8n-export`. Uses Header Auth (`httpHeaderAuth`), synchronous Set IIFE schema validation (`400`), fast-ack `202 Accepted`, Google Sheets logging (`googleSheetsOAuth2Api`), Gmail customer receipt (`gmailOAuth2`), conditional P1 Urgent / Billing Slack on-call alert (`slackApi`), `retryOnFail` (3x, 5s), and unified error alerting on `main[1]` (`#ops-alerts`).

## Quick Local Run (Zero `.env` Required)

```bash
npm install
npm run dev
```

Open `http://localhost:3000` (main workbench) or `http://localhost:3000/embed` (standalone widget).

## Verification Commands

```bash
npm test
npm run lint
npm run build
```

## Optional Production Environment Variables

Copy `.env.example` to `.env.local` (never commit `.env.local`):

| Variable | Purpose |
| :--- | :--- |
| `GEMINI_API_KEY` | Enables Gemini `gemini-2.5-flash` grounded answer synthesis over retrieved KB excerpts (takes priority if both LLM keys are set). |
| `OPENAI_API_KEY` | Enables OpenAI `gpt-4o-mini` grounded answer synthesis if `GEMINI_API_KEY` is unset. |
| `SUPPORT_WEBHOOK_SECRET` | Enforces `X-Webhook-Secret` header authentication (`401`) on `POST /api/tickets` via constant-time comparison. |
| `N8N_WEBHOOK_URL` | Forwards canonical `support.ticket.created` events to your active n8n webhook (soft-fails to `201` with `outboundSync.status: "failed"` if unreachable). |
| `N8N_WEBHOOK_SECRET` | Sent in `X-Webhook-Secret` when forwarding tickets to `N8N_WEBHOOK_URL`. |
| `ENABLE_DEMO_TOOLS` | Optional `"true"` or `"false"`. Defaults to `"true"` in Simulation Mode and `"false"` when live integrations are configured. |

## Embedding on Another Website

```html
<script
  src="https://your-deployment.vercel.app/widget.js"
  data-position="right"
  data-theme="light"
  data-threshold="0.42"
  data-greeting="Ask about billing, SSO, or webhooks."
  defer
></script>
```
