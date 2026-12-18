import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getIncidentDetail, updateIncidentById } from "@/lib/db/repository";
import { isAuthorizedResponder } from "@/lib/security/sanitize";
import { getAuthenticatedSupabaseUser } from "@/lib/supabase/auth-server";
import {
  INCIDENT_STATUSES,
  REPORT_CATEGORIES,
  URGENCY_LEVELS,
} from "@/lib/types";

const UuidSchema = z.string().uuid("Invalid incident ID format.");

const PatchIncidentSchema = z
  .object({
    status: z.enum(INCIDENT_STATUSES).optional(),
    urgency: z.enum(URGENCY_LEVELS).optional(),
    category: z.enum(REPORT_CATEGORIES).optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.urgency !== undefined ||
      data.category !== undefined,
    {
      message:
        "At least one field (status, urgency, or category) must be provided.",
    }
  );

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const idCheck = UuidSchema.safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: "Invalid incident ID format." },
        { status: 400 }
      );
    }

    const detail = await getIncidentDetail(idCheck.data);
    if (!detail) {
      return NextResponse.json(
        { error: "Incident not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load incident.";
    return NextResponse.json(
      { error: `Unable to load incident: ${message}` },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await getAuthenticatedSupabaseUser(req);
    const hasAdminRole = authUser?.role === "admin";
    const hasDemoResponder = isAuthorizedResponder(req);

    if (!hasAdminRole && !hasDemoResponder) {
      return NextResponse.json(
        {
          error:
            "Admin authorization required. Sign in with an Admin account or enable Demo Responder Mode.",
        },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const idCheck = UuidSchema.safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: "Invalid incident ID format." },
        { status: 400 }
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

    const parsed = PatchIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const updated = await updateIncidentById(idCheck.data, parsed.data);
    if (!updated.incident) {
      return NextResponse.json(
        { error: "Incident not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update incident.";
    return NextResponse.json(
      { error: `Unable to update incident: ${message}` },
      { status: 500 }
    );
  }
}
