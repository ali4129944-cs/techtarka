import { NextRequest, NextResponse } from "next/server";
import {
  createResponderSessionToken,
  isAuthorizedResponder,
  RESPONDER_COOKIE_NAME,
} from "@/lib/security/sanitize";
import { getAuthenticatedSupabaseUser } from "@/lib/supabase/auth-server";

export async function GET(req: NextRequest) {
  const demoAuthorized = isAuthorizedResponder(req);
  const authUser = await getAuthenticatedSupabaseUser(req);
  const supabaseAdmin = authUser?.role === "admin";
  const passcodeRequired = Boolean(process.env.CAMPUSPULSE_RESPONDER_CODE?.trim());

  return NextResponse.json({
    authorized: demoAuthorized || supabaseAdmin,
    demoAuthorized,
    supabaseAdmin,
    passcodeRequired,
    mode: supabaseAdmin ? "supabase_admin" : "demo_responder",
  });
}

export async function POST(req: NextRequest) {
  const expectedCode = process.env.CAMPUSPULSE_RESPONDER_CODE?.trim();
  if (expectedCode) {
    let providedCode = "";
    try {
      const body = (await req.json()) as { passcode?: string };
      providedCode = body.passcode?.trim() ?? "";
    } catch {
      providedCode = "";
    }
    if (providedCode !== expectedCode) {
      return NextResponse.json(
        { error: "Invalid responder passcode." },
        { status: 401 }
      );
    }
  }

  const token = createResponderSessionToken();
  const res = NextResponse.json({
    authorized: true,
    mode: "demo_responder",
    message: "Demo Responder Mode enabled for incident triage and status updates.",
  });

  res.cookies.set(RESPONDER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 8,
  });

  return res;
}

export async function DELETE() {
  const res = NextResponse.json({
    authorized: false,
    mode: "demo_responder",
    message: "Demo Responder Mode disabled.",
  });

  res.cookies.delete(RESPONDER_COOKIE_NAME);
  return res;
}
