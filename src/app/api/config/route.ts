import { NextResponse } from "next/server";
import { getRuntimeCapabilities } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { mode: getRuntimeCapabilities(process.env) },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
