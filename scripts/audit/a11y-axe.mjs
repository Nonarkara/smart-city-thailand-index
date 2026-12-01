// Accessibility gate: axe-core WCAG 2.2 A/AA rules on the built site, in three
// languages at phone and desktop width. It is not a screen-reader test; it
// catches the machine-checkable half (names, roles, contrast, landmarks, lang).
import { chromium } from "playwright";
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const ROUTES = (process.env.A11Y_ROUTES || "/,/rankings,/city/phuket/,/city/reg-amnat-charoen/,/map,/compare,/baseline,/methodology,/invest,/about,/references,/canvas/phra-ram-4")
  .split(",");
const LOCALES = ["en", "th", "zh"];
const WIDTHS = [390, 1440];

let server, BASE = process.env.AUDIT_ORIGIN || "";
if (process.argv.includes("--serve")) {
  const { preview } = await import("vite");
  server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true }, logLevel: "error" });
  BASE = `http://127.0.0.1:${server.httpServer.address().port}`;
}
const browser = await chromium.launch();
const found = new Map();
try {
  for (const width of WIDTHS) for (const locale of LOCALES) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 } });
    await ctx.addInitScript(l => localStorage.setItem("smart-city-thailand-locale", l), locale);
    const page = await ctx.newPage();
    for (const route of ROUTES) {
      // One retry: a loaded shared host can miss a first render; a second miss is a real failure.
      for (let attempt = 1; ; attempt++) {
        await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
        try { await page.locator("h1").first().waitFor({ state: "attached", timeout: 30000 }); break; }
        catch (error) { if (attempt === 2) throw new Error(`${locale}@${width}${route}: no h1 after two loads`, { cause: error }); }
      }
      await page.evaluate(() => document.querySelectorAll(".reveal").forEach(el => el.classList.add("visible")));
      await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
      await page.evaluate(AXE);
      const res = await page.evaluate(() => window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
        resultTypes: ["violations"],
      }));
      for (const v of res.violations) for (const node of v.nodes) {
        const key = `${v.id} | ${node.target.join(" ")}`;
        const entry = found.get(key) ?? { id: v.id, impact: v.impact, help: v.help, target: node.target.join(" "), html: node.html.slice(0, 160), summary: (node.failureSummary || "").split("\n").slice(1, 2).join(" ").slice(0, 200), where: new Set() };
        entry.where.add(`${locale}@${width}${route}`);
        found.set(key, entry);
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close(); await server?.close();
}
const rows = [...found.values()].sort((a, b) => a.id.localeCompare(b.id));
const json = rows.map(r => ({ ...r, where: [...r.where] }));
if (process.env.A11Y_REPORT) fs.writeFileSync(process.env.A11Y_REPORT, JSON.stringify(json, null, 2));
const byRule = {};
for (const r of rows) (byRule[r.id] ??= []).push(r);
for (const [id, list] of Object.entries(byRule)) {
  console.log(`\n${id} (${list[0].impact}) — ${list[0].help}: ${list.length} element(s)`);
  for (const r of list.slice(0, 6)) console.log(`  ${r.target}  [${[...r.where].slice(0, 3).join(", ")}${r.where.size > 3 ? ` +${r.where.size - 3}` : ""}]\n    ${r.summary}`);
}
console.log(rows.length ? `\nAccessibility: ${rows.length} violating element(s) across ${Object.keys(byRule).length} rule(s).` : "Accessibility: no WCAG 2.2 A/AA violations on the audited states.");
process.exit(rows.length ? 1 : 0);
