# DESIGN.md: Plumbline Support Desk (AI Customer Support Widget + Auto-Ticketing)

> **Design Read:** Reading this as: B2B SaaS customer support desk and embeddable FAQ widget sandbox for Upwork buyers, in a crisp editorial technical-manual style, dial `ENERGY 2 / RHYTHM 3 / MOTION 1`.

## Identity
- **Fictional Demo Brand:** Plumbline (`Plumbline Support · Live Interactive Demo`), a B2B SaaS platform for client retainers, milestone invoicing, and team time-tracking used by small agencies.
- **Transparency Rule:** Clearly labeled as a self-initiated Live Interactive Demo. Uses 10 Plumbline-specific FAQ articles and 6 dynamically time-anchored sample tickets with RFC 2606 `.example` email addresses. Zero fabricated testimonials, zero invented resolution-rate claims, and zero customer logo bars.
- **Logo Mark:** Minimal geometric plumb-bob drafting seal SVG (`24x24`, `1.5px` stroke: top anchor bar, plumb vertical line, diamond bob weight; zero sparkle, orb, or robot motifs).
- **Identity Motif:** Drafting plumbline vertical index rule (`2px` solid `--accent` edge marking active navigation state, selected KB article, and cited excerpts; strictly functional active-state indicator, never decorative striping on inactive cards).

## Dials
- **Dial:** `ENERGY 2 / RHYTHM 3 / MOTION 1`
- **ENERGY 2 (Balanced):** Crisp technical-manual clarity with cool mineral-chalk surfaces, high-contrast ink, and one clear focal point per viewport.
- **RHYTHM 3 (Varied):** Distinct band compositions across the page: compact single-row support bar -> asymmetric 60/40 command header & 2x2 support ledger -> 56/44 support chat sandbox & elevated grounding inspector -> 58/42 live Knowledge Base manager -> 60/40 auto-ticketing triage queue & inspector -> 54/46 embed configurator & live `/embed` preview -> 58/42 n8n blueprint -> compact single-band footer, plus the floating support widget.
- **MOTION 1 (Calm):** Subtle `150ms` hover, active press, focus ring, and widget drawer transitions only. Zero scroll-jacking, zero pulsing dots, strict `@media (prefers-reduced-motion: reduce)` compliance.

## Palette (WCAG AA Verified via `contrast-check.py`, 43/43 pairings pass >= 5.07:1)
Core palette: cool mineral-chalk neutral base + deep slate-ink + 1 deliberate drafting cobalt-blue accent (`#1D4E89` light / `#72B7FF` dark), plus semantic confidence and ticket priority tokens always paired with explicit text labels.

| Token | Light Mode | Dark Mode | Purpose |
| :--- | :--- | :--- | :--- |
| `--bg-page` | `#F3F5F7` | `#11151B` | Cool mineral-chalk ground / deep slate-ink canvas |
| `--bg-surface` | `#FFFFFF` | `#181E26` | Help-center panels, chat surface, KB editor, ticket inspector |
| `--bg-muted` | `#E6EBF0` | `#222A35` | Filter rails, inactive tabs, prompt chips, code surfaces |
| `--text-primary` | `#131A24` | `#EDF2F7` | High-contrast ink (16.00:1 / 17.49:1 light; 16.26:1 / 14.89:1 dark) |
| `--text-secondary` | `#465362` | `#A8B5C4` | Metadata, timestamps, secondary copy (7.19:1 to 8.78:1) |
| `--border-subtle` | `#CFD8E2` | `#2D3745` | `1px` manual-grid panel and table row rules |
| `--border-control` | `#5F6E7F` | `#7F8FA2` | Form controls & outline buttons (5.22:1 light / 5.07:1 dark, >= 3:1 WCAG 1.4.11) |
| `--accent` | `#1D4E89` | `#72B7FF` | Single deliberate cobalt-blue accent on primary CTA, widget launcher, active plumbline rule, focus rings |
| `--accent-hover` | `#153B69` | `#90C7FF` | Distinct hover state shift (11.28:1 / 9.42:1) |
| `--accent-ink` | `#FFFFFF` | `#0B131D` | High-contrast label inside solid accent controls (8.39:1 / 8.83:1) |
| `--high-fg` / `--high-bg` | `#145338` / `#E0F2E9` | `#93DFB8` / `#113022` | High confidence & resolved status badge (7.76:1 / 9.18:1) |
| `--med-fg` / `--med-bg` | `#734407` / `#FBF0D9` | `#F6CF83` / `#38250A` | Medium confidence & P2 High badge (7.26:1 / 9.86:1) |
| `--low-fg` / `--low-bg` | `#961E1E` / `#FCE8E8` | `#FFB2B2` / `#3D1515` | Low confidence escalation & P1 Urgent badge (7.14:1 / 9.31:1) |
| `--info-fg` / `--info-bg` | `#1D4E89` / `#E3EEF9` | `#A6D0FF` / `#142942` | P3 Normal & In Progress triage badge (7.14:1 / 9.18:1) |
| `--neutral-fg` / `--neutral-bg` | `#384656` / `#E8EDF2` | `#C4D0DD` / `#252E3A` | Draft article & trigger metadata tag (8.18:1 / 8.76:1) |

## Typography
- **Display & Section Headings:** `Source Serif 4` (calm editorial-manual voice for Help Center headings and primary ledger figures).
- **Body, Chat, Forms & Tables:** `Source Sans 3` (crisp legibility across multi-paragraph FAQ answers, chat threads, and triage tables).
- **Tabular Data & Code Snippets:** `Source Code Pro` (`tabular-nums`, restricted strictly to ticket IDs, confidence scores, HTTP status codes, latencies, embed snippets, and JSON payloads).

## Surfaces, Radius & Elevation
- **Radius Scale:** `2px` (status/priority tags), `4px` (buttons, inputs, tabs), `6px` (panels, chat containers), `8px` (floating widget launcher & dialog). Zero uniform pill shapes.
- **Elevation:** Flat surfaces separated by `1px` manual rules; deliberate elevation shadow reserved strictly for (1) the active Grounding Inspector focal panel and (2) the floating Support Widget launcher/drawer.
- **Glass / Glow:** Zero glassmorphism, zero glow effects, zero background grid patterns.
