// @vitest-environment node
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { syncSheets } from "./sync-data.mjs";

const header = "cityId,livability,economy,safety,wellbeing,environment,hospitality,digital";
const weeklyFile = "dynamicWeeklyData.ts";
const rankingFile = "dynamicCityData.ts";
const weeklyHeader = [
  "weekOf", "trendingCityId",
  ...["trendingNote", "searchPhrase", "searchDelta", "headlineTitle", "headlineGloss"]
    .flatMap(field => ["En", "Th", "Zh"].map(locale => field + locale)),
  "headlineUrl",
].join(",");
const weeklyRow = week => [
  week, "phuket", '"Notes on ""city data"""',
  ...Array.from({ length: 14 }, () => "Source note"),
  "https://example.org/source",
].join(",");
const currentWeekly = 'export const WEEKLY_DIGEST_DATA = { weekOf: "2026-10-25" };\n';
const currentRanking = "export const RANKING_OVERRIDES = {};\n";
let directory;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "sciti-sync-test-"));
  writeFileSync(join(directory, weeklyFile), currentWeekly);
  writeFileSync(join(directory, rankingFile), currentRanking);
});

afterEach(() => {
  rmSync(directory, { recursive: true });
});

function syncFixture(ranking, weekly) {
  return syncSheets({
    directory,
    today: "2026-11-29",
    rankingUrl: ranking && "ranking",
    weeklyUrl: weekly && "weekly",
    fetchSheet: async (name, { signal }) => {
      expect(signal.aborted).toBe(false);
      return new Response(name === "weekly" ? weekly : ranking);
    },
  });
}

describe("SCITI sheet validation", () => {
  it("selects the latest dated digest and safely preserves quoted text and a zero score", async () => {
    const ranking = `${header}\nphuket,0,1,2.5,3,4,5,6\n`;
    const weekly = `${weeklyHeader}\n${weeklyRow("2026-11-01")}\n${weeklyRow("2026-11-08")}`;
    await expect(syncFixture(ranking, weekly)).resolves.toEqual([weeklyFile, rankingFile]);
    const digest = readFileSync(join(directory, weeklyFile), "utf8");
    expect(digest).toContain('"weekOf": "2026-11-08"');
    expect(digest).toContain(JSON.stringify('Notes on "city data"'));
    expect(readFileSync(join(directory, rankingFile), "utf8")).toContain('"livability": 0');
    await expect(syncFixture(ranking, weekly)).resolves.toEqual([]);
  });

  it.each([
    ["a score with trailing text", "phuket,12ms,1,2,3,4,5,6"],
    ["a missing score", "phuket,,1,2,3,4,5,6"],
    ["an out-of-range score", "phuket,101,1,2,3,4,5,6"],
    ["an unknown city", "unknown-city,0,1,2,3,4,5,6"],
    ["duplicate city rows", "phuket,0,1,2,3,4,5,6\nphuket,1,1,2,3,4,5,6"],
  ])("keeps both previous files on %s", async (_, row) => {
    await expect(syncFixture(`${header}\n${row}`, `${weeklyHeader}\n${weeklyRow("2026-11-08")}`)).rejects.toThrow();
    expect(readFileSync(join(directory, weeklyFile), "utf8")).toBe(currentWeekly);
    expect(readFileSync(join(directory, rankingFile), "utf8")).toBe(currentRanking);
    expect(readdirSync(directory).sort()).toEqual([rankingFile, weeklyFile].sort());
  });

  it("rejects a stale weekly replacement and a partial ranking replacement", async () => {
    const phuket = "phuket,0,1,2,3,4,5,6";
    await expect(syncFixture(null, `${weeklyHeader}\n${weeklyRow("2026-10-18")}`)).rejects.toThrow("newer selection");
    await syncFixture(`${header}\n${phuket}`);
    const published = readFileSync(join(directory, rankingFile), "utf8");
    await expect(syncFixture(`${header}\nsamyan,0,1,2,3,4,5,6`)).rejects.toThrow("omits previously published");
    expect(readFileSync(join(directory, rankingFile), "utf8")).toBe(published);
  });
});
