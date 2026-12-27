/**
 * City form, step 1 of 3: measure one 2 x 2 km square in every located city.
 *
 * The measurers are City Hub's own (hub.nonarkara.org): this drives its real code
 * in a real browser, so a figure here can never disagree with the same figure
 * there. Nothing is re-implemented. The list of cities rarely changes, so this is
 * run by hand and its result is committed, not computed on a reader's phone.
 *
 *   node scripts/city-form/measure.mjs --hub ~/Projects/UNL --raw /tmp/form [--only nan,korat]
 *
 * One file per city in --raw, so a stopped run continues where it left off.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const arg = name => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : null; };
const hub = resolve(arg("hub") ?? "../../UNL");
const raw = resolve(arg("raw") ?? ".tmp/city-form");
const lanes = Number(arg("lanes") ?? 4);
const anchors = JSON.parse(readFileSync(new URL("./anchors.json", import.meta.url), "utf8"));
mkdirSync(raw, { recursive: true });
const only = arg("only")?.split(",");
const wanted = Object.entries(anchors).filter(([id]) => (!only || only.includes(id)) && !existsSync(join(raw, `${id}.json`)));
if (!wanted.length) { console.log("nothing left to measure"); process.exit(0); }

const { createServer } = await import(pathToFileURL(join(hub, "node_modules/vite/dist/node/index.js")).href);
const server = await createServer({ root: hub, configFile: join(hub, "vite.config.ts"), logLevel: "error", server: { port: 5199 } });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
// A bare page on the hub's own origin: only its modules are wanted, not the app.
await page.route("**/bake-blank", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>bake</title>" }));
await page.goto(`${server.resolvedUrls.local[0]}bake-blank`);

const queue = [...wanted];
let done = 0;
const lane = async () => {
  for (;;) {
    const next = queue.shift();
    if (!next) return;
    const [id, at] = next, started = Date.now();
    try {
      const text = await page.evaluate(async center => {
        const form = await import("/src/data/city-form.ts");
        const walk = await import("/src/data/city-walk.ts");
        const syntax = await import("/src/data/city-syntax.ts");
        const again = async work => { for (let n = 0; ; n++) try { return await work(); } catch (e) { if (n >= 2) throw e; await new Promise(r => setTimeout(r, 3000)); } };
        const city = { center };
        const [b, g, w, s] = await Promise.all([
          again(() => form.fetchFormBuildings(city)), again(() => form.fetchFormGreen(city)),
          again(() => walk.fetchCityWalk(city)), again(() => syntax.fetchCitySyntax(city)),
        ]);
        // `near` is a function, `solids` repeats the outlines with their heights.
        return JSON.stringify({
          buildings: { ...b, footprints: undefined, centres: undefined },
          outlines: b.footprints.features.map(f => f.geometry.coordinates),
          green: { greenPct: g.greenPct, treePct: g.treePct, waterPct: g.waterPct, cover: g.cover, size: g.size },
          walk: w, syntax: { ...s, trips: s.trips.slice(0, 700) },
        });
      }, [at.lng, at.lat]);
      writeFileSync(join(raw, `${id}.json`), text);
      console.log(`${++done}/${wanted.length} ${id} ${((Date.now() - started) / 1000).toFixed(0)}s ${(text.length / 1e6).toFixed(1)}MB`);
    } catch (error) {
      console.log(`FAILED ${id}: ${String(error.message).slice(0, 160)}`);
    }
  }
};
await Promise.all(Array.from({ length: lanes }, lane));
await browser.close();
await server.close();
