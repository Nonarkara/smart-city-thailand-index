import { assignTier, computeComposite, SCORING_PILLARS } from "./scoring";
import type { CityScores } from "./types";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isWireCity(value: unknown): boolean {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id
    || typeof value.nameEn !== "string" || typeof value.nameTh !== "string"
    || typeof value.province !== "string" || typeof value.region !== "string"
    || !isRecord(value.metrics) || !Array.isArray(value.highlights)
    || !value.highlights.every(item => typeof item === "string")
    || !Array.isArray(value.keyMetrics) || !isRecord(value.freshness)
    || !isRecord(value.shortTailoredNote)) return false;

  if (value.status === "registered") {
    return value.assessmentStatus === "unassessed" && value.tier === null
      && value.compositeScore === null && value.scores === null && value.financeSignal === null;
  }

  if ((value.status !== "certified" && value.status !== "promotion")
    || value.assessmentStatus !== "curated_estimate" || !isRecord(value.financeSignal)
    || !isRecord(value.scores)) return false;

  const scores = value.scores;
  if (!SCORING_PILLARS.every(key => {
    const score = scores[key];
    return typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 100;
  })) return false;
  const composite = computeComposite(scores as unknown as CityScores);
  return value.compositeScore === composite && value.tier === assignTier(composite);
}

export function matchesReleaseIds(ids: readonly string[], expected: ReadonlySet<string>) {
  return expected.size > 0 && ids.length === expected.size
    && new Set(ids).size === ids.length && ids.every(id => expected.has(id));
}
