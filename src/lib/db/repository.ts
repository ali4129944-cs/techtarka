import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { buildDemoSeedData } from "@/lib/db/demo-seed";
import { findBestDuplicateIncident } from "@/lib/incidents/matcher";
import {
  ClassificationEnvelope,
  CreateReportResponse,
  DashboardCounts,
  IncidentDetailResponse,
  IncidentRecord,
  IncidentsListResponse,
  IncidentStatus,
  MyReportItem,
  ReportCategory,
  ReportRecord,
  StorageMode,
  URGENCY_RANK,
  UrgencyLevel,
} from "@/lib/types";

if (typeof window !== "undefined") {
  throw new Error("Database repository must only run on the server.");
}

interface DemoStoreState {
  incidents: IncidentRecord[];
  reports: ReportRecord[];
}

const DEMO_STORE_PATH = path.join(process.cwd(), ".campuspulse-demo-store.json");

const globalStore = globalThis as typeof globalThis & {
  __campuspulseDemoStore?: DemoStoreState;
};

function loadDemoStore(): DemoStoreState {
  if (globalStore.__campuspulseDemoStore) {
    return globalStore.__campuspulseDemoStore;
  }

  try {
    if (fs.existsSync(DEMO_STORE_PATH)) {
      const raw = fs.readFileSync(DEMO_STORE_PATH, "utf8");
      const parsed = JSON.parse(raw) as DemoStoreState;
      if (Array.isArray(parsed.incidents) && Array.isArray(parsed.reports)) {
        globalStore.__campuspulseDemoStore = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh in-memory seed if disk is unavailable
  }

  const seeded = buildDemoSeedData();
  globalStore.__campuspulseDemoStore = seeded;
  saveDemoStore(seeded);
  return seeded;
}

function saveDemoStore(state: DemoStoreState): void {
  globalStore.__campuspulseDemoStore = state;
  try {
    fs.writeFileSync(DEMO_STORE_PATH, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Read-only filesystems (e.g., serverless) keep in-memory store for the runtime
  }
}

function getSupabaseAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function resolveBackend(): Promise<{
  mode: StorageMode;
  client: SupabaseClient | null;
  notice: string | null;
}> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const hasUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
    const notice = hasUrl
      ? "Running in local DEMO fallback persistence: SUPABASE_SERVICE_ROLE_KEY is not set and/or database schema has not been verified on the server."
      : "Running in local DEMO fallback persistence: Supabase credentials are not configured.";
    return { mode: "demo_fallback", client: null, notice };
  }

  try {
    const { error } = await client
      .from("incidents")
      .select("id", { count: "exact", head: true });
    if (error) {
      return {
        mode: "demo_fallback",
        client: null,
        notice: `Supabase schema unavailable (${error.message}). Using local DEMO fallback persistence until migration 001_init_campuspulse.sql is applied.`,
      };
    }
    return { mode: "supabase", client, notice: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Connection failed";
    return {
      mode: "demo_fallback",
      client: null,
      notice: `Supabase unreachable (${msg}). Using local DEMO fallback persistence.`,
    };
  }
}

function computeDashboardCounts(
  incidents: IncidentRecord[],
  reports: ReportRecord[]
): DashboardCounts {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayTs = startOfToday.getTime();

  let open = 0;
  let investigating = 0;
  let resolved = 0;

  for (const inc of incidents) {
    if (inc.status === "open") open += 1;
    else if (inc.status === "investigating") investigating += 1;
    else if (inc.status === "resolved") resolved += 1;
  }

  const reportsToday = reports.filter(
    (r) => new Date(r.created_at).getTime() >= todayTs
  ).length;

  return {
    open,
    investigating,
    resolved,
    reportsToday,
    totalIncidents: incidents.length,
  };
}

function sortIncidentsByUrgencyThenNewest(
  incidents: IncidentRecord[]
): IncidentRecord[] {
  return [...incidents].sort((a, b) => {
    const urgencyDiff = URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency];
    if (urgencyDiff !== 0) return urgencyDiff;
    return (
      new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );
  });
}

function filterIncidents(
  incidents: IncidentRecord[],
  filters: {
    status?: string;
    category?: string;
    location?: string;
    q?: string;
  }
): IncidentRecord[] {
  const qLower = filters.q?.trim().toLowerCase() ?? "";
  const locLower = filters.location?.trim().toLowerCase() ?? "";

  return incidents.filter((inc) => {
    if (filters.status && filters.status !== "all") {
      if (inc.status !== filters.status) return false;
    }
    if (filters.category && filters.category !== "all") {
      if (inc.category !== filters.category) return false;
    }
    if (locLower) {
      if (!inc.location_normalized.toLowerCase().includes(locLower)) {
        return false;
      }
    }
    if (qLower) {
      const haystack =
        `${inc.title} ${inc.summary} ${inc.location_normalized} ${inc.category}`.toLowerCase();
      if (!haystack.includes(qLower)) return false;
    }
    return true;
  });
}

export async function listIncidents(filters: {
  status?: string;
  category?: string;
  location?: string;
  q?: string;
}): Promise<IncidentsListResponse> {
  const backend = await resolveBackend();

  if (backend.mode === "supabase" && backend.client) {
    const [{ data: incRows, error: incErr }, { data: repRows, error: repErr }] =
      await Promise.all([
        backend.client.from("incidents").select("*"),
        backend.client.from("reports").select("id, created_at"),
      ]);

    if (incErr || repErr) {
      throw new Error(
        incErr?.message || repErr?.message || "Failed to fetch incidents"
      );
    }

    const allIncidents = (incRows ?? []) as IncidentRecord[];
    const allReports = (repRows ?? []) as Pick<
      ReportRecord,
      "id" | "created_at"
    >[];

    const counts = computeDashboardCounts(
      allIncidents,
      allReports as ReportRecord[]
    );
    const filtered = sortIncidentsByUrgencyThenNewest(
      filterIncidents(allIncidents, filters)
    );

    return {
      incidents: filtered,
      counts,
      storageMode: "supabase",
      storageNotice: null,
    };
  }

  const store = loadDemoStore();
  const counts = computeDashboardCounts(store.incidents, store.reports);
  const filtered = sortIncidentsByUrgencyThenNewest(
    filterIncidents(store.incidents, filters)
  );

  return {
    incidents: filtered,
    counts,
    storageMode: "demo_fallback",
    storageNotice: backend.notice,
  };
}

function stripPrivateReportFields(report: ReportRecord): ReportRecord {
  const { reporter_id: _omitted, ...publicReport } = report;
  void _omitted;
  return publicReport;
}

export async function getIncidentDetail(
  id: string
): Promise<IncidentDetailResponse | null> {
  const backend = await resolveBackend();

  if (backend.mode === "supabase" && backend.client) {
    const { data: incident, error: incErr } = await backend.client
      .from("incidents")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (incErr) throw new Error(incErr.message);
    if (!incident) return null;

    const { data: reports, error: repErr } = await backend.client
      .from("reports")
      .select("*")
      .eq("incident_id", id)
      .order("created_at", { ascending: true });

    if (repErr) throw new Error(repErr.message);

    let possibleDuplicateIncident: IncidentDetailResponse["possibleDuplicateIncident"] =
      null;
    const typedIncident = incident as IncidentRecord;
    if (typedIncident.possible_duplicate_of) {
      const { data: dupInc } = await backend.client
        .from("incidents")
        .select("id, title, status, location_normalized, category")
        .eq("id", typedIncident.possible_duplicate_of)
        .maybeSingle();
      if (dupInc) {
        possibleDuplicateIncident =
          dupInc as IncidentDetailResponse["possibleDuplicateIncident"];
      }
    }

    return {
      incident: typedIncident,
      reports: ((reports ?? []) as ReportRecord[]).map(stripPrivateReportFields),
      possibleDuplicateIncident,
      storageMode: "supabase",
      storageNotice: null,
    };
  }

  const store = loadDemoStore();
  const incident = store.incidents.find((i) => i.id === id);
  if (!incident) return null;

  const reports = store.reports
    .filter((r) => r.incident_id === id)
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )
    .map(stripPrivateReportFields);

  const dup = incident.possible_duplicate_of
    ? store.incidents.find((i) => i.id === incident.possible_duplicate_of) ??
      null
    : null;

  return {
    incident,
    reports,
    possibleDuplicateIncident: dup
      ? {
          id: dup.id,
          title: dup.title,
          status: dup.status,
          location_normalized: dup.location_normalized,
          category: dup.category,
        }
      : null,
    storageMode: "demo_fallback",
    storageNotice: backend.notice,
  };
}

