export const REPORT_CATEGORIES = [
  "internet",
  "classroom_equipment",
  "electricity",
  "water",
  "cleanliness",
  "safety",
  "crowding",
  "other",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const INCIDENT_STATUSES = [
  "open",
  "investigating",
  "resolved",
] as const;

export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const URGENCY_LEVELS = [
  "low",
  "medium",
  "high",
  "critical",
] as const;

export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export type ClassificationSource = "ai" | "fallback";

export type StorageMode = "supabase" | "demo_fallback";

export type UserRole = "complainer" | "admin";

export interface AuthSessionSummary {
  authenticated: boolean;
  user: {
    id: string;
    email: string | null;
    fullName: string | null;
    role: UserRole;
  } | null;
  demoResponderActive: boolean;
}

export interface MyReportItem {
  report: ReportRecord;
  incident: Pick<
    IncidentRecord,
    | "id"
    | "title"
    | "status"
    | "urgency"
    | "category"
    | "location_normalized"
    | "report_count"
    | "updated_at"
    | "resolved_at"
  > | null;
}

export const CATEGORY_LABELS: Record<ReportCategory, string> = {
  internet: "Internet & Wi-Fi",
  classroom_equipment: "Classroom Equipment",
  electricity: "Electricity & Power",
  water: "Water & Plumbing",
  cleanliness: "Cleanliness & Sanitation",
  safety: "Safety & Hazards",
  crowding: "Crowding & Capacity",
  other: "Other Campus Issue",
};

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  open: "Open",
  investigating: "Investigating",
  resolved: "Resolved",
};

export const URGENCY_LABELS: Record<UrgencyLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const URGENCY_RANK: Record<UrgencyLevel, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export interface ClassificationResult {
  category: ReportCategory;
  summary: string;
  location_normalized: string;
  urgency: UrgencyLevel;
  keywords: string[];
  possible_duplicate_search_text: string;
  confidence: number;
  reason: string;
}

export interface ClassificationEnvelope {
  result: ClassificationResult;
  source: ClassificationSource;
  provider_message: string;
  safety_flagged: boolean;
  deterministic_urgency_note: string | null;
}

export interface ReportRecord {
  id: string;
  incident_id: string | null;
  reporter_id?: string | null;
  description: string;
  category: ReportCategory;
  location_text: string;
  location_normalized: string;
  urgency: UrgencyLevel;
  ai_summary: string | null;
  ai_confidence: number | null;
  ai_reason: string | null;
  ai_keywords: string[];
  possible_duplicate_search_text: string | null;
  classification_source: ClassificationSource;
  match_score: number | null;
  match_explanation: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface IncidentRecord {
  id: string;
  title: string;
  summary: string;
  category: ReportCategory;
  location_normalized: string;
  urgency: UrgencyLevel;
  status: IncidentStatus;
  report_count: number;
  match_explanation: string | null;
  match_score: number | null;
  possible_duplicate_of: string | null;
  safety_flagged: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface DashboardCounts {
  open: number;
  investigating: number;
  resolved: number;
  reportsToday: number;
  totalIncidents: number;
}

export interface IncidentDetailResponse {
  incident: IncidentRecord;
  reports: ReportRecord[];
  possibleDuplicateIncident: Pick<
    IncidentRecord,
    "id" | "title" | "status" | "location_normalized" | "category"
  > | null;
  storageMode: StorageMode;
  storageNotice: string | null;
}

export interface IncidentsListResponse {
  incidents: IncidentRecord[];
  counts: DashboardCounts;
  storageMode: StorageMode;
  storageNotice: string | null;
}

export interface CreateReportResponse {
  reportId: string;
  incidentId: string;
  incidentCreated: boolean;
  groupedWithExisting: boolean;
  possibleDuplicateOf: string | null;
  matchScore: number | null;
  matchExplanation: string | null;
  classification: ClassificationResult;
  classificationSource: ClassificationSource;
  providerMessage: string;
  safetyFlagged: boolean;
  storageMode: StorageMode;
  storageNotice: string | null;
  message: string;
}
