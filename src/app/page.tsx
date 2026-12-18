import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  GitMerge,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      {/* Hero */}
      <section className="rounded-2xl border border-slate-800 bg-[#111827] p-7 sm:p-10 lg:p-12">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Campus Incident Intelligence Platform
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-100 sm:text-4xl lg:text-5xl">
            Many reports. One clear picture.{" "}
            <span className="text-cyan-400">Faster campus response.</span>
          </h1>

          <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
            CampusPulse transforms scattered student complaints into organized,
            evidence-aware incidents. Instead of responders reading dozens of
            duplicate messages, related reports are conservatively grouped,
            prioritized with transparent rules, and tracked through human
            resolution.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/report"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Report an Issue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              href="/complainer"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-100 hover:border-cyan-500/50 hover:bg-slate-800 transition-colors"
            >
              Complainer Dashboard
            </Link>

            <Link
              href="/admin"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-100 hover:border-cyan-500/50 hover:bg-slate-800 transition-colors"
            >
              <LayoutDashboard className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              Admin Interface
            </Link>
          </div>
        </div>

        <div className="mt-8 rounded-lg border border-slate-800 bg-[#0c121e] px-4 py-3 text-xs text-slate-400">
          <strong className="font-semibold text-slate-200">
            MVP Demo Notice:
          </strong>{" "}
          Seeded demonstration incidents on the command center are fictional
          samples explicitly labeled <span className="text-indigo-300 font-semibold">DEMO DATA</span>.
          Original student reports are always preserved and never auto-resolved
          by AI.
        </div>
      </section>

      {/* 3-Step Flow */}
      <section className="mt-12" aria-labelledby="how-it-works-heading">
        <div className="mb-6">
          <h2
            id="how-it-works-heading"
            className="text-xl font-semibold text-slate-100 sm:text-2xl"
          >
            How CampusPulse works
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Every complaint becomes traceable operational evidence—without
            discarding original submissions.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <article className="rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                <FilePlus2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-mono font-semibold text-slate-500">
                STEP 01
              </span>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-100">
              1. Report an issue
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Students select an issue category, specify the campus building or
              area, and describe the problem in plain language—no personal
              information required.
            </p>
          </article>

          <article className="rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                <GitMerge className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-mono font-semibold text-slate-500">
                STEP 02
              </span>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-100">
              2. AI identifies and groups related reports
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Server-side classification normalizes locations and extracts
              structured signals. Conservative matching links clear duplicates to
              open incidents and flags uncertain matches for human review.
            </p>
          </article>

          <article className="rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-mono font-semibold text-slate-500">
                STEP 03
              </span>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-100">
              3. Campus responders investigate and resolve incidents
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Responders review grouped evidence, verify urgency or category
              overrides, and advance status from{" "}
              <span className="text-slate-200 font-medium">Open</span> to{" "}
              <span className="text-slate-200 font-medium">Investigating</span>{" "}
              to{" "}
              <span className="text-slate-200 font-medium">Resolved</span>.
            </p>
          </article>
        </div>
      </section>

      {/* Guardrails */}
      <section className="mt-10 rounded-xl border border-slate-800 bg-[#111827] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Built with Human-in-the-Loop Safeguards
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                AI suggestions are advisory only. Safety-related reports are
                flagged for immediate human review, original evidence is never
                deleted, and only campus responders can mark an incident
                resolved.
              </p>
            </div>
          </div>
          <Link
            href="/report"
            className="shrink-0 text-sm font-medium text-cyan-400 hover:text-cyan-300"
          >
            Submit a report &rarr;
          </Link>
        </div>
      </section>
    </div>
  );
}
