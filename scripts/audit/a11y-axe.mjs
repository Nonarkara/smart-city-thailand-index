// Accessibility gate: axe-core WCAG 2.2 A/AA rules on the built site, in three
// languages at phone and desktop width in both themes. It is not a screen-reader test; it
// catches the machine-checkable half (names, roles, contrast, landmarks, lang).
import { chromium } from "playwright";
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const ROUTES = (process.env.A11Y_ROUTES || "/,/rankings,/city/phuket/,/city/phuket/?section=form,/city/tai-yong/?section=form,/city/phuket/?section=evidence,/city/phuket/?section=next-steps,/city/reg-amnat-charoen/,/map,/compare,/baseline,/methodology,/invest,/about,/showcase,/references,/canvas/phra-ram-4")
  .split(",");
const LOCALES = ["en", "th", "zh"];
const WIDTHS = [390, 1440];
const THEMES = (process.env.A11Y_THEMES || "light,dark").split(",");

let server, BASE = process.env.AUDIT_ORIGIN || "";
if (process.argv.includes("--serve")) {
  const { preview } = await import("vite");
  server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true }, logLevel: "error" });
  BASE = `http://127.0.0.1:${server.httpServer.address().port}`;
}
const browser = await chromium.launch();
const found = new Map();
try {
  for (const theme of THEMES) for (const width of WIDTHS) for (const locale of LOCALES) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 } });
    await ctx.addInitScript(({ locale, theme }) => {
      localStorage.setItem("smart-city-thailand-locale", locale);
      localStorage.setItem("smart-city-thailand-theme", theme);
    }, { locale, theme });
    const page = await ctx.newPage();
    for (const route of ROUTES) {
      const expected = new URL(BASE + route).pathname.replace(/\/+$/, "") || "/";
      for (let attempt = 1; ; attempt++) {
        try {
          const response = await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 30000 });
          if (!response?.ok()) throw new Error(`HTTP ${response?.status() ?? "missing response"}`);
          await page.waitForFunction(({ expected, locale, theme }) => {
            const main = document.querySelector("main#main-content");
            return main?.dataset.pagePath === expected && main.querySelector("h1")
              && document.documentElement.lang === (locale === "zh" ? "zh-Hans" : locale)
              && document.documentElement.dataset.theme === theme;
          }, { expected, locale, theme }, { timeout: 10000 });
          break;
        } catch (error) {
          if (attempt === 2) throw new Error(`${locale}@${width}/${theme}${route}: requested page did not render`, { cause: error });
        }
      }
      await page.evaluate(() => document.fonts.ready);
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
        entry.where.add(`${locale}@${width}/${theme}${route}`);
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
