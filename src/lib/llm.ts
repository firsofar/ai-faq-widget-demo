import type { KbArticle, RetrievalCandidate } from "./types";

const SYSTEM_GROUNDING_PROMPT =
  "You are the Plumbline B2B SaaS support assistant. Answer using ONLY the provided Plumbline Knowledge Base excerpts. Never invent prices, SLAs, integrations, or policies not written in the excerpts. Keep the answer concise, plain English, free of em dashes and buzzwords. If the excerpts do not fully answer the question, state that plainly and direct the user to submit the support ticket form below.";

function buildContextExcerpts(candidates: RetrievalCandidate[], articles: KbArticle[]): string {
  const byId = new Map(articles.map((a) => [a.id, a]));
  const chunks: string[] = [];
  let charBudget = 4500;

  for (const candidate of candidates.slice(0, 3)) {
    const article = byId.get(candidate.articleId);
    if (!article || article.status !== "published") continue;
    const block = `[Article ${article.id} | Score ${candidate.score.toFixed(2)}] ${article.title}\nSummary: ${article.summary}\nDetails: ${article.content}`;
    if (block.length <= charBudget) {
      chunks.push(block);
      charBudget -= block.length;
    }
  }

  return chunks.length > 0 ? chunks.join("\n\n") : "NO_MATCHING_KB_ARTICLES";
}

export async function synthesizeWithOptionalLlm(params: {
  message: string;
  candidates: RetrievalCandidate[];
  articles: KbArticle[];
  fallbackAnswer: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<{
  answer: string;
  engine: "deterministic" | "gemini" | "openai";
  llmFallback: boolean;
}> {
  const env = params.env ?? process.env;
  const fetchFn = params.fetchImpl ?? fetch;
  const geminiKey = env.GEMINI_API_KEY?.trim();
  const openaiKey = env.OPENAI_API_KEY?.trim();

  if (!geminiKey && !openaiKey) {
    return {
      answer: params.fallbackAnswer,
      engine: "deterministic",
      llmFallback: false,
    };
  }

  const context = buildContextExcerpts(params.candidates, params.articles);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);

  try {
    if (geminiKey) {
      const response = await fetchFn(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_GROUNDING_PROMPT }],
            },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Knowledge Base Excerpts:\n${context}\n\nCustomer Question:\n${params.message}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 320,
            },
          }),
        },
      );

      if (!response.ok) {
        return { answer: params.fallbackAnswer, engine: "gemini", llmFallback: true };
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim()
        .replace(/\u2014/g, ", ");

      if (!text) {
        return { answer: params.fallbackAnswer, engine: "gemini", llmFallback: true };
      }
      return { answer: text, engine: "gemini", llmFallback: false };
    }

    const response = await fetchFn("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 320,
        messages: [
          { role: "system", content: SYSTEM_GROUNDING_PROMPT },
          {
            role: "user",
            content: `Knowledge Base Excerpts:\n${context}\n\nCustomer Question:\n${params.message}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      return { answer: params.fallbackAnswer, engine: "openai", llmFallback: true };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = payload.choices?.[0]?.message?.content?.trim().replace(/\u2014/g, ", ");
    if (!text) {
      return { answer: params.fallbackAnswer, engine: "openai", llmFallback: true };
    }
    return { answer: text, engine: "openai", llmFallback: false };
  } catch {
    return {
      answer: params.fallbackAnswer,
      engine: geminiKey ? "gemini" : "openai",
      llmFallback: true,
    };
  } finally {
    clearTimeout(timer);
  }
}
