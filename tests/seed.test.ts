import { describe, expect, it } from "vitest";
import { buildDefaultKbArticles, buildSampleSeed, buildSampleTickets } from "@/lib/seed";

describe("Plumbline sample seed dataset", () => {
  it("builds 10 published Plumbline B2B SaaS KB articles across all 4 categories with zero em dashes or buzzwords", () => {
    const fixedDate = new Date("2026-12-23T12:00:00.000Z");
    const articles = buildDefaultKbArticles(fixedDate);
    expect(articles).toHaveLength(10);
    expect(articles.every((a) => a.status === "published" && a.isDefault)).toBe(true);
    expect(new Set(articles.map((a) => a.category)).size).toBe(4);
    for (const article of articles) {
      const text = `${article.title} ${article.summary} ${article.content}`;
      expect(text).not.toContain("\u2014");
      expect(text).not.toMatch(
        /\b(AI Powered|Seamless|Revolutionary|Cutting Edge|Unlock|Elevate|Effortless|Next Generation)\b/i,
      );
      expect(article.keywords.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("builds 6 dynamically time-anchored sample tickets using .example emails and valid SLA deadlines", () => {
    const ref = new Date("2027-06-15T10:00:00.000Z");
    const tickets = buildSampleTickets(ref);
    expect(tickets).toHaveLength(6);
    expect(tickets.every((t) => t.customerEmail.endsWith(".example"))).toBe(true);
    expect(tickets.every((t) => Date.parse(t.createdAt) < ref.getTime())).toBe(true);
    const p1 = tickets.find((t) => t.ticketNumber === "PLB-4012");
    expect(p1?.priority).toBe("p1_urgent");
    expect(Date.parse(p1!.slaDueAt) - Date.parse(p1!.createdAt)).toBe(3_600_000);
    const p2 = tickets.find((t) => t.ticketNumber === "PLB-4011");
    expect(p2?.priority).toBe("p2_high");
    expect(Date.parse(p2!.slaDueAt) - Date.parse(p2!.createdAt)).toBe(14_400_000);
    const p3 = tickets.find((t) => t.ticketNumber === "PLB-4009");
    expect(p3?.priority).toBe("p3_normal");
    expect(Date.parse(p3!.slaDueAt) - Date.parse(p3!.createdAt)).toBe(86_400_000);

    const seed = buildSampleSeed(ref);
    expect(seed.generatedAt).toBe(ref.toISOString());
    expect(seed.articles).toHaveLength(10);
    expect(seed.tickets).toHaveLength(6);
  });
});
