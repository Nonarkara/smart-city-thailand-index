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

// NESDC 2024p, provincial output per resident at current market prices.
// Join on province AND value; a similarly named place or a revised seed
// does not inherit this citation. These are not municipal measurements.
const GPP_2024_PER_PERSON = new Map([["Phuket", 439652], ["Khon Kaen", 140255]]);
const GPP_2024_TABLE = encodeURI("https://www.nesdc.go.th/wp-content/uploads/2026/06/ผลิตภัณฑ์ภาคและจังหวัดแบบปริมาณลูกโซ่-ฉบับ-พ.ศ.-2567-1.pdf#page=45");
const GPP_2024_REFERENCE = {
  source: GPP_2024_TABLE,
  period: "2024 preliminary; current market prices; provincial GPP per person",
  unit: "THB/person",
  note: { en: "2024 preliminary · current prices", th: "2567 เบื้องต้น · ราคาประจำปี", zh: "2024 年初步数 · 按现价" },
} as const;

export function getCitedProvincialGpp(city: Pick<SmartCity, "province" | "metrics" | "status">) {
  const value = GPP_2024_PER_PERSON.get(city.province);
  return city.status !== "registered" && value !== undefined && value === city.metrics.gppPerCapita
    ? GPP_2024_REFERENCE
    : undefined;
}

export function investmentMetricDisplay(city: SmartCity, key: InvestmentMetricKey, locale: Locale) {
  const metric = investmentMetrics[key];
  const citation = key === "gppPerCapita" ? getCitedProvincialGpp(city) : undefined;
  const amount = city.metrics[key];
  const suffix = key === "landPriceBaht" ? "/m²" : key === "fdiInflow" ? "M" : "";
  const note = amount == null ? undefined : key === "landPriceBaht"
    ? `${metric.note[locale]} · ${getLandPriceNote(city.province, locale)}`
    : (citation ?? metric).note[locale];
  return { label: metric.label[locale], value: amount == null ? "—" : `฿${amount.toLocaleString(locale)}${suffix}`, note, source: (citation ?? metric).source };
}
