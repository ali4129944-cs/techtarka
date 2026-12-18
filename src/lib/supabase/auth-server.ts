import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { UserRole } from "@/lib/types";

if (typeof window !== "undefined") {
  throw new Error("auth-server must only run on the server.");
}

export const SUPABASE_TOKEN_COOKIE = "campuspulse_sb_token";

export interface AuthenticatedSupabaseUser {
  id: string;
  email: string | null;
  fullName: string | null;
  role: UserRole;
  accessToken: string;
}

export function createSupabaseAnonServerClient(accessToken?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    return null;
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: accessToken
      ? {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : undefined,
  });
}

export async function resolveSupabaseUserFromToken(
  accessToken: string | undefined | null
): Promise<AuthenticatedSupabaseUser | null> {
  if (!accessToken) return null;

  const client = createSupabaseAnonServerClient(accessToken);
  if (!client) return null;

  try {
    const { data, error } = await client.auth.getUser(accessToken);
    if (error || !data.user) {
      return null;
    }

    const user = data.user;
    let role: UserRole =
      user.app_metadata?.role === "admin" ? "admin" : "complainer";
    let fullName: string | null =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null;

    // Try reading profiles table (using user's JWT; if table doesn't exist yet, fall back safely)
    try {
      const { data: profile } = await client
        .from("profiles")
        .select("role, full_name")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        if (profile.role === "admin" || profile.role === "complainer") {
          role = profile.role;
        }
        if (profile.full_name) {
          fullName = profile.full_name;
        }
      }
    } catch {
      // profiles table may not be migrated yet; keep metadata role
    }

    return {
      id: user.id,
      email: user.email ?? null,
      fullName,
      role,
      accessToken,
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedSupabaseUser(
  req: NextRequest
): Promise<AuthenticatedSupabaseUser | null> {
  const bearer = req.headers.get("authorization");
  const headerToken = bearer?.startsWith("Bearer ")
    ? bearer.slice(7).trim()
    : null;
  const cookieToken = req.cookies.get(SUPABASE_TOKEN_COOKIE)?.value;
  const token = headerToken || cookieToken;
  return resolveSupabaseUserFromToken(token);
}
