import { getLaborForceScope } from "./adminBaselines.ts";
import { getCitedProvincialGpp, investmentMetrics, isInvestmentMetric } from "./investmentMetrics.ts";
import { getLandPriceNote } from "./provincialLandPriceData.ts";
import { filterCitySummaries } from "./cityListQuery.ts";
import { getAirQualityUrl, getBOIInvestmentUrl, getCityDataUrl, getOpenDataSearchUrl } from "./cdpData.ts";
import { cityContexts, type CityContext } from "./cityContext.ts";
import { allCities } from "./cityData.ts";
import { CITY_NAME_ZH } from "./cityNamesZh.ts";
import { dataSources, getEvidenceForCity, type DataSource, type EvidenceItem } from "./evidenceData.ts";
import { SCITI_DATA_CUTOFF_ISO, applyEvidenceConfidenceCap, classifyDataConfidence, computeDataConfidenceScore } from "./methodologySpec.ts";
import { SCORING_PILLARS } from "./scoring.ts";
import { polishThaiText } from "./thaiText.ts";
import { DIMENSION_LABELS, PILLAR_LABELS } from "./types.ts";
import type {
  CityReality,
  CityStatus,
  CityTier,
  DataConfidence,
  CityScores,
  ScoringPillar,
  SmartCity,
} from "./types.ts";

export interface LocalizedText {
  en: string;
  th: string;
  zh: string;
}

export type DeliveryStatus = "ready" | "building" | "gap";

export type ContextNoteKind =
  | "opportunity"
  | "constraint"
  | "implementation_warning"
  | "exportable_lesson";

export type FinancePriority = "lead" | "secondary" | "watch";

export type FinanceCategory =
  | "debt"
  | "equity"
  | "grant"
  | "hybrid"
  | "innovative";

export interface CityKeyMetric {
  key: string;
  label: LocalizedText;
  value: string;
  unit?: string;
  confidence: DataConfidence;
  sourceId: string;
  sourceUrl?: string;
  sourceName?: string;
  /** Scope and observation-period limits accompany quick values, not just the full dossier. */
  provenance?: LocalizedText;
  referenceLabel?: LocalizedText;
}

export interface CityMetricObservation {
  cityId: string;
  metricKey: string;
  label: LocalizedText;
  metricValueNum: number | null;
  metricValueText: string | null;
  unit: string | null;
  periodLabel: string;
  referenceLabel?: LocalizedText;
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  observedAt: string;
  confidence: number;
  methodNote: string;
  verifiedAt: string;
  version: string;
  provenance: BaselineProvenance;
}

export interface CityMetricBlock {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  observations: CityMetricObservation[];
}

export interface CityContextNote {
  id: string;
  kind: ContextNoteKind;
  title: LocalizedText;
  body: LocalizedText;
}

export interface CityDeliveryProfile {
  cityId: string;
  visionStatus: DeliveryStatus;
  infrastructureStatus: DeliveryStatus;
  dataPlatformStatus: DeliveryStatus;
  businessModelStatus: DeliveryStatus;
  partnershipStatus: DeliveryStatus;
  recommendedLeadStep: "vision" | "infrastructure" | "data_platform" | "business_model" | "partnerships";
  deliveryNote: LocalizedText;
  publicRole: LocalizedText;
  privateRole: LocalizedText;
  riskAllocation: LocalizedText;
  contractLens: LocalizedText;
  version: string;
}

export interface FinanceInstrumentSeed {
  id: string;
  name: string;
  nameTh: string;
  category: FinanceCategory;
  segmentFit: CityTier[];
  desc: LocalizedText;
  whyItFits: LocalizedText;
}

export interface CityFinanceProfile {
  cityId: string;
  revenueBase: "strong" | "moderate" | "thin";
  institutionalCapacity: "strong" | "moderate" | "thin";
  projectPipeline: "strong" | "moderate" | "thin";
  privateInterest: "strong" | "moderate" | "thin";
  riskProfile: "low" | "medium" | "high" | "acute";
  deliveryReadiness: "advanced" | "building" | "foundational";
  readinessScore: number;
  segment: CityTier;
  assessedAt: string;
  version: string;
}

export interface CityFinanceRecommendationSupport {
  id: string;
  supportType: "metric" | "evidence";
  metricKey?: string;
  metricLabel?: string;
  sourceId: string;
  sourceUrl: string;
  observedAt: string;
  confidence: number;
  summary: string;
}

export interface CityFinanceRecommendation {
  id: string;
  cityId: string;
  instrumentId: string;
  instrumentName: string;
  priority: FinancePriority;
  priorityScore: number;
  stage: CityReality;
  segment: CityTier;
  reasonSummary: LocalizedText;
  nextStep: LocalizedText;
  whyNow: LocalizedText;
  publicFundingRole: LocalizedText;
  privateCapitalRole: LocalizedText;
  supports: CityFinanceRecommendationSupport[];
  version: string;
}

export interface CityFinanceSignal {
  leadInstrumentId: string;
  leadInstrumentName: string;
  line: LocalizedText;
  readinessScore: number;
}

export interface CityDataRail {
  id: string;
  label: LocalizedText;
  description: LocalizedText;
  sourceUrl: string;
}

export interface CityExportMetadata {
  latestObservedAt: string;
  lastVerifiedAt: string;
  provenanceCount: number;
  summaryCsvUrl: string;
  factsCsvUrl: string;
  cityCsvUrl: string;
}

export interface BaselineProvenance {
  inputBasis: "curated_seed_baseline";
  locallyVerified: false;
  confidenceBasis: "input_coverage_not_local_verification";
  dateBasis: "editorial_defaults_not_observation_or_verification";
  geographicScope: "mixed_city_and_province_context";
  limitation: string;
}

const BASELINE_PROVENANCE: BaselineProvenance = {
  inputBasis: "curated_seed_baseline",
  locallyVerified: false,
  confidenceBasis: "input_coverage_not_local_verification",
  dateBasis: "editorial_defaults_not_observation_or_verification",
  geographicScope: "mixed_city_and_province_context",
  limitation: "Scores and highlights are curated inputs. Agency links identify source families, not row-level verification. Provincial context does not establish city or site conditions. Legacy observedAt and verifiedAt fields are baseline defaults, not evidence of checking.",
};

export interface CitySummaryDTO extends SmartCity {
  /** "unassessed": the public API (PublicCity) carries no score, composite, tier or finance signal for it. */
  assessmentStatus: "curated_estimate" | "unassessed";
  provenance: BaselineProvenance;
  rawMetricUnits: { population: "thousand people"; laborForce: "thousand people"; fdiInflow: "million THB" };
  keyMetrics: CityKeyMetric[];
  shortTailoredNote: LocalizedText;
  financeSignal: CityFinanceSignal;
  exportReady: boolean;
  freshness: {
    latestObservedAt: string;
    lastVerifiedAt: string;
  };
  provenanceCount: number;
}

export interface CityDetailDTO extends CitySummaryDTO {
  metricBlocks: CityMetricBlock[];
  contextNotes: CityContextNote[];
  deliveryProfile: CityDeliveryProfile;
  financeProfile: CityFinanceProfile;
  financeRecommendations: CityFinanceRecommendation[];
  financeInstrumentCatalog: FinanceInstrumentSeed[];
  evidenceItems: EvidenceItem[];
  dataRails: CityDataRail[];
  exportMetadata: CityExportMetadata;
}

export interface CityResearchExportRow {
  city_id: string;
  city_name_en: string;
  city_name_th: string;
  province: string;
  fact_type: "metric" | "recommendation" | "context" | "summary";
  metric_key_or_recommendation_key: string;
  value: string;
  unit: string;
  source_id: string;
  source_url: string;
  observed_at: string;
  confidence: string;
  version: string;
  metric_label?: string;
  period_label?: string;
  metric_scope?: string;
}

const VERSION = "2026.04-cdp-v1";
const DEFAULT_OBSERVED_AT = "2026-04-01T00:00:00.000Z";
const DEFAULT_VERIFIED_AT = SCITI_DATA_CUTOFF_ISO;

export const INSTRUMENT_NAME_ZH: Record<string, string> = {
  "ppp-concession": "PPP／特许经营",
  "municipal-revenue-bond": "市政收益债券",
  "land-value-capture": "土地增值回收",
  "green-climate-bond": "绿色／气候债券",
  "blended-finance": "混合融资",
  "performance-contract": "绩效合同",
  "dfi-cofinance": "开发性金融机构联合融资",
  "technical-assistance-grant": "技术援助赠款",
  "government-budget": "政府预算／拨款",
  "pooled-procurement": "联合采购",
  "asset-recycling": "资产循环利用",
};

