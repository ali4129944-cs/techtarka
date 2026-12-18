import { NextRequest, NextResponse } from "next/server";
import { listIncidents } from "@/lib/db/repository";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") ?? undefined;
    const category = searchParams.get("category") ?? undefined;
    const location = searchParams.get("location") ?? undefined;
    const q = searchParams.get("q") ?? undefined;

    const data = await listIncidents({ status, category, location, q });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load incidents.";
    return NextResponse.json(
      { error: `Unable to load incidents: ${message}` },
      { status: 500 }
    );
  }
}
