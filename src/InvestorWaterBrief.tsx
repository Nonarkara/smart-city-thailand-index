import { useState } from "react";
import { translate } from "./cityPresentation";
import { shortlistPath, type WATER_CITIES } from "./investorShortlist";
import { toAppPath } from "./routing";
import type { Locale } from "./types";
import "./investorWaterBrief.css";

type WaterCityId = typeof WATER_CITIES[number];

const records = {
  phuket: {
    name: { en: "Phuket", th: "ภูเก็ต", zh: "普吉" },
    office: { en: "PWA Phuket branch", th: "กปภ. สาขาภูเก็ต", zh: "地方供水局普吉分局" },
    scope: { en: "Phuket province · raw-water planning", th: "จังหวัดภูเก็ต · การวางแผนน้ำดิบ", zh: "普吉府 · 原水规划" },
    fact: {
      en: "The branch and Phuket Irrigation met to plan raw-water supply for the 2027 dry season and assess three reservoirs.",
      th: "กปภ. สาขาภูเก็ตหารือกับโครงการชลประทานภูเก็ตเพื่อวางแผนน้ำดิบสำหรับฤดูแล้งปี 2570 และประเมินน้ำในอ่างเก็บน้ำ 3 แห่ง",
      zh: "普吉分局与普吉灌溉项目部门会商，为2027年旱季规划原水供应，并评估三座水库。",
    },
    next: {
      en: "Ask the branch for the agreed dry-season allocation plan and the service-area map for your site.",
      th: "ขอแผนจัดสรรน้ำฤดูแล้งที่ตกลงร่วมกันและแผนที่เขตบริการ ณ ที่ตั้งโครงการจาก กปภ. สาขาภูเก็ต",
      zh: "向普吉分局索取商定的旱季配水计划，以及项目地块的供水服务区地图。",
    },
    date: "2026-12-03",
    url: "https://www.pwa.co.th/news/view/201173",
  },
  "nakhon-si-thammarat": {
    name: { en: "Nakhon Si Thammarat", th: "นครศรีธรรมราช", zh: "那空是贪玛叻" },
    office: { en: "Municipal waterworks office", th: "สำนักการประปา เทศบาลนครนครศรีธรรมราช", zh: "那空是贪玛叻市供水办公室" },
    scope: { en: "Municipal programme · listed communities", th: "โครงการเทศบาล · ชุมชนตามประกาศ", zh: "市政项目 · 公告所列社区" },
    fact: {
      en: "The municipal waterworks office scheduled community visits to check water quality and hear service complaints in April 2024.",
      th: "สำนักการประปาเทศบาลกำหนดลงพื้นที่ชุมชนในเดือนเมษายน 2567 เพื่อตรวจคุณภาพน้ำและรับฟังปัญหาการให้บริการ",
      zh: "市供水办公室安排于2024年4月走访社区，检查水质并听取供水问题反馈。",
    },
    next: {
      en: "Ask the municipal office for the latest water-quality results, service-area map and approved works schedule.",
      th: "ขอผลตรวจคุณภาพน้ำล่าสุด แผนที่เขตบริการ และแผนงานปรับปรุงที่ได้รับอนุมัติจากสำนักการประปาเทศบาล",
      zh: "向市供水办公室索取最新水质检测结果、服务区地图和获批的工程时间表。",
    },
    date: "2024-04-01",
    url: "https://nakhoncity.org/news_detail.php?sId=4093",
  },
} satisfies Record<WaterCityId, { name: Record<Locale, string>; office: Record<Locale, string>; scope: Record<Locale, string>; fact: Record<Locale, string>; next: Record<Locale, string>; date: string; url: string }>;