export async function updateIncidentById(
  id: string,
  patch: {
    status?: IncidentStatus;
    urgency?: UrgencyLevel;
    category?: ReportCategory;
  }
): Promise<{
  incident: IncidentRecord | null;
  storageMode: StorageMode;
  storageNotice: string | null;
}> {
  const backend = await resolveBackend();
  const nowIso = new Date().toISOString();

  if (backend.mode === "supabase" && backend.client) {
    const { data: existing, error: findErr } = await backend.client
      .from("incidents")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (findErr) throw new Error(findErr.message);
    if (!existing) {
      return { incident: null, storageMode: "supabase", storageNotice: null };
    }

    const updatePayload: Partial<IncidentRecord> = {
      updated_at: nowIso,
    };
    if (patch.status) {
      updatePayload.status = patch.status;
      updatePayload.resolved_at =
        patch.status === "resolved" ? nowIso : null;
    }
    if (patch.urgency) updatePayload.urgency = patch.urgency;
    if (patch.category) updatePayload.category = patch.category;

    const { data: updated, error: updErr } = await backend.client
      .from("incidents")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .single();

    if (updErr) throw new Error(updErr.message);

    return {
      incident: updated as IncidentRecord,
      storageMode: "supabase",
      storageNotice: null,
    };
  }

  const store = loadDemoStore();
  const idx = store.incidents.findIndex((i) => i.id === id);
  if (idx === -1) {
    return {
      incident: null,
      storageMode: "demo_fallback",
      storageNotice: backend.notice,
    };
  }

  const current = store.incidents[idx];
  const nextStatus = patch.status ?? current.status;
  const updated: IncidentRecord = {
    ...current,
    status: nextStatus,
    urgency: patch.urgency ?? current.urgency,
    category: patch.category ?? current.category,
    updated_at: nowIso,
    resolved_at:
      patch.status !== undefined
        ? nextStatus === "resolved"
          ? nowIso
          : null
        : current.resolved_at,
  };

  store.incidents[idx] = updated;
  saveDemoStore(store);

  return {
    incident: updated,
    storageMode: "demo_fallback",
    storageNotice: backend.notice,
  };
}

