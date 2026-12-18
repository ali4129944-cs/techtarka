"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  GitMerge,
  Info,
  Loader2,
  Lock,
  MapPin,
  ShieldAlert,
  Unlock,
} from "lucide-react";
import {
  CategoryBadge,
  ClassificationSourceBadge,
  DemoBadge,
  SafetyReviewBadge,
  StatusBadge,
  UrgencyBadge,
} from "@/components/Badges";
import { SingleIncidentUrgencyNotice } from "@/components/UrgencyNoticeSidebar";
import {
  CATEGORY_LABELS,
  INCIDENT_STATUSES,
  IncidentDetailResponse,
  IncidentStatus,
  REPORT_CATEGORIES,
  ReportCategory,
  STATUS_LABELS,
  URGENCY_LABELS,
  URGENCY_LEVELS,
  UrgencyLevel,
} from "@/lib/types";

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function IncidentDetailContent() {
  const params = useParams<{ id: string }>();
  const incidentId = params?.id;

  const [detail, setDetail] = useState<IncidentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [responderAuthorized, setResponderAuthorized] = useState(false);
  const [passcodeRequired, setPasscodeRequired] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [statusInput, setStatusInput] = useState<IncidentStatus>("open");
  const [urgencyInput, setUrgencyInput] = useState<UrgencyLevel>("medium");
  const [categoryInput, setCategoryInput] = useState<ReportCategory>("other");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const fetchIncidentData = useCallback(async () => {
    if (!incidentId) return null;
    const res = await fetch(`/api/incidents/${incidentId}`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Unable to load incident details.");
    }
    return data as IncidentDetailResponse;
  }, [incidentId]);

  const fetchDetail = useCallback(async () => {
    if (!incidentId) return;
    setLoading(true);
    setError(null);
    try {
      const typed = await fetchIncidentData();
      if (!typed) return;
      setDetail(typed);
      setStatusInput(typed.incident.status);
      setUrgencyInput(typed.incident.urgency);
      setCategoryInput(typed.incident.category);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network error while loading incident details."
      );
    } finally {
      setLoading(false);
    }
  }, [incidentId, fetchIncidentData]);

  useEffect(() => {
    let active = true;
    fetchIncidentData()
      .then((typed) => {
        if (!active || !typed) return;
        setDetail(typed);
        setStatusInput(typed.incident.status);
        setUrgencyInput(typed.incident.urgency);
        setCategoryInput(typed.incident.category);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Network error while loading incident details."
        );
        setLoading(false);
      });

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
  }, [fetchIncidentData]);

  async function enableResponderMode() {
    setAuthBusy(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/responder/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || "Unable to enable responder mode.");
        return;
      }
      setResponderAuthorized(true);
      setPasscodeInput("");
    } catch {
      setSaveError("Failed to authorize responder mode.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSaveChanges(e: React.FormEvent) {
    e.preventDefault();
    if (!incidentId || saving) return;

    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const res = await fetch(`/api/incidents/${incidentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: statusInput,
          urgency: urgencyInput,
          category: categoryInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || "Failed to update incident.");
        return;
      }
      setSaveMessage("Incident updated by human responder.");
      await fetchDetail();
    } catch {
      setSaveError("Network error while updating incident.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-400">
        Loading incident details...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-cyan-400 hover:text-cyan-300"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Command Center
        </Link>
        <div
          role="alert"
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <span>{error || "Incident not found."}</span>
        </div>
      </div>
    );
  }

  const { incident, reports, possibleDuplicateIncident, storageNotice } =
    detail;

  const avgConfidence =
    reports.length > 0
      ? reports.reduce((acc, r) => acc + (r.ai_confidence ?? 0), 0) /
        reports.length
      : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-400 hover:text-cyan-300"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Command Center
      </Link>

      {storageNotice && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
          <span>{storageNotice}</span>
        </div>
      )}

      {incident.safety_flagged && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-xl border border-red-500/50 bg-red-500/15 p-4 text-sm text-red-100"
        >
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Immediate Human Safety Review Flag</p>
            <p className="mt-0.5 text-xs text-red-200/90">
              This incident involves safety-related signals. Human responders
              should verify on-site conditions directly; AI never certifies an
              issue as safe or resolved.
            </p>
          </div>
        </div>
      )}

      {possibleDuplicateIncident && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          <GitMerge
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              Possible Duplicate Flagged for Human Review
            </p>
            <p className="mt-0.5 text-xs text-amber-200/90">
              The matcher kept this separate because confidence did not pass the
              conservative auto-merge threshold. Candidate incident:{" "}
              <Link
                href={`/incidents/${possibleDuplicateIncident.id}`}
                className="font-semibold underline hover:text-white"
              >
                {possibleDuplicateIncident.title}
              </Link>{" "}
              ({possibleDuplicateIncident.location_normalized} &middot;{" "}
              {possibleDuplicateIncident.status}).
            </p>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={incident.status} />
              <UrgencyBadge urgency={incident.urgency} />
              <CategoryBadge category={incident.category} />
              {incident.is_demo && <DemoBadge />}
              {incident.safety_flagged && <SafetyReviewBadge />}
            </div>

            <h1 className="mt-4 text-2xl font-bold text-slate-100">
              {incident.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {incident.summary}
            </p>

            <div className="mt-5 grid gap-4 border-t border-slate-800 pt-4 text-sm sm:grid-cols-3">
              <div className="flex items-center gap-2 text-slate-300">
                <MapPin className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <div>
                  <span className="block text-[11px] uppercase text-slate-500">
                    Location
                  </span>
                  <span className="font-medium">
                    {incident.location_normalized}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-slate-300">
                <FileText className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <div>
                  <span className="block text-[11px] uppercase text-slate-500">
                    Corroborating Reports
                  </span>
                  <span className="font-medium">
                    {incident.report_count} linked report
                    {incident.report_count === 1 ? "" : "s"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-slate-300">
                <Clock className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <div>
                  <span className="block text-[11px] uppercase text-slate-500">
                    Avg. AI Confidence
                  </span>
                  <span className="font-medium">
                    {avgConfidence !== null
                      ? `${Math.round(avgConfidence * 100)}%`
                      : "N/A"}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Grouping Explanation */}
          <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
              <GitMerge className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              Why Reports Were Grouped
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {incident.match_explanation ||
                "Initial report created this incident."}
            </p>
            {incident.match_score !== null && (
              <p className="mt-2 text-xs text-slate-400">
                Latest conservative match score:{" "}
                <span className="font-mono font-semibold text-cyan-300">
                  {incident.match_score.toFixed(3)}
                </span>
              </p>
            )}
          </section>

          {/* Preserved Original Reports */}
          <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <h2 className="text-base font-semibold text-slate-100">
              Original Student Reports ({reports.length})
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Every submitted report is preserved verbatim as evidence.
            </p>

            <div className="mt-4 space-y-4">
              {reports.map((rep, index) => (
                <article
                  key={rep.id}
                  className="rounded-xl border border-slate-800 bg-[#0b101b] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-cyan-300">
                        Report #{index + 1}
                      </span>
                      <ClassificationSourceBadge
                        source={rep.classification_source}
                      />
                      <UrgencyBadge urgency={rep.urgency} />
                    </div>
                    <span className="text-xs text-slate-400">
                      {formatDateTime(rep.created_at)}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-100">
                    &ldquo;{rep.description}&rdquo;
                  </p>

                  <div className="mt-3 grid gap-2 border-t border-slate-800/80 pt-3 text-xs text-slate-400 sm:grid-cols-2">
                    <div>
                      <span className="text-slate-500">Submitted location:</span>{" "}
                      <span className="text-slate-200">{rep.location_text}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Confidence:</span>{" "}
                      <span className="text-slate-200">
                        {rep.ai_confidence !== null
                          ? `${Math.round(rep.ai_confidence * 100)}%`
                          : "N/A"}
                      </span>
                    </div>
                    {rep.ai_reason && (
                      <div className="sm:col-span-2">
                        <span className="text-slate-500">Analysis note:</span>{" "}
                        <span className="text-slate-300">{rep.ai_reason}</span>
                      </div>
                    )}
                    {rep.match_explanation && (
                      <div className="sm:col-span-2">
                        <span className="text-slate-500">Grouping:</span>{" "}
                        <span className="text-slate-300">
                          {rep.match_explanation}
                        </span>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* Responder Sidebar */}
        <aside className="space-y-6">
          <SingleIncidentUrgencyNotice incident={incident} />
          <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <h2 className="text-base font-semibold text-slate-100">
              Responder Controls
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Human confirmation is required for status changes and urgency or
              category overrides.
            </p>

            {!responderAuthorized ? (
              <div className="mt-4 rounded-xl border border-slate-800 bg-[#0b101b] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                  <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Responder authorization required
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Enable Demo Responder Mode to update status or override AI
                  fields.
                </p>
                {passcodeRequired && (
                  <input
                    type="password"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Responder passcode"
                    className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  />
                )}
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={enableResponderMode}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  Enable Demo Responder Mode
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveChanges} className="mt-4 space-y-4">
                <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  Demo Responder Mode active
                </div>

                <div>
                  <label
                    htmlFor="status-select"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Lifecycle Status
                  </label>
                  <select
                    id="status-select"
                    value={statusInput}
                    onChange={(e) =>
                      setStatusInput(e.target.value as IncidentStatus)
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b101b] px-3 py-2 text-sm text-slate-100"
                  >
                    {INCIDENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="urgency-select"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Urgency Override
                  </label>
                  <select
                    id="urgency-select"
                    value={urgencyInput}
                    onChange={(e) =>
                      setUrgencyInput(e.target.value as UrgencyLevel)
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b101b] px-3 py-2 text-sm text-slate-100"
                  >
                    {URGENCY_LEVELS.map((urg) => (
                      <option key={urg} value={urg}>
                        {URGENCY_LABELS[urg]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="category-select"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Category Override
                  </label>
                  <select
                    id="category-select"
                    value={categoryInput}
                    onChange={(e) =>
                      setCategoryInput(e.target.value as ReportCategory)
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b101b] px-3 py-2 text-sm text-slate-100"
                  >
                    {REPORT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                {saveMessage && (
                  <p className="text-xs text-emerald-300">{saveMessage}</p>
                )}
                {saveError && (
                  <p className="text-xs text-red-400">{saveError}</p>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Saving...
                    </>
                  ) : (
                    "Save Responder Update"
                  )}
                </button>
              </form>
            )}
          </section>

          {/* Timeline */}
          <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <h2 className="text-base font-semibold text-slate-100">
              Incident Timeline
            </h2>
            <ol className="mt-4 space-y-3 border-l border-slate-700 pl-4 text-xs">
              <li>
                <span className="block font-semibold text-slate-200">
                  Incident Opened
                </span>
                <span className="text-slate-400">
                  {formatDateTime(incident.created_at)}
                </span>
              </li>
              {reports.map((r, idx) => (
                <li key={r.id}>
                  <span className="block font-medium text-slate-300">
                    Report #{idx + 1} recorded
                  </span>
                  <span className="text-slate-400">
                    {formatDateTime(r.created_at)}
                  </span>
                </li>
              ))}
              <li>
                <span className="block font-medium text-slate-300">
                  Last Updated
                </span>
                <span className="text-slate-400">
                  {formatDateTime(incident.updated_at)}
                </span>
              </li>
              <li>
                <span className="block font-semibold text-slate-200">
                  {incident.resolved_at
                    ? "Resolved by Human Responder"
                    : "Resolution Pending Human Verification"}
                </span>
                <span className="text-slate-400">
                  {incident.resolved_at
                    ? formatDateTime(incident.resolved_at)
                    : "Open / In Progress"}
                </span>
              </li>
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function IncidentDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-400">
          Loading incident details...
        </div>
      }
    >
      <IncidentDetailContent />
    </Suspense>
  );
}
