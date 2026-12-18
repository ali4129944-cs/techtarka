"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, LogIn } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { AuthSessionSummary } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Supabase URL or anon key is not configured in environment variables."
      );
      return;
    }

    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: signInErr } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInErr) {
        if (signInErr.message.toLowerCase().includes("email not confirmed")) {
          setError(
            "Email not confirmed yet. Check your inbox for the confirmation link from Supabase, or disable 'Confirm email' in Supabase Auth → Providers → Email."
          );
        } else {
          setError(signInErr.message);
        }
        return;
      }

      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setError("Signed in, but no session token was returned.");
        return;
      }

      const sessionRes = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: accessToken }),
      });

      const sessionData = (await sessionRes.json()) as AuthSessionSummary & {
        error?: string;
      };
      if (!sessionRes.ok) {
        setError(sessionData.error || "Failed to register server session.");
        return;
      }

      window.dispatchEvent(new Event("campuspulse-auth-changed"));

      if (sessionData.user?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/complainer");
      }
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-cyan-400">
          <LogIn className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            Supabase Authentication
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-100">
          Sign In to CampusPulse
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Complainers track their submitted reports; Admins access responder
          triage controls.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-200"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-slate-200"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@university.edu"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b101b] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-slate-200"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b101b] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing In...
              </>
            ) : (
              "Sign In"
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-800 pt-4 text-center text-xs text-slate-400">
          Need a student/complainer account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-cyan-400 hover:text-cyan-300"
          >
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}
