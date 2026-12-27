// The 3D city tab, held to what it promises a reader on a phone:
//   nothing is downloaded until the tab is opened, every lens draws something different,
//   the page still scrolls under a thumb, the labels name real places, a browser without
//   3D still gets the figures, an unplaced city says so, and still means still.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
let origin = process.env.AUDIT_ORIGIN || "http://127.0.0.1:5188", server, browser;
const LENSES = ["height", "figure", "green", "image", "syntax", "walk"];
// What each lens exists to show, as ink: a view without its own subject is a broken view.
const INK = {
  height: ["blue roofs", 4, (r, g, b) => b > r + 25 && b > 110 && r > 40], figure: ["black buildings", 4, (r, g, b) => r < 45 && g < 45 && b < 45],
  green: ["trees", 6, (r, g, b) => g > r + 25 && g > b + 20], image: ["orange paths", 0.4, (r, g, b) => r > 190 && g > 90 && g < 175 && b < 90],
  syntax: ["bright streets", 0.22, (r, g, b) => r > 150 && r > b + 50], walk: ["streets reached on foot", 0.8, (r, g, b) => r > 150 && r > b + 50],
};
const ready = page => page.waitForSelector('.city-form-stage[data-state="ready"]', { timeout: 30_000 });
/** Share of the stage that is not its own background, and a rough print of the picture. */
const look = async (page, ink = () => false) => {
  const shot = await page.locator(".city-form-stage").screenshot();
  return page.evaluate(async ([src, test]) => {
    const is = (0, eval)(test);
    const image = new Image(); image.src = src; await image.decode();
    const c = document.createElement("canvas"); c.width = c.height = 48;
    const x = c.getContext("2d"); x.drawImage(image, 0, 0, 48, 48);
    const d = x.getImageData(0, 0, 48, 48).data, print = [];
    for (let i = 0; i < d.length; i += 4) print.push((d[i] + d[i + 1] + d[i + 2]) / 3);
    const mean = print.reduce((a, b) => a + b) / print.length;
    c.width = image.width; c.height = image.height; x.drawImage(image, 0, 0);
    const all = x.getImageData(0, 0, c.width, c.height).data;
    let inked = 0;
    for (let i = 0; i < all.length; i += 4) if (is(all[i], all[i + 1], all[i + 2])) inked++;
    return { inked: (inked / (all.length / 4)) * 100, spread: Math.sqrt(print.reduce((s, v) => s + (v - mean) ** 2, 0) / print.length), print };
  }, [`data:image/png;base64,${shot.toString("base64")}`, String(ink)]);
};
try {
  if (process.argv.includes("--serve")) {
    const { preview } = await import("vite");
    server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true }, logLevel: "error" });
    origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  }
  browser = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });

  const asks = async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), asked = [];
    page.on("request", r => { if (/data\/form\/|arcgisonline|engine-/.test(r.url())) asked.push(r.url()); });
    await page.goto(`${origin}/city/phuket`, { waitUntil: "networkidle" });
    assert.deepEqual(asked, [], "the model was downloaded before anyone opened its tab");
    await page.locator('#dossier-tab-1').click();
    await ready(page);
    assert.match(page.url(), /section=form/);
    assert.equal(asked.filter(u => u.includes("data/form/phuket.json")).length, 1);
    assert.equal(asked.filter(u => u.includes("arcgisonline")).length, 0, "an outside picture was fetched unasked");
    await page.close();
  };

  const lenses = async (width, height, locale) => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" }), faults = [];
    page.on("pageerror", e => faults.push(e.message));
    await page.addInitScript(l => localStorage.setItem("smart-city-thailand-locale", l), locale);
    await page.goto(`${origin}/city/nan?section=form`, { waitUntil: "domcontentloaded" });
    await ready(page);
    const prints = [];
    for (const [i, lens] of LENSES.entries()) {
      await page.locator(".city-form-lenses button").nth(lens === "height" ? 0 : i + 1).click();
      await page.waitForTimeout(500);
      assert.equal(await page.locator(".city-form-stage").getAttribute("data-lens"), lens);
      const [what, least, ink] = INK[lens], seen = await look(page, ink);
      assert.ok(seen.inked > least, `${lens}@${width}: ${what} are missing (${seen.inked.toFixed(2)}% of the stage, at least ${least}%)`);
      if (process.env.REPORT) console.log(lens, width, seen.inked.toFixed(2));
      assert.ok(seen.spread > 9, `${lens}@${width}: the stage is blank (${seen.spread.toFixed(1)})`);
      for (const [other, print] of prints) {
        const apart = print.reduce((s, v, k) => s + Math.abs(v - seen.print[k]), 0) / print.length;
        assert.ok(apart > 3, `${lens} looks the same as ${other}`);
      }
      prints.push([lens, seen.print]);
      const words = await page.locator(".city-form-says").innerText();
      assert.ok(words.length > 80 && !/undefined|NaN|null/.test(words), `${lens}: ${words}`);
      assert.ok(await page.evaluate(() => [...document.querySelectorAll(".city-form-floats > div")].some(n => n.style.opacity === "1")), `${lens}@${width}: no place is named`);
    }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(wide <= 1, `page is ${wide}px too wide at ${width}`);
    // Still means still.
    const [a, b] = [await look(page), (await page.waitForTimeout(700), await look(page))];
    assert.ok(a.print.every((v, i) => Math.abs(v - b.print[i]) < 2), "it moves for a reader who asked for no motion");
    assert.deepEqual(faults, []);
    await page.close();
  };

  const thumb = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await context.newPage();
    await page.goto(`${origin}/city/korat?section=form`, { waitUntil: "domcontentloaded" });
    await ready(page);
    await page.locator(".city-form-stage").scrollIntoViewIfNeeded();
    const box = await page.locator(".city-form-stage").boundingBox(), before = await page.evaluate(() => scrollY), touch = await context.newCDPSession(page);
    await touch.send("Input.synthesizeScrollGesture", { x: box.x + 150, y: Math.min(700, box.y + 200), yDistance: -260, speed: 900, gestureSourceType: "touch" });
    // A slow machine reports the scroll late; a trapped thumb never moves the page at all.
    await page.waitForFunction(from => scrollY - from > 120, before, { timeout: 10_000 }).catch(() => assert.fail("the model traps a thumb that wants to scroll the page"));
    assert.match(await page.locator(".city-form-tools button").first().innerText(), /❙❙/, "scrolling past the model stopped it");
    // The first moves of a downward swipe reach the page before the browser claims them.
    await page.evaluate(() => { const s = document.querySelector(".city-form-stage"), b = s.getBoundingClientRect(), go = (type, dx, dy) => s.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 77, pointerType: "touch", clientX: b.x + 150 + dx, clientY: b.y + 200 + dy })); go("pointerdown", 0, 0); go("pointermove", 1, -8); go("pointermove", 2, -18); go("pointercancel", 2, -18); });
    await page.waitForTimeout(200);
    assert.match(await page.locator(".city-form-tools button").first().innerText(), /❙❙/, "scrolling past the model stopped it");
    // A fingertip near the middle of a dense town finds a building and says what it is.
    await page.locator(".city-form-stage").scrollIntoViewIfNeeded();
    const now = await page.locator(".city-form-stage").boundingBox();
    await page.touchscreen.tap(now.x + now.width / 2, now.y + now.height * 0.62);
    await page.waitForSelector(".city-form-floats .is-picked", { timeout: 15_000 }).catch(() => assert.fail("a tap on the town finds no building"));
    const small = await page.evaluate(() => [...document.querySelectorAll(".city-form-tools button, .city-form-lenses button")].filter(n => n.getBoundingClientRect().height < 43.5).length);
    assert.equal(small, 0, "a control is smaller than a fingertip");
    await context.close();
  };

  const without = async () => {
    const page = await browser.newPage();
    await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === "webgl2" ? null : get.call(this, kind, ...rest); }; });
    await page.goto(`${origin}/city/yala?section=form&lens=green`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('.city-form-stage[data-state="no-3d"]', { timeout: 30_000 });
    assert.match(await page.locator(".city-form-says").innerText(), /\d+%/);
    await page.goto(`${origin}/city/tai-yong?section=form`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".city-form-none");
    assert.equal(await page.locator(".city-form-stage").count(), 0, "a city nobody can place was given a place");
    await page.close();
  };
  const holds = async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    let photos = 0;
    await page.route(/arcgisonline/, route => { photos++; return route.abort(); });
    await page.goto(`${origin}/city/nan?section=form&lens=walk`, { waitUntil: "domcontentloaded" });
    await ready(page);
    const clock = async () => Number(await page.locator(".city-form-tools output span").innerText()), pause = page.locator(".city-form-tools button").first();
    await page.waitForFunction(() => Number(document.querySelector(".city-form-tools output span").textContent) >= 1, null, { timeout: 20_000 });
    await pause.click(); await page.waitForTimeout(300);
    const held = await clock();
    await page.waitForTimeout(1500);
    assert.equal(await clock(), held, "the walk went on after Pause");
    // A photo that did not arrive is asked for again, not replaced by another view in silence.
    const lens = page.locator(".city-form-lenses button").nth(1);
    await lens.click(); await page.waitForSelector(".city-form-stage > .city-form-note");
    await page.waitForFunction(() => /did not arrive/.test(document.querySelector(".city-form-stage > .city-form-note")?.textContent ?? ""));
    const before = photos;
    await lens.click(); await page.waitForTimeout(600);
    assert.ok(photos > before, "asking again for the photo asked nobody");
    // A phone takes the picture away in the background and gives it back.
    await page.evaluate(() => { const gl = document.querySelector(".city-form-stage canvas").getContext("webgl2"); const x = gl.getExtension("WEBGL_lose_context"); x.loseContext(); setTimeout(() => x.restoreContext(), 400); });
    await page.waitForSelector('.city-form-stage:not([data-state="ready"])');
    await ready(page);
    await page.close();
  };
  // Two at a time: every page here is drawn in software on a build machine.
  await Promise.all([thumb(), asks()]);
  await Promise.all([lenses(390, 844, "th"), without()]);
  await Promise.all([lenses(1440, 900, "en"), holds()]);
  console.log("PASS city form: nothing fetched early, six lenses drawn and distinct at 390 and 1440, thumb scrolls, still means still, pause holds, a lost picture returns, no-3D and unplaced fallbacks");
} finally { await browser?.close(); await server?.close(); }
