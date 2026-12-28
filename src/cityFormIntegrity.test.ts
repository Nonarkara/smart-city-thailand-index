import { existsSync, readFileSync, readdirSync } from "node:fs";
import { expect, it, describe } from "vitest";
import anchors from "../scripts/city-form/anchors.json";
import { allCities } from "./cityData";
import { alike, getFormRecord, formIndex, placeOf, readBuildings, readCover, readStreets, readWalk, type CityFormFile, type MeasureId } from "./cityForm/data";
import { allMeasures, finding, standing, tags } from "./cityForm/copy";
import { LENSES } from "./cityForm/data";

/** Certified or registered, but no public source says where they are. */
const UNPLACED = ["khao-khun-song", "phuket-tinicon", "tai-yong"];
const dir = "public/data/form/";
const file = (id: string) => JSON.parse(readFileSync(`${dir}${id}.json`, "utf8")) as CityFormFile;
const ids = Object.keys(formIndex.cities);

describe("city form", () => {
  it("covers every city, and says which ones nobody can place", () => {
    expect(allCities.map(c => c.id).filter(id => !getFormRecord(id)).sort()).toEqual(UNPLACED);
    expect(ids.every(id => allCities.some(c => c.id === id))).toBe(true);
    expect(readdirSync(dir).map(f => f.replace(".json", "")).sort()).toEqual([...ids].sort());
  });

  it("centres every square on a named object that exists on the map, inside Thailand", () => {
    for (const [id, a] of Object.entries(anchors)) {
      expect(a.osm, id).toMatch(/^(node|way|relation)\/\d+$/);
      expect(a.name.en && a.name.th && a.name.zh, id).toBeTruthy();
      expect(a.lat > 5.6 && a.lat < 20.5 && a.lng > 97.3 && a.lng < 105.7, id).toBe(true);
    }
  });

  it("gives a building a height if and only if it names who said so", () => {
    for (const id of ids) {
      const f = file(id), all = readBuildings(f);
      expect(all.every(b => (b.h > 0) === (b.src > 0) && b.src <= 4 && b.rings[0].length > 2), id).toBe(true);
      expect(all.length, id).toBe(f.sources.reduce((a, b) => a + b, 0));
      // The page may never call a building tallest while it draws a taller one.
      expect(Math.abs((f.facts.tall?.h ?? 0) - Math.max(...all.map(b => b.h))), id).toBeLessThanOrEqual(0.3);
      expect(all.every(b => b.rings[0].every(([x, y]) => Math.abs(x) <= 1003 && Math.abs(y) <= 1003)), id).toBe(true);
    }
  }, 30_000);

  it("prints the very shares it draws, and streets that decode whole", () => {
    for (const id of ids) {
      const f = file(id), cover = readCover(f), r = getFormRecord(id)!;
      expect(cover.length, id).toBe(40_000);
      const share = (kinds: string) => ([...cover].filter(c => kinds.includes(c)).length / 400);
      expect(Math.abs(share("tl") - r.green!), id).toBeLessThan(0.06);
      expect(Math.abs(share("w") - r.water!), id).toBeLessThan(0.06);
      expect(readStreets(f).every(s => s.line.length > 1 && Number.isFinite(s.through)), id).toBe(true);
      expect(readWalk(f).every(s => s.t >= 0 && s.t <= 12 && s.line.length > 1), id).toBe(true);
      expect(r.reach! >= 0 && r.reach! <= 100 && (r.detour ?? 1) >= 1, id).toBe(true);
      // scripts/city-form/copy-walks.mjs was run after the last pack.
      expect(f.reach[10], id).toBe(r.reach);
      expect(r.reachRange[0] <= r.reach! && r.reach! <= r.reachRange[1] && r.drawn >= 0 && (!r.detourRange || (r.detourRange[0] <= r.detour! && r.detour! <= r.detourRange[1])), id).toBe(true);
    }
  }, 30_000);

  it("places a city among the others without counting itself", () => {
    for (const measure of allMeasures as MeasureId[]) for (const id of ids) {
      const p = placeOf(id, measure);
      if (!p) { expect(getFormRecord(id)![measure]).toBeNull(); continue; }
      expect(p.below + p.above).toBeLessThanOrEqual(p.others);
      expect(standing(id, measure, "en")).toMatch(/ \d+ of the other \d+ squares$/);
    }
    expect(alike("nan")).toHaveLength(3);
    expect(alike("ubon")).not.toContain("ubon-muni"); // the same ground, 600 m apart
  });

  it("has something to say in three languages under every lens, for every city", () => {
    for (const id of ids) { const f = file(id); for (const lens of LENSES) for (const locale of ["en", "th", "zh"] as const) {
      const said = finding(id, lens, f, locale) + tags(f, lens, locale, "here", 5).map(t => t.title + t.value).join(" ");
      expect(said, `${id} ${lens} ${locale}`).not.toMatch(/undefined|null|NaN/);
    } }
  }, 30_000);

  it("ships no file a phone would wait for", () => {
    for (const id of ids) expect(readFileSync(`${dir}${id}.json`).length, id).toBeLessThan(700_000);
    expect(existsSync("public/data/form")).toBe(true);
  });
});
