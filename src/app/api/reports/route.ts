import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { classifyCampusReport } from "@/lib/ai/dnotifier";
import { createReportAndLinkIncident } from "@/lib/db/repository";
import {
  checkReportRateLimit,
  getClientIdentifier,
  sanitizeUserText,
} from "@/lib/security/sanitize";
import { getAuthenticatedSupabaseUser } from "@/lib/supabase/auth-server";
import { REPORT_CATEGORIES } from "@/lib/types";

const CreateReportSchema = z.object({
  category: z.enum(REPORT_CATEGORIES, {
    message: "Please select a valid issue category.",
  }),
  location: z
    .string()
    .trim()
    .min(2, "Please provide a campus building or location (at least 2 characters).")
    .max(120, "Location must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(10, "Please describe the issue in at least 10 characters.")
    .max(2000, "Description must be 2000 characters or fewer."),
});

export async function POST(req: NextRequest) {
  try {
    const clientKey = getClientIdentifier(req);
    const rate = checkReportRateLimit(clientKey, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many report submissions. Please wait ${rate.retryAfterSeconds}s before trying again.`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = CreateReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed. Please check your report fields.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const cleanLocation = sanitizeUserText(parsed.data.location, 120);
    const cleanDescription = sanitizeUserText(parsed.data.description, 2000);

    if (cleanLocation.length < 2 || cleanDescription.length < 10) {
      return NextResponse.json(
        {
          error:
            "Location and description must contain meaningful text after cleanup.",
        },
        { status: 400 }
      );
    }

    const authUser = await getAuthenticatedSupabaseUser(req);

    const envelope = await classifyCampusReport({
      category: parsed.data.category,
      location: cleanLocation,
      description: cleanDescription,
    });

    const result = await createReportAndLinkIncident({
      category: parsed.data.category,
      locationText: cleanLocation,
      description: cleanDescription,
      envelope,
      reporterId: authUser?.id ?? null,
    });

    return NextResponse.json(result, {
      status: result.duplicateSubmission ? 200 : 201,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to submit report.";
    return NextResponse.json(
      { error: `Unable to process report: ${message}` },
      { status: 500 }
    );
  }
}
