import assert from "node:assert/strict";
import { chromium } from "playwright";

const server = process.argv.includes("--serve")
  ? await (await import("vite")).preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } })
  : null;
const origin = server
  ? `http://127.0.0.1:${server.httpServer.address().port}`
  : process.env.AUDIT_ORIGIN;
assert.ok(origin, "Provide --serve or AUDIT_ORIGIN");

function readFaces() {
  const cells = [...document.querySelectorAll(".bingo-cell:not(.bingo-cell-free):not(.bingo-cell-marked)")];
  const box = element => element.getBoundingClientRect();
  const overlaps = (a, b) => a.left < b.right - 1 && a.right > b.left + 1
    && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  return cells.map(cell => {
    const stamp = cell.querySelector(".bingo-cell-num");
    const emoji = cell.querySelector(".bingo-cell-emoji");
    const label = cell.querySelector(".bingo-cell-text");
    const face = cell.querySelector(".bingo-card-front");
    const style = getComputedStyle(cell);
    const text = document.createRange();
    text.selectNodeContents(label);
    const labelRects = [...text.getClientRects()];
    const bounds = box(face);
    return {
      label: label.textContent,
      emoji: emoji.textContent,
      stamp: getComputedStyle(stamp).color,
      top: `${style.borderTopWidth} ${style.borderTopColor}`,
      side: `${style.borderLeftWidth} ${style.borderLeftColor}`,
      width: box(cell).width,
      height: box(cell).height,
      clipped: [box(stamp), box(emoji), ...labelRects].some(rect =>
        rect.left < bounds.left - 1 || rect.right > bounds.right + 1 ||
        rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1),
      collided: [box(emoji), ...labelRects].some(rect => overlaps(box(stamp), rect)),
    };
  });
}

function checkFaces(faces) {
  assert.ok(faces.length >= 24, "Expected a rendered board");
  assert.ok(faces.every(face => face.top === face.side), "Top stripe gives away the dimension");
  assert.equal(new Set(faces.map(face => face.stamp)).size, 1, "Number stamp gives away the dimension");
  assert.ok(faces.every(face => /\p{Extended_Pictographic}/u.test(face.emoji)), "Use term emoji, not a dimension initial");
}

let browser;
try {
  browser = await chromium.launch();
  let checked = 0;
  for (const [width, height] of [[390, 844], [1024, 768], [1440, 900]]) {
    for (const locale of ["en", "th", "zh"]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      try {
        await page.route(/ipapi\.co|script\.google\.com/, route => route.abort());
        await page.addInitScript(locale => {
          localStorage.setItem("smart-city-thailand-locale", locale);
          // Fixed term order (and no network writes) for repeatable review.
          Math.random = () => 0.123456;
        }, locale);
        const response = await page.goto(new URL("bingo", origin.endsWith("/") ? origin : origin + "/").href);
        assert.ok(response?.ok(), "Bingo route did not return a successful response");
        await page.locator(".bingo-grid-5x5").waitFor();
        await page.evaluate(() => document.fonts.ready);
        const cases = [5];
        for (const size of [6, 7]) {
          if (await page.getByRole("button", { name: `${size}×${size}`, exact: true }).count()) cases.push(size);
        }
        for (const size of cases) {
          if (size !== 5) await page.getByRole("button", { name: `${size}×${size}`, exact: true }).click();
          const faces = await page.evaluate(readFaces);
          checkFaces(faces);
          assert.equal(faces.length, size * size - size % 2, `${width}/${locale}: board size`);
          const bad = faces.filter(face => face.clipped || face.collided || face.width < 44 || face.height < 44);
          assert.deepEqual(bad, [], `${width}/${locale}/${size}: clipped or overlapping front, or undersized card`);
          checked++;
        }
        if (width === 390 && locale === "en" && ["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) {
          const mutant = page.locator(".bingo-cell:not(.bingo-cell-free)").first();
          for (const [target, fault, message] of [
            [mutant, "stripe", /Top stripe/],
            [mutant.locator(".bingo-cell-num"), "stamp", /Number stamp/],
            [mutant.locator(".bingo-cell-emoji"), "initial", /dimension initial/],
          ]) {
            const undo = await target.evaluate((element, fault) => {
              const original = { style: element.getAttribute("style"), text: element.textContent };
              if (fault === "stripe") element.style.setProperty("border-top", "4px solid #2e7d32", "important");
              if (fault === "stamp") element.style.setProperty("color", "#2e7d32", "important");
              if (fault === "initial") element.textContent = "E";
              return original;
            }, fault);
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            const mutated = await page.evaluate(readFaces);
            assert.throws(() => checkFaces(mutated), message);
            await target.evaluate((element, { style, text, fault }) => {
              if (style === null) element.removeAttribute("style");
              else element.setAttribute("style", style);
              if (fault === "initial") element.textContent = text;
            }, { ...undo, fault });
          }
        }
        await page.locator(width < 641 ? ".bingo-dim-strip-btn" : ".bingo-dim-btn").first().click();
        checkFaces(await page.evaluate(readFaces));
      } finally {
        await page.close();
      }
    }
  }
  console.log(`Bingo: ${checked} rendered board/locale/viewport combinations, no pre-guess category cues.`);
} finally {
  await browser?.close();
  await server?.close();
}
