/**
 * City form, step 1c: rivers, ponds and sea in each square, from OpenFreeMap
 * (OpenStreetMap), read with the hub's own tile reader and cut to the square.
 *   node scripts/city-form/water.mjs --hub ~/Projects/UNL --water /tmp/water
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
const arg = name => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : null; };
const hub = resolve(arg("hub") ?? "../../UNL"), out = resolve(arg("water") ?? ".tmp/city-water");
mkdirSync(out, { recursive: true });
const anchors = JSON.parse(readFileSync(new URL("./anchors.json", import.meta.url), "utf8"));
const queue = Object.entries(anchors).filter(([id]) => !existsSync(join(out, `${id}.json`)));
const { createServer } = await import(pathToFileURL(join(hub, "node_modules/vite/dist/node/index.js")).href);
const server = await createServer({ root: hub, configFile: join(hub, "vite.config.ts"), logLevel: "error", server: { port: 5198 } });
await server.listen();
const browser = await chromium.launch(), page = await browser.newPage();
await page.route("**/bake-blank", route => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
await page.goto(`${server.resolvedUrls.local[0]}bake-blank`);
await Promise.all([1, 2, 3, 4].map(async () => {
  while (queue.length) {
    const [id, at] = queue.shift();
    try {
      const text = await page.evaluate(async center => {
        const { readStreetMap, clipRing, squareAround, TILE_ZOOM } = await import("/src/data/city-form.ts");
        const n = 2 ** TILE_ZOOM, win = squareAround(center, 2000);
        const toX = lng => ((lng + 180) / 360) * n, toY = lat => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
        const area = ring => ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;
        const tiles = await readStreetMap(center, (layers, x, y) => {
          const layer = layers.water, found = [];
          for (let i = 0; i < (layer?.length ?? 0); i++) {
            const f = layer.feature(i);
            if (f.type !== 3) continue;
            const e = layer.extent, view = { x0: Math.max(0, (toX(win.west) - x) * e), x1: Math.min(e, (toX(win.east) - x) * e), y0: Math.max(0, (toY(win.north) - y) * e), y1: Math.min(e, (toY(win.south) - y) * e) };
            if (view.x0 >= view.x1 || view.y0 >= view.y1) continue;
            const rings = f.loadGeometry().map(r => clipRing(r.slice(0, -1), view)).filter(r => r.length > 2);
            const polygons = [];
            for (const r of rings) (area(r) > 0 || !polygons.length ? polygons[polygons.push([]) - 1] : polygons.at(-1)).push(r.map(p => [((x + p.x / e) / n) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + p.y / e)) / n))) * 180) / Math.PI]));
            found.push(...polygons);
          }
          return found;
        });
        return JSON.stringify(tiles.flat());
      }, [at.lng, at.lat]);
      writeFileSync(join(out, `${id}.json`), text);
    } catch (error) { console.log("FAILED", id, String(error.message).slice(0, 120)); }
  }
}));
await browser.close(); await server.close();
console.log("done");
