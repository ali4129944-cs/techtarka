import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedResponder } from "@/lib/security/sanitize";
import {
  getAuthenticatedSupabaseUser,
  resolveSupabaseUserFromToken,
  SUPABASE_TOKEN_COOKIE,
} from "@/lib/supabase/auth-server";

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  const demoResponderActive = isAuthorizedResponder(req);

  return NextResponse.json({
    authenticated: Boolean(user),
    user: user
      ? {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
        }
      : null,
    demoResponderActive,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { access_token?: string };
    const token = body?.access_token?.trim();
    if (!token) {
      return NextResponse.json(
        { error: "Missing Supabase access token." },
        { status: 400 }
      );
    }

    const user = await resolveSupabaseUserFromToken(token);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid or expired Supabase session token." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    });

    res.cookies.set(SUPABASE_TOKEN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to establish session." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({
    authenticated: false,
    user: null,
  });
  res.cookies.delete(SUPABASE_TOKEN_COOKIE);
  return res;
}
