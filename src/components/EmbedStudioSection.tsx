"use client";

import { useEffect, useState } from "react";
import { escapeHtmlAttr } from "@/lib/embed-params";
import type { ApiLogEntry, WidgetConfig } from "@/lib/types";

interface EmbedStudioSectionProps {
  config: WidgetConfig;
  activeTheme: "light" | "dark";
  apiLogs: ApiLogEntry[];
  onChangeConfig: (next: WidgetConfig) => void;
  onJumpToTicketNumber: (ticketNumber: string) => void;
}

export function EmbedStudioSection({
  config,
  activeTheme,
  apiLogs,
  onChangeConfig,
  onJumpToTicketNumber,
}: EmbedStudioSectionProps) {
  const [origin, setOrigin] = useState("https://your-deployment.vercel.app");
  const [snippetTab, setSnippetTab] = useState<"script" | "iframe">("script");
  const [previewTab, setPreviewTab] = useState<"preview" | "logs">("preview");
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const resolvedTheme: "light" | "dark" =
    config.embedTheme === "match" ? activeTheme : config.embedTheme;

  const query = new URLSearchParams({
    embed: "1",
    theme: resolvedTheme,
    position: config.position,
    threshold: config.threshold.toFixed(2),
    greeting: config.greeting,
  }).toString();

  const embedPath = `/embed?${query}`;
  const standaloneUrl = `/embed?theme=${resolvedTheme}&position=${config.position}&threshold=${config.threshold.toFixed(2)}&greeting=${encodeURIComponent(config.greeting)}`;

  const escapedGreetingAttr = escapeHtmlAttr(config.greeting);
  const scriptSnippet = `<script\n  src="${origin}/widget.js"\n  data-position="${config.position}"\n  data-theme="${resolvedTheme}"\n  data-threshold="${config.threshold.toFixed(2)}"\n  data-greeting="${escapedGreetingAttr}"\n  defer\n></script>`;

  const iframeSnippet = `<iframe\n  src="${origin}${embedPath}"\n  title="Plumbline Support Widget"\n  width="400"\n  height="540"\n  style="border: 1px solid #cfd8e2; border-radius: 8px;"\n></iframe>`;

  const activeSnippet = snippetTab === "script" ? scriptSnippet : iframeSnippet;

  const curlSnippet = `# 1. Grounded FAQ Query\ncurl -X POST "${origin}/api/chat" \\\n  -H "Content-Type: application/json" \\\n  -d '{"message":"Which plans include Okta SAML SSO?","threshold":${config.threshold.toFixed(2)}}'\n\n# 2. Auto-Ticket Escalation\ncurl -X POST "${origin}/api/tickets" \\\n  -H "Content-Type: application/json" \\\n  -d '{"customerName":"Devon Patel","customerEmail":"finance@northshore-design.example","workspaceSlug":"northshore-design","subject":"Duplicate renewal charge","category":"billing","priority":"p2_high","summary":"Corporate card charged twice","details":"Two posted charges for annual renewal","triggerReason":"billing_dispute"}'`;

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(`${label} copied to clipboard.`);
      setTimeout(() => setCopiedNotice(null), 2500);
    } catch {
      setCopiedNotice("Clipboard access unavailable in this browser context.");
    }
  }

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h2 id="embed-studio-heading" className="text-2xl font-semibold sm:text-3xl">
          Embeddable Widget Studio & Live API Log
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          Adjust the widget greeting, screen corner, theme, or confidence threshold below. Every
          setting updates the live floating widget, the standalone <span className="font-mono-data">/embed</span>{" "}
          iframe preview, and the copyable <span className="font-mono-data">/widget.js</span> snippet immediately.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className="space-y-4 rounded-[6px] border p-5 lg:col-span-6"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div>
            <label htmlFor="embed-greeting-input" className="mb-1 block text-xs font-semibold">
              Widget Greeting Message
            </label>
            <input
              id="embed-greeting-input"
              type="text"
              maxLength={160}
              value={config.greeting}
              onChange={(e) => onChangeConfig({ ...config, greeting: e.target.value })}
              className="min-h-[44px] w-full px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="embed-position-select" className="mb-1 block text-xs font-semibold">
                Launcher Position
              </label>
              <select
                id="embed-position-select"
                value={config.position}
                onChange={(e) =>
                  onChangeConfig({ ...config, position: e.target.value as "right" | "left" })
                }
                className="min-h-[44px] w-full px-3 text-sm"
              >
                <option value="right">Bottom Right</option>
                <option value="left">Bottom Left</option>
              </select>
            </div>

            <div>
              <label htmlFor="embed-theme-select" className="mb-1 block text-xs font-semibold">
                Embed Widget Theme
              </label>
              <select
                id="embed-theme-select"
                value={config.embedTheme}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    embedTheme: e.target.value as "match" | "light" | "dark",
                  })
                }
                className="min-h-[44px] w-full px-3 text-sm"
              >
                <option value="match">Match Page Theme</option>
                <option value="light">Always Light</option>
                <option value="dark">Always Dark</option>
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="embed-threshold-range" className="font-semibold">
                Escalation Confidence Threshold
              </label>
              <span className="font-mono-data font-semibold" style={{ color: "var(--accent)" }}>
                {config.threshold.toFixed(2)}
              </span>
            </div>
            <input
              id="embed-threshold-range"
              type="range"
              min={0.25}
              max={0.7}
              step={0.01}
              value={config.threshold}
              onChange={(e) =>
                onChangeConfig({ ...config, threshold: Number(e.target.value) })
              }
              className="min-h-[44px] w-full accent-[var(--accent)]"
            />
            <div
              className="flex justify-between text-[11px]"
              style={{ color: "var(--text-secondary)" }}
            >
              <span>0.25 (Answer more)</span>
              <span>0.42 (Balanced default)</span>
              <span>0.70 (Escalate strictly)</span>
            </div>
          </div>

          <div className="border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div
              role="tablist"
              aria-label="Embed code format"
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                role="tab"
                id="tab-snippet-script"
                aria-selected={snippetTab === "script"}
                aria-controls="panel-snippet-code"
                onClick={() => setSnippetTab("script")}
                className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                style={
                  snippetTab === "script"
                    ? {
                        backgroundColor: "var(--accent)",
                        color: "var(--accent-ink)",
                        borderColor: "var(--accent)",
                      }
                    : {
                        backgroundColor: "var(--bg-page)",
                        color: "var(--text-primary)",
                        borderColor: "var(--border-control)",
                      }
                }
              >
                Script Loader (&lt;script&gt;)
              </button>
              <button
                type="button"
                role="tab"
                id="tab-snippet-iframe"
                aria-selected={snippetTab === "iframe"}
                aria-controls="panel-snippet-code"
                onClick={() => setSnippetTab("iframe")}
                className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                style={
                  snippetTab === "iframe"
                    ? {
                        backgroundColor: "var(--accent)",
                        color: "var(--accent-ink)",
                        borderColor: "var(--accent)",
                      }
                    : {
                        backgroundColor: "var(--bg-page)",
                        color: "var(--text-primary)",
                        borderColor: "var(--border-control)",
                      }
                }
              >
                Direct Iframe (&lt;iframe&gt;)
              </button>
            </div>

            <div
              id="panel-snippet-code"
              role="tabpanel"
              aria-labelledby={
                snippetTab === "script" ? "tab-snippet-script" : "tab-snippet-iframe"
              }
              className="mt-3"
            >
              <pre
                className="font-mono-data overflow-x-auto rounded-[4px] border p-3.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: "var(--bg-muted)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <code>{activeSnippet}</code>
              </pre>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    activeSnippet,
                    snippetTab === "script" ? "Script loader snippet" : "Iframe snippet",
                  )
                }
                className="btn-primary min-h-[44px] rounded-[4px] px-4 text-xs font-semibold"
              >
                Copy Embed Snippet
              </button>
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary inline-flex min-h-[44px] items-center rounded-[4px] px-3 text-xs font-semibold"
              >
                Open Standalone /embed Page
              </a>
              <a
                href="/widget.js"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary inline-flex min-h-[44px] items-center rounded-[4px] px-3 text-xs font-semibold"
              >
                Inspect /widget.js
              </a>
            </div>
            {copiedNotice && (
              <p
                role="status"
                aria-live="polite"
                className="mt-2 text-xs font-semibold"
                style={{ color: "var(--high-fg)" }}
              >
                {copiedNotice}
              </p>
            )}
          </div>
        </div>

        <div
          className="flex flex-col rounded-[6px] border p-5 lg:col-span-6"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            role="tablist"
            aria-label="Live embed preview or session API log"
            className="mb-3 flex flex-wrap gap-2"
          >
            <button
              type="button"
              role="tab"
              id="tab-live-iframe"
              aria-selected={previewTab === "preview"}
              aria-controls="panel-embed-right"
              onClick={() => setPreviewTab("preview")}
              className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
              style={
                previewTab === "preview"
                  ? {
                      backgroundColor: "var(--accent)",
                      color: "var(--accent-ink)",
                      borderColor: "var(--accent)",
                    }
                  : {
                      backgroundColor: "var(--bg-page)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-control)",
                    }
              }
            >
              Live /embed Iframe Preview
            </button>
            <button
              type="button"
              role="tab"
              id="tab-api-logs"
              aria-selected={previewTab === "logs"}
              aria-controls="panel-embed-right"
              onClick={() => setPreviewTab("logs")}
              className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
              style={
                previewTab === "logs"
                  ? {
                      backgroundColor: "var(--accent)",
                      color: "var(--accent-ink)",
                      borderColor: "var(--accent)",
                    }
                  : {
                      backgroundColor: "var(--bg-page)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-control)",
                    }
              }
            >
              Session API Log <span className="font-mono-data">({apiLogs.length})</span>
            </button>
          </div>

          <div
            id="panel-embed-right"
            role="tabpanel"
            aria-labelledby={previewTab === "preview" ? "tab-live-iframe" : "tab-api-logs"}
            className="flex-1"
          >
            {previewTab === "preview" ? (
              <div className="space-y-2">
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  Real iframe pointing to{" "}
                  <span className="font-mono-data break-all">/embed?embed=1&theme={resolvedTheme}&threshold={config.threshold.toFixed(2)}</span>. Tickets created inside this iframe sync live to the Ticket Queue above via <span className="font-mono-data">postMessage</span>.
                </p>
                <iframe
                  title="Live Plumbline Embed Preview"
                  src={embedPath}
                  width={520}
                  height={440}
                  className="h-[440px] w-full rounded-[4px] border"
                  style={{ borderColor: "var(--border-subtle)" }}
                />
              </div>
            ) : (
              <div className="space-y-4">
                {apiLogs.length === 0 ? (
                  <div
                    className="rounded-[4px] border p-4 text-sm"
                    style={{
                      backgroundColor: "var(--bg-page)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      No API requests sent in this browser session yet.
                    </p>
                    <p className="mt-1 text-xs">
                      Send a question or escalate a ticket to inspect real HTTP status codes,
                      retrieval latencies, and outbound n8n sync status here.
                    </p>
                  </div>
                ) : (
                  <ul
                    className="max-h-[300px] divide-y overflow-y-auto rounded-[4px] border text-xs"
                    style={{
                      backgroundColor: "var(--bg-page)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {apiLogs.map((log) => {
                      const ok = log.statusCode >= 200 && log.statusCode < 300;
                      return (
                        <li
                          key={log.id}
                          className="space-y-1 p-3"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="font-mono-data rounded-[2px] px-2 py-0.5 font-semibold"
                                style={
                                  ok
                                    ? {
                                        backgroundColor: "var(--high-bg)",
                                        color: "var(--high-fg)",
                                      }
                                    : {
                                        backgroundColor: "var(--low-bg)",
                                        color: "var(--low-fg)",
                                      }
                                }
                              >
                                HTTP {log.statusCode}
                              </span>
                              <span className="font-mono-data font-semibold">{log.endpoint}</span>
                            </div>
                            <span
                              className="font-mono-data"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {log.latencyMs} ms · {log.timestamp.slice(11, 19)} UTC
                            </span>
                          </div>
                          <p style={{ color: "var(--text-secondary)" }}>{log.summary}</p>
                          {log.ticketNumber && (
                            <button
                              type="button"
                              onClick={() => onJumpToTicketNumber(log.ticketNumber!)}
                              className="font-mono-data min-h-[44px] text-xs font-semibold hover:underline"
                              style={{ color: "var(--accent)" }}
                            >
                              Inspect {log.ticketNumber} in Ticket Queue
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}

                <details
                  className="rounded-[4px] border p-3 text-xs"
                  style={{
                    backgroundColor: "var(--bg-page)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <summary className="min-h-[44px] flex items-center font-semibold">
                    External curl API Reference (POST /api/chat & POST /api/tickets)
                  </summary>
                  <pre
                    className="font-mono-data mt-2 overflow-x-auto rounded-[4px] border p-3 text-[11px] leading-relaxed"
                    style={{
                      backgroundColor: "var(--bg-muted)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <code>{curlSnippet}</code>
                  </pre>
                  <button
                    type="button"
                    onClick={() => void copyText(curlSnippet, "curl reference")}
                    className="mt-2 min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                    style={{
                      borderColor: "var(--border-control)",
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                    }}
                  >
                    Copy curl Reference
                  </button>
                </details>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
