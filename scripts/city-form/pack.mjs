/**
 * City form, step 3 of 4: from raw measurements to what a phone downloads.
 * Then run copy-walks.mjs.
 *
 *   node scripts/city-form/pack.mjs --raw DIR --heights DIR --osm DIR --water DIR
 *
 * Writes public/data/form/<city>.json (one 2 x 2 km square each) and
 * src/cityFormIndex.json (every square's figures, so one can be placed among all).
 *
 * Units: half metres east (x) and north (y) of the anchor; heights in half metres.
 * Conservation laws, checked here and again in src/cityFormIntegrity.test.ts:
 *   a building has a height if and only if it has a source for it
 *   the green, water and other shares are counted off the very cells that are drawn
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const arg = name => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : null; };
const read = (dir, id) => JSON.parse(readFileSync(join(arg(dir), `${id}.json`), "utf8"));
const anchors = JSON.parse(readFileSync(new URL("./anchors.json", import.meta.url), "utf8"));
const out = new URL("../../public/data/form/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const HALF = 1000, GRID = 1000, METRES_PER_FLOOR = 3;
const SOURCES = { height: 1, floors: 2, estimated: 3, satellite: 4 };
const round = (v, d = 0) => Number(v.toFixed(d));
const median = list => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

/** Drop points that move a line by less than `off` metres. */
function thin(line, off) {
  if (line.length < 3) return line;
  const a = line[0], b = line[line.length - 1], m = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = off, at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const p = line[i], f = m ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (m * m))) : 0;
    const d = Math.hypot(a[0] + f * (b[0] - a[0]) - p[0], a[1] + f * (b[1] - a[1]) - p[1]);
    if (d > far) { far = d; at = i; }
  }
  return at ? [...thin(line.slice(0, at + 1), off).slice(0, -1), ...thin(line.slice(at), off)] : [a, b];
}
const inside = p => Math.abs(p[0]) <= HALF && Math.abs(p[1]) <= HALF;
/** The stretches of a line that lie in the square, with one point to spare. */
function within(line) {
  const parts = [];
  let now = null;
  for (let i = 1; i < line.length; i++) {
    if (inside(line[i - 1]) || inside(line[i])) { if (!now) parts.push(now = [line[i - 1]]); now.push(line[i]); } else now = null;
  }
  return parts;
}
/** First point, then steps: small numbers compress well. */
function steps(line, unit = 2) {
  const flat = [];
  let x = 0, y = 0;
  for (const p of line) { const nx = Math.round(p[0] * unit), ny = Math.round(p[1] * unit); flat.push(nx - x, ny - y); x = nx; y = ny; }
  return flat;
}
const areaOf = ring => Math.abs(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const middle = ring => { let a = 0, x = 0, y = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }); return a ? [x / (3 * a), y / (3 * a)] : ring[0]; };

/** Pieces of street reached in the same minute, joined end to end where they meet. */
function join2(pieces) {
  const key = p => `${Math.round(p[0])},${Math.round(p[1])}`, ends = new Map(), used = new Uint8Array(pieces.length);
  pieces.forEach((l, i) => { for (const p of [l[0], l[l.length - 1]]) { const k = key(p); ends.set(k, [...(ends.get(k) ?? []), i]); } });
  return pieces.flatMap((piece, i) => {
    if (used[i]) return [];
    used[i] = 1;
    let line = piece;
    for (const flip of [false, true]) {
      if (flip) line = [...line].reverse();
      for (;;) {
        const k = key(line[line.length - 1]), list = ends.get(k), next = list.length === 2 ? list.find(j => !used[j]) : undefined;
        if (next === undefined) break;
        used[next] = 1;
        const l = pieces[next];
        line = [...line, ...(key(l[0]) === k ? l : [...l].reverse()).slice(1)];
      }
    }
    return [line];
  });
}

