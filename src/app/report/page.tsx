"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  GitMerge,
  Loader2,
  PlusCircle,
  ShieldAlert,
} from "lucide-react";
import {
  ClassificationSourceBadge,
  SafetyReviewBadge,
  UrgencyBadge,
} from "@/components/Badges";
import {
  CATEGORY_LABELS,
  CreateReportResponse,
  REPORT_CATEGORIES,
  ReportCategory,
} from "@/lib/types";

const QUICK_LOCATIONS = [
  "CS Block A",
  "Lecture Hall 2",
  "Library Ground Floor",
  "Main Cafeteria",
];

export default function ReportPage() {
  const [category, setCategory] = useState<ReportCategory | "">("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    category?: string;
    location?: string;
    description?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateReportResponse | null>(null);

  function validateClient(): boolean {
    const errors: typeof fieldErrors = {};
    if (!category) {
      errors.category = "Please select an issue category.";
    }
    if (location.trim().length < 2) {
      errors.location =
        "Please enter the campus building or location (at least 2 characters).";
    }
    if (description.trim().length < 10) {
      errors.description =
        "Please describe the issue in at least 10 characters.";
    } else if (description.trim().length > 2000) {
      errors.description = "Description must be 2000 characters or fewer.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    setServerError(null);
    if (!validateClient()) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          location: location.trim(),
          description: description.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        if (data.details) {
          setFieldErrors({
            category: data.details.category?.[0],
            location: data.details.location?.[0],
            description: data.details.description?.[0],
          });
        }
        setServerError(data.error || "Unable to submit report.");
        return;
      }

      setResult(data as CreateReportResponse);
    } catch {
      setServerError(
        "Network error while submitting your report. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setCategory("");
    setLocation("");
    setDescription("");
    setFieldErrors({});
    setServerError(null);
    setResult(null);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
          Report a Campus Issue
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Submit a campus issue in under a minute. CampusPulse classifies your
          report and checks if other students already reported the same incident.
        </p>
      </div>

      {/* Privacy Warning */}
      <div
        role="note"
        className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-amber-200"
      >
        <ShieldAlert
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-400"
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold text-amber-100">Privacy &amp; Safety Notice</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-200/90">
            Do not include personal, medical, or sensitive information (such as
            names, student IDs, phone numbers, or unverified allegations about
            individuals). For life-threatening emergencies, contact campus
            security directly.
          </p>
        </div>
      </div>

      {result ? (
        <section
          aria-live="polite"
          className="rounded-2xl border border-emerald-500/40 bg-[#111827] p-6 sm:p-8"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-xl font-semibold text-slate-100">
                Report Received
              </h2>
              <p className="mt-1 text-sm text-slate-300">{result.message}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 rounded-xl border border-slate-800 bg-[#0b101b] p-4 sm:grid-cols-2">
            <div>
              <span className="text-xs uppercase tracking-wider text-slate-400">
                Report Reference ID
              </span>
              <p className="mt-1 font-mono text-xs text-cyan-300 break-all">
                {result.reportId}
              </p>
            </div>
            <div>
              <span className="text-xs uppercase tracking-wider text-slate-400">
                Incident Status
              </span>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-100">
                {result.groupedWithExisting ? (
                  <>
                    <GitMerge
                      className="h-4 w-4 text-cyan-400"
                      aria-hidden="true"
                    />
                    Linked to existing incident
                  </>
                ) : (
                  <>
                    <PlusCircle
                      className="h-4 w-4 text-emerald-400"
                      aria-hidden="true"
                    />
                    Created new incident
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-800 bg-[#0b101b] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <ClassificationSourceBadge source={result.classificationSource} />
              <UrgencyBadge urgency={result.classification.urgency} />
              {result.safetyFlagged && <SafetyReviewBadge />}
            </div>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-400">Normalized Location</dt>
                <dd className="font-medium text-slate-100">
                  {result.classification.location_normalized}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">
                  Classification Confidence
                </dt>
                <dd className="font-medium text-slate-100">
                  {Math.round(result.classification.confidence * 100)}%
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-400">Advisory Summary</dt>
                <dd className="text-slate-200">
                  {result.classification.summary}
                </dd>
              </div>
              {result.matchExplanation && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-400">
                    Duplicate Grouping Analysis
                    {result.matchScore !== null &&
                      ` (score: ${result.matchScore.toFixed(2)})`}
                  </dt>
                  <dd className="text-slate-300">{result.matchExplanation}</dd>
                </div>
              )}
            </dl>

            <p className="mt-3 text-xs text-slate-400">
              {result.providerMessage}
            </p>
            {result.storageNotice && (
              <p className="mt-1 text-xs text-indigo-300">
                Storage notice: {result.storageNotice}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href={`/incidents/${result.incidentId}`}
              className="inline-flex items-center justify-center rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              View Linked Incident
            </Link>
            <Link
              href="/complainer"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-800 transition-colors"
            >
              My Complainer Dashboard
            </Link>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              Submit Another Report
            </button>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-slate-800 bg-[#111827] p-6 sm:p-8"
        >
          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-200"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                aria-hidden="true"
              />
              <span>{serverError}</span>
            </div>
          )}

          {/* Category */}
          <div className="mb-5">
            <label
              htmlFor="category"
              className="block text-sm font-medium text-slate-200"
            >
              Category <span className="text-red-400">*</span>
            </label>
            <select
              id="category"
              name="category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as ReportCategory | "");
                setFieldErrors((prev) => ({ ...prev, category: undefined }));
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b101b] px-3.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400"
              required
            >
              <option value="">Select an issue category...</option>
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            {fieldErrors.category && (
              <p className="mt-1.5 text-xs text-red-400">
                {fieldErrors.category}
              </p>
            )}
          </div>

          {/* Building / Location */}
          <div className="mb-5">
            <label
              htmlFor="location"
              className="block text-sm font-medium text-slate-200"
            >
              Campus Building / Location <span className="text-red-400">*</span>
            </label>
            <input
              id="location"
              name="location"
              type="text"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setFieldErrors((prev) => ({ ...prev, location: undefined }));
              }}
              placeholder="e.g., CS Block A, Lecture Hall 2, Library Ground Floor"
              maxLength={120}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b101b] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
              required
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500">Quick fill:</span>
              {QUICK_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    setLocation(loc);
                    setFieldErrors((prev) => ({ ...prev, location: undefined }));
                  }}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
                >
                  {loc}
                </button>
              ))}
            </div>
            {fieldErrors.location && (
              <p className="mt-1.5 text-xs text-red-400">
                {fieldErrors.location}
              </p>
            )}
          </div>

          {/* Description */}
          <div className="mb-6">
            <div className="flex items-center justify-between">
              <label
                htmlFor="description"
                className="block text-sm font-medium text-slate-200"
              >
                Issue Description <span className="text-red-400">*</span>
              </label>
              <span className="text-xs text-slate-500">
                {description.length}/2000
              </span>
            </div>
            <textarea
              id="description"
              name="description"
              rows={5}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setFieldErrors((prev) => ({ ...prev, description: undefined }));
              }}
              placeholder="Describe what happened, which room or area is affected, and any helpful context..."
              maxLength={2000}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b101b] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
              required
            />
            {fieldErrors.description && (
              <p className="mt-1.5 text-xs text-red-400">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400">
              Original report text is preserved for responder verification.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Submitting &amp; Analyzing...
                </>
              ) : (
                "Submit Report"
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
