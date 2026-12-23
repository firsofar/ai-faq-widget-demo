export type KbCategory =
  | "billing_invoices"
  | "workspaces_sso"
  | "api_webhooks"
  | "retainers_time";

export type KbStatus = "published" | "draft";

export interface KbArticle {
  id: string;
  title: string;
  category: KbCategory;
  keywords: string[];
  summary: string;
  content: string;
  status: KbStatus;
  updatedAt: string;
  isDefault: boolean;
}

export type ConfidenceBand = "high" | "medium" | "low";

export type EscalationReason =
  | "none"
  | "low_confidence"
  | "billing_dispute"
  | "outage_or_bug"
  | "security_or_data"
  | "human_requested";

export type TicketCategory =
  | "billing"
  | "technical_bug"
  | "account_access"
  | "feature_request"
  | "general";

export type TicketPriority = "p1_urgent" | "p2_high" | "p3_normal";
export type TicketStatus = "open" | "in_progress" | "resolved";
export type AssignedQueue =
  | "Billing Ops"
  | "Technical Support"
  | "Account Security"
  | "Product Escalations";

export interface RetrievalCandidate {
  articleId: string;
  title: string;
  category: KbCategory;
  score: number;
  matchedTerms: string[];
  excerpt: string;
}

export interface EscalationCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface SuggestedTicket {
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  summary: string;
  triggerReason: Exclude<EscalationReason, "none">;
}

export interface ChatResponsePayload {
  answer: string;
  confidence: number;
  confidenceBand: ConfidenceBand;
  thresholdUsed: number;
  citations: Array<{
    articleId: string;
    title: string;
    category: KbCategory;
    score: number;
  }>;
  candidates: RetrievalCandidate[];
  shouldEscalate: boolean;
  escalationReason: EscalationReason;
  escalationChecks: EscalationCheck[];
  suggestedTicket: SuggestedTicket | null;
  engine: "deterministic" | "gemini" | "openai";
  llmFallback: boolean;
  latencyMs: number;
}

export interface TranscriptMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  confidence?: number;
}

export interface TicketEvent {
  id: string;
  timestamp: string;
  actor: "widget_api" | "operator" | "sample_seed";
  message: string;
}

export interface OutboundSyncResult {
  status: "simulated" | "forwarded" | "failed";
  target: "local_simulation" | "n8n";
  latencyMs: number;
  errorMessage?: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedQueue: AssignedQueue;
  customerName: string;
  customerEmail: string;
  workspaceSlug: string;
  summary: string;
  details: string;
  triggerReason: Exclude<EscalationReason, "none"> | "manual_escalation";
  confidenceAtEscalation: number | null;
  transcript: TranscriptMessage[];
  createdAt: string;
  slaDueAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  internalNotes: string;
  outboundSync: OutboundSyncResult;
  isSample: boolean;
  events: TicketEvent[];
}

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  confidence?: number;
  confidenceBand?: ConfidenceBand;
  citations?: ChatResponsePayload["citations"];
  shouldEscalate?: boolean;
  escalationReason?: EscalationReason;
  suggestedTicket?: SuggestedTicket | null;
  feedback?: "helpful" | "escalated" | null;
  ticketCreatedNumber?: string;
}

export interface WidgetConfig {
  greeting: string;
  position: "right" | "left";
  embedTheme: "match" | "light" | "dark";
  threshold: number;
}

export interface RuntimeCapabilities {
  aiEngine: "deterministic" | "gemini" | "openai";
  ticketAuth: "open_demo" | "secret_required";
  outboundSync: "simulation" | "live_n8n";
  demoToolsEnabled: boolean;
}

export interface ApiLogEntry {
  id: string;
  timestamp: string;
  endpoint: "/api/chat" | "/api/tickets";
  statusCode: number;
  latencyMs: number;
  summary: string;
  ticketNumber?: string;
  syncStatus?: string;
}
