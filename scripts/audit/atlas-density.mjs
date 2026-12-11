import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

let origin = process.env.AUDIT_ORIGIN || 'http://localhost:5188';
const output = '.tmp/atlas-density';
await mkdir(output, { recursive: true });
const { data: cities } = JSON.parse(await readFile('dist/api-static/cities.json', 'utf8'));
const expectedIds = cities.map(city => city.id).sort();
const labels = {
  en: { title: 'Find cities to compare', search: 'Search city or province', next: 'Next cities', previous: 'Previous cities' },
  th: { title: 'ค้นหาเมืองเพื่อเปรียบเทียบ', search: 'ค้นหาเมืองหรือจังหวัด', next: 'เมืองถัดไป', previous: 'เมืองก่อนหน้า' },
  zh: { title: '查找要对比的城市', search: '搜索城市或府', next: '下一页城市', previous: '上一页城市' },
};
function assertPageSize(count) { assert.ok(count > 0 && count <= 12, `unpaginated Atlas: ${count} records`); }
const results = [];
let browser;
let server;
try {
  if (process.argv.includes('--serve')) {
    const { preview } = await import('vite');
    server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: true }, logLevel: 'error' });
    const address = server.httpServer.address();
    assert.ok(address && typeof address === 'object');
    origin = `http://127.0.0.1:${address.port}`;
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const recordIds = () => page.locator('.investment-atlas-results > [data-atlas-city-id]').evaluateAll(elements => elements.map(element => element.dataset.atlasCityId));
  for (const locale of ['en', 'th', 'zh']) {
    for (const [width, height] of [[390, 844], [1024, 900], [1440, 900], [1280, 720]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`${origin}/invest`);
      await page.evaluate(value => localStorage.setItem('smart-city-thailand-locale', value), locale);
      await page.reload();
      const title = page.getByRole('heading', { name: labels[locale].title, exact: true });
      await title.waitFor();
      await page.evaluate(() => document.fonts.ready);
      if (width === 390 || width === 1440) {
        const search = await page.getByRole('searchbox', { name: labels[locale].search }).boundingBox();
        const select = await page.locator('.atlas-compare-toggle').first().boundingBox();
        assert.ok(search.y > 0 && search.y + search.height < height, `${locale}/${width}: search is below the first screen`);
        assert.ok(select.y > 0 && select.y + select.height < height, `${locale}/${width}: first selection is below the first screen`);
      }
      await title.scrollIntoViewIfNeeded();
      await page.locator('.atlas-filters summary').click();
      await title.evaluate(element => window.scrollBy(0, element.closest('section').getBoundingClientRect().top - 64));
      const geometry = await title.evaluate(element => {
        const section = element.closest('section'), rect = section.getBoundingClientRect();
        const controls = section.querySelector('.investment-atlas-controls').getBoundingClientRect();
        const grid = section.querySelector('.investment-atlas-results'), first = grid.firstElementChild.getBoundingClientRect();
        const header = document.querySelector('.topbar')?.getBoundingClientRect();
        return { sectionHeight: rect.height, controlsOffset: controls.top - rect.top, firstResultOffset: first.top - rect.top,
          pageWidth: document.documentElement.scrollWidth, pageHeight: document.documentElement.scrollHeight,
          chromeHeight: header?.height ?? 0, controlHeight: controls.height, firstResultVisible: first.top < innerHeight,
          overflow: document.documentElement.scrollWidth - innerWidth, renderedCards: grid.children.length,
          targets: [...section.querySelectorAll('.investment-atlas-controls input, .investment-atlas-controls select')].map(control => {
            const r = control.getBoundingClientRect(); return { width: r.width, height: r.height, font: parseFloat(getComputedStyle(control).fontSize), clipped: control.scrollWidth > control.clientWidth + 2 };
          }), cardHeights: [...grid.children].map(card => card.getBoundingClientRect().height) };
      });
      assertPageSize(geometry.renderedCards);
      assert.equal(geometry.renderedCards, Math.min(12, expectedIds.length));
      assert.equal(geometry.overflow, 0, `${locale}/${width}: document overflow`);
      assert.ok(geometry.controlsOffset < 350, `${locale}/${width}: featured reading displaced directory controls`);
      assert.ok(geometry.firstResultOffset < 550 && geometry.firstResultVisible, `${locale}/${width}: directory evidence/action separated`);
      assert.ok(geometry.sectionHeight < (width < 720 ? 6000 : 3000), `${locale}/${width}: inflated directory section`);
      for (const target of geometry.targets) assert.ok(target.height >= 44 && target.width >= 44 && target.font >= 14 && !target.clipped, `${locale}/${width}: unreadable or unusable directory control`);
      assert.equal(await page.locator('.investment-atlas-featured').getAttribute('open'), null, 'featured reading must be optional');
      await page.screenshot({ path: `${output}/${locale}-${width}.png` });
      results.push({ locale, viewport: { width, height }, ...geometry });
      console.log(locale, width, 'section', geometry.sectionHeight, 'controls offset', geometry.controlsOffset, 'records', geometry.renderedCards);
    }
  }
  await page.evaluate(() => localStorage.setItem('smart-city-thailand-locale', 'en'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/invest`);
  await page.locator('.investment-atlas-results > [data-atlas-city-id]').first().waitFor();
  const allReached = new Set();
  const unassessedIds = cities.filter(city => city.assessmentStatus === "unassessed").map(city => city.id);
  for (let index = 0; index < Math.ceil(expectedIds.length / 12); index++) {
    const ids = await recordIds();
    assertPageSize(ids.length);
    assert.equal(new Set(ids).size, ids.length, 'duplicate cities within a page');
    ids.forEach(id => { assert.ok(!allReached.has(id), `city repeated across pages: ${id}`); allReached.add(id); });
    const unassessedRows = await page.locator('.investment-atlas-results > [data-atlas-city-id]').evaluateAll(
      (rows, ids) => rows.filter(row => ids.includes(row.dataset.atlasCityId)).map(row => ({
        metadata: row.querySelector('.atlas-row-meta')?.textContent,
        story: Boolean(row.querySelector('.city-story')),
      })), unassessedIds);
    for (const row of unassessedRows) {
      assert.match(row.metadata, /Unassessed/);
      assert.doesNotMatch(row.metadata, /SCITI \d|Alpha|Beta|Gamma/);
      assert.equal(row.story, false, 'unassessed city acquired a scored investment pitch');
    }
    const next = page.getByRole('button', { name: labels.en.next, exact: true });
    if (index === Math.ceil(expectedIds.length / 12) - 1) assert.ok(await next.isDisabled());
    else { assert.ok(await next.isEnabled()); await next.click(); }
  }
  assert.deepEqual([...allReached].sort(), expectedIds, 'pagination lost a source city');
  const search = page.getByRole('searchbox', { name: labels.en.search, exact: true });
  const lastCity = cities.at(-1);
  await search.fill(lastCity.id);
  assert.deepEqual(await recordIds(), [lastCity.id], 'search failed to recover source last city from a later page');
  await page.screenshot({ path: `${output}/last-city-search.png` });
  const storyCity = cities.filter(city => city.assessmentStatus !== "unassessed").at(-1);
  await search.fill(storyCity.id);
  assert.deepEqual(await recordIds(), [storyCity.id]);
  await page.locator('.investment-atlas-results .city-story summary').click();
  assert.equal(await page.locator('.investment-atlas-results .city-story').getAttribute('open'), '');
  assert.ok(await page.locator('.investment-atlas-results .city-story-body').innerText(), 'full city story not readable');
  await page.screenshot({ path: `${output}/story-expanded.png` });
  await page.locator('.investment-atlas-results button[aria-label="Open city dossier →"]').click();
  await page.waitForURL(url => url.pathname.replace(/\/$/, '') === `/city/${storyCity.id}`);
  await page.locator('.dossier-tab-list').waitFor();
  await page.goto(`${origin}/invest`);
  await page.getByRole('button', { name: labels.en.next, exact: true }).click();
  await page.locator('.atlas-filters summary').click();
  await page.getByLabel('Region', { exact: true }).selectOption('south');
  const south = cities.filter(city => city.region === 'south').map(city => city.id);
  const filteredIds = await recordIds();
  assert.ok(filteredIds.every(id => south.includes(id)));
  assert.match(await page.locator('.investment-atlas-count').innerText(), /^1–/);
  await page.getByLabel('Region', { exact: true }).selectOption('all');
  await page.getByRole('button', { name: labels.en.next, exact: true }).click();
  await page.getByLabel('Sort cities', { exact: true }).selectOption('name');
  assert.match(await page.locator('.investment-atlas-count').innerText(), /^1–/);
  await page.getByRole('searchbox', { name: labels.en.search, exact: true }).fill('not-a-city-xyz');
  assert.equal((await recordIds()).length, 0);
  await page.screenshot({ path: `${output}/empty.png` });
  await page.getByRole('button', { name: 'Clear search and filters', exact: true }).click();
  assert.equal((await recordIds()).length, 12);
  await page.locator('.investment-atlas-featured > summary').click();
  assert.equal(await page.locator('.investment-atlas-featured [data-atlas-city-id]').count(), 4);
  assert.ok(await page.locator('.investment-atlas-featured').innerText());
  await page.locator('.investment-atlas-featured > summary').click();
  const oversizedCount = await page.locator('.investment-atlas-results').evaluate((grid, total) => {
    const originals = [...grid.children], missing = total - originals.length;
    for (let index = 0; index < missing; index++) grid.append(originals[index % originals.length].cloneNode(true));
    return grid.children.length;
  }, expectedIds.length);
  assert.throws(() => assertPageSize(oversizedCount), /unpaginated Atlas/, 'guard accepted restoration of the unpaginated directory');
  if (await page.locator('.atlas-filters').getAttribute('open') === null) await page.locator('.atlas-filters summary').click();
  await page.getByRole('combobox', { name: 'Region' }).selectOption('south');
  await page.getByRole('combobox', { name: 'Sort cities' }).selectOption('name');
  for (const city of ['phuket', 'nakhon-si-thammarat']) {
    await search.fill(city);
    await page.locator(`.investment-atlas-results [data-atlas-city-id="${city}"] .atlas-compare-toggle`).click();
  }
  await page.getByRole('link', { name: /Compare selected cities/ }).click();
  const headers = page.locator('.investor-water-table th');
  const next = page.locator('.investor-water-next').first();
  await next.waitFor();
  assert.deepEqual(await headers.allTextContents(), ['Phuket', 'Nakhon Si Thammarat']);
  assert.ok((await next.boundingBox()).y < 844, 'first diligence action pushed below the phone fold');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.reload();
  await next.waitFor();
  assert.deepEqual(await headers.allTextContents(), ['Phuket', 'Nakhon Si Thammarat']);
  await page.goBack();
  await search.waitFor();
  assert.equal(await search.inputValue(), 'nakhon-si-thammarat');
  assert.equal(await page.getByRole('combobox', { name: 'Region' }).inputValue(), 'south');
  assert.equal(await page.getByRole('combobox', { name: 'Sort cities' }).inputValue(), 'name');
  await page.locator('.investment-atlas-results [data-atlas-city-id="nakhon-si-thammarat"] .atlas-row-open').click();
  await page.waitForURL('**/city/nakhon-si-thammarat');
  await page.goBack();
  await search.waitFor();
  assert.equal(await search.inputValue(), 'nakhon-si-thammarat');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'invest-dossier-nakhon-si-thammarat');
  await page.getByRole('button', { name: 'Remove Phuket Smart City', exact: true }).click();
  assert.equal(new URL(page.url()).searchParams.getAll('city').length, 1);
  await page.waitForFunction(() => document.activeElement.matches('.invest-selected button'));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement.matches('#investment-directory input'));

  const shared = '/compare/?basket=1&city=nakhon-si-thammarat&city=phuket&topic=water-services&lang=th';
  const recipient = await browser.newPage();
  await recipient.goto(origin + shared);
  await recipient.locator('.investor-water-table th').first().waitFor();
  assert.deepEqual(await recipient.locator('.investor-water-table th').allTextContents(), ['นครศรีธรรมราช', 'ภูเก็ต']);
  assert.equal(await recipient.locator('html').getAttribute('lang'), 'th');
  await recipient.close();

  const checkRadar = async radar => {
    await radar.waitFor();
    const measure = () => radar.evaluate(svg => {
      const outer = svg.querySelector('.lens-radar-grid');
      const inner = svg.querySelector('.lens-radar-grid-inner');
      const points = polygon => Array.from(polygon.points, point => point.matrixTransform(polygon.getScreenCTM()));
      const full = points(outer), half = points(inner);
      const x = full.reduce((sum, p) => sum + p.x, 0) / full.length;
      const y = full.reduce((sum, p) => sum + p.y, 0) / full.length;
      return Math.max(...half.map((p, i) => Math.hypot(p.x - (x + full[i].x) / 2, p.y - (y + full[i].y) / 2)));
    });
    assert.ok(await measure() < 1, 'half-radius radar ring moved away from chart centre');
    await radar.evaluate(svg => {
      const inner = svg.querySelector('.lens-radar-grid-inner');
      inner.setAttribute('points', svg.querySelector('.lens-radar-grid').getAttribute('points'));
      const viewBox = svg.viewBox.baseVal;
      inner.style.transformOrigin = `${viewBox.width / 2}px ${viewBox.height / 2}px`;
      inner.style.transform = `scale(0.5) translate(${viewBox.width / 2}px, ${viewBox.height / 2}px)`;
    });
    assert.ok(await measure() >= 1, 'radar guard accepted a displaced ring');
  };
  await page.goto(origin + shared.replace('lang=th', 'lang=en') + '&view=full');
  await checkRadar(page.locator('.compare-radar').first());
  const add = page.getByRole('button', { name: /Add city/ });
  const addBox = await add.boundingBox();
  assert.ok(addBox.x >= 0 && addBox.x + addBox.width <= 390, 'Add city slips past the phone viewport');
  await add.press('Enter');
  await page.locator('.compare-search').press('Escape');
  await page.waitForFunction(() => document.activeElement.matches('.compare-chip-add'));
  await page.goto(origin + '/rankings');
  await page.locator('.lens-method-details summary').click();
  await checkRadar(page.locator('.lens-radar').first());

  // A locally intercepted hostname exercises the production fetch path.
  const faults = await browser.newPage();
  const probeOrigin = 'https://sciti-release-fixture.test';
  let broken = true;
  await faults.route(probeOrigin + '/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/cities' || url.pathname === '/api-static/cities.json') {
      return route.fulfill({ json: { success: true, data: broken ? cities.filter(city => city.id === 'phuket') : cities } });
    }
    const response = await route.fetch({ url: origin + url.pathname + url.search });
    return route.fulfill({ response });
  });
  await faults.goto(probeOrigin + shared.replace('lang=th', 'lang=en'));
  await faults.getByText(/Showing saved research baseline/).waitFor();
  assert.deepEqual(await faults.locator('.investor-water-table th').allTextContents(), ['Nakhon Si Thammarat', 'Phuket']);
  broken = false;
  await faults.evaluate(() => window.dispatchEvent(new Event('online')));
  await faults.getByText(/Showing saved research baseline/).waitFor({ state: 'hidden' });
  await faults.close();
  await writeFile(`${output}/geometry.json`, JSON.stringify(results, null, 2));
  console.log(`Atlas verified: ${expectedIds.length} unique source cities reachable; last-city search/story/dossier, filter/sort reset, empty recovery and optional featured reading passed. Unpaginated mutation rejected.`);
} finally { await browser?.close(); await server?.close(); }
