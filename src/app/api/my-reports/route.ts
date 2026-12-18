import { NextRequest, NextResponse } from "next/server";
import { listReportsByReporter } from "@/lib/db/repository";
import { getAuthenticatedSupabaseUser } from "@/lib/supabase/auth-server";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedSupabaseUser(req);
    if (!user) {
      return NextResponse.json(
        {
          error:
            "Please sign in to view your personal submitted reports dashboard.",
        },
        { status: 401 }
      );
    }

    const data = await listReportsByReporter({
      reporterId: user.id,
    });

    return NextResponse.json({
      ...data,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load your reports.";
    return NextResponse.json(
      { error: `Unable to load your reports: ${message}` },
      { status: 500 }
    );
  }
}
