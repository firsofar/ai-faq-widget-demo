import { NextResponse } from "next/server";
import { buildSampleSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(buildSampleSeed(new Date()), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
