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
  IncidentRecord,
  IncidentsListResponse,
  REPORT_CATEGORIES,
  STATUS_LABELS,
  INCIDENT_STATUSES,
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

export default function DashboardPage() {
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
  const [passcodeRequired, setPasscodeRequired] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [responderBusy, setResponderBusy] = useState(false);
  const [responderError, setResponderError] = useState<string | null>(null);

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
    fetch("/api/responder/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setResponderAuthorized(Boolean(data.authorized));
        setPasscodeRequired(Boolean(data.passcodeRequired));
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
      if (responderAuthorized) {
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
          setResponderError(data.error || "Unable to enable responder mode.");
          return;
        }
        setResponderAuthorized(true);
        setPasscodeInput("");
      }
    } catch {
      setResponderError("Failed to update responder session.");
    } finally {
      setResponderBusy(false);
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
      {/* Header + Demo Responder Control */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Campus Status Overview
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Public campus incident status. Use the{" "}
            <Link href="/complainer" className="text-cyan-400 hover:underline">
              Complainer Dashboard
            </Link>{" "}
            to track your own reports or the{" "}
            <Link href="/admin" className="text-cyan-400 hover:underline">
              Admin Interface
            </Link>{" "}
            for full responder triage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {passcodeRequired && !responderAuthorized && (
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Responder passcode"
              className="rounded-lg border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-slate-100"
              aria-label="Responder passcode"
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
                Demo Responder Mode: Active
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Enable Demo Responder Mode
              </>
            )}
          </button>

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

      {responderError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200"
        >
          {responderError}
        </div>
      )}

      {/* Storage & Demo Data Disclosure */}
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
                <strong className="font-semibold">DEMO DATA</strong> and do not
                represent live university incidents.
              </span>
            </div>
          )}
        </div>
      )}

      {/* KPI Summary Cards */}
      <section
        aria-label="Incident summary metrics"
        className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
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
      <section
        aria-label="Search and filter incidents"
        className="mt-6 rounded-xl border border-slate-800 bg-[#111827] p-4"
      >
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
              Showing <strong className="text-slate-200">{displayedIncidents.length}</strong>{" "}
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
            <label htmlFor="sort-mode" className="text-slate-400">
              Sort:
            </label>
            <select
              id="sort-mode"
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

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="mt-6 flex items-center gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Incident List + Side Urgency Notices */}
      <div className="mt-6 grid gap-6 xl:grid-cols-4">
        <section className="xl:col-span-3" aria-label="Incident list">
          {loading ? (
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-10 text-center text-sm text-slate-400">
              Loading campus incidents...
            </div>
          ) : displayedIncidents.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-10 text-center">
              <p className="text-base font-medium text-slate-200">
                No incidents match your current filters
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Try clearing search or filter criteria, or submit a new campus
                report.
              </p>
              <div className="mt-4 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  Reset Filters
                </button>
                <Link
                  href="/report"
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Report an Issue
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-hidden rounded-xl border border-slate-800 bg-[#111827] lg:block">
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
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {displayedIncidents.map((inc) => (
                      <tr
                        key={inc.id}
                        className="hover:bg-slate-800/40 transition-colors"
                      >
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
                            {inc.possible_duplicate_of && (
                              <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                                Possible Duplicate
                              </span>
                            )}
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
                        <td className="px-4 py-4">
                          <span className="font-mono font-semibold text-slate-100">
                            {inc.report_count}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={inc.status} />
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-400 whitespace-nowrap">
                          {formatTimestamp(inc.updated_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile/Tablet Cards */}
              <div className="grid gap-3 lg:hidden">
                {displayedIncidents.map((inc) => (
                  <Link
                    key={inc.id}
                    href={`/incidents/${inc.id}`}
                    className="block rounded-xl border border-slate-800 bg-[#111827] p-4 hover:border-cyan-500/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-slate-100">
                        {inc.title}
                      </h2>
                      <UrgencyBadge urgency={inc.urgency} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={inc.status} />
                      <CategoryBadge category={inc.category} />
                      {inc.is_demo && <DemoBadge />}
                      {inc.safety_flagged && <SafetyReviewBadge />}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                      <span>{inc.location_normalized}</span>
                      <span>
                        <strong className="text-slate-200">
                          {inc.report_count}
                        </strong>{" "}
                        report{inc.report_count === 1 ? "" : "s"} &middot;{" "}
                        {formatTimestamp(inc.updated_at)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>

        <div className="xl:col-span-1">
          <UrgencyNoticeSidebar incidents={displayedIncidents} />
        </div>
      </div>
    </div>
  );
}
