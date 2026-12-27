/**
 * City form, step 1b: what Kevin Lynch's five elements can be read from.
 *
 * OpenStreetMap, by the hub's own question (src/data/city-image.ts), asked over
 * the measured square. Raw answers are kept: the hub's reader keeps one name per
 * place, and these pages are read in Thai and Chinese as well.
 *
 *   node scripts/city-form/image.mjs --osm /tmp/osm
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const arg = name => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : null; };
const out = resolve(arg("osm") ?? ".tmp/city-osm");
mkdirSync(out, { recursive: true });
const anchors = JSON.parse(readFileSync(new URL("./anchors.json", import.meta.url), "utf8"));
const MIRRORS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const boxOf = ({ lat, lng }) => {
  const dy = 1000 / 111_320, dx = dy / Math.cos((lat * Math.PI) / 180);
  return [lat - dy, lng - dx, lat + dy, lng + dx];
};
// Many squares in one question: a free public server answers one long question
// more willingly than a hundred short ones.
const question = items => {
  const every = lines => items.flatMap(([, at]) => lines.map(line => `${line}(${boxOf(at).map(v => v.toFixed(5)).join(",")});`)).join("");
  return `[out:json][timeout:90];(${every([
    'node[place~"^(suburb|neighbourhood|quarter)$"][name]', "nwr[railway=station][name]", "nwr[public_transport=station][name]",
    "nwr[amenity=marketplace][name]", "nwr[place=square][name]", "nwr[historic][name]", 'nwr[tourism~"^(attraction|museum|viewpoint)$"][name]',
    "nwr[amenity=place_of_worship][name][wikidata]",
  ])});out center tags;(${every([
    'way[highway~"^(trunk|primary|secondary|tertiary|pedestrian)$"][name]', 'way[waterway~"^(river|canal)$"]', "way[railway=rail]", "way[natural=coastline]",
  ])});out geom;`;
};
const left = Object.entries(anchors).filter(([id]) => !existsSync(join(out, `${id}.json`)));
const queue = [];
while (left.length) queue.push(left.splice(0, 12));
const wait = ms => new Promise(r => setTimeout(r, ms));
await Promise.all(MIRRORS.map(async mirror => {
  let misses = 0;
  while (queue.length && misses < 8) {
    const items = queue.shift();
    try {
      const res = await fetch(mirror, { method: "POST", headers: { "User-Agent": "city-form-bake/1.0", "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(question(items)), signal: AbortSignal.timeout(100_000) });
      const data = res.ok ? await res.json() : null;
      if (!data?.elements || data.remark) throw new Error(`${res.status} ${data?.remark ?? ""}`);
      for (const [id, at] of items) {
        const [s, w, n, e] = boxOf(at), inside = (lat, lon) => lat >= s && lat <= n && lon >= w && lon <= e;
        const elements = data.elements.filter(el => el.geometry ? el.geometry.some(p => p && inside(p.lat, p.lon)) : inside(el.lat ?? el.center?.lat, el.lon ?? el.center?.lon));
        writeFileSync(join(out, `${id}.json`), JSON.stringify({ osm3s: data.osm3s, elements }));
      }
      misses = 0;
      console.log(items.map(([id]) => id).join(" "), data.elements.length);
      await wait(2000);
    } catch (error) { queue.push(items); misses++; console.log("again", new URL(mirror).host, String(error.message).slice(0, 70)); await wait(5000 * misses); }
  }
}));
console.log("left", queue.flat().map(([id]) => id).join(" ") || "none");
