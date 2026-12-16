import { parse } from "csv-parse/sync";
import { getCityDetail, getCityFactsCsv, getPublicCityDetail } from "./cityCdp";
import { getCitedProvincialGpp, investmentMetricDisplay } from "./investmentMetrics";

describe("NESDC provincial GPP evidence", () => {
  it.each([
    ["phuket", 439652],
    ["phuket-tinicon", 439652],
    ["khon-kaen", 140255],
  ])("carries the same province, year and source through %s", (id, value) => {
    const city = getCityDetail(id)!;
    const row = parse(getCityFactsCsv(id), { columns: true }).find((row: Record<string, string>) =>
      row.fact_type === "metric" && row.metric_key_or_recommendation_key === "gppPerCapita");
    const quick = getPublicCityDetail(id)?.keyMetrics.find(metric => metric.key === "gppPerCapita");
    const display = investmentMetricDisplay(city, "gppPerCapita", "en");
    const citation = getCitedProvincialGpp(city)!;
    expect(city.metrics.gppPerCapita).toBe(value);
    expect(citation.source).toMatch(/^https:\/\/www\.nesdc\.go\.th\/wp-content\/.*\.pdf#page=45$/);
    expect(quick).toMatchObject({ sourceUrl: citation.source, unit: "THB/person", provenance: { en: "Provincial proxy" }, referenceLabel: citation.note });
    expect(display).toMatchObject({ source: citation.source, note: citation.note.en });
    expect(row).toMatchObject({
      city_id: id, value: `฿${value.toLocaleString("en")}`, unit: "THB/person",
      source_url: citation.source, period_label: citation.period, metric_scope: "provincial output per resident", observed_at: "",
    });
  });

  it("does not attach the GPP table to a different province, value, or registry-only entry", () => {
    const city = getCityDetail("phuket")!;
    expect(getCitedProvincialGpp({ ...city, province: "Nakhon Si Thammarat" })).toBeUndefined();
    expect(getCitedProvincialGpp({ ...city, metrics: { ...city.metrics, gppPerCapita: 439653 } })).toBeUndefined();
    expect(getCitedProvincialGpp({ ...city, status: "registered" })).toBeUndefined();
    expect(getCityDetail("nakhon-si-thammarat")!.keyMetrics.find(metric => metric.key === "gppPerCapita")?.referenceLabel?.en).toContain("period unverified");
  });
});
