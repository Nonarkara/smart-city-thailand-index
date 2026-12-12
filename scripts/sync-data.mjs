import { appendFileSync, existsSync, mkdtempSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { parse } from "csv-parse/sync";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const weeklyFile = "dynamicWeeklyData.ts";
const rankingFile = "dynamicCityData.ts";
const locales = ["en", "th", "zh"];

class SheetValidationError extends Error {}

async function loadRegistry() {
  const { outputFiles } = await build({
    stdin: {
      contents: 'export { allCities } from "./src/cityData.ts"; export { PILLAR_WEIGHTS } from "./src/types.ts";',
      resolveDir: projectRoot,
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "esm",
    write: false,
    logLevel: "silent",
  });
  const bundle = Buffer.from(outputFiles[0].contents).toString("base64");
  const { allCities, PILLAR_WEIGHTS } = await import(`data:text/javascript;base64,${bundle}`);
  return {
    cityIds: new Set(allCities.map(city => city.id)),
    assessedIds: new Set(allCities.filter(city => city.status !== "registered").map(city => city.id)),
    pillars: Object.keys(PILLAR_WEIGHTS),
  };
}

async function fetchCsv(url, label, fetchSheet) {
  const response = await fetchSheet(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new SheetValidationError(`${label} returned HTTP ${response.status}`);
  const rows = parse(await response.text(), {
    columns: true,
    bom: true,
    skip_empty_lines: true,
    trim: true,
  });
  if (!rows.length) throw new SheetValidationError(`${label} has no data rows`);
  return rows;
}

function required(row, field) {
  const value = row[field]?.trim();
  if (!value) throw new SheetValidationError(`Missing ${field}`);
  return value;
}

function localized(row, prefix) {
  return Object.fromEntries(locales.map(locale => [
    locale,
    required(row, prefix + locale[0].toUpperCase() + locale.slice(1)),
  ]));
}

function validDate(value) {
  const timestamp = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(timestamp)
    && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function formatWeeklyDigest(rows, registry, previous, today) {
  const weeks = new Set();
  const digests = rows.map(row => {
    const weekOf = required(row, "weekOf");
    if (!validDate(weekOf) || weekOf > today || weeks.has(weekOf)) {
      throw new SheetValidationError("Weekly digest contains an invalid, future or duplicate weekOf");
    }
    weeks.add(weekOf);
    const cityId = required(row, "trendingCityId");
    if (!registry.cityIds.has(cityId)) throw new SheetValidationError("Weekly digest references an unknown city");
    const url = new URL(required(row, "headlineUrl"));
    if (url.protocol !== "https:" || url.username || url.password) {
      throw new SheetValidationError("Weekly headline must use a public HTTPS URL");
    }

    return {
      weekOf,
      trendingCity: { cityId, note: localized(row, "trendingNote") },
      trendingSearch: {
        phrase: localized(row, "searchPhrase"),
        deltaLabel: localized(row, "searchDelta"),
        ...(row.lensId ? { lensId: row.lensId } : {}),
      },
      headline: { title: localized(row, "headlineTitle"), gloss: localized(row, "headlineGloss"), url: url.href },
    };
  });
  const latest = digests.sort((left, right) => right.weekOf.localeCompare(left.weekOf))[0];
  const previousWeek = previous.match(/\bweekOf["']?\s*:\s*["'](\d{4}-\d{2}-\d{2})["']/)?.[1];
  if (previousWeek && latest.weekOf < previousWeek) throw new SheetValidationError("Weekly digest would replace a newer selection");

  return `import type { WeeklyDigest } from "./weeklyDigest";\n\nexport const WEEKLY_DIGEST_DATA: WeeklyDigest = ${JSON.stringify(latest, null, 2)};\n`;
}

function formatRankingOverrides(rows, registry, previous) {
  const overrides = new Map();
  for (const row of rows) {
    const id = required(row, "cityId");
    if (!registry.assessedIds.has(id)) throw new SheetValidationError("Ranking sheet references an unknown or unassessed city");
    if (overrides.has(id)) throw new SheetValidationError(`Duplicate ranking row for ${id}`);

    const scores = Object.fromEntries(registry.pillars.map(pillar => {
      const raw = required(row, pillar);
      const score = Number(raw);
      if (!/^\d+(?:\.\d+)?$/.test(raw) || !Number.isFinite(score) || score < 0 || score > 100) {
        throw new SheetValidationError(`Invalid ${pillar} score for ${id}`);
      }
      return [pillar, score];
    }));
    overrides.set(id, scores);
  }

  // A subset is valid, but dropping a previously published override can
  // silently restore an older score. Review removals explicitly.
  const previousPayload = previous.match(/RANKING_OVERRIDES[^=]*=\s*(\{[\s\S]*\});/)?.[1];
  if (previousPayload) {
    const previousIds = Object.keys(JSON.parse(previousPayload));
    if (previousIds.some(id => !overrides.has(id))) {
      throw new SheetValidationError("Ranking sheet omits previously published overrides");
    }
  }

  const values = Object.fromEntries([...overrides.entries()].sort(([left], [right]) => left.localeCompare(right)));
  return `import type { CityScores } from "./types";\n\nexport const RANKING_OVERRIDES: Record<string, Partial<CityScores>> = ${JSON.stringify(values, null, 2)};\n`;
}

function publishFiles(directory, updates) {
  if (!updates.length) return;
  const staging = mkdtempSync(join(directory, ".sciti-sync-"));
  const published = [];
  let cleanup = true;
  try {
    for (const [file, output, previous] of updates) {
      writeFileSync(join(staging, file), output);
      if (previous !== null) writeFileSync(join(staging, `${file}.previous`), previous);
    }
    for (const [file, , previous] of updates) {
      renameSync(join(staging, file), join(directory, file));
      published.push([file, previous]);
    }
  } catch (error) {
    try {
      for (const [file, previous] of published.reverse()) {
        const destination = join(directory, file);
        if (previous === null) unlinkSync(destination);
        else renameSync(join(staging, `${file}.previous`), destination);
      }
    } catch {
      cleanup = false;
      throw new SheetValidationError(`Rollback needs attention. Previous files are in ${staging}`);
    }
    throw error;
  } finally {
    if (cleanup) {
      for (const [file] of updates) {
        for (const path of [join(staging, file), join(staging, `${file}.previous`)]) {
          if (existsSync(path)) unlinkSync(path);
        }
      }
      rmdirSync(staging);
    }
  }
}

export async function syncSheets({
  weeklyUrl,
  rankingUrl,
  directory = join(projectRoot, "src"),
  today = new Date().toISOString().slice(0, 10),
  fetchSheet = fetch,
} = {}) {
  weeklyUrl = weeklyUrl?.trim();
  rankingUrl = rankingUrl?.trim();
  if (!weeklyUrl && !rankingUrl) {
    return { status: "not-configured", checked: [], files: [] };
  }
  const registry = await loadRegistry();
  const existing = file => {
    const path = join(directory, file);
    return existsSync(path) ? readFileSync(path, "utf8") : null;
  };
  const updates = [];
  if (weeklyUrl) {
    const previous = existing(weeklyFile);
    const rows = await fetchCsv(weeklyUrl, "Weekly digest sheet", fetchSheet);
    updates.push([weeklyFile, formatWeeklyDigest(rows, registry, previous ?? "", today), previous]);
  }
  if (rankingUrl) {
    const previous = existing(rankingFile);
    const rows = await fetchCsv(rankingUrl, "Ranking override sheet", fetchSheet);
    updates.push([rankingFile, formatRankingOverrides(rows, registry, previous ?? ""), previous]);
  }
  const changed = updates.filter(([, output, previous]) => output !== previous);
  publishFiles(directory, changed);
  return {
    status: changed.length ? "candidate" : "unchanged",
    checked: [...(weeklyUrl ? ["weekly-digest"] : []), ...(rankingUrl ? ["ranking-overrides"] : [])],
    files: changed.map(([file]) => file),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await syncSheets({
      weeklyUrl: process.env.WEEKLY_SHEET_URL,
      rankingUrl: process.env.RANKING_SHEET_URL,
    });
    if (result.status === "not-configured") {
      console.log("Skipped: no sheet URLs configured. Neither input was checked; kept the published edition.");
    } else {
      const checked = result.checked.join(", ");
      const coverage = result.checked.length === 1 ? " The other sheet was not configured." : "";
      if (result.status === "candidate") {
        console.log(`Checked ${checked}. Candidate files awaiting review: ${result.files.join(", ")}.${coverage}`);
      } else {
        console.log(`Checked ${checked}; unchanged.${coverage}`);
      }
    }
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `status=${result.status}\n`);
  } catch (error) {
    // Fetch/parsing errors can include source values or URLs. Log only
    // validation failures authored above; keep provider errors out of CI.
    console.error("Data sync failed. The workflow will publish no updates.");
    if (error instanceof SheetValidationError) console.error(error.message);
    else console.error(error.code ? `Error code: ${error.code}` : `Error type: ${error.name}`);
    process.exitCode = 1;
  }
}
