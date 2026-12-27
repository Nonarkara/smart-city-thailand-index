import type { Locale } from "./types";

// The API carries these support notes in English only. Shown text follows the reader's language;
// a note missing here (a source title, for example) is shown as recorded.
const COPY: Record<string, { th: string; zh: string }> = {
  "Economic output is contextual. Check project-level demand and willingness to pay.": { th: "ผลผลิตทางเศรษฐกิจเป็นเพียงบริบท ต้องตรวจความต้องการและความเต็มใจจ่ายในระดับโครงการ", zh: "经济产出仅为背景，须核查项目层面的需求与支付意愿。" },
  "Economic output is contextual. Check municipal accounts and debt-service capacity.": { th: "ผลผลิตทางเศรษฐกิจเป็นเพียงบริบท ต้องตรวจบัญชีเทศบาลและความสามารถชำระหนี้", zh: "经济产出仅为背景，须核查市政账目与偿债能力。" },
  "Economic output is contextual. Check land ownership, local prices and statutory authority.": { th: "ผลผลิตทางเศรษฐกิจเป็นเพียงบริบท ต้องตรวจกรรมสิทธิ์ที่ดิน ราคาในพื้นที่ และอำนาจตามกฎหมาย", zh: "经济产出仅为背景，须核查土地权属、当地价格与法定权限。" },
  "Population gives a sense of scale. Check municipal accounts for recurring revenue.": { th: "จำนวนประชากรบอกขนาดของเมือง ต้องตรวจรายได้ประจำจากบัญชีเทศบาล", zh: "人口反映规模，经常性收入须查市政账目。" },
  "Environmental stress is measurable, so the green capex case is auditable.": { th: "แรงกดดันด้านสิ่งแวดล้อมวัดได้ เหตุผลของการลงทุนสีเขียวจึงตรวจสอบได้", zh: "环境压力可以测量，绿色投资的理由因此可供审计。" },
  "Land and resilience conditions shape green project urgency.": { th: "สภาพที่ดินและความยืดหยุ่นกำหนดความเร่งด่วนของโครงการสีเขียว", zh: "土地与韧性条件决定绿色项目的紧迫程度。" },
  "The city has enough demand to justify blended rather than pure grant finance.": { th: "เมืองมีความต้องการมากพอสำหรับการเงินแบบผสม ไม่ต้องพึ่งเงินให้เปล่าทั้งหมด", zh: "城市需求足以支撑混合融资，而非单纯依赖赠款。" },
  "Outcome-based contracts make sense where performance can be metered.": { th: "สัญญาที่จ่ายตามผลลัพธ์เหมาะกับงานที่วัดผลได้", zh: "绩效可计量之处，适合采用按成果付费的合同。" },
  "Green coverage provides a resilience baseline for outcome measurement.": { th: "พื้นที่สีเขียวเป็นค่าตั้งต้นด้านความยืดหยุ่นสำหรับวัดผลลัพธ์", zh: "绿地覆盖为衡量成果提供韧性基线。" },
  "Measured environmental pressure supports concessional co-finance.": { th: "แรงกดดันด้านสิ่งแวดล้อมที่วัดได้สนับสนุนการร่วมทุนแบบเงื่อนไขผ่อนปรน", zh: "已测得的环境压力支持优惠性联合融资。" },
  "City scale shapes the right size for first-phase technical support.": { th: "ขนาดเมืองกำหนดขนาดที่เหมาะสมของความช่วยเหลือทางเทคนิคระยะแรก", zh: "城市规模决定首期技术支持的适当体量。" },
  "Population scale affects the public-good case for grant funding.": { th: "ขนาดประชากรมีผลต่อเหตุผลด้านประโยชน์สาธารณะของเงินให้เปล่า", zh: "人口规模影响以公共利益申请赠款的理由。" },
  "Measured externalities justify public funding for core resilience.": { th: "ผลกระทบภายนอกที่วัดได้เป็นเหตุผลให้ใช้เงินรัฐเพื่อความยืดหยุ่นพื้นฐาน", zh: "已测得的外部影响支持以公共资金投入核心韧性。" },
  "Small scale supports pooled rather than bespoke procurement.": { th: "เมืองขนาดเล็กเหมาะกับการจัดซื้อร่วมมากกว่าการสั่งทำเฉพาะเมือง", zh: "规模较小，宜联合采购而非单独定制。" },
  "Strong urban value supports recycling mature public assets.": { th: "มูลค่าเมืองที่สูงสนับสนุนการหมุนเวียนทรัพย์สินสาธารณะที่เติบโตเต็มที่แล้ว", zh: "较高的城市价值支持盘活成熟公共资产。" },
  "Economic productivity is the baseline support row.": { th: "ผลิตภาพทางเศรษฐกิจเป็นข้อมูลสนับสนุนตั้งต้น", zh: "经济生产率为基线支撑数据。" },
  "Registry status only: use this as a project-definition signal, not live deployment evidence.": { th: "เป็นเพียงสถานะในทะเบียน ใช้กำหนดโครงการได้ แต่ไม่ใช่หลักฐานว่าใช้งานจริงแล้ว", zh: "仅为登记状态，可用于界定项目，不能证明已实际部署。" },
};

export const financeSupportText = (summary: string, locale: Locale) => (locale === "en" ? summary : COPY[summary]?.[locale] ?? summary);