const cities = {}, sizes = [];
for (const [id, at] of Object.entries(anchors)) {
  if (!existsSync(join(arg("raw"), `${id}.json`))) throw new Error(`${id} was not measured`);
  const raw = read("raw", id), sat = read("heights", id), osm = read("osm", id), water = read("water", id);
  const kx = 111_320 * Math.cos((at.lat * Math.PI) / 180), ky = 111_320;
  const m = ([lng, lat]) => [(lng - at.lng) * kx, (lat - at.lat) * ky];

  // ── Buildings ──
  const shapes = [], b = [], names = {}, known = [];
  const add = (multi, h, src, base, name) => {
    for (const poly of multi) {
      const rings = poly.map(r => thin(r.map(m), 0.35).slice(0, -1)).filter(r => r.length > 2);
      if (!rings.length || areaOf(rings[0]) < 4) continue;
      const index = shapes.length;
      shapes.push({ rings, h, src, name, c: middle(rings[0]), m2: areaOf(rings[0]) });
      if (name) names[index] = name;
      b.push(h ? Math.max(1, Math.round(h * 2)) : 0, h ? src : 0, h && base > 0 && base < h ? Math.round(base * 2) : 0, rings.length);
      for (const r of rings) b.push(r.length, ...steps(r));
    }
  };
  const drawn = new Set();
  raw.buildings.solids.features.forEach((f, i) => {
    const p = f.properties, h = p.h ?? sat[i] ?? 0;
    drawn.add(JSON.stringify(f.geometry.coordinates));
    add(f.geometry.coordinates, h, p.h ? SOURCES[p.src] : SOURCES.satellite, p.base ?? 0, p.name);
    if (h) known.push(h);
  });
  // A building modelled in parts still covers its own ground.
  for (const outline of raw.outlines) if (!drawn.has(JSON.stringify(outline))) add(outline, 0, 0, 0, undefined);

  // ── Ground cover: the 2 km square only, the margin dropped ──
  const { cover, size } = raw.green, edge = (size - 200) / 2, cells = [];
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) cells.push(cover[(y + edge) * size + x + edge]);
  const letter = { tree: "t", low: "l", crop: "c", built: "b", bare: "r", water: "w", unread: "u" };
  let run = "", last = cells[0], n = 0;
  for (const c of [...cells, null]) { if (c === last) { n++; continue; } run += letter[last] + (n > 1 ? n : ""); last = c; n = 1; }
  const share = (...kinds) => (cells.filter(c => kinds.includes(c)).length / cells.length) * 100;
  // The largest green patch: cells that touch side to side.
  const seen = new Uint8Array(cells.length);
  let patch = [];
  cells.forEach((c, first) => {
    if (seen[first] || (c !== "tree" && c !== "low")) return;
    const q = [first]; seen[first] = 1;
    for (let k = 0; k < q.length; k++) for (const j of [q[k] % 200 ? q[k] - 1 : -1, q[k] % 200 < 199 ? q[k] + 1 : -1, q[k] - 200, q[k] + 200]) if (j >= 0 && j < cells.length && !seen[j] && (cells[j] === "tree" || cells[j] === "low")) { seen[j] = 1; q.push(j); }
    if (q.length > patch.length) patch = q;
  });
  // Its label stands on the patch itself: the green cell nearest the patch's middle.
  const spot = patch.length && (() => { const cx = patch.reduce((s, i) => s + (i % 200), 0) / patch.length, cy = patch.reduce((s, i) => s + Math.floor(i / 200), 0) / patch.length; const i = patch.reduce((a, j) => (Math.hypot(j % 200 - cx, Math.floor(j / 200) - cy) < Math.hypot(a % 200 - cx, Math.floor(a / 200) - cy) ? j : a)); return [(i % 200) * 10 - 995, 995 - Math.floor(i / 200) * 10]; })();

  // ── Built ground on a 2 m grid, for the densest quarter ──
  const grid = new Uint8Array(GRID * GRID);
  for (const { rings } of shapes) {
    const pts = rings.map(r => r.map(p => [(p[0] + HALF) / 2, (p[1] + HALF) / 2])), ys = pts[0].map(p => p[1]);
    for (let row = Math.max(0, Math.floor(Math.min(...ys))); row < Math.min(GRID, Math.ceil(Math.max(...ys))); row++) {
      const y = row + 0.5, xs = pts.flatMap(r => r.flatMap((a, i) => { const q = r[(i + 1) % r.length]; return (a[1] <= y) !== (q[1] <= y) ? [a[0] + ((y - a[1]) * (q[0] - a[0])) / (q[1] - a[1])] : []; })).sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) grid.fill(1, row * GRID + Math.max(0, Math.min(GRID, Math.round(xs[i]))), row * GRID + Math.max(0, Math.min(GRID, Math.round(xs[i + 1]))));
    }
  }
  let dense = { pct: 0 };
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    let sum = 0;
    for (let r = y * 125; r < (y + 1) * 125; r++) for (let c = x * 125; c < (x + 1) * 125; c++) sum += grid[r * GRID + c];
    const pct = (sum / 125 ** 2) * 100;
    if (pct > dense.pct) dense = { pct, x: x * 250 - 875, y: y * 250 - 875 };
  }

  // ── Streets: space syntax, and the minute each one is reached on foot ──
  const streets = raw.syntax.streets.features.map(f => ({ line: f.geometry.coordinates.map(m), through: f.properties.through, to: f.properties.to }));
  const s = [];
  for (const street of streets) for (const part of within(street.line)) { const l = thin(part, 1); s.push(Math.round(street.through * 100), Math.round(street.to * 100), l.length, ...steps(l)); }
  const byMinute = new Map();
  for (const f of raw.walk.streets.features) {
    const t = f.properties.t === undefined ? 0 : Math.max(1, Math.ceil(f.properties.t));
    byMinute.set(t, [...(byMinute.get(t) ?? []), ...(f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates).map(l => l.map(m))]);
  }
  const w = [];
  for (const [t, pieces] of [...byMinute].sort((a, z) => a[0] - z[0])) for (const l of join2(pieces).map(l => thin(l, 1))) w.push(t, l.length, ...steps(l));
  const trips = raw.syntax.trips.map(way => within(thin(way.map(m), 1.5)).sort((p, q) => q.length - p.length)[0]).filter(l => l?.length > 3).slice(0, 170).map(l => steps(l, 1));
  const lines = (list, off = 1) => list.flatMap(l => within(l)).map(l => steps(thin(l, off)));
  const rails = lines((raw.walk.rails.features ?? []).flatMap(f => (f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates)).map(l => l.map(m)));
  const pools = water.map(poly => poly.map(r => thin([...r, r[0]].map(m), 1).slice(0, -1)).filter(r => r.length > 2)).filter(p => p.length && areaOf(p[0]) > 60).map(p => p.map(r => steps(r)));

  // ── Lynch: what each element can be read from in an open map ──
  const label = t => ({ en: t["name:en"] ?? t.name, th: t["name:th"] ?? t.name, ...(t["name:zh"] ? { zh: t["name:zh-Hans"] ?? t["name:zh"] } : {}) });
  const image = { paths: [], edges: [], districts: [], nodes: [], landmarks: [] }, roads = [];
  for (const el of osm.elements) {
    const t = el.tags ?? {}, line = el.geometry?.filter(Boolean).map(p => m([p.lon, p.lat]));
    if (line && t.highway) { roads.push({ line, name: label(t) }); image.paths.push(...lines([line], 1.5)); continue; }
    if (line) { image.edges.push(...lines([line], 1.5)); continue; }
    const p = m([el.lon ?? el.center?.lon, el.lat ?? el.center?.lat]);
    if (!t.name || !inside(p)) continue;
    const kind = /^(suburb|neighbourhood|quarter)$/.test(t.place ?? "") ? "districts" : t.railway === "station" || t.public_transport === "station" || t.amenity === "marketplace" || t.place === "square" ? "nodes" : "landmarks";
    const known = (t.wikidata ? 2 : 0) + (t.wikipedia ? 1 : 0) + (t["name:en"] ? 0.5 : 0);
    if (image[kind].some(q => q.th === (t["name:th"] ?? t.name) || (q.en === (t["name:en"] ?? t.name)))) continue;
    image[kind].push({ x: Math.round(p[0]), y: Math.round(p[1]), ...label(t), known });
  }
  const counts = Object.fromEntries(Object.entries(image).map(([k, v]) => [k, v.length]));
  counts.paths = new Set(roads.map(r => r.name.th)).size;
  for (const [k, max] of [["districts", 14], ["nodes", 16], ["landmarks", 30]]) image[k] = image[k].sort((p, q) => q.known - p.known || Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y)).slice(0, max).map(({ known: _, ...rest }) => rest);

  // The name of the street under a point, where a named road runs within 14 m of it.
  const nameAt = p => { let best = 14, name = null; for (const r of roads) for (let i = 1; i < r.line.length; i++) { const a = r.line[i - 1], q = r.line[i], d2 = (q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2, f = d2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (q[0] - a[0]) + (p[1] - a[1]) * (q[1] - a[1])) / d2)) : 0, d = Math.hypot(a[0] + f * (q[0] - a[0]) - p[0], a[1] + f * (q[1] - a[1]) - p[1]); if (d < best) { best = d; name = r.name; } } return name; };
  const half = line => { const i = Math.floor(line.length / 2), a = line[Math.max(0, i - 1)], q = line[i]; return [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2]; };
  const long = line => line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0);
  const top = key => { const list = streets.filter(q => long(q.line) > 40 && inside(half(q.line)) && Math.max(...half(q.line).map(Math.abs)) < 900).sort((p, q) => q[key] - p[key]); const pick = list.slice(0, 12).find(q => nameAt(half(q.line))) ?? list[0]; const c = half(pick.line); return { x: round(c[0]), y: round(c[1]), name: nameAt(c) }; };

  // Over everything that is drawn: a reader can see a taller tower at the edge.
  const tallest = shapes.filter(q => q.h).sort((p, q) => q.h - p.h)[0];
  const largest = [...shapes].sort((p, q) => q.m2 - p.m2)[0];
  const place = q => ({ x: round(q.c[0]), y: round(q.c[1]), ...(q.name ? { name: q.name } : {}) });
  const facts = {
    ...(tallest ? { tall: { ...place(tallest), h: round(tallest.h, 1), src: tallest.src } } : {}),
    big: { ...place(largest), m2: round(largest.m2), h: round(largest.h, 1) },
    dense: { x: dense.x, y: dense.y, pct: round(dense.pct) },
    ...(patch.length >= 50 ? { patch: { x: spot[0], y: spot[1], ha: round(patch.length / 100, 1) } } : {}),
    through: top("through"), to: top("to"),
  };
  const by = [0, 0, 0, 0, 0];
  for (const q of shapes) by[q.h ? q.src : 0]++;
  const total = shapes.length, withHeight = total - by[0];
  const measures = {
    built: round(raw.buildings.builtPct, 1), perKm2: round(raw.buildings.perKm2), footprint: raw.buildings.medianM2 && round(raw.buildings.medianM2),
    height: withHeight / total >= 0.3 ? round(median(known), 1) : null,
    green: round(share("tree", "low"), 1), trees: round(share("tree"), 1), water: round(share("water"), 1),
    reach: round(raw.walk.reach[10], 1), detour: raw.walk.detour && round(raw.walk.detour, 2),
    turns: round(raw.syntax.turns, 2), top10: round(raw.syntax.top10, 1),
  };
  const file = {
    v: 1, id, at: [at.lng, at.lat], start: m(raw.walk.start).map(v => round(v)), reach: raw.walk.reach.map(v => v && round(v)),
    count: raw.buildings.count, sources: by, traced: round(raw.buildings.tracedPct), counts, facts,
    names, b, cover: run, s, w, trips, rails, water: pools, image,
  };
  const text = JSON.stringify(file);
  writeFileSync(join(out, `${id}.json`), text);
  sizes.push([id, text.length, gzipSync(text).length]);
  cities[id] = { name: at.name, osm: at.osm, at: [at.lat, at.lng], known: round((withHeight / total) * 100), ...measures };
}
const release = read("raw", Object.keys(anchors)[0]).buildings.coverage.osmDate;
writeFileSync(new URL("../../src/cityFormIndex.json", import.meta.url), JSON.stringify({
  bakedAt: new Date().toLocaleDateString("en-CA"), release, landCover: "ESA WorldCover 2021", heights: "Google Open Buildings 2.5D Temporal 2023", side: 2000, metresPerFloor: METRES_PER_FLOOR, cities,
}, null, 1) + "\n");
sizes.sort((a, z) => z[2] - a[2]);
const mb = i => (sizes.reduce((s, r) => s + r[i], 0) / 1e6).toFixed(1);
console.log(`${sizes.length} cities, ${mb(1)} MB, ${mb(2)} MB compressed; largest ${sizes[0].join(" ")}; middle ${sizes[57].join(" ")}`);
