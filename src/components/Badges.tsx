import React from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  Search,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  ClassificationSource,
  IncidentStatus,
  ReportCategory,
  STATUS_LABELS,
  URGENCY_LABELS,
  UrgencyLevel,
} from "@/lib/types";

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const styles: Record<IncidentStatus, string> = {
    open: "border-sky-500/40 bg-sky-500/10 text-sky-300",
    investigating: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    resolved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  };

  const icons: Record<IncidentStatus, React.ReactNode> = {
    open: <Clock className="h-3.5 w-3.5" aria-hidden="true" />,
    investigating: <Search className="h-3.5 w-3.5" aria-hidden="true" />,
    resolved: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {icons[status]}
      {STATUS_LABELS[status]}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel }) {
  const styles: Record<UrgencyLevel, string> = {
    low: "border-slate-600/60 bg-slate-800/80 text-slate-300",
    medium: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300",
    high: "border-orange-500/50 bg-orange-500/15 text-orange-300",
    critical: "border-red-500/60 bg-red-500/15 text-red-300",
  };

  const icons: Record<UrgencyLevel, React.ReactNode> = {
    low: null,
    medium: null,
    high: <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />,
    critical: <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${styles[urgency]}`}
    >
      {icons[urgency]}
      {URGENCY_LABELS[urgency]}
    </span>
  );
}

export function CategoryBadge({ category }: { category: ReportCategory }) {
  return (
    <span className="inline-flex items-center rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 text-xs font-medium text-slate-200">
      {CATEGORY_LABELS[category]}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span
      title="Seeded fictional demonstration record"
      className="inline-flex items-center gap-1 rounded-md border border-indigo-400/40 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-300"
    >
      <FlaskConical className="h-3 w-3" aria-hidden="true" />
      DEMO DATA
    </span>
  );
}

export function SafetyReviewBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-red-500/50 bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-200">
      <ShieldAlert className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
      Human Safety Review Required
    </span>
  );
}

export function ClassificationSourceBadge({
  source,
}: {
  source: ClassificationSource;
}) {
  if (source === "ai") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-xs font-medium text-cyan-300">
        <Sparkles className="h-3 w-3" aria-hidden="true" />
        DNotifier AI
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
      <Wrench className="h-3 w-3" aria-hidden="true" />
      Deterministic Fallback
    </span>
  );
}
