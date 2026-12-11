import { getLandPriceNote } from "./provincialLandPriceData";
import type { Locale, SmartCity } from "./types";

export const investmentMetrics = {
  gppPerCapita: {
    label: { en: "Provincial GPP per capita", th: "GPP ต่อหัวระดับจังหวัด", zh: "府级人均 GPP" },
    note: { en: "NESDC reference · period unverified", th: "อ้างอิง สศช. · ยังไม่ยืนยันช่วงเวลา", zh: "NESDC 参考 · 时期未核实" },
    source: "https://www.nesdc.go.th/",
    period: "Curated seed; original observation period not independently verified",
    unit: "THB/person",
  },
  landPriceBaht: {
    label: { en: "Peak land appraisal", th: "ราคาประเมินที่ดินสูงสุด", zh: "土地最高评估价" },
    note: { en: "Treasury appraisal cycle 2023–26", th: "รอบประเมินกรมธนารักษ์ 2566–69", zh: "财政厅评估周期 2023–26" },
    source: "https://assessprice.treasury.go.th/",
    period: "Treasury appraisal cycle 2023–2026; curated locality reference",
    unit: "THB/m²",
  },
  fdiInflow: {
    label: { en: "Investment context", th: "ข้อมูลประกอบการลงทุน", zh: "投资背景" },
    note: { en: "Measure and period unverified", th: "ยังไม่ยืนยันนิยามและช่วงเวลา", zh: "口径及其时期未核实" },
    source: "https://www.boi.go.th/",
    period: "Curated seed; original measure and observation period unverified",
    unit: "million THB",
  },
} as const;

export type InvestmentMetricKey = keyof typeof investmentMetrics;
export const investmentMetricKeys = Object.keys(investmentMetrics) as InvestmentMetricKey[];

export function isInvestmentMetric(key: string): key is InvestmentMetricKey {
  return Object.hasOwnProperty.call(investmentMetrics, key);
}

export function investmentMetricDisplay(city: SmartCity, key: InvestmentMetricKey, locale: Locale) {
  const metric = investmentMetrics[key];
  const amount = city.metrics[key];
  const suffix = key === "landPriceBaht" ? "/m²" : key === "fdiInflow" ? "M" : "";
  const note = amount == null ? undefined : key === "landPriceBaht"
    ? `${metric.note[locale]} · ${getLandPriceNote(city.province, locale)}`
    : metric.note[locale];
  return { label: metric.label[locale], value: amount == null ? "—" : `฿${amount.toLocaleString(locale)}${suffix}`, note, source: metric.source };
}
