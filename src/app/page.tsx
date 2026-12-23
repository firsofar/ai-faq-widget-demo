import { SupportDeskApp } from "@/components/SupportDeskApp";
import { getRuntimeCapabilities } from "@/lib/config";
import { buildSampleSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const seed = buildSampleSeed(new Date());
  const capabilities = getRuntimeCapabilities(process.env);

  return (
    <SupportDeskApp
      initialArticles={seed.articles}
      initialTickets={seed.tickets}
      initialCapabilities={capabilities}
    />
  );
}
