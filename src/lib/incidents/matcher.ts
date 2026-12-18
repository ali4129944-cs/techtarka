import { extractNormalizedKeywords, normalizeLocation } from "@/lib/ai/dnotifier";
import {
  ClassificationResult,
  IncidentRecord,
  ReportCategory,
  ReportRecord,
} from "@/lib/types";

export interface DuplicateMatchDecision {
  decision: "link" | "possible_duplicate" | "new";
  matchedIncident: IncidentRecord | null;
  matchScore: number;
  explanation: string;
}

const LINK_THRESHOLD = 0.65;
const POSSIBLE_DUPLICATE_THRESHOLD = 0.44;

function tokenizeForSimilarity(
  text: string,
  locationNormalized: string,
  category: ReportCategory
): Set<string> {
  const keywords = extractNormalizedKeywords(text, locationNormalized, category);
  // Exclude pure category/location tokens when comparing issue semantics
  const locationTokens = new Set(
    locationNormalized.toLowerCase().split(/\s+/)
  );
  return new Set(
    keywords.filter((k) => k !== category && !locationTokens.has(k))
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): {
  score: number;
  overlap: string[];
} {
  if (a.size === 0 || b.size === 0) {
    return { score: 0, overlap: [] };
  }
  const overlap: string[] = [];
  for (const token of a) {
    if (b.has(token)) overlap.push(token);
  }
  const unionSize = a.size + b.size - overlap.length;
  return {
    score: unionSize > 0 ? overlap.length / unionSize : 0,
    overlap,
  };
}

function locationSimilarity(locA: string, locB: string): {
  score: number;
  exact: boolean;
} {
  const normA = normalizeLocation(locA).toLowerCase();
  const normB = normalizeLocation(locB).toLowerCase();
  if (normA === normB) return { score: 1, exact: true };

  const tokensA = new Set(normA.split(/\s+/).filter(Boolean));
  const tokensB = new Set(normB.split(/\s+/).filter(Boolean));
  const { score } = jaccardSimilarity(tokensA, tokensB);
  return { score, exact: false };
}

/**
 * Conservative duplicate incident matcher (PRD §9, Instructions §5):
 * 1. Considers ONLY open or investigating incidents.
 * 2. Requires matching category to auto-link.
 * 3. Compares normalized location and normalized issue keywords/text.
 * 4. Auto-links only above LINK_THRESHOLD; marks ambiguous mid-range scores as possible_duplicate.
 */
export function findBestDuplicateIncident(params: {
  classification: ClassificationResult;
  rawDescription: string;
  candidateIncidents: IncidentRecord[];
  candidateReportsByIncident: Map<string, ReportRecord[]>;
}): DuplicateMatchDecision {
  const eligible = params.candidateIncidents.filter(
    (inc) => inc.status === "open" || inc.status === "investigating"
  );

  if (eligible.length === 0) {
    return {
      decision: "new",
      matchedIncident: null,
      matchScore: 0,
      explanation:
        "No open or investigating incidents exist to compare against.",
    };
  }

  const incomingTokens = new Set([
    ...params.classification.keywords.filter(
      (k) => k !== params.classification.category
    ),
    ...tokenizeForSimilarity(
      `${params.rawDescription} ${params.classification.possible_duplicate_search_text}`,
      params.classification.location_normalized,
      params.classification.category
    ),
  ]);

  let bestIncident: IncidentRecord | null = null;
  let bestScore = 0;
  let bestExplanation = "";
  let bestCategoryMatches = false;
  let bestLocationExact = false;

  for (const incident of eligible) {
    const categoryMatches =
      incident.category === params.classification.category;
    const locSim = locationSimilarity(
      incident.location_normalized,
      params.classification.location_normalized
    );

    // Never auto-merge different categories or completely unrelated locations
    if (!categoryMatches && !locSim.exact) {
      continue;
    }

    const linkedReports =
      params.candidateReportsByIncident.get(incident.id) ?? [];
    const incidentTextCorpus = [
      incident.title,
      incident.summary,
      ...linkedReports.map(
        (r) => `${r.description} ${r.ai_keywords.join(" ")}`
      ),
    ].join(" ");

    const incidentTokens = tokenizeForSimilarity(
      incidentTextCorpus,
      incident.location_normalized,
      incident.category
    );

    const textSim = jaccardSimilarity(incomingTokens, incidentTokens);

    // Weighted conservative score:
    // Category match (0.30) + Normalized location (0.35) + Semantic/keyword overlap (0.35)
    const score = Number(
      (
        (categoryMatches ? 0.3 : 0) +
        locSim.score * 0.35 +
        textSim.score * 0.35
      ).toFixed(3)
    );

    if (score > bestScore) {
      bestScore = score;
      bestIncident = incident;
      bestCategoryMatches = categoryMatches;
      bestLocationExact = locSim.exact;

      const overlapText =
        textSim.overlap.length > 0
          ? textSim.overlap.slice(0, 5).join(", ")
          : "minimal keyword overlap";

      bestExplanation = categoryMatches
        ? `Category matched (${incident.category}), location similarity ${Math.round(
            locSim.score * 100
          )}% ("${incident.location_normalized}" vs "${
            params.classification.location_normalized
          }"), keyword overlap: ${overlapText} (score ${score.toFixed(2)}).`
        : `Different category (${incident.category} vs ${params.classification.category}) at same location ("${incident.location_normalized}"); keyword overlap: ${overlapText} (score ${score.toFixed(2)}).`;
    }
  }

  if (
    bestIncident &&
    bestCategoryMatches &&
    bestLocationExact &&
    bestScore >= LINK_THRESHOLD
  ) {
    return {
      decision: "link",
      matchedIncident: bestIncident,
      matchScore: bestScore,
      explanation: `Linked to existing incident: ${bestExplanation}`,
    };
  }

  if (bestIncident && bestScore >= POSSIBLE_DUPLICATE_THRESHOLD) {
    return {
      decision: "possible_duplicate",
      matchedIncident: bestIncident,
      matchScore: bestScore,
      explanation: `Possible duplicate flagged for human review (not auto-merged): ${bestExplanation}`,
    };
  }

  return {
    decision: "new",
    matchedIncident: null,
    matchScore: bestScore,
    explanation:
      bestIncident && bestScore > 0
        ? `Created new incident; closest candidate "${bestIncident.title}" scored ${bestScore.toFixed(
            2
          )} (below conservative threshold ${LINK_THRESHOLD}).`
        : "Created new incident; no existing open/investigating incident matched category and location.",
  };
}
