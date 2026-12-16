/**
 * The 118-city CSV offered on /, /methodology and /audit.
 *
 * It is a static snapshot in public/, so nothing regenerates it when the
 * registry changes — and it had not been touched since it was committed. It
 * published the registry's default baseline (39.5 / gamma / 40-40-40-40-40-40-30)
 * as if 69 registered promotion zones had been measured, which ranked
 * wangchan-valley — a real, assessed city at 28.5 — last of 118, below 69 zones
 * nobody scored. context.md and docs/audits/2026-10-28-city-introductions.md
 * both rule that registered profiles omit the numeric assessment, and
 * /api/exports/cities-summary.csv already did. The download did not.
 *
 * This pins the file to the same rule the API follows.
 */
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { getCitySummaries } from "./cityCdp";

const BLANKED = [
  "rank",
  "tier",
  "composite_score",
  "livability",
  "economy",
  "safety",
  "wellbeing",
  "environment",
  "hospitality",
  "digital",
];

function readDownload() {
  const text = readFileSync("public/downloads/SCITI-2026-cities-dataset.csv", "utf8").replace(/^\uFEFF/, "");
  return parse(text, { columns: true, bom: false, skip_empty_lines: true }) as Record<string, string>[];
}

it("gives every unassessed promotion zone no score, no tier and no rank", () => {
  const rows = readDownload();
  expect(rows).toHaveLength(118);

  const summaries = getCitySummaries();
  expect(summaries).toHaveLength(118);
  const byId = new Map(summaries.map(city => [city.id, city]));

  let unassessed = 0;
  for (const row of rows) {
    const city = byId.get(row.id);
    expect(city, `download row ${row.id} has no matching record`).toBeDefined();

    if (city!.assessmentStatus === "unassessed") {
      unassessed++;
      expect(row.assessment_status, `${row.id} assessment_status`).toBe("unassessed");
      for (const field of BLANKED) {
        expect(row[field], `${row.id}.${field} carries a value for an unassessed zone`).toBe("");
      }
      // The row must still say, in words, why it has no number.
      expect(row.tagline_en, `${row.id} lost its disclosure`).toMatch(/awaiting sufficient data/i);
    } else {
      expect(row.assessment_status, `${row.id} assessment_status`).toBe("curated_estimate");
      expect(Number(row.composite_score), `${row.id} composite_score drifts from the assessed record`).toBe(city!.compositeScore);
      expect(row.tier, `${row.id} tier`).toBe(city!.tier);
    }
  }

  expect(unassessed, "the registry's 69 registered zones").toBe(69);
});

it("ranks only the assessed cities, 1 to 49, with no gaps", () => {
  const rows = readDownload();
  const ranked = rows.filter(row => row.rank !== "").map(row => Number(row.rank)).sort((a, b) => a - b);

  expect(ranked).toHaveLength(49);
  expect(ranked[0]).toBe(1);
  expect(ranked[ranked.length - 1]).toBe(49);
  ranked.forEach((rank, i) => expect(rank, `rank at position ${i}`).toBe(i + 1));

  // The baseline is gone from the file entirely, not merely relabelled.
  const text = readFileSync("public/downloads/SCITI-2026-cities-dataset.csv", "utf8");
  expect(text, "the registry default baseline is still published").not.toMatch(/39\.5/);
});