const FINANCE_INSTRUMENTS: FinanceInstrumentSeed[] = [
  {
    id: "ppp-concession",
    name: "PPP / Concession",
    nameTh: "PPP / สัมปทาน",
    category: "equity",
    segmentFit: ["alpha", "beta"],
    desc: {
      en: "Best for infrastructure the city cannot fake: transport, utilities, district energy, and high-volume civic operations.",
      th: "เหมาะกับโครงสร้างพื้นฐานที่หลอกไม่ได้: ขนส่ง สาธารณูปโภค พลังงานระดับย่าน และบริการเมืองปริมาณสูง",
      zh: "适合不能靠PPT伪造的基础设施：交通、公用事业、区域能源和高频市政运营。",
    },
    whyItFits: {
      en: "Works when there is enough demand, enough operating discipline, and a city government that can hold a contract line.",
      th: "ใช้ได้เมื่อมีดีมานด์พอ มีวินัยการเดินระบบพอ และภาครัฐคุมสัญญาได้",
      zh: "当需求、运营纪律和政府的合同管理能力都足够时才真正成立。",
    },
  },
  {
    id: "municipal-revenue-bond",
    name: "Municipal Revenue Bond",
    nameTh: "พันธบัตรรายได้ท้องถิ่น",
    category: "debt",
    segmentFit: ["alpha"],
    desc: {
      en: "Good for cities with visible cashflow from tourism, utilities, or recurring urban service fees.",
      th: "เหมาะกับเมืองที่มีกระแสเงินสดเห็นชัดจากการท่องเที่ยว สาธารณูปโภค หรือค่าบริการเมืองที่เก็บได้จริง",
      zh: "适合拥有旅游、公用事业或稳定城市服务费现金流的城市。",
    },
    whyItFits: {
      en: "It converts strong operating revenue into upfront capex instead of waiting for Bangkok to drip-feed money.",
      th: "มันเปลี่ยนรายได้เดินระบบที่แข็งแรงให้เป็นเงินลงทุนก้อนหน้า แทนการรอเงินจากส่วนกลาง",
      zh: "它能把稳定运营收入提前转成资本开支，而不是等中央慢慢放款。",
    },
  },
  {
    id: "land-value-capture",
    name: "Land Value Capture",
    nameTh: "จับมูลค่าที่ดิน",
    category: "innovative",
    segmentFit: ["alpha", "beta"],
    desc: {
      en: "Fits corridor cities where public investment visibly pushes up land value around stations, campuses, or waterfronts.",
      th: "เหมาะกับเมืองแนวระเบียงที่การลงทุนสาธารณะดันมูลค่าที่ดินรอบสถานี แคมปัส หรือริมน้ำขึ้นชัดเจน",
      zh: "适合公共投资能明显推高车站、校园或滨水片区土地价值的走廊型城市。",
    },
    whyItFits: {
      en: "If the city creates the uplift, it should capture part of that uplift instead of gifting it away.",
      th: "ถ้าเมืองเป็นคนสร้างมูลค่าเพิ่ม เมืองก็ควรเก็บบางส่วนกลับมา ไม่ใช่ปล่อยให้ไหลออกหมด",
      zh: "如果增值由城市创造，城市就该拿回其中一部分。",
    },
  },
  {
    id: "green-climate-bond",
    name: "Green / Climate Bond",
    nameTh: "พันธบัตรสีเขียว / ภูมิอากาศ",
    category: "debt",
    segmentFit: ["alpha", "beta"],
    desc: {
      en: "Best when the city has a real environmental problem and a real capex pipeline to solve it.",
      th: "เหมาะเมื่อเมืองมีปัญหาสิ่งแวดล้อมจริงและมีโครงการลงทุนจริงเพื่อแก้ปัญหานั้น",
      zh: "当城市存在真实环境问题且有真实资本项目去解决时最有意义。",
    },
    whyItFits: {
      en: "The bond story only works if the pollutant, flood risk, or resilience gap is measurable and auditable.",
      th: "เรื่องเล่าของพันธบัตรจะใช้ได้ก็ต่อเมื่อมลพิษ ความเสี่ยงน้ำท่วม หรือช่องว่างด้านความยืดหยุ่น วัดและตรวจสอบได้",
      zh: "只有污染、洪水风险或韧性缺口可测且可审计时，这种工具才不是空话。",
    },
  },
  {
    id: "blended-finance",
    name: "Blended Finance",
    nameTh: "การเงินผสมผสาน",
    category: "hybrid",
    segmentFit: ["beta", "gamma"],
    desc: {
      en: "Useful where a city has decent potential but still needs concessional capital to drag private money into the deal.",
      th: "ใช้ได้เมื่อเมืองมีศักยภาพพอสมควร แต่ยังต้องใช้เงินผ่อนปรนช่วยดึงทุนเอกชนเข้าดีล",
      zh: "适合有潜力但仍需优惠资本为商业资金垫底的城市。",
    },
    whyItFits: {
      en: "This is the bridge between 'not bankable yet' and 'commercially believable'.",
      th: "นี่คือสะพานระหว่าง 'ยังไม่น่าเชื่อทางการเงิน' กับ 'เริ่มเชื่อทางการค้าได้'",
      zh: "它是“尚不可融资”和“开始具备商业可信度”之间的桥。",
    },
  },
  {
    id: "performance-contract",
    name: "Performance Contract",
    nameTh: "สัญญาอิงผลลัพธ์",
    category: "hybrid",
    segmentFit: ["alpha", "beta", "gamma"],
    desc: {
      en: "Good for lighting, water, waste, and energy retrofits where savings or service outcomes can be measured.",
      th: "เหมาะกับไฟส่องสว่าง น้ำ ขยะ และการปรับปรุงพลังงานที่วัดผลประหยัดหรือผลบริการได้",
      zh: "适用于照明、供水、废弃物和节能改造等可量化节省或服务结果的场景。",
    },
    whyItFits: {
      en: "Cities that cannot stomach big capex can still pay for verified outcomes.",
      th: "เมืองที่ยังรับเงินลงทุนก้อนใหญ่ไม่ไหว ยังสามารถจ่ายตามผลลัพธ์ที่พิสูจน์ได้",
      zh: "即便扛不起大额前期投资，城市仍可为已验证结果付费。",
    },
  },
  {
    id: "dfi-cofinance",
    name: "DFI Co-finance",
    nameTh: "เงินร่วมลงทุนจาก DFI",
    category: "grant",
    segmentFit: ["beta", "gamma"],
    desc: {
      en: "Works when cities need credibility, technical diligence, and patient capital before commercial debt is realistic.",
      th: "เหมาะเมื่อเมืองต้องการความน่าเชื่อถือ การตรวจสอบเชิงเทคนิค และทุนอดทน ก่อนที่หนี้พาณิชย์จะสมเหตุผล",
      zh: "当城市在走向商业债务前仍需要可信度、技术尽调和耐心资本时最好用。",
    },
    whyItFits: {
      en: "ADB, JICA, and similar players often matter more as signal amplifiers than as raw money.",
      th: "ADB, JICA และพวกเดียวกัน บางทีสำคัญในฐานะตัวขยายความน่าเชื่อถือ มากกว่าแค่ตัวเงิน",
      zh: "ADB、JICA 等机构很多时候作为信誉放大器比单纯给钱更关键。",
    },
  },
  {
    id: "technical-assistance-grant",
    name: "Technical Assistance Grant",
    nameTh: "ทุนช่วยเหลือทางเทคนิค",
    category: "grant",
    segmentFit: ["beta", "gamma"],
    desc: {
      en: "Right for cities that still need pipeline design, data governance, feasibility work, and procurement readiness.",
      th: "เหมาะกับเมืองที่ยังต้องปั้นลำดับโครงการ ออกแบบธรรมาภิบาลข้อมูล ศึกษาความเป็นไปได้ และเตรียมการจัดซื้อ",
      zh: "适合仍需打磨项目管线、数据治理、可行性研究和采购准备的城市。",
    },
    whyItFits: {
      en: "If the city cannot define the project cleanly, throwing bigger money at it is just a more expensive mess.",
      th: "ถ้าเมืองยังนิยามโครงการไม่ชัด เอาเงินก้อนใหญ่ไปใส่ก็แค่ทำให้ความเละเทะแพงขึ้น",
      zh: "如果项目定义都还没站稳，往里砸更大的钱只是更贵的混乱。",
    },
  },
  {
    id: "government-budget",
    name: "Government Budget / Grant",
    nameTh: "งบประมาณ / เงินอุดหนุนภาครัฐ",
    category: "grant",
    segmentFit: ["alpha", "beta", "gamma"],
    desc: {
      en: "Still the right tool for public goods, data plumbing, resilience basics, and services with weak direct revenue.",
      th: "ยังเป็นเครื่องมือที่ถูกต้องสำหรับของสาธารณะ โครงข้อมูลพื้นฐาน พื้นฐานความยืดหยุ่น และบริการที่หารายได้ตรงยาก",
      zh: "对于公共品、数据底座、韧性基础和难以直接收费的服务，它依然是正确工具。",
    },
    whyItFits: {
      en: "Some things should not be tortured into fake bankability just to sound sophisticated.",
      th: "บางอย่างไม่ควรถูกบิดให้ดูน่าเชื่อทางการเงินแบบปลอมๆ แค่เพื่อให้ฟังหรู",
      zh: "有些项目不该为了显得高级而被硬拗成“可融资”。",
    },
  },
  {
    id: "pooled-procurement",
    name: "Pooled Procurement",
    nameTh: "จัดซื้อรวม",
    category: "innovative",
    segmentFit: ["gamma"],
    desc: {
      en: "Small cities can buy smarter by bundling commodity technology, maintenance, and support instead of pretending each city is a unicorn.",
      th: "เมืองเล็กซื้อให้ฉลาดขึ้นได้ด้วยการรวมความต้องการเทคโนโลยีพื้นฐาน บำรุงรักษา และซัพพอร์ต แทนการแกล้งทำว่าแต่ละเมืองเป็นยูนิคอร์น",
      zh: "小城市应把基础技术、维护和支持打包采购，而不是假装每座城都是独角兽。",
    },
    whyItFits: {
      en: "For gamma cities, scale usually comes from the buying coalition, not from the city itself.",
      th: "สำหรับเมืองระดับ Gamma ขนาดมักไม่ได้มาจากตัวเมือง แต่มาจากการรวมกันซื้อ",
      zh: "对 gamma 城市来说，规模通常来自联合采购，而不是单城本身。",
    },
  },
  {
    id: "asset-recycling",
    name: "Asset Recycling",
    nameTh: "รีไซเคิลสินทรัพย์รัฐ",
    category: "equity",
    segmentFit: ["alpha"],
    desc: {
      en: "Strong fit where a city owns valuable land or legacy assets and needs to free capital for new infrastructure.",
      th: "เหมาะมากเมื่อเมืองถือครองที่ดินหรือสินทรัพย์เดิมที่มีมูลค่า และต้องการปลดทุนไปลงโครงสร้างพื้นฐานใหม่",
      zh: "适合掌握高价值土地或存量资产、需要释放资本投向新基础设施的城市。",
    },
    whyItFits: {
      en: "Better than begging for new money while underused public assets sit there doing nothing.",
      th: "ดีกว่านั่งขอเงินใหม่ ทั้งที่สินทรัพย์รัฐที่ใช้ไม่คุ้มยังนอนนิ่งอยู่",
      zh: "总比一边哭穷一边把闲置公共资产晾着强。",
    },
  },
];

const TIER_PROCESS_COPY: Record<CityTier, LocalizedText> = {
  alpha: {
    en: "Alpha cities should invest forward: infrastructure-scale finance, corridor monetization, and contract discipline. This is not the tier for passive grant dependency.",
    th: "เมือง Alpha ต้องลงทุนเชิงรุก: การเงินระดับโครงสร้างพื้นฐาน การดึงมูลค่าจากระเบียงพัฒนา และวินัยสัญญา นี่ไม่ใช่ระดับที่ควรรอเงินอุดหนุนแบบรับชะตา",
    zh: "Alpha 城市应主动投资：做基础设施级融资、走廊变现和严密合同管理，而不是被动等补助。",
  },
  beta: {
    en: "Beta cities need phased delivery: blended finance, performance contracts, and readiness-building before going full commercial.",
    th: "เมือง Beta ต้องเดินแบบเป็นช่วง: การเงินผสมผสาน สัญญาอิงผลลัพธ์ และการสร้างความพร้อม ก่อนจะไปเชิงพาณิชย์เต็มตัว",
    zh: "Beta 城市需要分阶段交付：先做混合融资、绩效合同和准备度建设，再谈完全商业化。",
  },
  gamma: {
    en: "Gamma cities should build the boring essentials first: grants, pooled procurement, data plumbing, and civic-scale pilots before dashboard theatre.",
    th: "เมือง Gamma ต้องสร้างของจำเป็นที่น่าเบื่อก่อน: เงินอุดหนุน การจัดซื้อรวม ระบบข้อมูลพื้นฐาน และโครงการนำร่องระดับชุมชน ก่อนจะเล่นละครแดชบอร์ด",
    zh: "Gamma 城市应先把那些“无聊但必要”的底座搭好：补助、联合采购、数据底座和社区级试点，然后再谈仪表板表演。",
  },
};

const METRIC_SOURCE_LOOKUP: Record<string, string> = {
  population: "nso",
  gppPerCapita: "nesdc",
  avgMonthlyIncome: "nso",
  pm25Annual: "pcd",
  hospitalBedsPer10k: "moph",
  crimeRatePer100k: "rtp",
  greenCoverage: "gistda",
  gppGrowthRate: "nesdc",
  laborForce: "nso",
  industryComposition: "nesdc",
  pm25Trend: "pcd",
  waterQuality: "onep",
  forestCoverage: "rfd",
  fdiInflow: "boi",
  dataLastUpdated: "citydata",
  landPriceBaht: "treasury",
};

type CityDetailBuild = {
  summary: CitySummaryDTO;
  detail: CityDetailDTO;
  exportRows: CityResearchExportRow[];
};

function localized(en: string, th: string, zh: string): LocalizedText {
  return { en, th: polishThaiText(th), zh };
}

