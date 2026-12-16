// Read-only production contract audit. Run after build/deploy; never cache-bust URLs.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { parse } from 'csv-parse/sync';
import { checkCityIndex, checkCityDetail, checkCityCsv, checkSnapshot } from './lib/release-contract.mjs';
const origin = new URL(process.env.AUDIT_ORIGIN || 'https://sciti.nonarkara.org').origin;
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const expected = JSON.parse(await read('dist/api-static/cities.json')).data;
const manifest = JSON.parse(await read('src/researchSnapshot.json'));
async function request(path, status = 200, type = 'application/json', method = 'GET') {
  const response = await fetch(`${origin}${path}`, { method, signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, status, `${method} ${path}: unexpected status`);
  assert.ok(response.headers.get('content-type')?.includes(type), `${path}: unexpected content type`);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff', `${path}: missing nosniff`);
  return response;
}
checkCityIndex(await (await request('/api/cities')).json(), expected);
for (const city of expected) {
  const none = city.scores === null && city.compositeScore === null && city.tier === null && city.financeSignal === null;
  assert.equal(none, city.assessmentStatus === 'unassessed', `${city.id}: an unassessed city must carry no score, composite, tier or finance signal, and an assessed one must carry them`);
}
const queue = [...expected];
let checked = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const city = queue.shift();
    const detail = JSON.parse(await read(`dist/api-static/cities/${city.id}.json`)).data;
    checkCityDetail(await (await request(`/api/cities/${city.id}`)).json(), detail);
    checkCityCsv(await (await request(`/api/cities/${city.id}/export.csv`, 200, 'text/csv')).text(), await read(`dist/api-static/exports/cities/${city.id}.csv`), city.id);
    checked++;
  }
}));
for (const name of ['cities-summary.csv', 'city-facts.csv']) {
  const response = await request(`/api/exports/${name}`, 200, 'text/csv');
  const csv = await response.text();
  assert.equal(csv, await read(`dist/api-static/exports/${name}`), `published export differs: ${name}`);
  const rows = parse(csv, { columns: true });
  if (name === 'cities-summary.csv') {
    assert.equal(rows.length, expected.length, 'summary CSV city coverage differs');
    const registered = rows.filter(row => row.status === 'registered');
    assert.equal(registered.length, expected.filter(city => city.status === 'registered').length);
    for (const row of registered) {
      assert.equal(row.assessment_status, 'unassessed', row.id);
      assert.equal(row.composite_score, '', row.id);
      assert.equal(row.readiness_score, '', row.id);
    }
  } else {
    const registeredIds = new Set(expected.filter(city => city.status === 'registered').map(city => city.id));
    assert.ok(rows.every(row => !registeredIds.has(row.city_id) || (
      row.fact_type !== 'recommendation' && row.metric_key_or_recommendation_key !== 'compositeScore'
    )), 'registry-only estimates leaked into the fact export');
  }
}

// Two published files sit outside the API's honesty layer: the crawler dataset
// and the 118-city download offered on /, /methodology and /audit. Both are
// static, and both used to publish the registry's default baseline (39.5 / gamma)
// as if 69 registered promotion zones had been measured — which ranked
// wangchan-valley, a real assessed city at 28.5, last of 118. context.md and
// docs/audits/2026-10-28-city-introductions.md both rule that registered
// profiles omit the numeric assessment.
const BASELINE = '39.5';
function checkUnscored(rows, label, shape) {
  const unassessed = rows.filter(row => row[shape.status] === 'unassessed');
  assert.equal(unassessed.length, 69, `${label}: expected 69 unassessed zones`);
  for (const row of unassessed) {
    for (const key of shape.blank) {
      const value = row[key];
      assert.ok(value === null || value === undefined || value === '',
        `${label}: ${row.id}.${key} carries a value for a zone that was never assessed`);
    }
  }
}
const crawlerShape = { status: 'assessmentStatus', blank: ['rank', 'tier', 'compositeScore', 'scores'] };
const downloadShape = { status: 'assessment_status', blank: ['rank', 'tier', 'composite_score'] };
const index = JSON.parse(await read('dist/data/cities.json'));
assert.equal(index.cities.length, 118, 'crawler dataset: city count');
assert.equal(index.meta.assessedCount, 49, 'crawler dataset: assessed count');
assert.equal(index.meta.unassessedCount, 69, 'crawler dataset: unassessed count');
checkUnscored(index.cities, 'dist/data/cities.json', crawlerShape);
assert.ok(!JSON.stringify(index).includes(BASELINE), 'dist/data/cities.json still publishes the registry baseline');
checkUnscored((await (await request('/data/cities.json')).json()).cities, '/data/cities.json', crawlerShape);
const download = await (await request('/downloads/SCITI-2026-cities-dataset.csv', 200, 'text/csv')).text();
const downloadRows = parse(download, { columns: true, bom: true, skip_empty_lines: true });
assert.equal(downloadRows.length, 118, 'download: row count');
checkUnscored(downloadRows, '/downloads/SCITI-2026-cities-dataset.csv', downloadShape);
assert.ok(!download.includes(BASELINE), 'the 118-city download still publishes the registry baseline');

for (const status of ['certified', 'promotion', 'registered']) {
  const payload = await (await request(`/api/cities?status=${status}&sort=economy`)).json();
  checkCityIndex(payload, expected.filter(city => city.status === status));
  const economy = city => city.scores?.economy ?? null;
  assert.ok(payload.data.every((city, i, list) => i === 0 || economy(city) === null || (economy(list[i - 1]) !== null && economy(list[i - 1]) >= economy(city))), 'economy sort direction differs (unassessed cities sort last)');
}
const bytes = Buffer.from(await (await request(manifest.path)).arrayBuffer());
checkSnapshot(bytes, manifest);
for (const path of ['/api/not-a-real-route', '/api/cities/not-a-real-city', '/api/cities/not-a-real-city/export.csv', '/research/sciti-baseline-0000000000000000.json']) {
  const response = await request(path, 404);
  assert.equal((await response.json()).success, false, `${path}: error envelope missing`);
  assert.ok(response.headers.get('cache-control')?.includes('no-store'), `${path}: missing error cache policy`);
}
for (const path of ['/api/cities', '/api/cities/phuket', '/api/cities/phuket/export.csv', manifest.path]) {
  const response = await request(path, 200, path.endsWith('.csv') ? 'text/csv' : 'application/json', 'HEAD');
  assert.equal((await response.arrayBuffer()).byteLength, 0, `${path}: HEAD has a body`);
}
const report = { origin, checkedAt: new Date().toISOString(), cities: checked, dossiers: checked, cityCsvs: checked, snapshot: manifest.sha256, checks: ['identity and full payload equality with build', 'CSV quoting/identity/full rows, including both aggregate exports and registry assessment scope', 'status filters and descending economy order', 'snapshot full SHA-256 and bytes', 'missing routes JSON404/no-store', 'HEAD bodies and MIME/nosniff'] };
await mkdir('.tmp', { recursive: true });
await writeFile('.tmp/release-contract.json', JSON.stringify(report, null, 2));
console.log(`Release verified: ${checked} dossiers + ${checked} city CSVs, filters, snapshot checksum, missing routes and HEAD on ${origin}`);