function buildIncidentTitle(
  classification: ClassificationEnvelope["result"]
): string {
  const cleanSummary = classification.summary.replace(/\s*\([^)]*\)\s*$/, "");
  if (cleanSummary.length >= 6 && cleanSummary.length <= 80) {
    return cleanSummary;
  }
  return `${classification.category.replace("_", " ")} issue at ${classification.location_normalized}`;
}

export async function createReportAndLinkIncident(params: {
  category: ReportCategory;
  locationText: string;
  description: string;
  envelope: ClassificationEnvelope;
  reporterId?: string | null;
}): Promise<CreateReportResponse & { duplicateSubmission?: boolean }> {
  const backend = await resolveBackend();
  const nowIso = new Date().toISOString();
  const { result: cls, source, provider_message, safety_flagged } =
    params.envelope;

  const isDuplicateRecentText = (reports: ReportRecord[]): ReportRecord | null => {
    const cutoff = Date.now() - 15_000;
    const normDesc = params.description.trim().toLowerCase();
    return (
      reports.find(
        (r) =>
          new Date(r.created_at).getTime() >= cutoff &&
          r.category === params.category &&
          r.location_normalized === cls.location_normalized &&
          r.description.trim().toLowerCase() === normDesc
      ) ?? null
    );
  };

  if (backend.mode === "supabase" && backend.client) {
    const { data: openIncRows, error: incErr } = await backend.client
      .from("incidents")
      .select("*")
      .in("status", ["open", "investigating"]);

    if (incErr) throw new Error(incErr.message);
    const candidateIncidents = (openIncRows ?? []) as IncidentRecord[];
    const candidateIds = candidateIncidents.map((i) => i.id);

    const reportsByIncident = new Map<string, ReportRecord[]>();
    let recentReports: ReportRecord[] = [];

    if (candidateIds.length > 0) {
      const { data: candReps, error: repErr } = await backend.client
        .from("reports")
        .select("*")
        .in("incident_id", candidateIds);
      if (repErr) throw new Error(repErr.message);
      recentReports = (candReps ?? []) as ReportRecord[];
      for (const rep of recentReports) {
        if (!rep.incident_id) continue;
        const arr = reportsByIncident.get(rep.incident_id) ?? [];
        arr.push(rep);
        reportsByIncident.set(rep.incident_id, arr);
      }
    }

    const recentDup = isDuplicateRecentText(recentReports);
    if (recentDup && recentDup.incident_id) {
      return {
        reportId: recentDup.id,
        incidentId: recentDup.incident_id,
        incidentCreated: false,
        groupedWithExisting: true,
        possibleDuplicateOf: null,
        matchScore: recentDup.match_score,
        matchExplanation:
          "Prevented accidental duplicate double-submission of the exact same report within 15 seconds.",
        classification: cls,
        classificationSource: source,
        providerMessage: provider_message,
        safetyFlagged: safety_flagged,
        storageMode: "supabase",
        storageNotice: null,
        duplicateSubmission: true,
        message:
          "Your identical report was already recorded moments ago. Showing existing reference.",
      };
    }

    const match = findBestDuplicateIncident({
      classification: cls,
      rawDescription: params.description,
      candidateIncidents,
      candidateReportsByIncident: reportsByIncident,
    });

    if (match.decision === "link" && match.matchedIncident) {
      const target = match.matchedIncident;
      const nextCount = target.report_count + 1;

      const { data: newReport, error: insRepErr } = await backend.client
        .from("reports")
        .insert({
          incident_id: target.id,
          ...(params.reporterId ? { reporter_id: params.reporterId } : {}),
          description: params.description,
          category: params.category,
          location_text: params.locationText,
          location_normalized: cls.location_normalized,
          urgency: cls.urgency,
          ai_summary: cls.summary,
          ai_confidence: cls.confidence,
          ai_reason: cls.reason,
          ai_keywords: cls.keywords,
          possible_duplicate_search_text: cls.possible_duplicate_search_text,
          classification_source: source,
          match_score: match.matchScore,
          match_explanation: match.explanation,
          is_demo: false,
        })
        .select("*")
        .single();

      if (insRepErr) throw new Error(insRepErr.message);

      let nextUrgency = target.urgency;
      if (URGENCY_RANK[cls.urgency] > URGENCY_RANK[target.urgency]) {
        nextUrgency = cls.urgency;
      } else if (nextCount >= 3 && target.urgency === "low") {
        nextUrgency = "medium";
      } else if (nextCount >= 3 && target.urgency === "medium") {
        nextUrgency = "high";
      }

      const { error: updIncErr } = await backend.client
        .from("incidents")
        .update({
          report_count: nextCount,
          urgency: nextUrgency,
          safety_flagged: target.safety_flagged || safety_flagged,
          match_score: match.matchScore,
          match_explanation: match.explanation,
          updated_at: nowIso,
        })
        .eq("id", target.id);

      if (updIncErr) throw new Error(updIncErr.message);

      return {
        reportId: (newReport as ReportRecord).id,
        incidentId: target.id,
        incidentCreated: false,
        groupedWithExisting: true,
        possibleDuplicateOf: null,
        matchScore: match.matchScore,
        matchExplanation: match.explanation,
        classification: cls,
        classificationSource: source,
        providerMessage: provider_message,
        safetyFlagged: target.safety_flagged || safety_flagged,
        storageMode: "supabase",
        storageNotice: null,
        message: `Report saved and linked to existing incident "${target.title}" (${nextCount} reports total).`,
      };
    }

    const possibleDupId =
      match.decision === "possible_duplicate" && match.matchedIncident
        ? match.matchedIncident.id
        : null;

    const { data: newIncident, error: insIncErr } = await backend.client
      .from("incidents")
      .insert({
        title: buildIncidentTitle(cls),
        summary: cls.summary,
        category: cls.category,
        location_normalized: cls.location_normalized,
        urgency: cls.urgency,
        status: "open",
        report_count: 1,
        match_explanation: match.explanation,
        match_score: match.matchScore > 0 ? match.matchScore : null,
        possible_duplicate_of: possibleDupId,
        safety_flagged,
        is_demo: false,
      })
      .select("*")
      .single();

    if (insIncErr) throw new Error(insIncErr.message);

    const createdIncident = newIncident as IncidentRecord;

    const { data: newReport, error: insRepErr } = await backend.client
      .from("reports")
      .insert({
        incident_id: createdIncident.id,
        ...(params.reporterId ? { reporter_id: params.reporterId } : {}),
        description: params.description,
        category: params.category,
        location_text: params.locationText,
        location_normalized: cls.location_normalized,
        urgency: cls.urgency,
        ai_summary: cls.summary,
        ai_confidence: cls.confidence,
        ai_reason: cls.reason,
        ai_keywords: cls.keywords,
        possible_duplicate_search_text: cls.possible_duplicate_search_text,
        classification_source: source,
        match_score: match.matchScore > 0 ? match.matchScore : null,
        match_explanation: match.explanation,
        is_demo: false,
      })
      .select("*")
      .single();

    if (insRepErr) throw new Error(insRepErr.message);

    return {
      reportId: (newReport as ReportRecord).id,
      incidentId: createdIncident.id,
      incidentCreated: true,
      groupedWithExisting: false,
      possibleDuplicateOf: possibleDupId,
      matchScore: match.matchScore > 0 ? match.matchScore : null,
      matchExplanation: match.explanation,
      classification: cls,
      classificationSource: source,
      providerMessage: provider_message,
      safetyFlagged: safety_flagged,
      storageMode: "supabase",
      storageNotice: null,
      message: possibleDupId
        ? "Report saved and created a new incident (flagged as a possible duplicate for human responder review)."
        : "Report saved and created a new incident for responder triage.",
    };
  }

  // Local Demo Fallback Persistence
  const store = loadDemoStore();
  const recentDup = isDuplicateRecentText(store.reports);
  if (recentDup && recentDup.incident_id) {
    return {
      reportId: recentDup.id,
      incidentId: recentDup.incident_id,
      incidentCreated: false,
      groupedWithExisting: true,
      possibleDuplicateOf: null,
      matchScore: recentDup.match_score,
      matchExplanation:
        "Prevented accidental duplicate double-submission of the exact same report within 15 seconds.",
      classification: cls,
      classificationSource: source,
      providerMessage: provider_message,
      safetyFlagged: safety_flagged,
      storageMode: "demo_fallback",
      storageNotice: backend.notice,
      duplicateSubmission: true,
      message:
        "Your identical report was already recorded moments ago. Showing existing reference.",
    };
  }

  const reportsByIncident = new Map<string, ReportRecord[]>();
  for (const rep of store.reports) {
    if (!rep.incident_id) continue;
    const arr = reportsByIncident.get(rep.incident_id) ?? [];
    arr.push(rep);
    reportsByIncident.set(rep.incident_id, arr);
  }

  const match = findBestDuplicateIncident({
    classification: cls,
    rawDescription: params.description,
    candidateIncidents: store.incidents,
    candidateReportsByIncident: reportsByIncident,
  });

  const reportId = crypto.randomUUID();

  if (match.decision === "link" && match.matchedIncident) {
    const idx = store.incidents.findIndex(
      (i) => i.id === match.matchedIncident!.id
    );
    const target = store.incidents[idx];
    const nextCount = target.report_count + 1;

    let nextUrgency = target.urgency;
    if (URGENCY_RANK[cls.urgency] > URGENCY_RANK[target.urgency]) {
      nextUrgency = cls.urgency;
    } else if (nextCount >= 3 && target.urgency === "low") {
      nextUrgency = "medium";
    } else if (nextCount >= 3 && target.urgency === "medium") {
      nextUrgency = "high";
    }

    const newReport: ReportRecord = {
      id: reportId,
      incident_id: target.id,
      reporter_id: params.reporterId ?? null,
      description: params.description,
      category: params.category,
      location_text: params.locationText,
      location_normalized: cls.location_normalized,
      urgency: cls.urgency,
      ai_summary: cls.summary,
      ai_confidence: cls.confidence,
      ai_reason: cls.reason,
      ai_keywords: cls.keywords,
      possible_duplicate_search_text: cls.possible_duplicate_search_text,
      classification_source: source,
      match_score: match.matchScore,
      match_explanation: match.explanation,
      is_demo: false,
      created_at: nowIso,
    };

    store.incidents[idx] = {
      ...target,
      report_count: nextCount,
      urgency: nextUrgency,
      safety_flagged: target.safety_flagged || safety_flagged,
      match_score: match.matchScore,
      match_explanation: match.explanation,
      updated_at: nowIso,
    };
    store.reports.push(newReport);
    saveDemoStore(store);

    return {
      reportId,
      incidentId: target.id,
      incidentCreated: false,
      groupedWithExisting: true,
      possibleDuplicateOf: null,
      matchScore: match.matchScore,
      matchExplanation: match.explanation,
      classification: cls,
      classificationSource: source,
      providerMessage: provider_message,
      safetyFlagged: target.safety_flagged || safety_flagged,
      storageMode: "demo_fallback",
      storageNotice: backend.notice,
      message: `Report saved and linked to existing incident "${target.title}" (${nextCount} reports total).`,
    };
  }

  const incidentId = crypto.randomUUID();
  const possibleDupId =
    match.decision === "possible_duplicate" && match.matchedIncident
      ? match.matchedIncident.id
      : null;

  const newIncident: IncidentRecord = {
    id: incidentId,
    title: buildIncidentTitle(cls),
    summary: cls.summary,
    category: cls.category,
    location_normalized: cls.location_normalized,
    urgency: cls.urgency,
    status: "open",
    report_count: 1,
    match_explanation: match.explanation,
    match_score: match.matchScore > 0 ? match.matchScore : null,
    possible_duplicate_of: possibleDupId,
    safety_flagged,
    is_demo: false,
    created_at: nowIso,
    updated_at: nowIso,
    resolved_at: null,
  };

  const newReport: ReportRecord = {
    id: reportId,
    incident_id: incidentId,
    reporter_id: params.reporterId ?? null,
    description: params.description,
    category: params.category,
    location_text: params.locationText,
    location_normalized: cls.location_normalized,
    urgency: cls.urgency,
    ai_summary: cls.summary,
    ai_confidence: cls.confidence,
    ai_reason: cls.reason,
    ai_keywords: cls.keywords,
    possible_duplicate_search_text: cls.possible_duplicate_search_text,
    classification_source: source,
    match_score: match.matchScore > 0 ? match.matchScore : null,
    match_explanation: match.explanation,
    is_demo: false,
    created_at: nowIso,
  };

  store.incidents.push(newIncident);
  store.reports.push(newReport);
  saveDemoStore(store);

  return {
    reportId,
    incidentId,
    incidentCreated: true,
    groupedWithExisting: false,
    possibleDuplicateOf: possibleDupId,
    matchScore: match.matchScore > 0 ? match.matchScore : null,
    matchExplanation: match.explanation,
    classification: cls,
    classificationSource: source,
    providerMessage: provider_message,
    safetyFlagged: safety_flagged,
    storageMode: "demo_fallback",
    storageNotice: backend.notice,
    message: possibleDupId
      ? "Report saved and created a new incident (flagged as a possible duplicate for human responder review)."
      : "Report saved and created a new incident for responder triage.",
  };
}

