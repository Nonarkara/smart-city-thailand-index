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
    // The land around is zoom 15 and comes with the model; the sharp photo waits to be asked for.
    assert.equal(asked.filter(u => /arcgisonline.*\/tile\/(?!15\/)/.test(u)).length, 0, "the photo lens was fetched unasked");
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
      const pins = await page.evaluate(() => { const s = document.querySelector(".city-form-stage").getBoundingClientRect(), p = [...document.querySelectorAll(".city-form-floats > div")]; return { cover: p.reduce((n, e) => n + e.offsetWidth * e.offsetHeight, 0) / (s.width * s.height) * 100, on: p.map(e => e.innerText.trim()), key: [...document.querySelectorAll(".city-form-key li")].map(e => e.innerText.trim().split(/\s+/)) }; });
      assert.ok(pins.cover < 2, `${lens}@${width}: words cover the model (${pins.cover.toFixed(1)}% of it)`);
      assert.deepEqual(pins.key.map(k => k[0]), pins.on, `${lens}@${width}: the pins and the key disagree`);
      assert.ok(pins.key.every(k => k.length > 1), `${lens}@${width}: a pin has no name in the key`);
    }
    // A tapped building's dot matches its orange line in the key, on the dark views too.
    await page.locator(".city-form-lenses button").nth(LENSES.indexOf("syntax") + 1).click();
    await page.locator(".city-form-stage").focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
    const dot = await page.evaluate(() => [".city-form-floats .is-picked", ".city-form-key .is-picked i"].map(q => { const e = document.querySelector(q); return e && getComputedStyle(e).backgroundColor; }));
    assert.ok(dot[0] && dot[0] === dot[1], `the tapped building and its line in the key differ: ${dot}`);
    // A name in the key takes you there: its pin comes to the middle, and choosing it again goes back.
    const where = () => page.evaluate(() => { const s = document.querySelector(".city-form-stage").getBoundingClientRect(), p = document.querySelector(".city-form-floats > div").querySelector("i").getBoundingClientRect(); return Math.round(p.left - s.left - s.width / 2); });
    await page.locator(".city-form-lenses button").first().click(); await page.waitForTimeout(300);
    const before = await where(), place = page.locator(".city-form-key button").first();
    await place.click(); await page.waitForTimeout(400);
    assert.ok(Math.abs(await where()) < 12 && Math.abs(before) > 12, `the key does not take you there: ${before}px from the middle, then ${await where()}px`);
    assert.equal(await place.getAttribute("aria-pressed"), "true");
    await place.click(); await page.waitForTimeout(400);
    assert.ok(Math.abs(await where() - before) < 3 && await place.getAttribute("aria-pressed") === "false", "choosing it again does not go back");
    // Page tabs, title and views sit in three rows: the views must not pass for a second row of tabs.
    const keys = await page.evaluate(() => { const on = getComputedStyle(document.querySelector('.city-form-lenses [aria-pressed="true"]')), off = getComputedStyle(document.querySelector('.city-form-lenses [aria-pressed="false"]')), tab = getComputedStyle(document.querySelector('.dossier-tab[aria-selected="true"]')); return { on: on.backgroundColor, off: off.backgroundColor, tab: tab.backgroundColor, line: on.borderBottomWidth }; });
    assert.ok(keys.on !== keys.off && keys.on !== keys.tab && keys.line === "0px", `the views look like the page tabs: ${JSON.stringify(keys)}`);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(wide <= 1, `page is ${wide}px too wide at ${width}`);
    // Still means still.
    const [a, b] = [await look(page), (await page.waitForTimeout(700), await look(page))];
    assert.ok(a.print.every((v, i) => Math.abs(v - b.print[i]) < 2), "it moves for a reader who asked for no motion");
    assert.deepEqual(faults, []);
    await page.close();
  };

  // The tallest tower in the set, seen close: its pin, and so its top, stays in the picture.
  const tower = async () => {
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      await page.goto(`${origin}/city/samyan?section=form`, { waitUntil: "domcontentloaded" });
      await ready(page); await page.waitForTimeout(500);
      await page.locator(".city-form-key button").first().click(); await page.waitForTimeout(500);
      assert.equal(await page.locator(".city-form-floats > .is-picked").evaluate(e => e.style.opacity), "1", `the top of the tower is cut off at ${width}`);
      await page.close();
    }
  };

  const thumb = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await context.newPage();
    await page.goto(`${origin}/city/korat?section=form`, { waitUntil: "domcontentloaded" });
    await ready(page);
    await page.locator(".city-form-stage").scrollIntoViewIfNeeded();
    const touch = await context.newCDPSession(page);
    /** A finger put down on something, drawn 260 px up the glass and lifted: how far did the page go? */
    const swipe = async on => {
      await page.locator(on).scrollIntoViewIfNeeded();
      const b = await page.locator(on).boundingBox(), x = Math.round(b.x + Math.min(150, b.width / 2)), y = Math.round(Math.max(330, Math.min(780, b.y + b.height / 2)));
      const [from, under] = await page.evaluate(([px, py]) => [scrollY, document.elementFromPoint(px, py)?.closest(".city-form-stage") ? "model" : "page"], [x, y]);
      const at = dy => [{ x, y: y - dy, id: 1 }];
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (let dy = 20; dy <= 260; dy += 20) { await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(dy) }); await page.waitForTimeout(16); }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForFunction(was => Math.abs(scrollY - was) > 120, from, { timeout: 6000 }).catch(() => {});
      return { under, moved: await page.evaluate(was => Math.round(scrollY - was), from), from, x, y, end: await page.evaluate(() => document.documentElement.scrollHeight - innerHeight) };
    };
    const model = await swipe(".city-form-stage"), text = await swipe(".city-form-reading");
    console.log("swipe on the model", model, "on plain text", text);
    assert.equal(model.under, "model", "the swipe missed the model");
    assert.ok(model.moved > 120, "the model traps a thumb that wants to scroll the page");
    await page.locator(".city-form-stage").scrollIntoViewIfNeeded();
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
  // With the land around it the board no longer hangs in white; a figure-ground still does.
  const around = async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const tile = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); x.fillStyle = "#c00000"; x.fillRect(0, 0, 256, 256); return c.toDataURL("image/png").split(",")[1]; });
    await page.route(/arcgisonline/, route => route.fulfill({ contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: Buffer.from(tile, "base64") }));
    await page.goto(`${origin}/city/nan?section=form`, { waitUntil: "domcontentloaded" });
    await ready(page);
    await page.waitForFunction(() => /surroundings © Esri/.test(document.querySelector(".city-form")?.textContent ?? ""), null, { timeout: 20_000 });
    // How red the bottom left corner of the stage is, where the board never reaches.
    const red = async () => {
      await page.waitForTimeout(500);
      const shot = (await page.locator(".city-form-stage").screenshot()).toString("base64");
      return page.evaluate(async data => { const i = new Image(); i.src = `data:image/png;base64,${data}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0); const [r, g] = x.getImageData(12, i.height - 12, 1, 1).data; return r - g; }, shot);
    };
    assert.ok(await red() > 25, "the model has no land around it");
    await page.locator(".city-form-lenses button").nth(2).click();
    assert.ok(await red() < 8, "the figure-ground lost its empty white");
    await page.close();
  };
  const holds = async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    let photos = 0;
    await page.route(/arcgisonline/, route => { if (!route.request().url().includes("/tile/15/")) photos++; return route.abort(); });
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
  const orchestration = async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), asked = [];
    page.on("request", r => { if (/data\/form\/|arcgisonline|engine-/.test(r.url())) asked.push(r.url()); });
    await page.goto(`${origin}/city/phuket`, { waitUntil: "networkidle" });
    assert.ok(await page.locator(".city-form-preview-door").count() === 4, "overview should show four primary urban-form lens doors");
    assert.deepEqual(asked, [], "overview urban-form preview fetched the 3D engine early");
    // Open the 3D tab directly on the walk lens via the Overview door.
    await page.locator('.city-form-preview-door[data-form-lens="walk"]').click();
    await ready(page);
    await page.waitForFunction(() => document.querySelector(".city-form-stage")?.getAttribute("data-lens") === "walk");
    assert.match(page.url(), /section=form/);
    assert.match(page.url(), /lens=walk/);
    // Clicking a place in the key reveals the conditional reset button (after Pause/Play), and clicking reset clears it.
    assert.match(await page.locator(".city-form-tools button").first().innerText(), /▶|❙❙/, "Pause/Play must stay first in .city-form-tools");
    await page.locator(".city-form-key button").first().click();
    await page.locator(".city-form-reset").waitFor({ state: "visible" });
    assert.equal(await page.locator(".city-form-key button").first().getAttribute("aria-pressed"), "true");
    await page.locator(".city-form-reset").click();
    await page.waitForFunction(() => !document.querySelector(".city-form-reset"));
    assert.equal(await page.locator(".city-form-key button").first().getAttribute("aria-pressed"), "false");
    // Clicking Compare these 4 opens /compare with all four cities showing urban form.
    await page.locator(".city-form-kin-compare").click();
    await page.waitForURL(/\/compare\?/);
    await page.locator(".compare-column").first().waitFor();
    assert.equal(await page.locator(".compare-column").count(), 4, "compare link should load the city plus three kin");
    assert.equal(await page.locator(".compare-col-form").count(), 4, "every compared kin column should show urban form");
    await page.close();
  };
  // Two at a time: every page here is drawn in software on a build machine.
  await Promise.all([thumb(), asks(), tower()]);
  await Promise.all([lenses(390, 844, "th"), without(), orchestration()]);
  await Promise.all([lenses(1440, 900, "en"), holds(), around()]);
  console.log("PASS city form: nothing fetched early, six lenses drawn and distinct at 390 and 1440, thumb scrolls, still means still, pause holds, a lost picture returns, land lies around the model, no-3D and unplaced fallbacks");
} finally { await browser?.close(); await server?.close(); }
