// The demo's first decision: find a real city, then read eligibility beside its evidence.
// Check painted hit testing, not just overflow or an offscreen element's bounding box.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
let origin = process.env.AUDIT_ORIGIN || 'http://127.0.0.1:5188';
let server, browser;
const dir = '.tmp/demo-journey';
fs.mkdirSync(dir, { recursive: true });
const results = [];
try {
  if (process.argv.includes('--serve')) {
    const { preview } = await import('vite');
    server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: true }, logLevel: 'error' });
    origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const labels = { en: 'Find a city', th: 'ค้นหาเมือง', zh: '查找城市' };
  for (const locale of ['en', 'th', 'zh']) for (const width of [390, 768, 769, 900, 901, 1024, 1100, 1101, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin);
    await page.evaluate(l => localStorage.setItem('smart-city-thailand-locale', l), locale);
    await page.reload();
    await page.locator('.city-picker-trigger').waitFor({ state: 'attached' });
    const trigger = page.getByRole('button', { name: labels[locale], exact: true });
    if (!(await trigger.isVisible())) await page.locator('.nav-toggle').click();
    await trigger.click();
    await page.locator('.city-picker-search').fill('zzzz-no-such-city');
    assert.equal(await page.locator('.city-picker-empty').count(), 1);
    await page.locator('.city-picker-search').fill('');
    assert.equal(await page.locator('.city-picker-item').count(), 118);
    const painted = () => page.locator('.city-picker-item').first().evaluate(el => {
      const r = el.getBoundingClientRect();
      return { visible: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), height: r.height };
    });
    const m = await painted();
    results.push({ locale, width, finder: m });
    await page.screenshot({ path: `${dir}/finder-${locale}-${width}.png` });
    assert.ok(m.visible, `finder results clipped at ${locale}/${width}`);
    assert.ok(m.height >= 44, 'directory row target shrunk');
    if (locale === 'en' && width === 390) {
      await page.locator('.city-picker-search').fill('Amnat Charoen');
      const enlarged = await page.addStyleTag({ content: '.city-picker-item{font-size:28px!important}.city-picker-score,.city-picker-tier{font-size:23px!important}' });
      const wholeWord = () => page.locator('.city-picker-name').first().evaluate(el => {
        const text = el.firstChild;
        const start = text.textContent.indexOf('Municipality');
        if (start < 0) return false;
        const range = document.createRange();
        range.setStart(text, start); range.setEnd(text, start + 'Municipality'.length);
        return range.getClientRects().length === 1;
      });
      assert.ok(await wholeWord(), 'enlarged city name breaks midword beside its assessment');
      // At390 the Linux fallback face can fit the word even in the old row.
      // Use a real narrow-phone viewport for the negative case, not an assumed
      // font width; the repaired row must still pass at exactly the same width.
      // The old row also hyphenated; the page no longer does (28 Dec 2026).
      await page.setViewportSize({ width: 320, height: 900 });
      assert.ok(await wholeWord(), 'repaired enlarged city name breaks on a narrow phone');
      const nowrap = await page.addStyleTag({ content: '.city-picker-item{flex-wrap:nowrap!important}.city-picker-name{flex:1 1 0!important;hyphens:auto!important}' });
      for (let i = 0; i < 20 && await wholeWord(); i++) await page.waitForTimeout(100); // the browser fetches its hyphenation dictionary on first use
      assert.equal(await wholeWord(), false, 'old single-line status track must reproduce enlarged midword wrapping');
      await nowrap.evaluate(el => el.remove()); await enlarged.evaluate(el => el.remove());
      await page.setViewportSize({ width, height: 900 });
      await page.locator('.city-picker-search').fill('');
    }
    if (locale === 'en' && width === 1024) {
      await page.addStyleTag({ content: '.nav-links {overflow:auto!important;}' });
      const bad = await painted();
      assert.equal(bad.visible, false, 'old scroll-container clipping must fail painted visibility');
      await page.reload();
      await page.getByRole('button', { name: labels[locale], exact: true }).click();
    }
    await page.locator('.city-picker-search').fill('CMU');
    await page.locator('.city-picker-item').first().click();
    await page.waitForURL(/\/city\/cmu-smart-city/);
    await page.locator('.investment-fit-note').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const geometry = () => page.locator('.investment-fit').evaluate(el => {
      const note = el.querySelector('.investment-fit-note').getBoundingClientRect();
      const rows = el.querySelector('.investment-fit-rows').getBoundingClientRect();
      const section = el.getBoundingClientRect();
      return { noteOffset: note.top - section.top, evidenceGap: rows.top - note.bottom, height: section.height };
    });
    if (width >= 769) {
      const g = await geometry();
      results.push({ locale, width, investment: g });
      assert.ok(g.noteOffset <= 20, 'illustration imposed an empty narration track');
      assert.ok(g.evidenceGap <= 16, 'investment note separated from evidence');
      if (locale === 'en' && width === 1024) {
        await page.addStyleTag({ content: '.investment-fit{display:block!important}.investment-fit-band{display:flex!important;align-items:flex-end!important;min-height:128px!important}.investment-fit-note{margin-bottom:10px!important}' });
        const bad = await geometry();
        assert.ok(bad.noteOffset > 20, 'a tall bottom-aligned narration band (the old portrait void) must fail geometry');
      }
    }
  }
  // The enlarged wordmark previously spilled out of its column and
  // consumed over a fifth of the 365px phone's first screen.
  const headerGeometry = () => page.locator(".topbar").evaluate(bar => {
    const brand = bar.querySelector(".brand-lockup").getBoundingClientRect();
    const menu = bar.querySelector(".nav-toggle").getBoundingClientRect();
    return {
      height: bar.getBoundingClientRect().height,
      budget: innerHeight * 0.15,
      gap: menu.left - brand.right,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  for (const locale of ["en", "th", "zh"]) for (const width of [320, 365, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(origin);
    await page.evaluate(l => localStorage.setItem("smart-city-thailand-locale", l), locale);
    await page.reload();
    await page.locator(".brand-name").waitFor();
    const enlarged = await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await page.locator(".brand-short").waitFor();
    const m = await headerGeometry();
    results.push({ locale, width, enlargedHeader: m });
    assert.ok(m.height <= m.budget && m.gap >= 8 && m.overflow === 0, `enlarged header at ${locale}/${width}: ${JSON.stringify(m)}`);
    await page.locator(".nav-toggle").click();
    await page.getByRole("button", { name: labels[locale], exact: true }).waitFor();
    await page.locator(".nav-toggle").click();
    if (locale === "en" && width === 365) {
      const original = await page.addStyleTag({
        content: ".topbar-brand .brand-name{display:block!important}.brand-short{display:none!important}",
      });
      await page.locator(".brand-name").waitFor();
      const bad = await headerGeometry();
      assert.ok(bad.height > bad.budget || bad.gap < 8, "old crowded header must fail the enlarged-text budget");
      await original.evaluate(el => el.remove());
    }
    await enlarged.evaluate(el => el.remove());
  }

  // Printing without scrolling must paint the research/source footer too.
  await page.goto(`${origin}/city/phuket`, { waitUntil: 'domcontentloaded' });
  await page.locator('.city-evidence-summary').waitFor({ state: 'attached' });
  await page.emulateMedia({ media: 'print' });
  const printed = () => page.locator('.legal-strip-section').evaluate(el => Number(getComputedStyle(el).opacity));
  assert.equal(await printed(), 1, 'print reference footer remained in its untriggered scroll reveal');
  await page.addStyleTag({ content: '@media print {body:has(.city-evidence-summary) .legal-strip-section.reveal {opacity:0!important}}' });
  assert.equal(await printed(), 0, 'old invisible print-footer mutation must fail');
  // Count actual Chromium PDF pages. A worksheet must carry its writing
  // space and checklist together, including when printed as a batch.
  const pdfPages = async () => {
    const pdf = await page.pdf({ preferCSSPageSize: true });
    return (pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) ?? []).length;
  };
  await page.setViewportSize({ width: 794, height: 1123 });
  for (const locale of ["en", "th", "zh"]) {
    await page.evaluate(l => localStorage.setItem("smart-city-thailand-locale", l), locale);
    for (const [id, expected] of [["phra-ram-4", 1], ["top10", 10]]) {
      await page.goto(`${origin}/canvas/${id}`);
      await page.locator(".canvas-footer").first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await pdfPages(), expected, `canvas pagination at ${locale}/${id}`);
      if (locale === "en" && id === "phra-ram-4") {
        const guide = await page.addStyleTag({ content: ".page-frame-canvas > .page-guide { display: block !important; }" });
        await page.locator(".page-frame-canvas > .page-guide").waitFor();
        assert.ok(await pdfPages() > 1, "restoring the web guide must reproduce the stray printable page");
        await guide.evaluate(el => el.remove());
      }
    }
  }
  console.log("City canvas print: one A4 page per city in three languages; the former guide overflow is rejected.");
  console.log('Demo journey: 27 multilingual breakpoint states and nine enlarged headers; finder, investment and print-footer mutations rejected.');
} finally {
  fs.writeFileSync(`${dir}/results.json`, JSON.stringify(results, null, 2));
  await browser?.close(); await server?.close();
}