export default function InvestorWaterBrief({ locale, ids, focus, onFocus }: {
  locale: Locale;
  ids: readonly string[];
  focus: boolean;
  onFocus: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "unavailable">("idle");
  const t = (copy: Record<Locale, string>) => translate(locale, copy);
  const selected = ids.map(id => records[id as WaterCityId]);
  const briefUrl = new URL(toAppPath(shortlistPath(ids, true)), window.location.origin).href;
  const instructions = t({
    en: "Ask for the service boundary first. Then ask what’s funded.",
    th: "ถามเขตบริการก่อน แล้วค่อยถามว่างานไหนได้งบแล้ว",
    zh: "先问供水服务范围，再问哪些工程已有资金。",
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(briefUrl);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("unavailable");
    }
  }

  return (
    <section className="investor-water-brief" aria-labelledby="investor-water-title">
      <header className="investor-water-header">
        <h1 id="investor-water-title">{t({ en: "Where should I start on water services?", th: "จะเริ่มตรวจสอบเรื่องน้ำประปาที่ไหน?", zh: "供水尽调从哪里开始？" })}</h1>
        <div className="investor-water-actions">
          <button type="button" className="filter-chip" aria-expanded={!focus} aria-controls="compare-dashboard" onClick={onFocus}>
            {focus ? t({ en: "Full comparison", th: "เปรียบเทียบฉบับเต็ม", zh: "完整对比" }) : t({ en: "Focus on next steps", th: "เน้นขั้นตอนต่อไป", zh: "聚焦下一步" })}
          </button>
          <button type="button" className="filter-chip" onClick={copyLink}>
            {t({ en: "Copy link", th: "คัดลอกลิงก์", zh: "复制链接" })}
          </button>
          <button type="button" className="filter-chip" onClick={() => window.print()}>
            {t({ en: "Print brief", th: "พิมพ์สรุป", zh: "打印简报" })}
          </button>
        </div>
        <span role="status" className="investor-water-copy-status">{copyStatus === "copied" && t({ en: "Link copied", th: "คัดลอกลิงก์แล้ว", zh: "链接已复制" })}</span>
        {copyStatus === "unavailable" && <input className="investor-water-copy-field" aria-label={t({ en: "Shareable comparison link", th: "ลิงก์เปรียบเทียบสำหรับแชร์", zh: "可分享的对比链接" })} value={briefUrl} readOnly onFocus={event => event.currentTarget.select()} />}
      </header>
      <table className="investor-water-table">
        <thead><tr>{selected.map(record => <th scope="col" key={record.url}>{t(record.name)}</th>)}</tr></thead>
        <tbody>
          <tr>{selected.map(record => <td key={record.url}>
            <strong>{t(record.office)}</strong>
            <div className="investor-water-scope">{t(record.scope)}</div>
            <p>{t(record.fact)}</p>
            <a href={record.url}>{t({ en: "Operator record", th: "เอกสารผู้ให้บริการ", zh: "运营方记录" })} · <time dateTime={record.date}>{record.date}</time> ↗</a>
          </td>)}</tr>
          <tr>{selected.map(record => <td className="investor-water-next" key={record.url}>
            <strong>{t({ en: "Request next", th: "เอกสารที่ควรขอ", zh: "下一步索取" })}</strong>
            <p>{t(record.next)}</p>
          </td>)}</tr>
        </tbody>
      </table>
      <p className="investor-water-limit">{t({
        en: "Site capacity and procurement stage remain unverified for both places.",
        th: "ทั้งสองแห่งยังต้องยืนยันกำลังให้บริการ ณ ที่ตั้งโครงการและขั้นตอนจัดซื้อจัดจ้าง",
        zh: "两地的地块供水能力与采购阶段仍待核实。",
      })}</p>
      <figure className="investor-water-guide">
        <img src={toAppPath("/nong-plub/nong-plub-invest-crayon.webp")} alt="" width="220" height="260" />
        <figcaption><span className="mascot-hand">{instructions}</span><small>{t({ en: "Nong Plub", th: "น้องพลับ", zh: "小普" })}</small></figcaption>
      </figure>
      <p className="investor-water-return">{t({ en: "Reopen comparison", th: "เปิดการเปรียบเทียบอีกครั้ง", zh: "重新打开对比" })} <a href={briefUrl}>{briefUrl}</a></p>
    </section>
  );
}