/** Chinese display name for interpolation into zh copy. */
function zhCityName(city: SmartCity): string {
  return CITY_NAME_ZH[city.id] ?? city.nameEn;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function strengthLabel(score: number): "strong" | "moderate" | "thin" {
  if (score >= 70) return "strong";
  if (score >= 45) return "moderate";
  return "thin";
}

function statusFromScore(score: number): DeliveryStatus {
  if (score >= 72) return "ready";
  if (score >= 48) return "building";
  return "gap";
}

function getSource(sourceId: string): DataSource {
  return dataSources.find(source => source.id === sourceId) ?? {
    id: sourceId,
    name: sourceId.toUpperCase(),
    type: "government",
    descEn: "",
    descTh: "",
    descZh: "",
    url: "",
    updateFrequency: "Annual",
    metrics: [],
  };
}

function formatMetricValue(metricKey: string, value: number | string | undefined): { text: string; unit: string } {
  if (value === undefined) return { text: "", unit: "" };

  if (typeof value === "string") {
    return { text: value, unit: "" };
  }

  if (metricKey === "population") {
    return { text: `${value.toLocaleString()}K`, unit: "people" };
  }
  if (metricKey === "gppPerCapita" || metricKey === "avgMonthlyIncome" || metricKey === "fdiInflow" || metricKey === "landPriceBaht") {
    if (metricKey === "landPriceBaht") {
      return { text: `฿${value.toLocaleString()}`, unit: "THB/m²" };
    }
    return { text: `฿${value.toLocaleString()}`, unit: metricKey === "fdiInflow" ? "million THB" : "THB" };
  }
  if (metricKey === "pm25Annual") {
    return { text: `${value}`, unit: "ug/m3" };
  }
  if (metricKey === "greenCoverage" || metricKey === "forestCoverage" || metricKey === "gppGrowthRate") {
    return { text: `${value}`, unit: "%" };
  }
  if (metricKey === "hospitalBedsPer10k") {
    return { text: `${value}`, unit: "beds/10k" };
  }
  if (metricKey === "crimeRatePer100k") {
    return { text: `${value}`, unit: "incidents/100k" };
  }
  if (metricKey === "waterQuality") {
    return { text: `${value}`, unit: "/100" };
  }
  if (metricKey === "laborForce") {
    return { text: `${value.toLocaleString()}K`, unit: "people" };
  }
  return { text: `${value}`, unit: "" };
}

/** Many workforce figures are the whole province's. The export says which, as the city page does. */
function laborForceLabel(city: SmartCity): LocalizedText {
  const scope = getLaborForceScope(city);
  if (scope === "city") return metricLabel("laborForce");
  return scope === "province"
    ? localized("Labor force (whole province)", "กำลังแรงงาน (ทั้งจังหวัด)", "劳动力（全府）")
    : localized("Labor force (area not confirmed)", "กำลังแรงงาน (ยังไม่ยืนยันขอบเขตพื้นที่)", "劳动力（统计范围未确认）");
}

function latestDate(values: string[]): string {
  const filtered = values.filter(Boolean);
  if (!filtered.length) return DEFAULT_OBSERVED_AT;
  const sorted = filtered.slice().sort();
  return sorted[sorted.length - 1] ?? DEFAULT_OBSERVED_AT;
}

function strongestPillars(city: SmartCity): ScoringPillar[] {
  return [...SCORING_PILLARS]
    .sort((left, right) => city.scores[right] - city.scores[left])
    .slice(0, 2);
}

function weakestPillars(city: SmartCity): ScoringPillar[] {
  return [...SCORING_PILLARS]
    .sort((left, right) => city.scores[left] - city.scores[right])
    .slice(0, 2);
}

function pillarLabel(pillar: ScoringPillar): string {
  if (pillar === "livability") return "livability";
  if (pillar === "wellbeing") return "wellbeing";
  return pillar;
}

function citySpecificOpportunity(city: SmartCity, context?: CityContext): LocalizedText {
  // A GENERATED city already prints its opportunity voice in the texture
  // card, so echoing it here would put the same paragraph on the page
  // twice. The note carries the CDP's own lens instead. A curated city has
  // no such duplicate, so its hand-written opportunity is kept here.
  if (context && !context.landmark) {
    return localized(
      context.opportunity.en,
      context.opportunity.th,
      context.opportunity.zh,
    );
  }

  const [strongest] = strongestPillars(city);
  const dimension = city.smartDimensions[0] ?? "people";
  return localized(
    `${city.nameEn} has room to turn its ${pillarLabel(strongest)} advantage into a city product instead of another presentation. The clearest wedge is ${dimension} delivery backed by hard metrics.`,
    `${city.nameTh} มีโอกาสเปลี่ยนจุดแข็งด้าน${pillarLabel(strongest)} ให้กลายเป็นผลิตภัณฑ์ของเมืองจริง ไม่ใช่แค่สไลด์ โดยเริ่มจากการส่งมอบด้าน${dimension} ที่ผูกกับตัวชี้วัดจริง`,
    `${zhCityName(city)}有条件把${PILLAR_LABELS.zh[strongest]}优势转化为真正的城市产品，而不是又一份汇报材料。最清晰的切入点，是以硬指标为支撑的${DIMENSION_LABELS.zh[dimension]}交付。`,
  );
}

function citySpecificConstraint(city: SmartCity, context?: CityContext): LocalizedText {
  if (context) {
    return localized(context.theCatch.en, context.theCatch.th, context.theCatch.zh);
  }

  const [weakest] = weakestPillars(city);
  const pm = city.metrics.pm25Annual;
  if (typeof pm === "number" && pm > 35) {
    return localized(
      `Air quality is not a side note here. PM2.5 at ${pm} means the city cannot claim livability leadership without a serious environmental pipeline.`,
      `คุณภาพอากาศไม่ใช่เรื่องข้างเคียงของเมืองนี้ PM2.5 ที่ ${pm} แปลว่าเมืองจะอ้างความน่าอยู่ไม่ได้ ถ้าไม่มี pipeline ด้านสิ่งแวดล้อมที่จริงจัง`,
      `空气质量在这里绝非小事。PM2.5 高达 ${pm}，意味着如果没有一条真正的环境治理管线，这座城市无法自称宜居标杆。`,
    );
  }

  return localized(
    `The weakest drag is ${pillarLabel(weakest)}. If that stays soft, the city will keep getting capped no matter how polished the narrative sounds.`,
    `ตัวฉุดหลักคือด้าน${pillarLabel(weakest)} ถ้าจุดนี้ยังอ่อน เมืองจะถูกกดเพดานต่อให้เล่าเรื่องเก่งแค่ไหนก็ตาม`,
    `最大的拖累是${PILLAR_LABELS.zh[weakest]}。这一项若持续疲软，无论叙事多么漂亮，城市的上限都会被压住。`,
  );
}

function citySpecificWarning(city: SmartCity): LocalizedText {
  if (city.reality === "planned") {
    return localized(
      "Do not finance dashboard theatre before the physical city exists. Pipe, wire, rights-of-way, and service operators come first.",
      "อย่าไปลงเงินกับ dashboard theatre ก่อนที่เมืองทางกายภาพจะมีจริง ท่อ สาย สิทธิทาง และผู้เดินระบบ ต้องมาก่อน",
      "在实体城市成形之前，不要为“仪表盘表演”买单。管网、线路、路权和运营方必须先行。",
    );
  }

  if (city.metrics.population != null && city.metrics.population < 100) {
    return localized(
      "This city is small enough to prototype fast. That also means bad procurement choices get very visible, very quickly.",
      "เมืองนี้เล็กพอที่จะทดลองได้เร็ว แปลว่าถ้าจัดซื้อพลาด ความพลาดจะมองเห็นชัดและเร็วเหมือนกัน",
      "这座城市小到可以快速试验。但这也意味着糟糕的采购决策会非常快、非常显眼地暴露出来。",
    );
  }

  return localized(
    "The failure mode is generic copy-paste. The city needs a delivery stack tied to its own metrics, not borrowed swagger from a different urban economy.",
    "โหมดล้มเหลวของเมืองนี้คือการ copy-paste แบบเหมารวม เมืองต้องมี delivery stack ที่ผูกกับตัวเลขของตัวเอง ไม่ใช่ยืม swagger จากเศรษฐกิจเมืองอื่น",
    "这里的失败模式是照搬照抄。城市需要一套绑定自身指标的交付体系，而不是从另一种城市经济借来的派头。",
  );
}

function citySpecificLesson(city: SmartCity, context?: CityContext): LocalizedText {
  // Same rule as the opportunity note: a generated city already prints its
  // opportunity voice in the texture card, so the lesson takes the CDP's own
  // lens. A curated city keeps its hand-written text, which the reading-notes
  // component groups with the opportunity note into a single card so the
  // same paragraph is not printed twice.
  if (context && !context.landmark) {
    return localized(
      context.opportunity.en,
      context.opportunity.th,
      context.opportunity.zh,
    );
  }

  const [strongest] = strongestPillars(city);
  return localized(
    `${city.nameEn} is most exportable when it acts like itself. The reusable lesson is how it turns ${pillarLabel(strongest)} into something operational.`,
    `${city.nameTh} ส่งออกบทเรียนได้ดีที่สุดเมื่อมันเป็นตัวเองจริงๆ บทเรียนที่ถอดซ้ำได้คือการเปลี่ยน${pillarLabel(strongest)} ให้เป็นระบบปฏิบัติการ`,
    `${zhCityName(city)}最可输出的时刻，是它做回自己的时候。可复用的经验，在于它如何把${PILLAR_LABELS.zh[strongest]}变成实际运营。`,
  );
}

function metricLabel(metricKey: string): LocalizedText {
  if (isInvestmentMetric(metricKey)) return investmentMetrics[metricKey].label;
  switch (metricKey) {
    case "population":
      return localized("Population", "ประชากร", "人口");
    case "avgMonthlyIncome":
      return localized("Average monthly income", "รายได้เฉลี่ยต่อเดือน", "月均收入");
    case "pm25Annual":
      return localized("Annual PM2.5", "PM2.5 เฉลี่ยรายปี", "年均 PM2.5");
    case "hospitalBedsPer10k":
      return localized("Hospital beds / 10K", "เตียงโรงพยาบาล / หมื่นคน", "每万人床位");
    case "crimeRatePer100k":
      return localized("Crime / 100K", "อาชญากรรม / แสนคน", "每十万人犯罪率");
    case "greenCoverage":
      return localized("Green coverage", "พื้นที่สีเขียว", "绿化覆盖");
    case "gppGrowthRate":
      return localized("GPP growth rate", "อัตราเติบโต GPP", "GPP 增长率");
    case "pm25Trend":
      return localized("PM2.5 trend", "แนวโน้ม PM2.5", "PM2.5 趋势");
    case "waterQuality":
      return localized("Water quality index", "ดัชนีคุณภาพน้ำ", "水质指数");
    case "forestCoverage":
      return localized("Forest coverage", "พื้นที่ป่าไม้", "森林覆盖率");
    case "industryComposition":
      return localized("Industry mix", "สัดส่วนอุตสาหกรรม", "产业结构");
    case "laborForce":
      return localized("Labor force", "กำลังแรงงาน", "劳动力");
    default:
      return localized(metricKey, metricKey, metricKey);
  }
}

function metricMethod(metricKey: string): string {
  switch (metricKey) {
    case "population":
      return "Baseline city population from index input; used as scale proxy.";
    case "gppPerCapita":
      return "Provincial economic productivity proxy; used for revenue and demand scoring.";
    case "avgMonthlyIncome":
      return "Household earning proxy; used for affordability and fee tolerance.";
    case "pm25Annual":
      return "Environmental stress proxy; used for resilience and green finance scoring.";
    case "hospitalBedsPer10k":
      return "Public service capacity proxy; used for wellbeing and delivery maturity.";
    case "crimeRatePer100k":
      return "Risk proxy; used for contractability and investor comfort.";
    case "greenCoverage":
      return "Land/environment quality proxy; used for resilience and amenity value.";
    case "gppGrowthRate":
      return "Year-on-year provincial GPP growth (NESDC); shows economic trajectory, not snapshot.";
    case "pm25Trend":
      return "3-year PM2.5 direction from PCD monitoring; reveals whether air is improving or deteriorating.";
    case "waterQuality":
      return "PCD/ONEP composite water quality index (0-100); livability signal most indices ignore.";
    case "forestCoverage":
      return "Royal Forest Department provincial forest percentage; ground-truth environmental baseline.";
    case "fdiInflow":
      return "Curated investment-context field (million baht). BOI promotion applications or approvals are not proof of disbursed FDI; verify the original measure and period.";
    case "industryComposition":
      return "NESDC sectoral breakdown; shows what the economy actually does, not what plans say it will do.";
    case "laborForce":
      return "NSO provincial employed population (thousands); human-scale economic capacity measure.";
    case "landPriceBaht":
      return "Treasury Department official land appraisal values per square meter. Acts as investment entry-barrier signal.";
    default:
      return "Derived from the city baseline dataset.";
  }
}

function metricProvenance(methodNote: string): LocalizedText {
  const provincial = /\bprovincial\b/i.test(methodNote);
  const proxy = /\bproxy\b/i.test(methodNote);
  if (provincial && proxy) return localized("Provincial proxy", "ข้อมูลตัวแทนระดับจังหวัด", "府级代理数据");
  if (provincial) return localized("Provincial", "ระดับจังหวัด", "府级数据");
  if (proxy) return localized("Proxy", "ข้อมูลตัวแทน", "代理数据");
  return localized("Scope unverified", "ยังไม่ยืนยันขอบเขตพื้นที่", "地理范围未核实");
}

function buildMetricObservations(city: SmartCity): CityMetricObservation[] {
  const metrics = city.metrics;
  const entries: Array<[string, number | string | undefined]> = [
    ["population", metrics.population],
    ["gppPerCapita", metrics.gppPerCapita],
    ["avgMonthlyIncome", metrics.avgMonthlyIncome],
    ["pm25Annual", metrics.pm25Annual],
    ["hospitalBedsPer10k", metrics.hospitalBedsPer10k],
    ["crimeRatePer100k", metrics.crimeRatePer100k],
    ["greenCoverage", metrics.greenCoverage],
    // Extended indicators
    ["gppGrowthRate", metrics.gppGrowthRate],
    ["pm25Trend", metrics.pm25Trend],
    ["waterQuality", metrics.waterQuality],
    ["forestCoverage", metrics.forestCoverage],
    ["fdiInflow", metrics.fdiInflow],
    ["industryComposition", metrics.industryComposition],
    ["laborForce", metrics.laborForce],
    ["landPriceBaht", metrics.landPriceBaht ?? undefined],
  ];

  return entries
    .filter(([, value]) => typeof value === "number" ? Number.isFinite(value) : typeof value === "string" && value.trim() !== "")
    .map(([metricKey, value]) => {
      const sourceId = METRIC_SOURCE_LOOKUP[metricKey] ?? "field";
      const source = getSource(sourceId);
      const formatted = formatMetricValue(metricKey, value);
      const citation = metricKey === "gppPerCapita" ? getCitedProvincialGpp(city) : undefined;
      // An annual observation supplies a reference period, not a day.
      const observedAt = citation ? "" : metricKey === "pm25Annual" ? "2026-03-01T00:00:00.000Z" : DEFAULT_OBSERVED_AT;

      return {
        cityId: city.id,
        provenance: BASELINE_PROVENANCE,
        metricKey,
        label: metricKey === "laborForce" ? laborForceLabel(city) : metricLabel(metricKey),
        metricValueNum: typeof value === "number"
          ? value * (metricKey === "population" || metricKey === "laborForce" ? 1000 : 1)
          : null,
        metricValueText: typeof value === "string" ? value : formatted.text,
        unit: citation?.unit ?? (formatted.unit || null),
        periodLabel: citation?.period ?? (isInvestmentMetric(metricKey) ? investmentMetrics[metricKey].period : "Curated seed; original observation period not independently verified"),
        ...(citation && { referenceLabel: citation.note }),
        sourceId,
        sourceName: source.name,
        sourceUrl: citation?.source ?? (isInvestmentMetric(metricKey) ? investmentMetrics[metricKey].source : source.url),
        observedAt,
        confidence: city.dataConfidence === "high" ? 0.9 : city.dataConfidence === "medium" ? 0.75 : 0.6,
        methodNote: metricKey === "landPriceBaht" ? getLandPriceNote(city.province, "en") : metricMethod(metricKey),
        verifiedAt: DEFAULT_VERIFIED_AT,
        version: VERSION,
      };
    });
}

function buildMetricBlocks(city: SmartCity, observations: CityMetricObservation[]): CityMetricBlock[] {
  const economic = observations.filter(item => ["population", "gppPerCapita", "avgMonthlyIncome", "landPriceBaht"].includes(item.metricKey));
  const risk = observations.filter(item => ["pm25Annual", "crimeRatePer100k", "greenCoverage"].includes(item.metricKey));
  const service = observations.filter(item => ["hospitalBedsPer10k"].includes(item.metricKey));

  return [
    {
      id: "economic-readiness",
      title: localized("Economic readiness", "ฐานเศรษฐกิจ", "经济基础"),
      summary: localized(
        "What scale of capital this city can plausibly absorb without making up demand.",
        "เมืองนี้รับเงินลงทุนระดับไหนได้จริงโดยไม่ต้องแต่งดีมานด์",
        "这座城市在不编造需求的前提下，能合理吸纳多大规模的资本？",
      ),
      observations: economic,
    },
    {
      id: "risk-and-resilience",
      title: localized("Risk and resilience", "ความเสี่ยงและความยืดหยุ่น", "风险与韧性"),
      summary: localized(
        "The constraint stack that should shape finance structure, contract terms, and sequencing.",
        "ชุดข้อจำกัดที่ต้องกำหนดโครงสร้างการเงิน เงื่อนไขสัญญา และลำดับงาน",
        "应塑造融资结构、合同条款与执行顺序的约束体系。",
      ),
      observations: risk,
    },
    {
      id: "service-capacity",
      title: localized("Service capacity", "ศักยภาพบริการสาธารณะ", "服务能力"),
      summary: localized(
        "Signals for whether the city can operate systems after ribbon-cutting day.",
        "สัญญาณว่าเมืองจะเดินระบบต่อหลังวันตัดริบบิ้นได้หรือไม่",
        "剪彩后，城市能否持续运营系统的信号。",
      ),
      observations: service,
    },
    {
      id: "extended-indicators",
      title: localized("Extended indicators", "ตัวชี้วัดเชิงลึก", "扩展指标"),
      summary: localized(
        "Ground-truth trajectory data most indices ignore: growth direction, environmental trends, real investment flows.",
        "ข้อมูลทิศทางจากพื้นจริงที่ดัชนีส่วนใหญ่ละเลย: ทิศทางการเติบโต แนวโน้มสิ่งแวดล้อม กระแสการลงทุนจริง",
        "大多数指数忽略的实地趋势数据：增长方向、环境走势、真实投资流向。",
      ),
      observations: observations.filter(item =>
        ["gppGrowthRate", "pm25Trend", "waterQuality", "forestCoverage", "fdiInflow", "industryComposition", "laborForce"].includes(item.metricKey),
      ),
    },
  ].filter(block => block.observations.length > 0);
}

function revenueBaseScore(city: SmartCity): number {
  let score = city.scores.economy * 0.45 + city.compositeScore * 0.2;
  const gpp = city.metrics.gppPerCapita ?? 0;
  const income = city.metrics.avgMonthlyIncome ?? 0;
  const population = city.metrics.population ?? 0;

  if (gpp >= 450000) score += 24;
  else if (gpp >= 250000) score += 16;
  else if (gpp >= 120000) score += 10;
  else score += 4;

  if (income >= 30000) score += 12;
  else if (income >= 22000) score += 8;
  else if (income >= 15000) score += 4;

  if (population >= 500) score += 8;
  else if (population >= 150) score += 4;

  return clamp(score / 1.25, 0, 100);
}

function institutionalCapacityScore(city: SmartCity): number {
  let score = city.scores.digital * 0.4 + city.scores.safety * 0.15 + city.scores.wellbeing * 0.15;
  score += city.smartDimensions.length * 3;

  if (city.dataConfidence === "high") score += 15;
  else if (city.dataConfidence === "medium") score += 9;
  else score += 4;

  if (city.reality === "operational") score += 16;
  else if (city.reality === "partial") score += 9;
  else score -= 10;

  return clamp(score, 0, 100);
}

function projectPipelineScore(city: SmartCity, evidence: EvidenceItem[]): number {
  let score = city.scores.digital * 0.2 + city.scores.livability * 0.2 + city.scores.environment * 0.1;
  score += city.highlights.length * 5 + evidence.length * 3;

  if (city.reality === "operational") score += 20;
  else if (city.reality === "partial") score += 10;
  else score -= 6;

  return clamp(score, 0, 100);
}

function privateInterestScore(city: SmartCity, context?: CityContext): number {
  let score = city.scores.economy * 0.35 + city.scores.hospitality * 0.2 + city.scores.digital * 0.15;
  if (city.region === "east" || city.region === "bangkok" || city.region === "south") score += 10;
  if (city.metrics.gppPerCapita && city.metrics.gppPerCapita > 350000) score += 12;
  if (city.metrics.population && city.metrics.population > 300) score += 8;

  const contextText = `${context?.livelihood.en ?? ""} ${context?.famousFor.en ?? ""}`.toLowerCase();
  if (contextText.includes("tourism") || contextText.includes("industrial") || contextText.includes("startup")) {
    score += 10;
  }

  return clamp(score, 0, 100);
}

function riskProfile(city: SmartCity): "low" | "medium" | "high" | "acute" {
  if (city.status !== "registered" && city.reality === "planned" && (city.metrics.population == null || city.metrics.population === 0)) return "acute";
  if ((city.metrics.crimeRatePer100k ?? 0) >= 220 || (city.metrics.pm25Annual ?? 0) >= 45) return "high";
  if ((city.metrics.crimeRatePer100k ?? 0) >= 150 || (city.metrics.pm25Annual ?? 0) >= 30) return "medium";
  return "low";
}

function buildFinanceProfile(city: SmartCity, evidence: EvidenceItem[], context?: CityContext): CityFinanceProfile {
  const revenue = revenueBaseScore(city);
  const capacity = institutionalCapacityScore(city);
  const pipeline = projectPipelineScore(city, evidence);
  const privateInterest = privateInterestScore(city, context);
  const risk = riskProfile(city);
  const readinessRaw = revenue * 0.3 + capacity * 0.3 + pipeline * 0.25 + privateInterest * 0.15;
  const riskPenalty = risk === "acute" ? 18 : risk === "high" ? 10 : risk === "medium" ? 5 : 0;
  const readinessScore = clamp(Math.round(readinessRaw - riskPenalty), 0, 100);

  return {
    cityId: city.id,
    revenueBase: strengthLabel(revenue),
    institutionalCapacity: strengthLabel(capacity),
    projectPipeline: strengthLabel(pipeline),
    privateInterest: strengthLabel(privateInterest),
    riskProfile: risk,
    deliveryReadiness: readinessScore >= 70 ? "advanced" : readinessScore >= 48 ? "building" : "foundational",
    readinessScore,
    segment: city.tier,
    assessedAt: DEFAULT_VERIFIED_AT,
    version: VERSION,
  };
}

function buildDeliveryProfile(city: SmartCity, finance: CityFinanceProfile, observations: CityMetricObservation[]): CityDeliveryProfile {
  const hasEconomicSignal = observations.some(item => item.metricKey === "gppPerCapita");
  const hasEnvironmentalSignal = observations.some(item => item.metricKey === "pm25Annual" || item.metricKey === "greenCoverage");
  const hasServiceSignal = observations.some(item => item.metricKey === "hospitalBedsPer10k");

  const visionScore = city.reality === "planned" ? 58 : city.compositeScore + city.smartDimensions.length * 2;
  const infrastructureScore = city.scores.livability * 0.5 + city.scores.safety * 0.2 + city.scores.environment * 0.3;
  const dataPlatformScore = city.scores.digital * 0.45 + (city.dataConfidence === "high" ? 22 : city.dataConfidence === "medium" ? 12 : 4);
  const businessModelScore = finance.readinessScore * 0.65 + (hasEconomicSignal ? 10 : 0) + (city.reality === "operational" ? 12 : 2);
  const partnershipScore = city.scores.hospitality * 0.35 + city.scores.wellbeing * 0.2 + city.scores.economy * 0.2 + (hasServiceSignal ? 8 : 0) + (hasEnvironmentalSignal ? 6 : 0);

  const stepStatus = {
    visionStatus: statusFromScore(visionScore),
    infrastructureStatus: statusFromScore(infrastructureScore),
    dataPlatformStatus: statusFromScore(dataPlatformScore),
    businessModelStatus: statusFromScore(businessModelScore),
    partnershipStatus: statusFromScore(partnershipScore),
  };

  const ordered: Array<[CityDeliveryProfile["recommendedLeadStep"], DeliveryStatus]> = [
    ["infrastructure", stepStatus.infrastructureStatus],
    ["data_platform", stepStatus.dataPlatformStatus],
    ["business_model", stepStatus.businessModelStatus],
    ["partnerships", stepStatus.partnershipStatus],
    ["vision", stepStatus.visionStatus],
  ];

  const recommendedLeadStep =
    ordered.find(([, status]) => status === "gap")?.[0] ??
    ordered.find(([, status]) => status === "building")?.[0] ??
    "vision";

  return {
    cityId: city.id,
    ...stepStatus,
    recommendedLeadStep,
    deliveryNote: TIER_PROCESS_COPY[city.tier],
    publicRole: localized(
      city.tier === "alpha"
        ? "Set the corridor logic, hold the concession line, and protect public interest with measurable KPIs."
        : city.tier === "beta"
          ? "Anchor the pipeline, de-risk first-loss pieces, and keep the city from overpromising."
          : "Fund the boring baseline, standardize procurement, and protect service continuity.",
      city.tier === "alpha"
        ? "รัฐต้องกำหนดตรรกะของระเบียงพัฒนา คุมเส้นสัญญา และปกป้องประโยชน์สาธารณะด้วยตัวชี้วัดที่วัดได้"
        : city.tier === "beta"
          ? "รัฐต้องยึดลำดับโครงการ รับความเสี่ยงชั้นแรกในจุดที่จำเป็น และกันไม่ให้เมืองขายฝันเกินจริง"
          : "รัฐต้องจ่ายของพื้นฐานที่น่าเบื่อ วางมาตรฐานการจัดซื้อ และคุ้มครองความต่อเนื่องของบริการ",
      city.tier === "alpha"
        ? "政府应确定走廊开发逻辑，守住合同底线，以可衡量的指标保护公共利益。"
        : city.tier === "beta"
          ? "政府应稳住项目储备，承担首损部分的风险，并避免城市过度承诺。"
          : "政府应为不起眼的基础工作出资，统一采购标准，保障服务连续。",
    ),
    privateRole: localized(
      city.tier === "alpha"
        ? "Bring capex, operating know-how, and revenue discipline where demand is already visible."
        : city.tier === "beta"
          ? "Co-invest in phased systems after the city proves the first operating metrics."
          : "Supply practical service packages and maintenance, not vanity tech stacks.",
      city.tier === "alpha"
        ? "เอกชนต้องเอาเงินลงทุน ความรู้เดินระบบ และวินัยรายได้เข้ามา ในจุดที่เห็นความต้องการชัดอยู่แล้ว"
        : city.tier === "beta"
          ? "เอกชนควรร่วมลงทุนแบบเป็นช่วง หลังเมืองพิสูจน์ตัวเลขปฏิบัติการชุดแรกได้แล้ว"
          : "เอกชนควรขายชุดบริการใช้งานจริงพร้อมบำรุงรักษา ไม่ใช่ชุดเทคโนโลยีไว้โชว์",
      city.tier === "alpha"
        ? "在需求已经显现之处，民间资本应带来投资、运营经验与收入纪律。"
        : city.tier === "beta"
          ? "城市证明首批运营指标后，民间资本再分阶段共同投资。"
          : "民间供应商应提供实用的服务与维护，而非用来炫耀的技术堆砌。",
    ),
    riskAllocation: localized(
      finance.riskProfile === "low"
        ? "Construction and operating risk can move outward; policy and land assembly should stay public."
        : finance.riskProfile === "medium"
          ? "Keep demand risk partly public until usage data firms up. Push performance risk to operators."
          : "Do not dump core demand risk on the private side. Stage the project until the city earns trust with data.",
      finance.riskProfile === "low"
        ? "ความเสี่ยงก่อสร้างและเดินระบบโยนออกไปได้ แต่ความเสี่ยงเชิงนโยบายและการจัดที่ดินควรอยู่ฝั่งรัฐ"
        : finance.riskProfile === "medium"
          ? "ความเสี่ยงดีมานด์ควรยังอยู่กับรัฐบางส่วนจนกว่าข้อมูลการใช้งานจะนิ่ง ส่วนความเสี่ยงผลงานให้ผู้เดินระบบรับ"
          : "อย่าโยนความเสี่ยงดีมานด์หลักไปฝั่งเอกชน ให้แบ่งเป็นช่วงจนเมืองสร้างความเชื่อมั่นจากข้อมูลได้ก่อน",
      finance.riskProfile === "low"
        ? "建设与运营风险可以外移，政策与土地整合应留在公共部门。"
        : finance.riskProfile === "medium"
          ? "在使用数据稳定之前，部分需求风险由公共部门承担；绩效风险交给运营方。"
          : "不要把核心需求风险推给民间一方。应分阶段推进，直到城市用数据赢得信任。",
    ),
    contractLens: localized(
      recommendedLeadStep === "business_model"
        ? "Write the operating model before buying the hardware. Opex discipline beats shiny procurement."
        : recommendedLeadStep === "data_platform"
          ? "Contract for data standards, uptime, and interoperability. Not just dashboards and screenshots."
          : recommendedLeadStep === "infrastructure"
            ? "Tie payment to service availability, resilience, and maintenance handover."
            : "Use contracts to sequence readiness, not to pretend readiness already exists.",
      recommendedLeadStep === "business_model"
        ? "เขียนแบบจำลองการเดินระบบก่อนซื้อฮาร์ดแวร์ วินัยค่าใช้จ่ายประจำสำคัญกว่าการจัดซื้อที่ดูสวย"
        : recommendedLeadStep === "data_platform"
          ? "ทำสัญญาเรื่องมาตรฐานข้อมูล เวลาระบบพร้อมใช้งาน และการเชื่อมต่อข้ามระบบ ไม่ใช่แค่แดชบอร์ดกับภาพหน้าจอ"
          : recommendedLeadStep === "infrastructure"
            ? "ผูกการจ่ายกับความพร้อมใช้งาน ความยืดหยุ่น และการส่งมอบงานบำรุงรักษา"
            : "ใช้สัญญาเพื่อจัดลำดับการเตรียมความพร้อม ไม่ใช่ทำเหมือนว่าพร้อมแล้ว",
      recommendedLeadStep === "business_model"
        ? "先写运营模式，再买硬件。管好运营开支，胜过光鲜的采购。"
        : recommendedLeadStep === "data_platform"
          ? "合同应约定数据标准、可用时间与互联互通，而不只是仪表板和截图。"
          : recommendedLeadStep === "infrastructure"
            ? "付款应与服务可用性、韧性及维护移交挂钩。"
            : "用合同安排准备工作的次序，不要假装已经准备就绪。",
    ),
    version: VERSION,
  };
}

function buildDataRails(city: SmartCity): CityDataRail[] {
  return [
    {
      id: "local-ops",
      label: localized("Local operations rail", "รางข้อมูลปฏิบัติการท้องถิ่น", "本地运营数据轨"),
      description: localized(
        `${city.nameEn} needs live service data from municipal ops, utilities, and frontline incident handling. If the city cannot see operations, it cannot run them.`,
        `${city.nameTh} ต้องมีข้อมูลบริการสดจากงานเทศบาล สาธารณูปโภค และการรับเหตุหน้างาน ถ้าเมืองมองไม่เห็นการปฏิบัติการ เมืองก็เดินระบบไม่ได้`,
        `${zhCityName(city)}需要来自市政运营、公用事业和一线事件处理的实时服务数据。城市若看不见运营，就无法运营。`,
      ),
      sourceUrl: getCityDataUrl(city.nameEn),
    },
    {
      id: "national-stack",
      label: localized("National data stack", "รางข้อมูลระดับชาติ", "国家数据栈"),
      description: localized(
        "NSO, NESDC, PCD, BOI, and other national rails should feed the city profile so local claims sit on verifiable baselines.",
        "NSO, NESDC, PCD, BOI และรางข้อมูลระดับชาติอื่นต้องไหลเข้าโปรไฟล์เมือง เพื่อให้คำอ้างอิงท้องถิ่นตั้งอยู่บนฐานที่ตรวจสอบได้",
        "NSO、NESDC、PCD、BOI 等国家级数据轨应汇入城市档案，让本地论断建立在可核验的基线之上。",
      ),
      sourceUrl: getOpenDataSearchUrl(city.province),
    },
    {
      id: "public-research",
      label: localized("Public research rail", "รางข้อมูลสาธารณะเพื่อวิจัย", "公共研究数据轨"),
      description: localized(
        "Exports should flatten the city dossier into rows researchers can audit, download, and challenge without asking for special access.",
        "การ export ต้อง flatten dossier ของเมืองออกเป็นแถวข้อมูลที่นักวิจัยดาวน์โหลด ตรวจ และโต้แย้งได้ โดยไม่ต้องขอสิทธิพิเศษ",
        "导出功能应把城市档案摊平成研究者无需申请特殊权限即可审计、下载和质疑的数据行。",
      ),
      sourceUrl: `/api/cities/${city.id}/export.csv`,
    },
  ];
}

function buildSupportFromMetric(city: SmartCity, metric: CityMetricObservation, summary: string): CityFinanceRecommendationSupport {
  return {
    id: `${city.id}-${metric.metricKey}`,
    supportType: "metric",
    metricKey: metric.metricKey,
    metricLabel: metric.label.en,
    sourceId: metric.sourceId,
    sourceUrl: metric.sourceUrl,
    observedAt: metric.observedAt,
    confidence: metric.confidence,
    summary,
  };
}

function buildSupportFromEvidence(city: SmartCity, evidence: EvidenceItem): CityFinanceRecommendationSupport {
  return {
    id: `${city.id}-${evidence.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    supportType: "evidence",
    sourceId: evidence.source.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "field",
    sourceUrl: evidence.url ?? "",
    observedAt: /^\d{4}-\d{2}-\d{2}$/.test(evidence.date)
      ? `${evidence.date}T00:00:00.000Z`
      : evidence.date.length === 4 ? `${evidence.date}-01-01T00:00:00.000Z` : DEFAULT_OBSERVED_AT,
    confidence: evidence.type === "field" ? 0.92 : evidence.type === "government" ? 0.88 : 0.8,
    summary: evidence.titleEn,
  };
}

function buildSupportFromRegistry(city: SmartCity): CityFinanceRecommendationSupport {
  const source = getSource("depa");
  return {
    id: `${city.id}-registry-status`,
    supportType: "evidence",
    sourceId: source.id,
    sourceUrl: source.url,
    observedAt: DEFAULT_OBSERVED_AT,
    confidence: 0.62,
    summary: "Registry status only: use this as a project-definition signal, not live deployment evidence.",
  };
}

type InstrumentScore = {
  instrument: FinanceInstrumentSeed;
  score: number;
  reason: LocalizedText;
  drivers: CityFinanceRecommendationSupport[];
  whyNow: LocalizedText;
  nextStep: LocalizedText;
};

function scoreInstruments(
  city: SmartCity,
  finance: CityFinanceProfile,
  observations: CityMetricObservation[],
  evidence: EvidenceItem[],
): InstrumentScore[] {
  const metricByKey = new Map(observations.map(item => [item.metricKey, item]));
  const topEvidence = evidence[0];
  const registryOnly = city.status === "registered" && observations.length === 0 && evidence.length === 0;
  const touristPattern = /tourism|visitor|island|beach|hospitality/i.test(
    `${city.tagline} ${city.highlights.join(" ")} ${cityContexts[city.id]?.livelihood.en ?? ""}`,
  );
  const industrialPattern = /industrial|petrochemical|manufacturing|eec|logistics|energy/i.test(
    `${city.tagline} ${city.highlights.join(" ")} ${cityContexts[city.id]?.livelihood.en ?? ""}`,
  );
  const corridorPattern = /corridor|lrt|transit|station|campus|district|waterfront/i.test(
    `${city.tagline} ${city.highlights.join(" ")} ${cityContexts[city.id]?.famousFor.en ?? ""} ${city.highlights.join(" ")}`,
  );

  return FINANCE_INSTRUMENTS
    .filter(instrument => instrument.segmentFit.includes(city.tier))
    .map(instrument => {
      let score = 20;
      const drivers: CityFinanceRecommendationSupport[] = [];

      const gpp = metricByKey.get("gppPerCapita");
      const pm25 = metricByKey.get("pm25Annual");
      const crime = metricByKey.get("crimeRatePer100k");
      const green = metricByKey.get("greenCoverage");
      const population = metricByKey.get("population");

      if (instrument.id === "ppp-concession") {
        score += finance.readinessScore * 0.35;
        if (finance.revenueBase === "strong") score += 20;
        if (finance.privateInterest === "strong") score += 16;
        if (touristPattern || industrialPattern) score += 12;
        if (city.reality === "planned") score -= 18;
        if (gpp) drivers.push(buildSupportFromMetric(city, gpp, "Economic output is contextual. Check project-level demand and willingness to pay."));
        if (topEvidence) drivers.push(buildSupportFromEvidence(city, topEvidence));
      } else if (instrument.id === "municipal-revenue-bond") {
        score += finance.readinessScore * 0.32;
        if (finance.revenueBase === "strong") score += 22;
        if (touristPattern) score += 14;
        if (population && (population.metricValueNum ?? 0) >= 300) score += 8;
        if (city.reality !== "operational") score -= 12;
        if (gpp) drivers.push(buildSupportFromMetric(city, gpp, "Economic output is contextual. Check municipal accounts and debt-service capacity."));
        if (population) drivers.push(buildSupportFromMetric(city, population, "Population gives a sense of scale. Check municipal accounts for recurring revenue."));
      } else if (instrument.id === "land-value-capture") {
        score += finance.readinessScore * 0.24;
        if (corridorPattern) score += 24;
        if (finance.segment === "alpha") score += 10;
        if (touristPattern || industrialPattern) score += 8;
        if (city.reality === "planned") score -= 8;
        if (gpp) drivers.push(buildSupportFromMetric(city, gpp, "Economic output is contextual. Check land ownership, local prices and statutory authority."));
        if (topEvidence) drivers.push(buildSupportFromEvidence(city, topEvidence));
      } else if (instrument.id === "green-climate-bond") {
        score += finance.readinessScore * 0.18;
        if ((pm25?.metricValueNum ?? 0) >= 30) score += 20;
        if ((green?.metricValueNum ?? 100) <= 30) score += 10;
        if (industrialPattern || touristPattern) score += 8;
        if (pm25) drivers.push(buildSupportFromMetric(city, pm25, "Environmental stress is measurable, so the green capex case is auditable."));
        if (green) drivers.push(buildSupportFromMetric(city, green, "Land and resilience conditions shape green project urgency."));
      } else if (instrument.id === "blended-finance") {
        score += finance.readinessScore * 0.22;
        if (finance.deliveryReadiness === "building") score += 16;
        if (finance.riskProfile === "medium" || finance.riskProfile === "high") score += 12;
        if (city.tier !== "alpha") score += 10;
        if (gpp) drivers.push(buildSupportFromMetric(city, gpp, "The city has enough demand to justify blended rather than pure grant finance."));
        if (topEvidence) drivers.push(buildSupportFromEvidence(city, topEvidence));
      } else if (instrument.id === "performance-contract") {
        score += finance.readinessScore * 0.2;
        if (city.reality !== "planned") score += 15;
        if ((pm25?.metricValueNum ?? 0) > 25 || industrialPattern) score += 14;
        if (city.metrics.greenCoverage !== undefined || city.metrics.hospitalBedsPer10k !== undefined) score += 8;
        if (pm25) drivers.push(buildSupportFromMetric(city, pm25, "Outcome-based contracts make sense where performance can be metered."));
        if (green) drivers.push(buildSupportFromMetric(city, green, "Green coverage provides a resilience baseline for outcome measurement."));
      } else if (instrument.id === "dfi-cofinance") {
        score += 32;
        if (finance.riskProfile !== "low") score += 16;
        if (finance.deliveryReadiness === "building" || finance.deliveryReadiness === "foundational") score += 10;
        if (pm25) drivers.push(buildSupportFromMetric(city, pm25, "Measured environmental pressure supports concessional co-finance."));
        if (topEvidence) drivers.push(buildSupportFromEvidence(city, topEvidence));
      } else if (instrument.id === "technical-assistance-grant") {
        score += 34;
        if (city.reality === "planned") score += 18;
        if (finance.deliveryReadiness === "foundational") score += 14;
        if (crime && (crime.metricValueNum ?? 0) > 180) score += 6;
        if (population) drivers.push(buildSupportFromMetric(city, population, "City scale shapes the right size for first-phase technical support."));
        if (topEvidence) drivers.push(buildSupportFromEvidence(city, topEvidence));
      } else if (instrument.id === "government-budget") {
        score += 28;
        if (city.reality === "planned") score += 12;
        if (finance.revenueBase === "thin") score += 12;
        if (finance.riskProfile === "acute") score += 18;
        if (population) drivers.push(buildSupportFromMetric(city, population, "Population scale affects the public-good case for grant funding."));
        if (pm25) drivers.push(buildSupportFromMetric(city, pm25, "Measured externalities justify public funding for core resilience."));
      } else if (instrument.id === "pooled-procurement") {
        score += 30;
        if (city.tier === "gamma") score += 20;
        if ((population?.metricValueNum ?? 999) < 150) score += 12;
        if (finance.deliveryReadiness === "foundational") score += 12;
        if (population) drivers.push(buildSupportFromMetric(city, population, "Small scale supports pooled rather than bespoke procurement."));
        if (topEvidence) drivers.push(buildSupportFromEvidence(city, topEvidence));
      } else if (instrument.id === "asset-recycling") {
        score += finance.readinessScore * 0.24;
        if (city.tier === "alpha") score += 16;
        if (corridorPattern || city.region === "bangkok") score += 14;
        if (city.reality === "operational") score += 8;
        if (gpp) drivers.push(buildSupportFromMetric(city, gpp, "Strong urban value supports recycling mature public assets."));
        if (topEvidence) drivers.push(buildSupportFromEvidence(city, topEvidence));
      }

      if (!drivers.length && gpp) {
        drivers.push(buildSupportFromMetric(city, gpp, "Economic productivity is the baseline support row."));
      }
      if (!drivers.length && topEvidence) {
        drivers.push(buildSupportFromEvidence(city, topEvidence));
      }
      if (!drivers.length && registryOnly) {
        drivers.push(buildSupportFromRegistry(city));
      }

      return {
        instrument,
        score,
        reason:
          registryOnly
            ? localized(
              `${city.nameEn} has registry standing but no public implementation evidence yet; the finance case should stay at project definition and baseline funding.`,
              `${city.nameTh} มีสถานะในทะเบียน แต่ยังไม่มีหลักฐานสาธารณะด้านการดำเนินงาน จึงควรจำกัดกรอบการเงินไว้ที่การนิยามโครงการและงบตั้งต้น`,
              `${zhCityName(city)}已列入名录，但尚无公开的实施证据；融资方案应停留在项目界定和前期拨款阶段。`,
            )
            : instrument.id === "government-budget"
            ? localized(
              `${city.nameEn} still needs public risk-bearing for foundational delivery.`,
              `${city.nameTh} ยังต้องให้ภาครัฐรับความเสี่ยงช่วงตั้งต้นเพื่อให้การส่งมอบพื้นฐานเกิดขึ้นจริง`,
              `${zhCityName(city)}的基础建设仍需由公共部门承担风险。`,
            )
            : instrument.id === "technical-assistance-grant"
              ? localized(
                `${city.nameEn} needs sharper project definition and procurement readiness before bigger money.`,
                `${city.nameTh} ต้องนิยามโครงการและเตรียมการจัดซื้อให้คมกว่านี้ก่อนรับเงินก้อนใหญ่`,
                `${zhCityName(city)}需先明确项目内容、做好采购准备，再争取更大资金。`,
              )
              : localized(
                `${instrument.name} is a SCITI research lead for ${city.nameEn}. Assess local project evidence before choosing a funding route.`,
                `${instrument.nameTh} เป็นแนวทางศึกษาต่อของ SCITI สำหรับ${city.nameTh} ควรตรวจหลักฐานโครงการในพื้นที่ก่อนเลือกแหล่งเงินทุน`,
                `${INSTRUMENT_NAME_ZH[instrument.id]}是 SCITI 为${zhCityName(city)}提出的研究方向。选择融资途径前，请先评估当地项目证据。`,
              ),
        drivers: drivers.slice(0, 3),
        whyNow:
          registryOnly
            ? localized(
              "Because registry status is not deployment evidence; the next cycle should clarify baseline data before capital is sized.",
              "เพราะสถานะในทะเบียนยังไม่ใช่หลักฐานการใช้งานจริง รอบถัดไปควรทำข้อมูลตั้งต้นให้ชัดก่อนกำหนดวงเงิน",
              "列入名录并不等于已经落地；下一阶段应先厘清基线数据，再确定资金规模。",
            )
            : instrument.id === "green-climate-bond"
            ? localized(
              "Because the environmental problem is visible enough to finance against.",
              "เพราะปัญหาสิ่งแวดล้อมเห็นชัดพอที่จะผูกกับโครงสร้างการเงินได้",
              "环境问题已足够明确，可据此设计融资方案。",
            )
            : instrument.id === "ppp-concession"
              ? localized(
                "Before considering a long-term contract, verify project demand, costs and how risks would be shared.",
                "ก่อนพิจารณาสัญญาระยะยาว ให้ตรวจอุปสงค์ของโครงการ ต้นทุน และการแบ่งความเสี่ยง",
                "考虑长期合同前，请核实项目需求、成本和风险分担方式。",
              )
              : instrument.id === "technical-assistance-grant"
                ? localized(
                  "Because unreadiness is cheaper to fix now than after a failed capital program.",
                  "เพราะแก้ความไม่พร้อมตอนนี้ถูกกว่าปล่อยให้ล้มหลังเริ่มโครงการเงินก้อนใหญ่",
                  "现在补足准备工作，比资本项目失败后再补救成本更低。",
                )
                : localized(
                  "Because the city has enough signal to move from generic planning into tailored execution.",
                  "เพราะเมืองมีสัญญาณพอที่จะขยับจากแผนกว้างๆ ไปสู่การลงมือที่เข้ากับพื้นที่",
                  "现有信息已足以让城市从笼统规划转向因地制宜的实施。",
                ),
        nextStep:
          registryOnly
            ? localized(
              "Publish the population boundary, operator, project owner, baseline dataset, and first verifiable implementation milestone before naming a commercial instrument.",
              "ประกาศขอบเขตประชากร ผู้เดินระบบ เจ้าของโครงการ ชุดข้อมูลตั้งต้น และหมุดหมายการดำเนินงานที่ตรวจสอบได้ ก่อนระบุเครื่องมือการเงินเชิงพาณิชย์",
              "先公布人口边界、运营方、项目业主、基线数据集与首个可核查的实施节点，再指定商业融资工具。",
            )
            : instrument.id === "land-value-capture"
            ? localized(
              "Map the uplift zone, define the public works trigger, and lock the capture rule before land speculation outruns the city.",
              "ทำแผนที่พื้นที่มูลค่าเพิ่ม กำหนดเงื่อนไขงานสาธารณะ และล็อกกติกาจับมูลค่าก่อนการเก็งกำไรที่ดินจะนำหน้าเมือง",
              "绘制增值区域，明确公共工程触发条件，并在土地投机抢跑之前锁定回收规则。",
            )
            : instrument.id === "municipal-revenue-bond"
              ? localized(
                "Ring-fence the revenue line, publish three years of collection quality, and prepare a credit story.",
                "แยกรายได้ที่จะใช้รองรับหนี้ เปิดคุณภาพการจัดเก็บย้อนหลังสามปี และจัดทำเรื่องเล่าเครดิตให้ตรวจสอบได้",
                "划出专项收入，公布三年征收质量，并准备可核查的信用说明。",
              )
              : instrument.id === "pooled-procurement"
                ? localized(
                  "Bundle the commodity stack with peer cities and buy maintenance with the hardware.",
                  "รวมซื้อเทคโนโลยีพื้นฐานกับเมืองระดับเดียวกัน และซื้อบริการบำรุงรักษาควบคู่กับฮาร์ดแวร์",
                  "与同类城市联合采购通用技术，并将维护服务与硬件一并购买。",
                )
                : instrument.id === "technical-assistance-grant"
                  ? localized(
                    "Write the feasibility package, data governance note, and procurement scope before applying for capital.",
                    "จัดทำชุดศึกษาความเป็นไปได้ บันทึกธรรมาภิบาลข้อมูล และขอบเขตจัดซื้อก่อนขอเงินลงทุน",
                    "申请资金前，先完成可行性研究、数据治理说明与采购范围。",
                  )
                  : localized(
                    "Translate the city metrics into a bankable project package with a clear public and private role split.",
                    "แปลงตัวชี้วัดเมืองให้เป็นชุดโครงการที่ตรวจสอบทางการเงินได้ พร้อมแบ่งบทบาทรัฐและเอกชนให้ชัด",
                    "把城市指标转化为可融资的项目方案，并明确公私分工。",
                  ),
      };
    })
    .sort((left, right) => right.score - left.score);
}

function recommendationCopy(
  city: SmartCity,
  instrument: FinanceInstrumentSeed,
  finance: CityFinanceProfile,
  reason: LocalizedText,
  whyNow: LocalizedText,
  nextStep: LocalizedText,
): Pick<
  CityFinanceRecommendation,
  "reasonSummary" | "whyNow" | "nextStep" | "publicFundingRole" | "privateCapitalRole"
> {
  return {
    reasonSummary: localized(
      `${reason.en} ${instrument.whyItFits.en}`,
      `${reason.th} ${instrument.whyItFits.th}`,
      `${reason.zh} ${instrument.whyItFits.zh}`,
    ),
    whyNow: localized(
      `${whyNow.en} SCITI finance screening estimate: ${finance.readinessScore}/100. Local project feasibility is unverified.`,
      `${whyNow.th} คะแนนคัดกรองเพื่อวิจัยของ SCITI: ${finance.readinessScore}/100 ยังไม่ได้ยืนยันความเป็นไปได้ของโครงการในพื้นที่`,
      `${whyNow.zh} SCITI 融资研究筛选分数：${finance.readinessScore}/100。当地项目的可行性尚未核实。`,
    ),
    nextStep: localized(
      nextStep.en,
      nextStep.th,
      nextStep.zh,
    ),
    publicFundingRole: localized(
      city.tier === "alpha"
        ? "Government should hold land, standards, permits, and the policy floor."
        : city.tier === "beta"
          ? "Government should anchor the first-loss piece and publish the delivery KPIs."
          : "Government should pay for baseline readiness and civic safeguards.",
      city.tier === "alpha"
        ? "ภาครัฐควรถือที่ดิน มาตรฐาน ใบอนุญาต และฐานนโยบาย"
        : city.tier === "beta"
          ? "ภาครัฐควรรับความเสี่ยงชั้นแรกและประกาศตัวชี้วัดการส่งมอบให้ชัด"
          : "ภาครัฐควรจ่ายความพร้อมตั้งต้นและระบบคุ้มครองสาธารณะ",
      city.tier === "alpha"
        ? "政府应掌握土地、标准、许可和政策底线。"
        : city.tier === "beta"
          ? "政府应承担第一损失层，并公开交付KPI。"
          : "政府应为基础就绪度和公共保障买单。",
    ),
    privateCapitalRole: localized(
      instrument.category === "grant"
        ? "Private actors should supply capability, delivery discipline, and co-development where the city proves uptake."
        : "Private capital should take the commercial slice only after the city proves the local demand logic.",
      instrument.category === "grant"
        ? "เอกชนควรลงความสามารถ วินัยการส่งมอบ และการร่วมพัฒนาในจุดที่เมืองพิสูจน์การใช้งานจริงได้"
        : "ทุนเอกชนควรรับส่วนเชิงพาณิชย์ก็ต่อเมื่อเมืองพิสูจน์ตรรกะความต้องการของพื้นที่ได้แล้ว",
      instrument.category === "grant"
        ? "私营方应在城市证明实际采用度的环节，投入能力、交付纪律和联合开发。"
        : "私人资本应在城市证明本地需求逻辑之后，再承接商业部分。",
    ),
  };
}

function buildFinanceRecommendations(
  city: SmartCity,
  finance: CityFinanceProfile,
  observations: CityMetricObservation[],
  evidence: EvidenceItem[],
): CityFinanceRecommendation[] {
  return scoreInstruments(city, finance, observations, evidence)
    .filter(candidate => candidate.drivers.length > 0)
    .slice(0, 3)
    .map((candidate, index) => {
      const priority: FinancePriority = index === 0 ? "lead" : index === 1 ? "secondary" : "watch";
      const copy = recommendationCopy(
        city,
        candidate.instrument,
        finance,
        candidate.reason,
        candidate.whyNow,
        candidate.nextStep,
      );

      return {
        id: `${city.id}-${candidate.instrument.id}`,
        cityId: city.id,
        instrumentId: candidate.instrument.id,
        instrumentName: candidate.instrument.name,
        priority,
        priorityScore: Math.round(candidate.score),
        stage: city.reality,
        segment: city.tier,
        ...copy,
        supports: candidate.drivers,
        version: VERSION,
      };
    });
}

function buildShortTailoredNote(city: SmartCity, context?: CityContext): LocalizedText {
  if (context) {
    return localized(
      `${context.opportunity.en} Watch the constraint: ${context.theCatch.en}`,
      `${context.opportunity.th} แต่ต้องระวัง: ${context.theCatch.th}`,
      `${context.opportunity.zh} 但要盯住约束：${context.theCatch.zh}`,
    );
  }

  const [strongest] = strongestPillars(city);
  const [weakest] = weakestPillars(city);
  return localized(
    `${city.nameEn} leans on ${pillarLabel(strongest)} but still gets capped by ${pillarLabel(weakest)}. That's where the backend should keep drilling.`,
    `${city.nameTh} มีแรงหลักอยู่ที่${pillarLabel(strongest)} แต่ยังถูกกดเพดานโดย${pillarLabel(weakest)} ตรงนี้แหละที่ backend ต้องขุดต่อ`,
    `${zhCityName(city)}的支撑点在${PILLAR_LABELS.zh[strongest]}，但仍被${PILLAR_LABELS.zh[weakest]}压住上限。后端应继续在这里深挖。`,
  );
}

function buildKeyMetrics(city: SmartCity, observations: CityMetricObservation[]): CityKeyMetric[] {
  const preferred = ["gppPerCapita", "pm25Annual", "waterQuality", "gppGrowthRate", "crimeRatePer100k", "greenCoverage", "population"];

  return preferred
    .map(metricKey => observations.find(item => item.metricKey === metricKey))
    .filter((item): item is CityMetricObservation => Boolean(item))
    .slice(0, 4)
    .map(item => ({
      key: item.metricKey,
      label: item.label,
      value: item.metricValueText ?? "",
      unit: item.unit ?? undefined,
      confidence: item.confidence >= 0.85 ? "high" : item.confidence >= 0.7 ? "medium" : "low",
      sourceId: item.sourceId,
      sourceName: item.sourceName,
      sourceUrl: item.sourceUrl,
      provenance: metricProvenance(item.methodNote),
      referenceLabel: item.referenceLabel ?? localized("Reference seed · period unverified", "ข้อมูลตั้งต้นอ้างอิง · ยังไม่ยืนยันช่วงเวลา", "参考种子数据 · 观测期未核实"),
    }));
}

function buildFinanceSignal(city: SmartCity, finance: CityFinanceProfile, recommendations: CityFinanceRecommendation[]): CityFinanceSignal {
  const lead = recommendations[0];
  const leadSeed = lead ? FINANCE_INSTRUMENTS.find(instrument => instrument.id === lead.instrumentId) : undefined;
  const leadName = {
    en: lead?.instrumentName ?? "Government Budget / Grant",
    th: leadSeed?.nameTh ?? "งบประมาณ / เงินอุดหนุนภาครัฐ",
    zh: INSTRUMENT_NAME_ZH[lead?.instrumentId ?? "government-budget"],
  };
  const readinessLabel: Record<CityFinanceProfile["deliveryReadiness"], LocalizedText> = {
    advanced: localized("advanced", "ขั้นสูง", "成熟"),
    building: localized("building", "กำลังสร้าง", "建设中"),
    foundational: localized("foundational", "ระดับรากฐาน", "打基础"),
  };
  const riskLabel: Record<CityFinanceProfile["riskProfile"], LocalizedText> = {
    low: localized("low", "ต่ำ", "低"),
    medium: localized("medium", "ปานกลาง", "中等"),
    high: localized("high", "สูง", "高"),
    acute: localized("acute", "วิกฤต", "严峻"),
  };

  return {
    leadInstrumentId: lead?.instrumentId ?? "government-budget",
    leadInstrumentName: leadName.en,
    line: localized(
      lead
        ? `${leadName.en} leads because ${city.nameEn} is ${readinessLabel[finance.deliveryReadiness].en} with a ${riskLabel[finance.riskProfile].en} risk profile.`
        : `${city.nameEn} is still too thin for bespoke finance; stay with public baseline funding.`,
      lead
        ? `${leadName.th} เป็นเครื่องมือนำ เพราะ ${city.nameTh} อยู่ใน${readinessLabel[finance.deliveryReadiness].th} และมีความเสี่ยง${riskLabel[finance.riskProfile].th}`
        : `${city.nameTh} ยังบางเกินไปสำหรับการเงินเฉพาะทาง ควรใช้เงินภาครัฐพื้นฐานก่อน`,
      lead
        ? `首选工具为 ${leadName.zh}，因为${zhCityName(city)}处于“${readinessLabel[finance.deliveryReadiness].zh}”阶段，风险等级为${riskLabel[finance.riskProfile].zh}。`
        : `${zhCityName(city)}的数据基础仍然太薄，暂不适合定制化融资；应继续依靠公共基础资金。`,
    ),
    readinessScore: finance.readinessScore,
  };
}

function buildContextNotes(city: SmartCity, context?: CityContext): CityContextNote[] {
  return [
    {
      id: `${city.id}-opportunity`,
      kind: "opportunity",
      title: localized("Tailored opportunity", "โอกาสเฉพาะเมือง", "定制机会"),
      body: citySpecificOpportunity(city, context),
    },
    {
      id: `${city.id}-constraint`,
      kind: "constraint",
      title: localized("Constraint", "ข้อจำกัด", "约束"),
      body: citySpecificConstraint(city, context),
    },
    {
      id: `${city.id}-warning`,
      kind: "implementation_warning",
      title: localized("Implementation warning", "คำเตือนเชิงปฏิบัติ", "实施警告"),
      body: citySpecificWarning(city),
    },
    {
      id: `${city.id}-lesson`,
      kind: "exportable_lesson",
      title: localized("Exportable lesson", "บทเรียนที่ส่งออกได้", "可输出经验"),
      body: citySpecificLesson(city, context),
    },
  ];
}

function buildExportRows(
  city: SmartCity,
  observations: CityMetricObservation[],
  contextNotes: CityContextNote[],
  recommendations: CityFinanceRecommendation[],
): CityResearchExportRow[] {
  const summaryRow: CityResearchExportRow = {
    city_id: city.id,
    city_name_en: city.nameEn,
    city_name_th: city.nameTh,
    province: city.province,
    fact_type: "summary",
    metric_key_or_recommendation_key: city.status === "registered" ? "assessmentStatus" : "compositeScore",
    value: city.status === "registered" ? "unassessed" : city.compositeScore.toFixed(1),
    unit: city.status === "registered" ? "" : "score",
    source_id: "sciti-index",
    source_url: "",
    observed_at: DEFAULT_VERIFIED_AT,
    confidence: city.dataConfidence ?? "medium",
    version: VERSION,
  };

  const metricRows = observations.map(item => ({
    city_id: city.id,
    city_name_en: city.nameEn,
    city_name_th: city.nameTh,
    province: city.province,
    fact_type: "metric" as const,
    metric_key_or_recommendation_key: item.metricKey,
    value: item.metricValueText ?? "",
    unit: item.unit ?? "",
    source_id: item.sourceId,
    source_url: item.sourceUrl,
    observed_at: item.observedAt,
    confidence: String(item.confidence),
    version: item.version,
    metric_label: isInvestmentMetric(item.metricKey) ? item.label.en : undefined,
    period_label: isInvestmentMetric(item.metricKey) ? item.periodLabel : undefined,
    metric_scope: item.metricKey === "gppPerCapita" ? "provincial output per resident"
      : item.metricKey === "landPriceBaht" ? getLandPriceNote(city.province, "en")
      : item.metricKey === "fdiInflow" ? "unverified scope and measure" : undefined,
  }));

  const contextRows = contextNotes.map(note => ({
    city_id: city.id,
    city_name_en: city.nameEn,
    city_name_th: city.nameTh,
    province: city.province,
    fact_type: "context" as const,
    metric_key_or_recommendation_key: note.kind,
    value: note.body.en,
    unit: "",
    source_id: "sciti-curation",
    source_url: "",
    observed_at: DEFAULT_VERIFIED_AT,
    confidence: "0.8",
    version: VERSION,
  }));

  const recommendationRows = (city.status === "registered" ? [] : recommendations).flatMap(recommendation =>
    recommendation.supports.map(support => ({
      city_id: city.id,
      city_name_en: city.nameEn,
      city_name_th: city.nameTh,
      province: city.province,
      fact_type: "recommendation" as const,
      metric_key_or_recommendation_key: recommendation.instrumentId,
      value: `${recommendation.instrumentName} (SCITI research screen; local project feasibility unverified): ${support.summary}`,
      unit: "",
      source_id: support.sourceId,
      source_url: support.sourceUrl,
      observed_at: support.observedAt,
      confidence: String(support.confidence),
      version: VERSION,
    })),
  );

  return [summaryRow, ...metricRows, ...contextRows, ...recommendationRows];
}

function buildCitySummary(
  city: SmartCity,
  observations: CityMetricObservation[],
  financeProfile: CityFinanceProfile,
  recommendations: CityFinanceRecommendation[],
  exportRows: CityResearchExportRow[],
  evidenceCount: number,
  context?: CityContext,
): CitySummaryDTO {
  const latestObservedAt = latestDate([
    ...observations.map(item => item.observedAt),
    ...recommendations.flatMap(item => item.supports.map(support => support.observedAt)),
  ]);
  const provenanceCount = observations.length + recommendations.reduce((sum, item) => sum + item.supports.length, 0);
  const dataConfidenceScore = computeDataConfidenceScore({
    metrics: city.metrics,
    provenanceCount,
    latestObservedAt,
  });

  return {
    ...city,
    assessmentStatus: city.status === "registered" ? "unassessed" : "curated_estimate",
    provenance: BASELINE_PROVENANCE,
    rawMetricUnits: { population: "thousand people", laborForce: "thousand people", fdiInflow: "million THB" },
    dataConfidence: applyEvidenceConfidenceCap(classifyDataConfidence(dataConfidenceScore), evidenceCount, city.status),
    keyMetrics: buildKeyMetrics(city, observations),
    shortTailoredNote: buildShortTailoredNote(city, context),
    financeSignal: buildFinanceSignal(city, financeProfile, recommendations),
    exportReady: city.status !== "registered" && recommendations.length > 0 && exportRows.length >= 6,
    freshness: {
      latestObservedAt,
      lastVerifiedAt: DEFAULT_VERIFIED_AT,
    },
    provenanceCount,
  };
}

function buildCityDetail(city: SmartCity): CityDetailBuild {
  const context = cityContexts[city.id];
  const evidence = getEvidenceForCity(city.id);
  const metricObservations = buildMetricObservations(city);
  const financeProfile = buildFinanceProfile(city, evidence, context);
  const deliveryProfile = buildDeliveryProfile(city, financeProfile, metricObservations);
  const recommendations = buildFinanceRecommendations(city, financeProfile, metricObservations, evidence);
  const contextNotes = buildContextNotes(city, context);
  const exportRows = buildExportRows(city, metricObservations, contextNotes, recommendations);
  const summary = buildCitySummary(
    city,
    metricObservations,
    financeProfile,
    recommendations,
    exportRows,
    evidence.length,
    context,
  );

  const detail: CityDetailDTO = {
    ...summary,
    metricBlocks: buildMetricBlocks(city, metricObservations),
    contextNotes,
    deliveryProfile,
    financeProfile,
    financeRecommendations: recommendations,
    financeInstrumentCatalog: FINANCE_INSTRUMENTS,
    evidenceItems: evidence,
    dataRails: buildDataRails(city),
    exportMetadata: {
      latestObservedAt: summary.freshness.latestObservedAt,
      lastVerifiedAt: summary.freshness.lastVerifiedAt,
      provenanceCount: summary.provenanceCount,
      summaryCsvUrl: "/api/exports/cities-summary.csv",
      factsCsvUrl: "/api/exports/city-facts.csv",
      cityCsvUrl: `/api/cities/${city.id}/export.csv`,
    },
  };

  return { summary, detail, exportRows };
}

const CITY_BUILDS: CityDetailBuild[] = allCities.map(buildCityDetail);
const CITY_DETAIL_LOOKUP = new Map(CITY_BUILDS.map(build => [build.detail.id, build.detail]));
const CITY_SUMMARY_LOOKUP = new Map(CITY_BUILDS.map(build => [build.summary.id, build.summary]));
const CITY_EXPORT_ROW_LOOKUP = new Map(CITY_BUILDS.map(build => [build.detail.id, build.exportRows]));

export function escapeCsvField(value: string): string {
  // Excel treats a leading = + @ or a non-numeric leading - as a formula.
  // Keep genuine negative numbers numeric; neutralize everything else.
  const formula = /^[=+@\t\r\n]/.test(value) || (value.startsWith("-") && !/^-\d+(?:\.\d+)?$/.test(value));
  const text = formula ? `'${value}` : value;
  if (/[",\n\r]/.test(text) || text !== value) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

function toCsv<Row extends Record<string, string>>(rows: Row[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  return [
    headers.join(","),
    ...rows.map(row => headers.map(header => escapeCsvField(row[header] ?? "")).join(",")),
  ].join("\n");
}

export function getCityFinanceInstrumentCatalog(): FinanceInstrumentSeed[] {
  return FINANCE_INSTRUMENTS;
}

/**
 * The wire shape. An unassessed (registered) city has no assessment, so the public API carries no
 * score, composite, tier or finance signal for it: those fields hold in-bundle placeholders that
 * the UI already labels "Unassessed" and the CSV exports already blank. Sending them as numbers
 * made a placeholder sortable and filterable as if it were a result. The UI restores its own
 * placeholders after the fetch (cityApi.ts); nothing here is a number a client could mistake.
 */
export type PublicCity<T extends CitySummaryDTO> = Omit<T, "scores" | "compositeScore" | "tier" | "financeSignal"> & {
  scores: CityScores | null;
  compositeScore: number | null;
  tier: CityTier | null;
  financeSignal: CityFinanceSignal | null;
};

export function toPublicCity<T extends CitySummaryDTO>(city: T): PublicCity<T> {
  if (city.assessmentStatus !== "unassessed") return city as unknown as PublicCity<T>;
  // Finance and delivery profiles and recommendations are all computed from the placeholder
  // pillar scores and tier, so a detail record withholds them whole rather than field by field.
  const isDetail = "financeProfile" in city;
  return {
    ...city,
    scores: null,
    compositeScore: null,
    tier: null,
    financeSignal: null,
    ...(isDetail ? { financeProfile: null, deliveryProfile: null, financeRecommendations: [] } : {}),
  } as unknown as PublicCity<T>;
}

export function getPublicCityDetail(cityId: string): PublicCity<CityDetailDTO> | undefined {
  const detail = CITY_DETAIL_LOOKUP.get(cityId);
  return detail ? toPublicCity(detail) : undefined;
}

export function getCitySummaries(): CitySummaryDTO[] {
  return CITY_BUILDS.map(build => build.summary);
}

export function getCitySummaryById(cityId: string): CitySummaryDTO | undefined {
  return CITY_SUMMARY_LOOKUP.get(cityId);
}

export function getCityDetail(cityId: string): CityDetailDTO | undefined {
  return CITY_DETAIL_LOOKUP.get(cityId);
}

export function getCityFactsRows(cityId?: string): CityResearchExportRow[] {
  if (cityId) {
    return CITY_EXPORT_ROW_LOOKUP.get(cityId) ?? [];
  }
  return CITY_BUILDS.flatMap(build => build.exportRows);
}

export function getCitySummariesCsv(): string {
  return toCsv(getCitySummaries().map(city => ({
    id: city.id,
    name_en: city.nameEn,
    name_th: city.nameTh,
    province: city.province,
    region: city.region,
    status: city.status,
    reality: city.reality,
    tier: city.assessmentStatus === "unassessed" ? "" : city.tier,
    composite_score: city.assessmentStatus === "unassessed" ? "" : city.compositeScore.toFixed(1),
    data_confidence: city.dataConfidence ?? "medium",
    lead_mechanism: city.assessmentStatus === "unassessed" ? "" : city.financeSignal.leadInstrumentName,
    lead_note: city.assessmentStatus === "unassessed" ? "" : city.financeSignal.line.en,
    readiness_score: city.assessmentStatus === "unassessed" ? "" : String(city.financeSignal.readinessScore),
    latest_observed_at: city.freshness.latestObservedAt,
    last_verified_at: city.freshness.lastVerifiedAt,
    provenance_count: String(city.provenanceCount),
    export_ready: city.exportReady ? "true" : "false",
    input_basis: city.provenance.inputBasis,
    locally_verified: String(city.provenance.locallyVerified),
    confidence_basis: city.provenance.confidenceBasis,
    date_basis: city.provenance.dateBasis,
    geographic_scope: city.provenance.geographicScope,
    assessment_status: city.assessmentStatus,
  })));
}

export function getCityFactsCsv(cityId?: string): string {
  return toCsv(getCityFactsRows(cityId).map(row => ({
    city_id: row.city_id,
    city_name_en: row.city_name_en,
    city_name_th: row.city_name_th,
    province: row.province,
    fact_type: row.fact_type,
    metric_key_or_recommendation_key: row.metric_key_or_recommendation_key,
    value: row.value,
    unit: row.unit,
    source_id: row.source_id,
    source_url: row.source_url,
    observed_at: row.observed_at,
    confidence: row.confidence,
    version: row.version,
    input_basis: BASELINE_PROVENANCE.inputBasis,
    locally_verified: String(BASELINE_PROVENANCE.locallyVerified),
    confidence_basis: BASELINE_PROVENANCE.confidenceBasis,
    date_basis: BASELINE_PROVENANCE.dateBasis,
    geographic_scope: BASELINE_PROVENANCE.geographicScope,
    metric_label: row.metric_label ?? "",
    period_label: row.period_label ?? "",
    metric_scope: row.metric_scope ?? "",
  })));
}

export function getCitiesApiPayload(options?: {
  status?: "all" | CityStatus;
  tier?: "all" | CityTier;
  sort?: "composite" | ScoringPillar;
}): PublicCity<CitySummaryDTO>[] {
  return filterCitySummaries(getCitySummaries().map(toPublicCity), options);
}

export function getCityExternalResearchLinks(city: SmartCity): Array<{ label: string; url: string }> {
  return [
    { label: "City Data Platform", url: getCityDataUrl(city.nameEn) },
    { label: "Open Government Data", url: getOpenDataSearchUrl(city.province) },
    { label: "BOI provincial investment", url: getBOIInvestmentUrl(city.province) },
    { label: "Air quality dashboard", url: getAirQualityUrl() },
  ];
}
