import type { Metadata } from "next";
import { EmbedClient } from "@/components/EmbedClient";
import { parseEmbedParams } from "@/lib/embed-params";

export const metadata: Metadata = {
  title: "Plumbline Support Widget | Embeddable Assistant",
  description:
    "Standalone embeddable customer support widget backed by grounded FAQ retrieval and automatic ticket escalation.",
};

interface EmbedPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EmbedPage({ searchParams }: EmbedPageProps) {
  const rawParams = await searchParams;
  const parsed = parseEmbedParams(rawParams);
  const embedFlag = Array.isArray(rawParams.embed) ? rawParams.embed[0] : rawParams.embed;
  const isEmbedded = embedFlag === "1";

  return (
    <EmbedClient
      greeting={parsed.greeting}
      theme={parsed.theme}
      threshold={parsed.threshold}
      isEmbedded={isEmbedded}
    />
  );
}
