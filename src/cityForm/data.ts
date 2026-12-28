/**
 * City form: one measured 2 x 2 km square per city, baked by scripts/city-form.
 * Units in the file are half metres east and north of the anchor; everything
 * decoded here is in metres.
 */
import index from "../cityFormIndex.json";
import type { Locale } from "../types";

export type Lens = "height" | "photo" | "figure" | "green" | "image" | "syntax" | "walk";
export const LENSES: Lens[] = ["height", "photo", "figure", "green", "image", "syntax", "walk"];
export type Line = [number, number][];
export type Name = { en: string; th: string; zh?: string };
export type Spot = { x: number; y: number };

export interface Building { rings: Line[]; h: number; src: number; base: number }
export interface Street { line: Line; through: number; to: number }

export interface CityFormFile {
  v: 1; id: string; at: [number, number]; start: [number, number]; reach: (number | null)[];
  count: number; sources: number[]; traced: number;
  counts: Record<"paths" | "edges" | "districts" | "nodes" | "landmarks", number>;
  facts: {
    tall?: Spot & { h: number; src: number; name?: string };
    big: Spot & { m2: number; h: number; name?: string };
    dense: Spot & { pct: number };
    patch?: Spot & { ha: number };
    through: Spot & { name: Name | null };
    to: Spot & { name: Name | null };
  };
  names: Record<string, string>;
  b: number[]; cover: string; s: number[]; w: number[];
  trips: number[][]; rails: number[][]; water: number[][][];
  image: { paths: number[][]; edges: number[][]; districts: (Spot & Name)[]; nodes: (Spot & Name)[]; landmarks: (Spot & Name)[] };
}

export type MeasureId = "built" | "perKm2" | "footprint" | "height" | "green" | "trees" | "water" | "reach" | "detour" | "turns" | "top10";
export type FormRecord = { name: Name; osm: string; at: number[]; known: number; reachRange: [number, number]; drawn: number; detourRange: [number, number] | null } & Record<MeasureId, number | null>;
const records = index.cities as unknown as Record<string, FormRecord>;
export const formIndex = index;
export const getFormRecord = (id: string): FormRecord | null => records[id] ?? null;
export const inLocale = (name: Name, locale: Locale) => name[locale] ?? name.en;

/** The range half of a walk's starting points fall in; the other measures have none. */
const rangeOf = (r: FormRecord, measure: MeasureId) => (measure === "reach" ? r.reachRange : measure === "detour" ? r.detourRange : null);

/** Every measured square's value for one figure, and where this one sits. Walks
 *  whose ranges overlap count as neither above nor below each other. */
export function placeOf(id: string, measure: MeasureId) {
  const all = Object.values(records).map(r => r[measure]).filter((v): v is number => v !== null).sort((a, b) => a - b);
  const mine = records[id]?.[measure];
  if (mine === null || mine === undefined) return null;
  const here = rangeOf(records[id], measure) ?? [mine, mine];
  const ends = Object.values(records).filter(r => r[measure] !== null).map(r => rangeOf(r, measure) ?? [r[measure]!, r[measure]!]);
  return { value: mine, all, below: ends.filter(([, high]) => high < here[0]).length, above: ends.filter(([low]) => low > here[1]).length, others: all.length - 1, median: all[Math.floor(all.length / 2)] };
}

const SHAPE: MeasureId[] = ["built", "perKm2", "footprint", "height", "green", "water", "reach", "detour", "turns", "top10"];
/** The squares most like this one, over every measure at once, each measure
 *  weighed by how much the squares differ on it. Squares that overlap this one
 *  are left out: they would be alike for being the same ground. */
export function alike(id: string, most = 3): string[] {
  const here = records[id], ids = Object.keys(records);
  if (!here) return [];
  const spread = SHAPE.map(m => { const all = ids.map(i => records[i][m]).filter((v): v is number => v !== null), mean = all.reduce((a, b) => a + b, 0) / all.length; return Math.sqrt(all.reduce((s, v) => s + (v - mean) ** 2, 0) / all.length) || 1; });
  const far = (other: FormRecord) => { let sum = 0, n = 0; SHAPE.forEach((m, i) => { const a = here[m], b = other[m]; if (a !== null && b !== null) { sum += ((a - b) / spread[i]) ** 2; n++; } }); return sum / n; };
  const apart = (o: FormRecord) => Math.max(Math.abs(o.at[0] - here.at[0]) * 111_320, Math.abs(o.at[1] - here.at[1]) * 111_320 * Math.cos((here.at[0] * Math.PI) / 180));
  return ids.filter(i => i !== id && apart(records[i]) > 2000).sort((a, b) => far(records[a]) - far(records[b])).slice(0, most);
}

export function unstep(flat: number[], unit = 2, from = 0, count = flat.length / 2): Line {
  const line: Line = [];
  let x = 0, y = 0;
  for (let i = 0; i < count; i++) { x += flat[from + i * 2]; y += flat[from + i * 2 + 1]; line.push([x / unit, y / unit]); }
  return line;
}

export function readBuildings({ b }: Pick<CityFormFile, "b">): Building[] {
  const out: Building[] = [];
  for (let i = 0; i < b.length;) {
    const h = b[i] / 2, src = b[i + 1], base = b[i + 2] / 2, count = b[i + 3], rings: Line[] = [];
    i += 4;
    for (let r = 0; r < count; r++) { const n = b[i++]; rings.push(unstep(b, 2, i, n)); i += n * 2; }
    out.push({ rings, h, src, base });
  }
  return out;
}

export function readStreets({ s }: Pick<CityFormFile, "s">): Street[] {
  const out: Street[] = [];
  for (let i = 0; i < s.length;) { const n = s[i + 2]; out.push({ through: s[i] / 100, to: s[i + 1] / 100, line: unstep(s, 2, i + 3, n) }); i += 3 + n * 2; }
  return out;
}

/** Streets with the minute they are reached in; 0 where they are not reached in 12. */
export function readWalk({ w }: Pick<CityFormFile, "w">): { t: number; line: Line }[] {
  const out: { t: number; line: Line }[] = [];
  for (let i = 0; i < w.length;) { const n = w[i + 1]; out.push({ t: w[i], line: unstep(w, 2, i + 2, n) }); i += 2 + n * 2; }
  return out;
}

/** 200 x 200 cells of 10 m, row by row from the north-west corner. */
export function readCover({ cover }: Pick<CityFormFile, "cover">): string {
  return cover.replace(/([a-z])(\d*)/g, (_, kind: string, n: string) => kind.repeat(n ? Number(n) : 1));
}

export async function loadCityForm(id: string, signal?: AbortSignal): Promise<CityFormFile> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/form/${id}.json?v=${index.bakedAt}`, { signal });
  // A missing file is answered with the app's own page and status 200.
  if (!res.ok || !(res.headers.get("content-type") ?? "").includes("json")) throw new Error(`City form ${id}: ${res.status}`);
  return (await res.json()) as CityFormFile;
}
