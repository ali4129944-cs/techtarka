"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Info,
  LogIn,
  RefreshCw,
  Search,
  UserCheck,
} from "lucide-react";
import {
  CategoryBadge,
  ClassificationSourceBadge,
  StatusBadge,
  UrgencyBadge,
} from "@/components/Badges";
import {
  AuthSessionSummary,
  MyReportItem,
  StorageMode,
} from "@/lib/types";

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function ComplainerDashboardPage() {
  const [session, setSession] = useState<AuthSessionSummary | null>(null);
  const [items, setItems] = useState<MyReportItem[]>([]);
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadComplainerData = useCallback(async () => {
    const authRes = await fetch("/api/auth/session", { cache: "no-store" });
    const authData = (await authRes.json()) as AuthSessionSummary;

    if (!authData.authenticated) {
      return { authData, items: [] as MyReportItem[], storageMode: null, storageNotice: null };
    }

    const repRes = await fetch("/api/my-reports", { cache: "no-store" });
    const repData = await repRes.json();
    if (!repRes.ok) {
      throw new Error(repData.error || "Failed to load your reports.");
    }

    return {
      authData,
      items: (repData.items ?? []) as MyReportItem[],
      storageMode: (repData.storageMode ?? null) as StorageMode | null,
      storageNotice: (repData.storageNotice ?? null) as string | null,
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadComplainerData();
      setSession(data.authData);
      setItems(data.items);
      setStorageMode(data.storageMode);
      setStorageNotice(data.storageNotice);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load your dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [loadComplainerData]);

  useEffect(() => {
    let active = true;
    loadComplainerData()
      .then((data) => {
        if (!active) return;
        setSession(data.authData);
        setItems(data.items);
        setStorageMode(data.storageMode);
        setStorageNotice(data.storageNotice);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load your dashboard."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadComplainerData]);

  const counts = useMemo(() => {
    let open = 0;
    let investigating = 0;
    let resolved = 0;
    for (const item of items) {
      const st = item.incident?.status;
      if (st === "open") open += 1;
      else if (st === "investigating") investigating += 1;
      else if (st === "resolved") resolved += 1;
    }
    return { total: items.length, open, investigating, resolved };
  }, [items]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-400">
        Loading Complainer Dashboard...
      </div>
    );
  }

  if (!session?.authenticated) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-8 text-center">
          <LogIn
            className="mx-auto h-10 w-10 text-cyan-400"
            aria-hidden="true"
          />
          <h1 className="mt-4 text-2xl font-bold text-slate-100">
            Complainer Dashboard
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-400">
            Sign in or create a Supabase account so CampusPulse can link your
            submitted reports to your personal tracker and show live resolution
            progress.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-800"
            >
              Create Account
            </Link>
            <Link
              href="/report"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Submit Report Without Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            Complainer Portal
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-100 sm:text-3xl">
            My Submitted Reports
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Signed in as{" "}
            <span className="font-medium text-slate-200">
              {session.user?.fullName || session.user?.email}
            </span>
            . Track whether your reports opened a new incident or joined an
            existing one.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <Link
            href="/report"
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            Report New Issue
          </Link>
        </div>
      </div>

      {storageMode === "demo_fallback" && storageNotice && (
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
          <span>{storageNotice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Complainer KPI Cards */}
      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>My Reports</span>
            <FileText className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-100">
            {counts.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>Open</span>
            <Clock className="h-4 w-4 text-sky-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-100">
            {counts.open}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>Investigating</span>
            <Search className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-100">
            {counts.investigating}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>Resolved</span>
            <CheckCircle2
              className="h-4 w-4 text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-100">
            {counts.resolved}
          </p>
        </div>
      </section>

      {/* Reports List */}
      <section className="mt-6 space-y-4">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-10 text-center">
            <p className="text-base font-medium text-slate-200">
              You haven&apos;t submitted any reports while signed in yet
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Submit a campus issue now and it will appear here with live
              incident status tracking.
            </p>
            <Link
              href="/report"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Report an Issue
            </Link>
          </div>
        ) : (
          items.map(({ report, incident }) => (
            <article
              key={report.id}
              className="rounded-xl border border-slate-800 bg-[#111827] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryBadge category={report.category} />
                  <ClassificationSourceBadge
                    source={report.classification_source}
                  />
                  {incident && <StatusBadge status={incident.status} />}
                  {incident && <UrgencyBadge urgency={incident.urgency} />}
                </div>
                <span className="text-xs text-slate-400">
                  Submitted {formatDateTime(report.created_at)}
                </span>
              </div>

              <p className="mt-3 text-sm text-slate-100">
                &ldquo;{report.description}&rdquo;
              </p>

              <div className="mt-3 flex flex-col gap-2 border-t border-slate-800/80 pt-3 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span>
                    Location:{" "}
                    <strong className="text-slate-200">
                      {report.location_normalized}
                    </strong>
                  </span>
                  <span className="mx-2">&middot;</span>
                  <span className="font-mono text-slate-400">
                    Ref: {report.id.slice(0, 8)}
                  </span>
                  {incident && (
                    <>
                      <span className="mx-2">&middot;</span>
                      <span>
                        Linked to{" "}
                        <strong className="text-slate-200">
                          {incident.title}
                        </strong>{" "}
                        ({incident.report_count} report
                        {incident.report_count === 1 ? "" : "s"})
                      </span>
                    </>
                  )}
                </div>

                {incident && (
                  <Link
                    href={`/incidents/${incident.id}`}
                    className="font-semibold text-cyan-400 hover:text-cyan-300"
                  >
                    View Incident Timeline &rarr;
                  </Link>
                )}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
