import { cityApiFailureIsRetryable } from "./cityApi";

describe("city API retry policy", () => {
  it("retries only network failures, 429s, and 5xx responses", () => {
    expect(cityApiFailureIsRetryable(null)).toBe(true);
    expect(cityApiFailureIsRetryable(429)).toBe(true);
    expect(cityApiFailureIsRetryable(503)).toBe(true);
    expect(cityApiFailureIsRetryable(404)).toBe(false);
    expect(cityApiFailureIsRetryable(400)).toBe(false);
    expect(cityApiFailureIsRetryable(200)).toBe(false);
  });
});
import { isCityIndexPayload, isCityDetailPayload } from "./cityApi";
import { getCitiesApiPayload, getCityDetail } from "./cityCdp";
import { onRequest } from "../functions/api/cities";

describe("city transport data boundaries", () => {
  it("accepts bundled contracts and rejects malformed indexes", () => {
    const cities = getCitiesApiPayload();
    expect(isCityIndexPayload(cities)).toBe(true);
    for (const malformed of [undefined, {}, [], [null], cities.slice(1), [...cities, cities[0]], [{ ...cities[0], id: "replacement" }, ...cities.slice(1)]]) {
      expect(isCityIndexPayload(malformed)).toBe(false);
    }
    for (const invalid of [
      { metrics: undefined }, { compositeScore: 127 }, { tier: "gamma" },
      { assessmentStatus: "unassessed" }, { scores: { ...cities[0].scores, economy: "90" } },
    ]) expect(isCityIndexPayload([{ ...cities[0], ...invalid }, ...cities.slice(1)])).toBe(false);
  });

  it("rejects a valid dossier for the wrong city and incomplete dossiers", () => {
    const city = getCityDetail("phuket")!;
    expect(isCityDetailPayload(city, "phuket")).toBe(true);
    expect(isCityDetailPayload(city, "bangkok")).toBe(false);
    expect(isCityDetailPayload({ ...city, metricBlocks: null }, "phuket")).toBe(false);
    expect(isCityDetailPayload({ ...city, keyMetrics: undefined }, "phuket")).toBe(false);
    expect(isCityDetailPayload({ ...city, keyMetrics: [{ key: "gppPerCapita", label: null }] }, "phuket")).toBe(false);
    expect(isCityDetailPayload({ ...city, financeProfile: { ...city.financeProfile, cityId: "bangkok" } }, "phuket")).toBe(false);
  });

  it("returns uncached 502 for malformed asset envelopes instead of an empty successful list", async () => {
    for (const payload of [{ success: true }, { success: false, data: [] }, { success: true, data: [null] }, { success: true, data: [] }]) {
      const response = await onRequest({ request: new Request("https://example.org/api/cities"), env: { ASSETS: { fetch: async () => Response.json(payload) } } });
      expect(response.status).toBe(502);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toMatchObject({ success: false });
    }
  });

  it("preserves legitimate empty filtered results", async () => {
    const response = await onRequest({ request: new Request("https://example.org/api/cities?status=registered&tier=alpha"), env: { ASSETS: { fetch: async request => {
      const cities = getCitiesApiPayload();
      return Response.json(String((request as Request).url).endsWith("/city-ids.json")
        ? cities.map(city => city.id) : { success: true, data: cities });
    } } } });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, data: [] });
  });
});

describe("public wire shape for unassessed cities", () => {
  it("validates, then restores the bundle's own record exactly (round trip)", async () => {
    const { getCitySummaries, getCityDetail, getPublicCityDetail } = await import("./cityCdp");
    const { isCityDetailPayload, isCitySummaryPayload, restoreUnassessed } = await import("./cityApi");
    const id = getCitySummaries().find(city => city.assessmentStatus === "unassessed")!.id;
    const wire = JSON.parse(JSON.stringify(getPublicCityDetail(id)));
    expect(wire.compositeScore).toBeNull();
    expect(isCityDetailPayload(wire, id)).toBe(true);
    expect(restoreUnassessed(wire)).toEqual(JSON.parse(JSON.stringify(getCityDetail(id))));
    // A half-nulled city is a malformed payload, not an unassessed one.
    expect(isCitySummaryPayload({ ...wire, tier: "gamma" })).toBe(false);
    // An assessed city with nulls is malformed too.
    const assessed = JSON.parse(JSON.stringify(getCitySummaries().find(city => city.assessmentStatus !== "unassessed")));
    expect(isCitySummaryPayload({ ...assessed, compositeScore: null })).toBe(false);
  });
});
