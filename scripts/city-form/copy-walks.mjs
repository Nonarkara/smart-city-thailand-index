/**
 * City form, last step: the walking figures come from Cityhub's published file,
 * so SCITI, SLIC and Cityhub give one answer for one centre. Run it after
 * pack.mjs, and whenever Cityhub measures again (its weekly check says so).
 *
 *   node scripts/city-form/copy-walks.mjs            # from hub.nonarkara.org
 *   node scripts/city-form/copy-walks.mjs walk.json  # from a file
 */
import { readFileSync, writeFileSync } from "node:fs";

const from = process.argv[2] ?? "https://hub.nonarkara.org/data/walk.json";
const text = from.startsWith("http") ? await fetch(from).then(r => { if (!r.ok) throw new Error(`${from}: ${r.status}`); return r.text(); }) : readFileSync(from, "utf8");
const walks = JSON.parse(text), root = new URL("../../", import.meta.url), at = new URL("src/cityFormIndex.json", root);
const index = JSON.parse(readFileSync(at, "utf8")), found = new Map(walks.places.filter(p => p.sciti).map(p => [p.sciti, p]));
const edits = Object.entries(index.cities).map(([id, city]) => {
  const w = found.get(id), path = new URL(`public/data/form/${id}.json`, root), file = readFileSync(path, "utf8");
  if (!w) throw new Error(`${id}: Cityhub has no walk for it`);
  if (w.lat !== city.at[0] || w.lng !== city.at[1]) throw new Error(`${id}: Cityhub walks from another centre`);
  Object.assign(city, { reach: w.reach[10], reachRange: [w.reachLow[10], w.reachHigh[10]], drawn: w.drawn[10], detour: w.detour, detourRange: w.detourRange });
  const next = file.replace(/"reach":\[[^\]]*\]/, `"reach":${JSON.stringify(w.reach)}`);
  if (!next.includes(`"reach":${JSON.stringify(w.reach)}`)) throw new Error(`${id}: no reach in its file`);
  return [path, next];
});
index.walkedOn = walks.measuredOn;
// Nothing is written until every city has its figure.
for (const [path, next] of edits) writeFileSync(path, next);
writeFileSync(at, `${JSON.stringify(index, null, 1)}\n`);
console.log(`${edits.length} squares, walks of ${walks.measuredOn}`);
