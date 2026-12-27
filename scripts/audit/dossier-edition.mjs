import assert from "node:assert/strict";
import { chromium } from "playwright";

// Route the fake host entirely to the compiled local build. Unlike Vite's
// localhost hostname, it exercises the same client fetch branch as production.
const origin = "http://sciti-edition.test";
const server = await (await import("vite")).preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const local = `http://127.0.0.1:${server.httpServer.address().port}`;
let browser;
try {
  const fixture = await (await fetch(local + "/api-static/cities/phuket.json")).json();
  const other = await (await fetch(local + "/api-static/cities/khon-kaen.json")).json();
  assert.equal(fixture.data.id, "phuket");
  assert.equal(other.data.id, "khon-kaen");
  browser = await chromium.launch();
  for (const [width, height, locale, fault] of [
    [390, 844, "th", "unavailable"], [1024, 768, "zh", "wrong-city"], [1440, 900, "en", "malformed"],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, serviceWorkers: "block" });
    let mode = fault;
    try {
      await page.route(/ipapi\.co|script\.google\.com/, route => route.abort());
      await page.route(origin + "/**", async route => {
        const url = new URL(route.request().url());
        if (["/api/cities/phuket", "/api-static/cities/phuket.json"].includes(url.pathname)) {
          if (mode === "unavailable") return route.fulfill({ status: 404, json: { success: false } });
          if (mode === "malformed") return route.fulfill({ json: { ...fixture, data: { ...fixture.data, keyMetrics: null } } });
          if (mode === "wrong-city") return route.fulfill({ json: other });
          return route.fulfill({ json: fixture });
        }
        return route.fulfill({ response: await route.fetch({ url: local + url.pathname + url.search }) });
      });
      await page.addInitScript(locale => localStorage.setItem("smart-city-thailand-locale", locale), locale);
      await page.goto(origin + "/city/phuket/", { waitUntil: "domcontentloaded" });
      const note = page.locator('[data-dossier-fallback="bundled"]');
      await note.waitFor();
      const gpp = page.locator(".city-qm").filter({ hasText: "439,652" });
      const table = gpp.getByRole("link");
      assert.match(await table.getAttribute("href"), /nesdc\.go\.th\/wp-content\/.*\.pdf#page=45$/);
      assert.equal(await page.locator("main h1").count(), 1);
      assert.equal(await page.locator("main").getAttribute("data-page-path"), "/city/phuket");
      assert.ok(!(await page.locator("main h1").textContent()).includes(other.data.nameEn), "Wrong dossier displaced the requested city");
      const box = await note.boundingBox();
      assert.ok(box && box.height <= 48 && box.x >= 0 && box.x + box.width <= width + 1, `${locale}: fallback note inflated or overflowed`);
      // The city name marks the reading column. The tab strip no longer does: on a
      // phone it gives up its side padding so that all six tabs fit.
      const readingEdge = await page.locator("main h1").evaluate(title => title.getBoundingClientRect().left);
      const readTextEdge = () => note.evaluate(paragraph => {
        const range = document.createRange();
        range.selectNodeContents(paragraph);
        return range.getBoundingClientRect().left;
      });
      const textEdge = await readTextEdge();
      assert.ok(Math.abs(textEdge - readingEdge) <= 4, `${locale}: fallback text detached from reading column (${textEdge} vs ${readingEdge})`);
      if (width === 1440) {
        await note.evaluate(paragraph => { paragraph.style.textAlign = "center"; });
        assert.ok(Math.abs(await readTextEdge() - readingEdge) > 4, "Detached note mutation went undetected");
        await note.evaluate(paragraph => { paragraph.style.removeProperty("text-align"); });
      }
      mode = "success";
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await note.waitFor({ state: "detached" });
      mode = "unavailable";
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await page.locator('[data-dossier-fallback="last-received"]').waitFor();
      assert.ok(await gpp.isVisible(), "A failed refresh blanked the retained dossier");
      console.log(`${width} ${locale}: ${fault} → bundled → recovered → last received; GPP citation intact`);
    } finally {
      // A request still being answered when the page closes is not a finding.
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
