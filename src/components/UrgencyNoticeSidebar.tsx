import React from "react";
import Link from "next/link";
import {
  AlertOctagon,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Info,
  ShieldAlert,
} from "lucide-react";
import { DemoBadge, UrgencyBadge } from "@/components/Badges";
import { IncidentRecord, URGENCY_RANK, UrgencyLevel } from "@/lib/types";

interface UrgencyNoticeSidebarProps {
  incidents: IncidentRecord[];
}

function getNoticeMeta(urgency: UrgencyLevel) {
  switch (urgency) {
    case "critical":
      return {
        heading: "Critical Safety / Emergency Notice",
        guidance:
          "Immediate human responder verification required. Dispatch campus safety/facilities and avoid assuming resolution until inspected on-site.",
        border: "border-red-500/50 bg-red-500/10",
        titleColor: "text-red-200",
        icon: <AlertOctagon className="h-4 w-4 text-red-400" aria-hidden="true" />,
      };
    case "high":
      return {
        heading: "High-Priority Disruption Notice",
        guidance:
          "Major service impact affecting a building or multiple students. Prioritize investigation and keep status updated.",
        border: "border-orange-500/45 bg-orange-500/10",
        titleColor: "text-orange-200",
        icon: <AlertTriangle className="h-4 w-4 text-orange-400" aria-hidden="true" />,
      };
    case "medium":
      return {
        heading: "Localized Service Advisory",
        guidance:
          "Localized issue reported in a specific room or area. Schedule maintenance review.",
        border: "border-cyan-500/40 bg-cyan-500/10",
        titleColor: "text-cyan-200",
        icon: <Info className="h-4 w-4 text-cyan-400" aria-hidden="true" />,
      };
    case "low":
      return {
        heading: "Low-Urgency Routine Notice",
        guidance:
          "Minor or routine concern. Monitor for additional corroborating reports.",
        border: "border-slate-700 bg-slate-900/80",
        titleColor: "text-slate-200",
        icon: <Info className="h-4 w-4 text-slate-400" aria-hidden="true" />,
      };
  }
}

export function UrgencyNoticeSidebar({
  incidents,
}: UrgencyNoticeSidebarProps) {
  const activeIncidents = [...incidents]
    .filter((inc) => inc.status === "open" || inc.status === "investigating")
    .sort((a, b) => {
      const rankDiff = URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency];
      if (rankDiff !== 0) return rankDiff;
      return (
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    });

  const highestUrgency: UrgencyLevel | null =
    activeIncidents.length > 0 ? activeIncidents[0].urgency : null;

  const criticalCount = activeIncidents.filter(
    (i) => i.urgency === "critical"
  ).length;
  const highCount = activeIncidents.filter((i) => i.urgency === "high").length;
  const mediumCount = activeIncidents.filter(
    (i) => i.urgency === "medium"
  ).length;
  const lowCount = activeIncidents.filter((i) => i.urgency === "low").length;

  const topMeta = highestUrgency ? getNoticeMeta(highestUrgency) : null;

  return (
    <aside
      aria-label="Urgency-based campus notices"
      className="space-y-4"
    >
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <BellRing className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Urgency Notices
          </h2>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-300">
            {activeIncidents.length} active
          </span>
        </div>

        <p className="mt-1.5 text-xs text-slate-400">
          Issued from active open and investigating incidents by highest
          urgency tier.
        </p>

        {/* Top Tier Summary Banner */}
        {topMeta ? (
          <div className={`mt-4 rounded-xl border p-3.5 ${topMeta.border}`}>
            <div className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0">{topMeta.icon}</span>
              <div>
                <p className={`text-xs font-semibold ${topMeta.titleColor}`}>
                  {topMeta.heading}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {topMeta.guidance}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5">
            <div className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-semibold text-emerald-200">
                  No Active Incident Notices
                </p>
                <p className="mt-1 text-xs text-emerald-200/80">
                  All matching incidents are currently resolved.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tier Breakdown */}
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-2.5 py-2">
            <span className="block text-[10px] uppercase text-red-300">
              Critical
            </span>
            <span className="font-mono text-base font-bold text-red-200">
              {criticalCount}
            </span>
          </div>
          <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 px-2.5 py-2">
            <span className="block text-[10px] uppercase text-orange-300">
              High
            </span>
            <span className="font-mono text-base font-bold text-orange-200">
              {highCount}
            </span>
          </div>
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 px-2.5 py-2">
            <span className="block text-[10px] uppercase text-cyan-300">
              Medium
            </span>
            <span className="font-mono text-base font-bold text-cyan-200">
              {mediumCount}
            </span>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/60 px-2.5 py-2">
            <span className="block text-[10px] uppercase text-slate-400">
              Low
            </span>
            <span className="font-mono text-base font-bold text-slate-200">
              {lowCount}
            </span>
          </div>
        </div>

        {/* Individual Active Urgency Notices */}
        {activeIncidents.length > 0 && (
          <div className="mt-4 space-y-2.5 border-t border-slate-800 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Active Bulletins
            </p>
            {activeIncidents.slice(0, 5).map((inc) => {
              const meta = getNoticeMeta(inc.urgency);
              return (
                <Link
                  key={inc.id}
                  href={`/incidents/${inc.id}`}
                  className={`block rounded-xl border p-3 transition-colors hover:border-cyan-400/60 ${meta.border}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <UrgencyBadge urgency={inc.urgency} />
                    {inc.is_demo && <DemoBadge />}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-100">
                    {inc.title}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-300">
                    {inc.location_normalized} &middot; {inc.report_count} report
                    {inc.report_count === 1 ? "" : "s"}
                  </p>
                  {inc.safety_flagged && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-red-300">
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      Safety review required
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}

export function SingleIncidentUrgencyNotice({
  incident,
}: {
  incident: IncidentRecord;
}) {
  if (incident.status === "resolved") {
    return (
      <section className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5">
        <div className="flex items-start gap-2.5">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-semibold text-emerald-200">
              Resolution Notice
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-emerald-100/85">
              This incident was verified and marked resolved by a human
              responder. Original reports remain preserved for auditability.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const meta = getNoticeMeta(incident.urgency);
  return (
    <section className={`rounded-2xl border p-5 ${meta.border}`}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0">{meta.icon}</span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={`text-sm font-semibold ${meta.titleColor}`}>
              {meta.heading}
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
            {meta.guidance}
          </p>
          <p className="mt-2 text-[11px] text-slate-300">
            Location:{" "}
            <strong className="text-slate-100">
              {incident.location_normalized}
            </strong>{" "}
            &middot; Evidence: {incident.report_count} report
            {incident.report_count === 1 ? "" : "s"}
          </p>
        </div>
      </div>
    </section>
  );
}
