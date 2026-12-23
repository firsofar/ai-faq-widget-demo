"use client";

import { useMemo, useState } from "react";
import { KB_CATEGORY_LABELS } from "@/lib/seed";
import type { KbArticle, KbCategory, KbStatus } from "@/lib/types";

interface KnowledgeBaseManagerProps {
  articles: KbArticle[];
  selectedArticleId: string | null;
  demoToolsEnabled: boolean;
  onSelectArticle: (articleId: string) => void;
  onToggleStatus: (articleId: string) => void;
  onSaveArticle: (article: KbArticle) => void;
  onDeleteArticle: (articleId: string) => void;
  onResetArticles: () => void;
  onTestArticleInWidget: (article: KbArticle) => void;
}

const CATEGORIES: Array<KbCategory | "all"> = [
  "all",
  "billing_invoices",
  "workspaces_sso",
  "api_webhooks",
  "retainers_time",
];

export function KnowledgeBaseManager({
  articles,
  selectedArticleId,
  demoToolsEnabled,
  onSelectArticle,
  onToggleStatus,
  onSaveArticle,
  onDeleteArticle,
  onResetArticles,
  onTestArticleInWidget,
}: KnowledgeBaseManagerProps) {
  const [activeCategory, setActiveCategory] = useState<KbCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [editorMode, setEditorMode] = useState<"view" | "edit" | "create">("view");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<KbCategory>("billing_invoices");
  const [keywordsText, setKeywordsText] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<KbStatus>("published");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((article) => {
      if (activeCategory !== "all" && article.category !== activeCategory) return false;
      if (!q) return true;
      const haystack = `${article.title} ${article.summary} ${article.keywords.join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [articles, activeCategory, search]);

  const selectedArticle =
    articles.find((a) => a.id === selectedArticleId) ?? filteredArticles[0] ?? articles[0] ?? null;

  function openCreateForm() {
    setEditorMode("create");
    setEditingId(null);
    setTitle("");
    setCategory("api_webhooks");
    setKeywordsText("");
    setSummary("");
    setContent("");
    setStatus("published");
    setFormError(null);
    setSaveBanner(null);
  }

  function openEditForm(article: KbArticle) {
    setEditorMode("edit");
    setEditingId(article.id);
    setTitle(article.title);
    setCategory(article.category);
    setKeywordsText(article.keywords.join(", "));
    setSummary(article.summary);
    setContent(article.content);
    setStatus(article.status);
    setFormError(null);
    setSaveBanner(null);
  }

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    const cleanSummary = summary.trim() || cleanContent.slice(0, 220);
    const keywords = keywordsText
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    if (cleanTitle.length < 5) {
      setFormError("Article title must be at least 5 characters.");
      return;
    }
    if (cleanContent.length < 20) {
      setFormError("Answer body must be at least 20 characters so retrieval has clear grounding.");
      return;
    }
    if (keywords.length < 2) {
      setFormError("Provide at least 2 comma-separated search keywords.");
      return;
    }

    const existing = editingId ? articles.find((a) => a.id === editingId) : null;
    const saved: KbArticle = {
      id: existing ? existing.id : `kb_custom_${Date.now()}`,
      title: cleanTitle,
      category,
      keywords,
      summary: cleanSummary,
      content: cleanContent,
      status,
      updatedAt: new Date().toISOString(),
      isDefault: existing ? existing.isDefault : false,
    };

    onSaveArticle(saved);
    onSelectArticle(saved.id);
    setEditorMode("view");
    setFormError(null);
    setSaveBanner(
      `Saved "${saved.title}" (${saved.status}). Ask the support widget about it now to verify live retrieval.`,
    );
  }

  return (
    <section
      id="knowledge-base"
      aria-labelledby="kb-heading"
      className="scroll-mt-20 border-t py-12 sm:py-16"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="kb-heading" className="text-2xl font-semibold sm:text-3xl">
            Live Knowledge Base Manager
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Toggle any article to Draft to watch the widget stop citing it and escalate instead, or
            add a brand-new policy article and query it immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateForm}
            className="btn-primary min-h-[44px] rounded-[4px] px-4 text-sm font-semibold"
          >
            New FAQ Article
          </button>
          {demoToolsEnabled && (
            <button
              type="button"
              onClick={() => {
                onResetArticles();
                setEditorMode("view");
                setSaveBanner("Restored the 10 default Plumbline Knowledge Base articles.");
              }}
              className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
              style={{
                borderColor: "var(--border-control)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
              }}
            >
              Reset 10 Default Articles
            </button>
          )}
        </div>
      </div>

      {saveBanner && (
        <div
          role="status"
          className="mt-4 rounded-[4px] border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--high-bg)",
            borderColor: "var(--high-fg)",
            color: "var(--high-fg)",
          }}
        >
          {saveBanner}
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter articles by category">
          {CATEGORIES.map((cat) => {
            const count =
              cat === "all"
                ? articles.length
                : articles.filter((a) => a.category === cat).length;
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveCategory(cat)}
                className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold transition-colors"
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
                {cat === "all" ? "All Topics" : KB_CATEGORY_LABELS[cat]}{" "}
                <span className="font-mono-data">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="w-full lg:w-72">
          <label htmlFor="kb-search-input" className="sr-only">
            Search Knowledge Base articles
          </label>
          <input
            id="kb-search-input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, policy, or keyword..."
            className="min-h-[44px] w-full px-3 text-sm"
          />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {filteredArticles.length === 0 ? (
            <div
              className="rounded-[6px] border p-6 text-sm"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                No Knowledge Base articles match your current filter.
              </p>
              <p className="mt-1" style={{ color: "var(--text-secondary)" }}>
                Clear your search or topic filter to view all indexed Plumbline documentation.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory("all");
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
            <ul
              className="divide-y rounded-[6px] border"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              {filteredArticles.map((article) => {
                const isSelected = selectedArticle?.id === article.id && editorMode !== "create";
                const isPublished = article.status === "published";
                return (
                  <li
                    key={article.id}
                    className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                      isSelected ? "plumbline-active" : ""
                    }`}
                    style={{
                      backgroundColor: isSelected ? "var(--bg-page)" : "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectArticle(article.id);
                          setEditorMode("view");
                          setSaveBanner(null);
                        }}
                        className="min-h-[44px] w-full text-left"
                      >
                        <p
                          className="text-sm font-semibold leading-snug"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {article.title}
                        </p>
                        <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                          {KB_CATEGORY_LABELS[article.category]} ·{" "}
                          <span className="font-mono-data">
                            {article.keywords.slice(0, 4).join(", ")}
                          </span>
                        </p>
                      </button>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={isPublished}
                        onClick={() => {
                          onToggleStatus(article.id);
                          setSaveBanner(
                            `"${article.title}" switched to ${isPublished ? "Draft (excluded from widget)" : "Published (live in widget)"}.`,
                          );
                        }}
                        className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                        style={
                          isPublished
                            ? {
                                backgroundColor: "var(--high-bg)",
                                color: "var(--high-fg)",
                                borderColor: "var(--high-fg)",
                              }
                            : {
                                backgroundColor: "var(--neutral-bg)",
                                color: "var(--neutral-fg)",
                                borderColor: "var(--border-control)",
                              }
                        }
                      >
                        {isPublished ? "Published" : "Draft"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectArticle(article.id);
                          openEditForm(article);
                        }}
                        className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                        style={{
                          borderColor: "var(--border-control)",
                          backgroundColor: "var(--bg-surface)",
                          color: "var(--text-primary)",
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div
          className="rounded-[6px] border p-5 lg:col-span-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {editorMode === "view" && selectedArticle ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="rounded-[2px] px-2.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--info-bg)",
                    color: "var(--info-fg)",
                  }}
                >
                  {KB_CATEGORY_LABELS[selectedArticle.category]}
                </span>
                <span
                  className="font-mono-data rounded-[2px] px-2.5 py-1 text-xs font-semibold"
                  style={
                    selectedArticle.status === "published"
                      ? { backgroundColor: "var(--high-bg)", color: "var(--high-fg)" }
                      : { backgroundColor: "var(--neutral-bg)", color: "var(--neutral-fg)" }
                  }
                >
                  {selectedArticle.status === "published"
                    ? "INDEXED IN WIDGET"
                    : "DRAFT · EXCLUDED"}
                </span>
              </div>

              <h3 className="text-xl font-semibold leading-snug">{selectedArticle.title}</h3>

              <div
                className="rounded-[4px] border p-3 text-sm font-medium"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {selectedArticle.summary}
              </div>

              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {selectedArticle.content}
              </p>

              <div>
                <p className="mb-1.5 text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                  Retrieval Keywords
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedArticle.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="font-mono-data rounded-[2px] px-2 py-0.5 text-xs"
                      style={{
                        backgroundColor: "var(--bg-muted)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
                <button
                  type="button"
                  onClick={() => onTestArticleInWidget(selectedArticle)}
                  className="btn-primary min-h-[44px] rounded-[4px] px-4 text-xs font-semibold"
                >
                  Test This Article in Widget
                </button>
                <button
                  type="button"
                  onClick={() => openEditForm(selectedArticle)}
                  className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                  style={{
                    borderColor: "var(--border-control)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                  }}
                >
                  Edit Article
                </button>
                {!selectedArticle.isDefault && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteArticle(selectedArticle.id);
                      setSaveBanner(`Deleted custom article "${selectedArticle.title}".`);
                    }}
                    className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                    style={{
                      borderColor: "var(--low-fg)",
                      backgroundColor: "var(--low-bg)",
                      color: "var(--low-fg)",
                    }}
                  >
                    Delete Custom Article
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} noValidate className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold">
                  {editorMode === "create" ? "Add Custom FAQ Article" : "Edit FAQ Article"}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditorMode("view");
                    setFormError(null);
                  }}
                  className="min-h-[44px] rounded-[4px] border px-3 text-xs font-semibold"
                  style={{
                    borderColor: "var(--border-control)",
                    backgroundColor: "var(--bg-page)",
                    color: "var(--text-primary)",
                  }}
                >
                  Cancel
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-[4px] border px-3 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--low-bg)",
                    borderColor: "var(--low-fg)",
                    color: "var(--low-fg)",
                  }}
                >
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="kb-form-title" className="mb-1 block text-xs font-semibold">
                  Article Title
                </label>
                <input
                  id="kb-form-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Example: Configuring Slack daily retainer digest notifications"
                  className="min-h-[44px] w-full px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="kb-form-category" className="mb-1 block text-xs font-semibold">
                    Category
                  </label>
                  <select
                    id="kb-form-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as KbCategory)}
                    className="min-h-[44px] w-full px-3 text-sm"
                  >
                    {Object.entries(KB_CATEGORY_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="kb-form-status" className="mb-1 block text-xs font-semibold">
                    Visibility Status
                  </label>
                  <select
                    id="kb-form-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as KbStatus)}
                    className="min-h-[44px] w-full px-3 text-sm"
                  >
                    <option value="published">Published (Live in Widget)</option>
                    <option value="draft">Draft (Excluded from Widget)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="kb-form-keywords" className="mb-1 block text-xs font-semibold">
                  Keywords (comma-separated)
                </label>
                <input
                  id="kb-form-keywords"
                  type="text"
                  required
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="slack, digest, retainer, alerts, channel"
                  className="min-h-[44px] w-full px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="kb-form-summary" className="mb-1 block text-xs font-semibold">
                  Short Summary (1 to 2 sentences)
                </label>
                <textarea
                  id="kb-form-summary"
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Direct lead answer shown in citations and excerpts"
                  className="w-full p-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="kb-form-content" className="mb-1 block text-xs font-semibold">
                  Full Policy / Documentation Answer
                </label>
                <textarea
                  id="kb-form-content"
                  rows={4}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Exact factual steps, plan availability, and limits"
                  className="w-full p-3 text-sm"
                />
              </div>

              <button
                type="submit"
                className="btn-primary min-h-[44px] rounded-[4px] px-4 text-sm font-semibold"
              >
                Save FAQ Article
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
