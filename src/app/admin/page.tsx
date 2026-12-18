"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  Info,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import {
  CategoryBadge,
  DemoBadge,
  SafetyReviewBadge,
  StatusBadge,
  UrgencyBadge,
} from "@/components/Badges";
import { UrgencyNoticeSidebar } from "@/components/UrgencyNoticeSidebar";
import {
  CATEGORY_LABELS,
  DashboardCounts,
  INCIDENT_STATUSES,
  IncidentRecord,
  IncidentsListResponse,
  IncidentStatus,
  REPORT_CATEGORIES,
  STATUS_LABELS,
  StorageMode,
} from "@/lib/types";

function formatTimestamp(iso: string): string {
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

export default function AdminInterfacePage() {
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [counts, setCounts] = useState<DashboardCounts>({
    open: 0,
    investigating: 0,
    resolved: 0,
    reportsToday: 0,
    totalIncidents: 0,
  });
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("");
  const [sortMode, setSortMode] = useState<"urgency_then_newest" | "newest">(
    "urgency_then_newest"
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [responderAuthorized, setResponderAuthorized] = useState(false);
  const [authMode, setAuthMode] = useState<string>("demo_responder");
  const [passcodeRequired, setPasscodeRequired] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [responderBusy, setResponderBusy] = useState(false);
  const [responderError, setResponderError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchIncidentsList = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (categoryFilter !== "all") params.set("category", categoryFilter);
    if (locationFilter.trim()) params.set("location", locationFilter.trim());
    if (searchQuery.trim()) params.set("q", searchQuery.trim());

    const res = await fetch(`/api/incidents?${params.toString()}`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to load incidents.");
    }
    return data as IncidentsListResponse;
  }, [statusFilter, categoryFilter, locationFilter, searchQuery]);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const typed = await fetchIncidentsList();
      setIncidents(typed.incidents);
      setCounts(typed.counts);
      setStorageMode(typed.storageMode);
      setStorageNotice(typed.storageNotice);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network error while fetching campus incidents."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchIncidentsList]);

  useEffect(() => {
    let active = true;
    fetch("/api/responder/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setResponderAuthorized(Boolean(data.authorized));
        setPasscodeRequired(Boolean(data.passcodeRequired));
        if (data.mode) setAuthMode(data.mode);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchIncidentsList()
      .then((typed) => {
        if (!active) return;
        setIncidents(typed.incidents);
        setCounts(typed.counts);
        setStorageMode(typed.storageMode);
        setStorageNotice(typed.storageNotice);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Network error while fetching campus incidents."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchIncidentsList]);

  async function toggleResponderMode() {
    setResponderBusy(true);
    setResponderError(null);
    try {
      if (responderAuthorized && authMode !== "supabase_admin") {
        await fetch("/api/responder/session", { method: "DELETE" });
        setResponderAuthorized(false);
      } else {
        const res = await fetch("/api/responder/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode: passcodeInput }),
        });
        const data = await res.json();
        if (!res.ok) {
          setResponderError(data.error || "Unable to enable admin mode.");
          return;
        }
        setResponderAuthorized(true);
        setAuthMode("demo_responder");
        setPasscodeInput("");
      }
    } catch {
      setResponderError("Failed to update admin session.");
    } finally {
      setResponderBusy(false);
    }
  }

  async function handleQuickStatusChange(
    incidentId: string,
    nextStatus: IncidentStatus
  ) {
    setUpdatingId(incidentId);
    setResponderError(null);
    try {
      const res = await fetch(`/api/incidents/${incidentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResponderError(data.error || "Unable to update status.");
        return;
      }
      await loadIncidents();
    } catch {
      setResponderError("Network error while updating incident status.");
    } finally {
      setUpdatingId(null);
    }
  }

  const displayedIncidents = useMemo(() => {
    if (sortMode === "urgency_then_newest") return incidents;
    return [...incidents].sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );
  }, [incidents, sortMode]);

  const hasDemoRecords = useMemo(
    () => incidents.some((i) => i.is_demo),
    [incidents]
  );

  function clearFilters() {
    setSearchQuery("");
    setCategoryFilter("all");
    setStatusFilter("all");
    setLocationFilter("");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Admin Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            Admin &amp; Responder Interface
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Campus Incident Command Center
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Review grouped incidents, verify safety flags, override urgency or
            category, and manage lifecycle status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {authMode === "supabase_admin" ? (
            <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Signed in as Supabase Admin
            </span>
          ) : (
            <>
              {passcodeRequired && !responderAuthorized && (
                <input
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Admin passcode"
                  className="rounded-lg border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-slate-100"
                  aria-label="Admin passcode"
                />
              )}
              <button
                type="button"
                disabled={responderBusy}
                onClick={toggleResponderMode}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  responderAuthorized
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/20"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/50"
                }`}
              >
                {responderAuthorized ? (
                  <>
                    <Unlock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    Demo Admin Mode: Active
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Enable Demo Admin Mode
                  </>
                )}
              </button>
              <Link
                href="/login"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:text-cyan-300"
              >
                Admin Sign In
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={loadIncidents}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {!responderAuthorized && (
        <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Admin status controls are locked. Click{" "}
          <strong className="font-semibold">Enable Demo Admin Mode</strong>{" "}
          above or sign in with a Supabase{" "}
          <code className="text-amber-100">admin</code> account to change
          incident statuses directly.
        </div>
      )}

      {responderError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200"
        >
          {responderError}
        </div>
      )}

      {(storageMode === "demo_fallback" || hasDemoRecords) && (
        <div className="mt-5 flex flex-col gap-2 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200">
          {storageNotice && (
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
              <span>{storageNotice}</span>
            </div>
          )}
          {hasDemoRecords && (
            <div className="flex items-center gap-2 text-indigo-200/90">
              <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
              <span>
                Seeded fictional examples are marked{" "}
                <strong className="font-semibold">DEMO DATA</strong>.
              </span>
            </div>
          )}
        </div>
      )}

      {/* KPI Summary Cards */}
      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">
              Open Incidents
            </span>
            <Clock className="h-4 w-4 text-sky-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-100 sm:text-3xl">
            {counts.open}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">
              Investigating
            </span>
            <Search className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-100 sm:text-3xl">
            {counts.investigating}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">
              Resolved
            </span>
            <CheckCircle2
              className="h-4 w-4 text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-100 sm:text-3xl">
            {counts.resolved}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">
              Reports Today
            </span>
            <FileText className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-100 sm:text-3xl">
            {counts.reportsToday}
          </p>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="mt-6 rounded-xl border border-slate-800 bg-[#111827] p-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, summary, or location..."
              aria-label="Search incidents"
              className="w-full rounded-lg border border-slate-700 bg-[#0b101b] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-700 bg-[#0b101b] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400"
          >
            <option value="all">All Categories</option>
            {REPORT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-700 bg-[#0b101b] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400"
          >
            <option value="all">All Statuses</option>
            {INCIDENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="Filter location..."
            aria-label="Filter by location"
            className="rounded-lg border border-slate-700 bg-[#0b101b] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>
              Showing{" "}
              <strong className="text-slate-200">
                {displayedIncidents.length}
              </strong>{" "}
              incident{displayedIncidents.length === 1 ? "" : "s"}
            </span>
            {(searchQuery ||
              categoryFilter !== "all" ||
              statusFilter !== "all" ||
              locationFilter) && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-cyan-400 hover:text-cyan-300 underline"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="admin-sort-mode" className="text-slate-400">
              Sort:
            </label>
            <select
              id="admin-sort-mode"
              value={sortMode}
              onChange={(e) =>
                setSortMode(
                  e.target.value as "urgency_then_newest" | "newest"
                )
              }
              className="rounded border border-slate-700 bg-[#0b101b] px-2 py-1 text-xs text-slate-200"
            >
              <option value="urgency_then_newest">
                Urgency Priority, Then Newest
              </option>
              <option value="newest">Newest Updated First</option>
            </select>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-center gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Admin Table + Side Urgency Notices */}
      <div className="mt-6 grid gap-6 xl:grid-cols-4">
        <section className="xl:col-span-3">
          {loading ? (
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-10 text-center text-sm text-slate-400">
              Loading admin incident queue...
            </div>
          ) : displayedIncidents.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-10 text-center text-sm text-slate-400">
              No incidents match your current filters.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-[#0d1422] text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3.5 font-medium">Incident</th>
                    <th className="px-4 py-3.5 font-medium">Category</th>
                    <th className="px-4 py-3.5 font-medium">Location</th>
                    <th className="px-4 py-3.5 font-medium">Urgency</th>
                    <th className="px-4 py-3.5 font-medium">Reports</th>
                    <th className="px-4 py-3.5 font-medium">Status</th>
                    <th className="px-4 py-3.5 font-medium">Updated</th>
                    <th className="px-4 py-3.5 font-medium">Triage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {displayedIncidents.map((inc) => (
                    <tr key={inc.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-4">
                        <Link
                          href={`/incidents/${inc.id}`}
                          className="font-semibold text-slate-100 hover:text-cyan-300"
                        >
                          {inc.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {inc.is_demo && <DemoBadge />}
                          {inc.safety_flagged && <SafetyReviewBadge />}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <CategoryBadge category={inc.category} />
                      </td>
                      <td className="px-4 py-4 text-slate-300">
                        {inc.location_normalized}
                      </td>
                      <td className="px-4 py-4">
                        <UrgencyBadge urgency={inc.urgency} />
                      </td>
                      <td className="px-4 py-4 font-mono font-semibold text-slate-100">
                        {inc.report_count}
                      </td>
                      <td className="px-4 py-4">
                        {responderAuthorized ? (
                          <select
                            aria-label={`Change status for ${inc.title}`}
                            value={inc.status}
                            disabled={updatingId === inc.id}
                            onChange={(e) =>
                              handleQuickStatusChange(
                                inc.id,
                                e.target.value as IncidentStatus
                              )
                            }
                            className="rounded-md border border-slate-700 bg-[#0b101b] px-2.5 py-1 text-xs font-medium text-slate-100"
                          >
                            {INCIDENT_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <StatusBadge status={inc.status} />
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-400 whitespace-nowrap">
                        {formatTimestamp(inc.updated_at)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <Link
                          href={`/incidents/${inc.id}`}
                          className="text-xs font-semibold text-cyan-400 hover:text-cyan-300"
                        >
                          Inspect &rarr;
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="xl:col-span-1">
          <UrgencyNoticeSidebar incidents={displayedIncidents} />
        </div>
      </div>
    </div>
  );
}
