import { z } from "zod";
import {
  ClassificationEnvelope,
  ClassificationResult,
  REPORT_CATEGORIES,
  ReportCategory,
  URGENCY_LEVELS,
  UrgencyLevel,
} from "@/lib/types";

if (typeof window !== "undefined") {
  throw new Error("DNotifier classification module must only run on the server.");
}

export const ClassificationSchema = z.object({
  category: z.enum(REPORT_CATEGORIES),
  summary: z.string().min(3).max(240),
  location_normalized: z.string().min(2).max(120),
  urgency: z.enum(URGENCY_LEVELS),
  keywords: z.array(z.string().min(1).max(40)).min(1).max(12),
  possible_duplicate_search_text: z.string().min(2).max(300),
  confidence: z.number().min(0).max(1),
  reason: z.string().min(3).max(400),
});

/**
 * Normalizes campus building/location names so differently phrased descriptions
 * of the same location can be compared reliably.
 */
export function normalizeLocation(rawLocation: string): string {
  const cleaned = rawLocation
    .replace(/\s+/g, " ")
    .replace(/[.,]+$/g, "")
    .trim();

  const lower = cleaned.toLowerCase();

  // Canonical mappings for common campus aliases (including PRD demo locations)
  if (
    /\b(cs|computer\s*science)\b/.test(lower) &&
    /\b(block\s*a|blk\s*a|building|bldg|dept|department)\b/.test(lower)
  ) {
    if (/\bblock\s*b\b|\bblk\s*b\b/.test(lower)) {
      return "CS Block B";
    }
    return "CS Block A";
  }

  if (/\blecture\s*hall\s*2\b|\blh[-\s]*2\b/.test(lower)) {
    return "Lecture Hall 2";
  }
  if (/\blecture\s*hall\s*1\b|\blh[-\s]*1\b/.test(lower)) {
    return "Lecture Hall 1";
  }

  if (
    /\blibrary\b/.test(lower) &&
    /\b(ground|1st|first|entrance|lobby)\b/.test(lower)
  ) {
    return "Library Ground Floor";
  }

  if (/\b(main\s*)?(cafeteria|canteen|mess|food\s*court)\b/.test(lower)) {
    return "Main Cafeteria";
  }

  // Title-case fallback preserving acronyms like CS, IT, AV, LH
  return cleaned
    .split(" ")
    .map((word) => {
      if (/^[A-Z0-9]{2,4}$/.test(word)) return word;
      if (/^(cs|it|av|lh|ee|me|ce)$/i.test(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

const STOP_WORDS = new Set([
  "the",
  "is",
  "are",
  "was",
  "were",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "and",
  "or",
  "a",
  "an",
  "not",
  "no",
  "has",
  "have",
  "been",
  "with",
  "from",
  "this",
  "that",
  "there",
  "here",
  "very",
  "right",
  "now",
  "please",
  "campus",
]);

const SYNONYM_MAP: Record<string, string> = {
  "wi-fi": "wifi",
  wireless: "wifi",
  wlan: "wifi",
  internet: "wifi",
  network: "wifi",
  connectivity: "wifi",
  connection: "wifi",
  disconnected: "outage",
  offline: "outage",
  down: "outage",
  broken: "malfunction",
  busted: "malfunction",
  dead: "malfunction",
  canteen: "cafeteria",
  mess: "cafeteria",
  crowd: "crowding",
  crowded: "crowding",
  queue: "crowding",
  line: "crowding",
  leaking: "leak",
  dripping: "leak",
  puddle: "leak",
  dispenser: "cooler",
  drinking: "water",
  power: "electricity",
  blackout: "electricity",
  outage: "outage",
  projector: "projector",
  hdmi: "projector",
  screen: "projector",
  ac: "hvac",
  fan: "cooling",
};

export function extractNormalizedKeywords(
  text: string,
  locationNormalized: string,
  category: ReportCategory
): string[] {
  const tokens = `${text} ${locationNormalized}`
    .toLowerCase()
    .replace(/wi-fi/g, "wifi")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    .map((t) => SYNONYM_MAP[t] ?? t);

  const unique = Array.from(new Set([category, ...tokens]));
  return unique.slice(0, 12);
}

/**
 * Transparent deterministic safety & urgency rules (Instructions §5, PRD §8/§10).
 * - Safety-related reports are always flagged for immediate human review.
 * - Credible physical hazards elevate urgency to critical/high.
 * - Vague wording alone never triggers critical emergency status.
 */
export function applyDeterministicRules(params: {
  selectedCategory: ReportCategory;
  description: string;
  aiResult: ClassificationResult;
}): {
  adjusted: ClassificationResult;
  safetyFlagged: boolean;
  note: string | null;
} {
  const lower = params.description.toLowerCase();
  const immediateHazardRegex =
    /\b(fire|smoke|sparks|sparking|gas\s*leak|live\s*wire|exposed\s*wire|electrocut|collapse|flooding\s*electrical|chemical\s*spill|assault|weapon|bleeding|unconscious)\b/;
  const moderateSafetyRegex =
    /\b(broken\s*glass|slippery|trip\s*hazard|dark\s*stair|broken\s*lock|door\s*won'?t\s*lock|railing|unsafe)\b/;

  const hasImmediateHazard = immediateHazardRegex.test(lower);
  const hasModerateSafety = moderateSafetyRegex.test(lower);
  const isSafetyCategory =
    params.selectedCategory === "safety" ||
    params.aiResult.category === "safety";

  let urgency: UrgencyLevel = params.aiResult.urgency;
  let safetyFlagged = isSafetyCategory || hasImmediateHazard || hasModerateSafety;
  let note: string | null = null;

  if (hasImmediateHazard) {
    urgency = "critical";
    safetyFlagged = true;
    note =
      "Elevated to CRITICAL and flagged for immediate human safety review due to credible hazard terms.";
  } else if (isSafetyCategory || hasModerateSafety) {
    if (urgency === "low" || urgency === "medium") {
      urgency = "high";
    }
    safetyFlagged = true;
    note =
      "Safety-related report flagged for immediate human review (advisory minimum urgency: high).";
  }

  return {
    adjusted: {
      ...params.aiResult,
      urgency,
    },
    safetyFlagged,
    note,
  };
}

function buildFallbackClassification(params: {
  category: ReportCategory;
  location: string;
  description: string;
}): ClassificationResult {
  const locationNormalized = normalizeLocation(params.location);
  const lower = params.description.toLowerCase();
  const keywords = extractNormalizedKeywords(
    params.description,
    locationNormalized,
    params.category
  );

  // Determine conservative baseline urgency from transparent rules
  let urgency: UrgencyLevel = "medium";
  if (
    /\b(outage|no\s+internet|no\s+wifi|wi-fi\s+is\s+not\s+working|no\s+electricity|power\s+out|blackout|overflowing|sewage)\b/.test(
      lower
    )
  ) {
    urgency = "high";
  } else if (
    /\b(minor|slow|queue|crowded|line|dirty|dusty|litter|flicker)\b/.test(lower)
  ) {
    urgency = "low";
  }

  const firstSentence = params.description
    .split(/[.!?\n]/)[0]
    ?.trim()
    .slice(0, 140);
  const summary =
    firstSentence && firstSentence.length >= 8
      ? `${firstSentence} (${locationNormalized})`
      : `${params.category.replace("_", " ")} issue reported at ${locationNormalized}`;

  const searchText = `${params.category} ${locationNormalized.toLowerCase()} ${keywords.join(" ")}`.slice(
    0,
    280
  );

  return {
    category: params.category,
    summary,
    location_normalized: locationNormalized,
    urgency,
    keywords,
    possible_duplicate_search_text: searchText,
    confidence: 0.55,
    reason:
      "Classified by deterministic fallback rules (DNotifier credentials/endpoint unavailable). Urgency and category are advisory.",
  };
}

export function hasDNotifierConfig(): boolean {
  return Boolean(
    process.env.DNOTIFIER_API_KEY?.trim() &&
      process.env.DNOTIFIER_BASE_URL?.trim() &&
      process.env.DNOTIFIER_MODEL?.trim()
  );
}

/**
 * Classifies a campus report using DNotifier when configured with official
 * credentials & endpoint, or falls back transparently to deterministic rules.
 *
 * NOTE: Official DNotifier HTTP REST endpoint schema is not supplied in the
 * current environment; no endpoints or SDK methods are invented here.
 */
export async function classifyCampusReport(params: {
  category: ReportCategory;
  location: string;
  description: string;
}): Promise<ClassificationEnvelope> {
  const configured = hasDNotifierConfig();

  if (!configured) {
    const fallback = buildFallbackClassification(params);
    const validated = ClassificationSchema.parse(fallback);
    const ruled = applyDeterministicRules({
      selectedCategory: params.category,
      description: params.description,
      aiResult: validated,
    });

    return {
      result: ruled.adjusted,
      source: "fallback",
      provider_message:
        "DNotifier API credentials (DNOTIFIER_API_KEY, DNOTIFIER_BASE_URL, DNOTIFIER_MODEL) are not configured. Using clearly labeled deterministic fallback classification.",
      safety_flagged: ruled.safetyFlagged,
      deterministic_urgency_note: ruled.note,
    };
  }

  // If credentials are provided later, invoke the configured provider endpoint
  // and validate strictly with ClassificationSchema. On any failure, fall back safely.
  try {
    const baseUrl = process.env.DNOTIFIER_BASE_URL!.replace(/\/+$/, "");
    const apiKey = process.env.DNOTIFIER_API_KEY!;
    const model = process.env.DNOTIFIER_MODEL!;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    const response = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: {
          category_hint: params.category,
          location: params.location,
          description: params.description,
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`DNotifier responded with HTTP ${response.status}`);
    }

    const rawJson: unknown = await response.json();
    const parsed = ClassificationSchema.parse(rawJson);
    const normalizedParsed: ClassificationResult = {
      ...parsed,
      location_normalized: normalizeLocation(parsed.location_normalized),
    };

    const ruled = applyDeterministicRules({
      selectedCategory: params.category,
      description: params.description,
      aiResult: normalizedParsed,
    });

    return {
      result: ruled.adjusted,
      source: "ai",
      provider_message: `Classified by DNotifier (${model}).`,
      safety_flagged: ruled.safetyFlagged,
      deterministic_urgency_note: ruled.note,
    };
  } catch (error) {
    const errMsg =
      error instanceof Error ? error.message : "Unknown provider error";
    const fallback = buildFallbackClassification(params);
    const validated = ClassificationSchema.parse(fallback);
    const ruled = applyDeterministicRules({
      selectedCategory: params.category,
      description: params.description,
      aiResult: validated,
    });

    return {
      result: ruled.adjusted,
      source: "fallback",
      provider_message: `DNotifier unavailable (${errMsg}); preserved report using deterministic fallback.`,
      safety_flagged: ruled.safetyFlagged,
      deterministic_urgency_note: ruled.note,
    };
  }
}
