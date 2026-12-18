import crypto from "crypto";
import { NextRequest } from "next/server";

/**
 * Normalizes and strips control characters from user-supplied text.
 * React escapes HTML by default on render; this additionally removes
 * control bytes and collapses excessive whitespace.
 */
export function sanitizeUserText(input: string, maxLength = 2000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Simple in-memory sliding-window rate limiter for public report submission.
 * In serverless multi-instance production this acts as per-instance protection;
 * edge/WAF rate limiting should supplement it in production.
 */
const rateBucket = new Map<string, number[]>();

export function checkReportRateLimit(
  clientKey: string,
  maxRequests = 15,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const existing = (rateBucket.get(clientKey) ?? []).filter(
    (ts) => ts > windowStart
  );

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    rateBucket.set(clientKey, existing);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  existing.push(now);
  rateBucket.set(clientKey, existing);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.length),
    retryAfterSeconds: 0,
  };
}

export function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip") || "local-client";
}

export const RESPONDER_COOKIE_NAME = "campuspulse_responder_session";

function getSigningSecret(): string {
  const configured =
    process.env.CAMPUSPULSE_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.DNOTIFIER_API_KEY;
  if (configured && configured.length >= 16) {
    return configured;
  }
  // Ephemeral fallback key per process for local hackathon demo mode when no server secret is set.
  const globalForKey = globalThis as typeof globalThis & {
    __campuspulseEphemeralSecret?: string;
  };
  if (!globalForKey.__campuspulseEphemeralSecret) {
    globalForKey.__campuspulseEphemeralSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalForKey.__campuspulseEphemeralSecret;
}

export function createResponderSessionToken(): string {
  const payload = JSON.stringify({
    role: "demo_responder",
    iat: Date.now(),
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyResponderSessionToken(
  token: string | undefined | null
): boolean {
  if (!token || !token.includes(".")) return false;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return false;
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function isAuthorizedResponder(req: NextRequest): boolean {
  const cookieToken = req.cookies.get(RESPONDER_COOKIE_NAME)?.value;
  return verifyResponderSessionToken(cookieToken);
}
