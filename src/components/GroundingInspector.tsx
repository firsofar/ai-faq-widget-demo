"use client";

import { KB_CATEGORY_LABELS } from "@/lib/seed";
import type { ChatResponsePayload } from "@/lib/types";

interface GroundingInspectorProps {
  latestResponse: ChatResponsePayload | null;
  threshold: number;
  demoToolsEnabled: boolean;
  simulateFailure: boolean;
  onToggleSimulateFailure: (next: boolean) => void;
  onSelectArticle: (articleId: string) => void;
}

export function GroundingInspector({
  latestResponse,
  threshold,
  demoToolsEnabled,
  simulateFailure,
  onToggleSimulateFailure,
  onSelectArticle,
}: GroundingInspectorProps) {
  const activeThreshold = latestResponse?.thresholdUsed ?? threshold;

  return (
    <aside
      aria-label="Retrieval grounding and escalation inspector"
      className="focal-elevation flex flex-col justify-between rounded-[6px] border p-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
              Grounding & Escalation Inspector
            </h3>
            <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
              Live retrieval scores and deterministic handoff rules for the latest turn.
            </p>
          </div>
          {latestResponse && (
            <span
              className="font-mono-data rounded-[2px] px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: latestResponse.shouldEscalate
                  ? "var(--low-bg)"
                  : "var(--high-bg)",
                color: latestResponse.shouldEscalate ? "var(--low-fg)" : "var(--high-fg)",
              }}
            >
              {latestResponse.shouldEscalate ? "ESCALATE TO TICKET" : "ANSWER GROUNDED"}
            </span>
          )}
        </div>

        {!latestResponse ? (
          <div
            className="mt-5 rounded-[6px] border p-4 text-sm leading-relaxed"
            style={{
              backgroundColor: "var(--bg-page)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
              Waiting for your first question
            </p>
            <p className="mt-1">
              Send a question on the left or click one of the test prompts above to inspect top
              candidate articles, confidence vs the{" "}
              <span className="font-mono-data font-semibold">{activeThreshold.toFixed(2)}</span>{" "}
              escalation cutoff, and server execution latency.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div
              className="grid grid-cols-3 gap-2 rounded-[4px] border p-3 text-xs"
              style={{
                backgroundColor: "var(--bg-page)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div>
                <p style={{ color: "var(--text-secondary)" }}>Engine</p>
                <p className="mt-0.5 font-semibold" style={{ color: "var(--text-primary)" }}>
                  {latestResponse.engine === "deterministic"
                    ? "Deterministic KB"
                    : latestResponse.engine === "gemini"
                      ? "Gemini Grounded"
                      : "OpenAI Grounded"}
                  {latestResponse.llmFallback ? " (Fallback)" : ""}
                </p>
              </div>
              <div>
                <p style={{ color: "var(--text-secondary)" }}>Top Score</p>
                <p
                  className="font-mono-data mt-0.5 font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {latestResponse.confidence.toFixed(2)} / 1.00
                </p>
              </div>
              <div>
                <p style={{ color: "var(--text-secondary)" }}>Latency</p>
                <p
                  className="font-mono-data mt-0.5 font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {latestResponse.latencyMs} ms
                </p>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                  Top Retrieved Candidates
                </span>
                <span className="font-mono-data" style={{ color: "var(--text-secondary)" }}>
                  Cutoff: {activeThreshold.toFixed(2)}
                </span>
              </div>

              {latestResponse.candidates.length === 0 ? (
                <p
                  className="rounded-[4px] border p-3 text-xs"
                  style={{
                    backgroundColor: "var(--low-bg)",
                    borderColor: "var(--low-fg)",
                    color: "var(--low-fg)",
                  }}
                >
                  Zero published articles available to score. Publish at least one article in the
                  Knowledge Base below.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {latestResponse.candidates.map((candidate) => {
                    const passes = candidate.score >= activeThreshold;
                    return (
                      <li
                        key={candidate.articleId}
                        className="rounded-[4px] border p-3"
                        style={{
                          backgroundColor: "var(--bg-page)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectArticle(candidate.articleId)}
                            className="min-h-[44px] text-left text-xs font-semibold hover:underline"
                            style={{ color: "var(--accent)" }}
                          >
                            {candidate.title}
                          </button>
                          <span
                            className="font-mono-data shrink-0 rounded-[2px] px-2 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor: passes ? "var(--high-bg)" : "var(--low-bg)",
                              color: passes ? "var(--high-fg)" : "var(--low-fg)",
                            }}
                          >
                            {candidate.score.toFixed(2)}
                          </span>
                        </div>

                        <div
                          className="relative mt-2 h-2.5 w-full overflow-hidden rounded-[2px]"
                          style={{ backgroundColor: "var(--bg-muted)" }}
                          aria-hidden="true"
                        >
                          <div
                            className="h-full transition-[width] duration-150"
                            style={{
                              width: `${Math.max(2, Math.round(candidate.score * 100))}%`,
                              backgroundColor: passes ? "var(--accent)" : "var(--low-fg)",
                            }}
                          />
                          <div
                            className="absolute top-0 bottom-0 w-[2px]"
                            style={{
                              left: `${Math.round(activeThreshold * 100)}%`,
                              backgroundColor: "var(--text-primary)",
                            }}
                          />
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span style={{ color: "var(--text-secondary)" }}>
                            {KB_CATEGORY_LABELS[candidate.category]}
                          </span>
                          <span className="font-mono-data" style={{ color: "var(--text-secondary)" }}>
                            {candidate.matchedTerms.length > 0
                              ? `Matched: ${candidate.matchedTerms.slice(0, 6).join(", ")}`
                              : "No keyword overlap"}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                Escalation Rule Evaluation
              </p>
              <ul className="space-y-2">
                {latestResponse.escalationChecks.map((check) => (
                  <li
                    key={check.label}
                    className="flex items-start justify-between gap-2 rounded-[4px] border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--bg-page)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div>
                      <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                        {check.label}
                      </p>
                      <p style={{ color: "var(--text-secondary)" }}>{check.detail}</p>
                    </div>
                    <span
                      className="font-mono-data shrink-0 rounded-[2px] px-2 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: check.passed ? "var(--high-bg)" : "var(--low-bg)",
                        color: check.passed ? "var(--high-fg)" : "var(--low-fg)",
                      }}
                    >
                      {check.passed ? "PASS" : "TRIGGER"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {demoToolsEnabled && (
        <div
          className="mt-5 border-t pt-4"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <label
            htmlFor="simulate-503-toggle"
            className="flex min-h-[44px] items-center gap-3 rounded-[4px] border px-3 py-2 text-xs"
            style={{
              borderColor: simulateFailure ? "var(--low-fg)" : "var(--border-control)",
              backgroundColor: simulateFailure ? "var(--low-bg)" : "var(--bg-page)",
              color: simulateFailure ? "var(--low-fg)" : "var(--text-primary)",
            }}
          >
            <input
              id="simulate-503-toggle"
              type="checkbox"
              checked={simulateFailure}
              onChange={(e) => onToggleSimulateFailure(e.target.checked)}
              className="h-4 w-4"
            />
            <span>
              <strong>Simulate 503 Outage</strong> (tests live error banner and retry recovery on{" "}
              <span className="font-mono-data">/api/chat</span> &{" "}
              <span className="font-mono-data">/api/tickets</span>)
            </span>
          </label>
        </div>
      )}
    </aside>
  );
}