export async function listReportsByReporter(params: {
  reporterId: string;
  reportIdsFallback?: string[];
}): Promise<{
  items: MyReportItem[];
  storageMode: StorageMode;
  storageNotice: string | null;
}> {
  const backend = await resolveBackend();

  if (backend.mode === "supabase" && backend.client) {
    const { data: repRows, error: repErr } = await backend.client
      .from("reports")
      .select("*")
      .eq("reporter_id", params.reporterId)
      .order("created_at", { ascending: false });

    if (repErr) {
      throw new Error(repErr.message);
    }

    const reports = (repRows ?? []) as ReportRecord[];
    const incidentIds = Array.from(
      new Set(
        reports
          .map((r) => r.incident_id)
          .filter((id): id is string => Boolean(id))
      )
    );

    const incidentMap = new Map<string, IncidentRecord>();
    if (incidentIds.length > 0) {
      const { data: incRows, error: incErr } = await backend.client
        .from("incidents")
        .select(
          "id, title, status, urgency, category, location_normalized, report_count, updated_at, resolved_at"
        )
        .in("id", incidentIds);

      if (incErr) throw new Error(incErr.message);
      for (const inc of (incRows ?? []) as IncidentRecord[]) {
        incidentMap.set(inc.id, inc);
      }
    }

    const items: MyReportItem[] = reports.map((report) => {
      const inc = report.incident_id
        ? incidentMap.get(report.incident_id) ?? null
        : null;
      return {
        report: stripPrivateReportFields(report),
        incident: inc
          ? {
              id: inc.id,
              title: inc.title,
              status: inc.status,
              urgency: inc.urgency,
              category: inc.category,
              location_normalized: inc.location_normalized,
              report_count: inc.report_count,
              updated_at: inc.updated_at,
              resolved_at: inc.resolved_at,
            }
          : null,
      };
    });

    return {
      items,
      storageMode: "supabase",
      storageNotice: null,
    };
  }

  const store = loadDemoStore();
  const fallbackSet = new Set(params.reportIdsFallback ?? []);
  const matchingReports = store.reports
    .filter(
      (r) =>
        r.reporter_id === params.reporterId || fallbackSet.has(r.id)
    )
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  const items: MyReportItem[] = matchingReports.map((report) => {
    const inc = report.incident_id
      ? store.incidents.find((i) => i.id === report.incident_id) ?? null
      : null;
    return {
      report: stripPrivateReportFields(report),
      incident: inc
        ? {
            id: inc.id,
            title: inc.title,
            status: inc.status,
            urgency: inc.urgency,
            category: inc.category,
            location_normalized: inc.location_normalized,
            report_count: inc.report_count,
            updated_at: inc.updated_at,
            resolved_at: inc.resolved_at,
          }
        : null,
    };
  });

  return {
    items,
    storageMode: "demo_fallback",
    storageNotice: backend.notice,
  };
}
