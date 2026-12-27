// ---------------------------------------------------------------------------
// Invest City Directory — data-driven investor value propositions for every city
// ---------------------------------------------------------------------------

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { allCities } from "./cityData.ts";
import { getInvestorPitchForLocale } from "./cityInvestorPitch.ts";
import { getCityName, getDistinctProvinceName, getProvinceName, translate } from "./cityPresentation";
import { TIER_LABELS } from "./types.ts";
import type { Locale, SmartCity } from "./types.ts";
import { isWaterPair, MAX_SHORTLIST_CITIES, readShortlist, shortlistPath } from "./investorShortlist";
import { toAppPath } from "./routing";
import "./investorWaterBrief.css";

interface Props {
  locale: Locale;
  onNavigate: (path: string) => void;
}

type FilterTier = "all" | "alpha" | "beta" | "gamma";
type FilterRegion = "all" | SmartCity["region"];
type SortBy = "score" | "investability" | "name";

const REGION_LABELS: Record<SmartCity["region"] | "all", Record<Locale, string>> = {
  all: { en: "All regions", th: "ทุกภาค", zh: "所有地区" },
  north: { en: "North", th: "ภาคเหนือ", zh: "北部" },
  northeast: { en: "Northeast", th: "ภาคตะวันออกเฉียงเหนือ", zh: "东北部" },
  central: { en: "Central", th: "ภาคกลาง", zh: "中部" },
  east: { en: "East", th: "ภาคตะวันออก", zh: "东部" },
  south: { en: "South", th: "ภาคใต้", zh: "南部" },
  bangkok: { en: "Bangkok", th: "กรุงเทพฯ", zh: "曼谷" },
};

const TIER_FILTERS: FilterTier[] = ["all", "alpha", "beta", "gamma"];
const REGION_FILTERS: FilterRegion[] = ["all", "bangkok", "central", "east", "north", "northeast", "south"];

// ponytail: hardcoded — these are the cities with the richest curated context
const PAGE_SIZE = 12;
const cityIds = new Set(allCities.map(city => city.id));
const SPOTLIGHT_IDS = ["nakhon-si-thammarat", "phuket", "samyan", "chiang-mai-old-town"];

export default function InvestCityDirectory({ locale, onNavigate }: Props) {
  const [saved] = useState(() => {
    const state = window.history.state;
    return state?.investDirectory as { tier: FilterTier; region: FilterRegion; sort: SortBy; query: string; page: number; scroll: number; focus: string; filtersOpen?: boolean }
      | undefined;
  });
  const [tierFilter, setTierFilter] = useState<FilterTier>(saved?.tier ?? "all");
  const [regionFilter, setRegionFilter] = useState<FilterRegion>(saved?.region ?? "all");
  const [sortBy, setSortBy] = useState<SortBy>(saved?.sort ?? "score");
  const [query, setQuery] = useState(saved?.query ?? "");
  const [page, setPage] = useState(saved?.page ?? 0);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const selectedListRef = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    if (!saved) return;
    const target = document.getElementById(saved.focus);
    target?.closest("details")?.setAttribute("open", "");
    (target ?? resultsRef.current)?.focus({ preventScroll: true });
    if (saved.scroll) window.scrollTo(0, saved.scroll);
  }, [saved]);

  const remember = (focus: string) => {
    window.history.replaceState({
      ...window.history.state,
      investDirectory: { tier: tierFilter, region: regionFilter, sort: sortBy, query, page, scroll: window.scrollY, focus, filtersOpen: document.querySelector(".atlas-filters")?.hasAttribute("open") },
    }, "");
  };
  const openDossier = (path: string, focus: string) => {
    remember(focus);
    onNavigate(path);
  };

  const [selectedIds, setSelectedIds] = useState(() => readShortlist(new URLSearchParams(window.location.search), cityIds));

  const toggleCity = (id: string) => {
    const next = selectedIds.includes(id) ? selectedIds.filter(cityId => cityId !== id) : [...selectedIds, id];
    if (next.length > MAX_SHORTLIST_CITIES) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("city");
    next.forEach(cityId => url.searchParams.append("city", cityId));
    window.history.replaceState(window.history.state, "", url);
    setSelectedIds(next);
  };

  const removeSelected = (id: string) => {
    toggleCity(id);
    requestAnimationFrame(() => (selectedListRef.current?.querySelector("button") ?? searchRef.current)?.focus());
  };

  const compareLink = shortlistPath(selectedIds, isWaterPair(selectedIds), locale);

  const spotlight = useMemo(
    () => SPOTLIGHT_IDS.flatMap(id => allCities.filter(c => c.id === id)),
    [],
  );

  const filtered = useMemo(() => {
    let list = allCities.filter(c => {
      if (tierFilter !== "all" && (c.status === "registered" || c.tier !== tierFilter)) return false;
      if (regionFilter !== "all" && c.region !== regionFilter) return false;
      const needle = query.normalize("NFKC").trim().toLowerCase();
      return !needle || [c.id, c.nameEn, c.nameTh, ...(["en", "th", "zh"] as Locale[]).flatMap(language => [getCityName(c, language), getProvinceName(c, language)])]
        .some(value => value.normalize("NFKC").toLowerCase().includes(needle));
    });

    list = [...list].sort((a, b) => {
      if (sortBy === "name") return getCityName(a, locale).localeCompare(getCityName(b, locale), locale);
      const assessmentOrder = Number(a.status === "registered") - Number(b.status === "registered");
      if (assessmentOrder) return assessmentOrder;
      if (a.status === "registered") return getCityName(a, locale).localeCompare(getCityName(b, locale), locale);
      if (sortBy === "investability") {
        const pa = getInvestorPitchForLocale(a, locale);
        const pb = getInvestorPitchForLocale(b, locale);
        return (pb.tags?.length ?? 0) - (pa.tags?.length ?? 0) || b.compositeScore - a.compositeScore;
      }
      return b.compositeScore - a.compositeScore;
    });

    return list;
  }, [tierFilter, regionFilter, sortBy, locale, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const shown = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const changePage = (next: number) => {
    setPage(next);
    resultsRef.current?.scrollIntoView({ block: "start" });
    resultsRef.current?.focus({ preventScroll: true });
  };

  const controlsLabel = {
    en: "Filter & sort",
    th: "กรองและเรียงลำดับ",
    zh: "筛选与排序",
  };

  const sortOptions: Record<SortBy, Record<Locale, string>> = {
    score: { en: "SCITI score", th: "คะแนน SCITI", zh: "SCITI评分" },
    investability: { en: "Research tag count", th: "จำนวนป้ายงานวิจัย", zh: "研究标签数量" },
    name: { en: "Name", th: "ชื่อ", zh: "名称" },
  };

  const countLabel = {
    en: filtered.length ? `${currentPage * PAGE_SIZE + 1}–${Math.min((currentPage + 1) * PAGE_SIZE, filtered.length)} of ${filtered.length} cities` : "No cities match",
    th: filtered.length ? `${currentPage * PAGE_SIZE + 1}–${Math.min((currentPage + 1) * PAGE_SIZE, filtered.length)} จาก ${filtered.length} เมือง` : "ไม่พบเมืองที่ตรงกัน",
    zh: filtered.length ? `第 ${currentPage * PAGE_SIZE + 1}–${Math.min((currentPage + 1) * PAGE_SIZE, filtered.length)} 座，共 ${filtered.length} 座城市` : "没有匹配的城市",
  };

  return (
    <section id="investment-directory" className="section reveal visible">
      <h2>{translate(locale, {
        en: "Find cities to compare",
        th: "ค้นหาเมืองเพื่อเปรียบเทียบ",
        zh: "查找要对比的城市",
      })}</h2>
      {/* The directory task comes before optional long-form featured reading. */}
      <div className="investment-atlas-controls" role="group" aria-label={translate(locale, controlsLabel)} style={{ display: "flex", flexWrap: "wrap", gap: ".5rem .75rem", alignItems: "end", marginBlock: "1rem" }}>
        <label style={{ flex: "1 1 16rem", display: "grid", gap: ".25rem" }}>
          {translate(locale, { en: "Search city or province", th: "ค้นหาเมืองหรือจังหวัด", zh: "搜索城市或府" })}
          <input ref={searchRef} type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} style={{ minHeight: "44px", width: "100%", padding: "0 .5rem", font: "400 var(--text-body) var(--font)", border: "1px solid var(--4)", background: "var(--paper)", color: "var(--ink)" }} />
        </label>
        <details className="atlas-filters" open={saved?.filtersOpen}>
          <summary>{translate(locale, controlsLabel)}</summary>
          <div className="atlas-filter-fields">
            <label style={{ display: "grid", gap: ".25rem" }}>
              {translate(locale, { en: "Tier", th: "ระดับ", zh: "层级" })}
              <select aria-label={translate(locale, { en: "Tier", th: "ระดับ", zh: "层级" })} value={tierFilter} onChange={event => { setTierFilter(event.target.value as FilterTier); setPage(0); }} style={{ minHeight: "44px", maxWidth: "100%", font: "400 var(--text-body) var(--font)", background: "var(--paper)", color: "var(--ink)", border: "1px solid var(--4)" }}>
                {TIER_FILTERS.map(tier => <option key={tier} value={tier}>{tier === "all" ? translate(locale, { en: "All tiers", th: "ทุกระดับ", zh: "所有层级" }) : TIER_LABELS[locale][tier]}</option>)}
              </select>
            </label>
            <label style={{ display: "grid", gap: ".25rem" }}>
              {translate(locale, { en: "Region", th: "ภูมิภาค", zh: "地区" })}
              <select aria-label={translate(locale, { en: "Region", th: "ภูมิภาค", zh: "地区" })} value={regionFilter} onChange={event => { setRegionFilter(event.target.value as FilterRegion); setPage(0); }} style={{ minHeight: "44px", maxWidth: "100%", font: "400 var(--text-body) var(--font)", background: "var(--paper)", color: "var(--ink)", border: "1px solid var(--4)" }}>
                {REGION_FILTERS.map(region => <option key={region} value={region}>{translate(locale, REGION_LABELS[region])}</option>)}
              </select>
            </label>
            <label style={{ display: "grid", gap: ".25rem" }}>
              {translate(locale, { en: "Sort cities", th: "เรียงเมือง", zh: "城市排序" })}
              <select aria-label={translate(locale, { en: "Sort cities", th: "เรียงเมือง", zh: "城市排序" })} value={sortBy} onChange={event => { setSortBy(event.target.value as SortBy); setPage(0); }} style={{ minHeight: "44px", maxWidth: "100%", font: "400 var(--text-body) var(--font)", background: "var(--paper)", color: "var(--ink)", border: "1px solid var(--4)" }}>
                {(["score", "investability", "name"] as SortBy[]).map(sort => <option key={sort} value={sort}>{translate(locale, sortOptions[sort])}</option>)}
              </select>
            </label>
          </div>
        </details>
      </div>
      {selectedIds.length > 0 && <div className="investor-shortlist-toolbar">
        {selectedIds.length >= 2 && <a id="invest-compare-selected" href={toAppPath(compareLink)} onClick={() => remember("invest-compare-selected")}>
          {translate(locale, { en: "Compare selected cities", th: "เปรียบเทียบเมืองที่เลือก", zh: "对比所选城市" })} ({selectedIds.length}) →
        </a>}
        {selectedIds.length === 1 && <span role="status">{translate(locale, { en: "Choose one more city", th: "เลือกอีกหนึ่งเมือง", zh: "再选一座城市" })}</span>}
        <ul ref={selectedListRef} className="invest-selected" aria-label={translate(locale, { en: "Selected cities", th: "เมืองที่เลือก", zh: "已选城市" })}>
          {selectedIds.map(id => {
            const city = allCities.find(record => record.id === id)!;
            const name = getCityName(city, locale);
            return <li key={id}><button type="button" className="filter-chip" onClick={() => removeSelected(id)}
              aria-label={translate(locale, { en: `Remove ${name}`, th: `นำ ${name} ออก`, zh: `移除 ${name}` })}>{name} ×</button></li>;
          })}
        </ul>
      </div>}
      <h3 ref={resultsRef} tabIndex={-1} className="investment-atlas-count" style={{ scrollMarginTop: "80px", marginBlock: ".75rem" }} aria-live="polite">{translate(locale, countLabel)}</h3>

      {/* Cards */}
      <div className="investment-atlas-results">
        {shown.map(city => (
          <CityCard key={city.id} city={city} locale={locale} onNavigate={openDossier} selected={selectedIds.includes(city.id)} onToggle={() => toggleCity(city.id)} full={selectedIds.length >= MAX_SHORTLIST_CITIES} />
        ))}
      </div>
      {filtered.length > PAGE_SIZE && <nav aria-label={translate(locale, { en: "Investment Atlas pages", th: "หน้าแอตลาสการลงทุน", zh: "投资图谱分页" })} style={{ display: "flex", gap: ".75rem", alignItems: "center", flexWrap: "wrap", marginBlock: "1rem" }}>
        <button type="button" className="ghost-button" disabled={currentPage === 0} onClick={() => changePage(currentPage - 1)}>{translate(locale, { en: "Previous cities", th: "เมืองก่อนหน้า", zh: "上一页城市" })}</button>
        <span>{translate(locale, { en: `Page ${currentPage + 1} of ${pageCount}`, th: `หน้า ${currentPage + 1} จาก ${pageCount}`, zh: `第 ${currentPage + 1} 页，共 ${pageCount} 页` })}</span>
        <button type="button" className="ghost-button" disabled={currentPage >= pageCount - 1} onClick={() => changePage(currentPage + 1)}>{translate(locale, { en: "Next cities", th: "เมืองถัดไป", zh: "下一页城市" })}</button>
      </nav>}
      {!filtered.length && <button type="button" className="ghost-button" onClick={() => { setQuery(""); setTierFilter("all"); setRegionFilter("all"); setPage(0); }}>{translate(locale, { en: "Clear search and filters", th: "ล้างคำค้นและตัวกรอง", zh: "清除搜索和筛选" })}</button>}
      <p className="section-intro">
        {translate(locale, {
          en: "These are curated research proposals, not verified financing offers or forecasts of returns. Project sizes and suggested instruments are indicative. Compare cities here, then verify local demand, operating evidence, costs, and eligibility with the responsible institution.",
          th: "นี่คือข้อเสนอจากงานวิจัยที่เรียบเรียงไว้ ไม่ใช่ข้อเสนอเงินทุนที่ยืนยันแล้วหรือการพยากรณ์ผลตอบแทน ขนาดโครงการและเครื่องมือที่แนะนำเป็นเพียงแนวทาง ใช้เทียบเมือง แล้วตรวจอุปสงค์ หลักฐานการดำเนินงาน ต้นทุน และสิทธิกับหน่วยงานที่รับผิดชอบ",
          zh: "这些是编辑整理的研究设想，并非经核实的融资要约或回报预测。项目规模及建议工具仅供参考。比较城市后，请向负责机构核查当地需求、运营证据、成本和资格。",
        })}
      </p>

      <details className="investment-atlas-featured" style={{ marginTop: "1rem" }}>
        <summary style={{ minHeight: "44px", cursor: "pointer", paddingBlock: ".5rem" }}>{translate(locale, { en: "Featured research stories (4)", th: "เรื่องวิจัยคัดสรร (4 เมือง)", zh: "精选研究故事（4 座城市）" })}</summary>
        <div style={{ display: "grid", alignItems: "start", gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))", gap: "1rem" }}>
          {spotlight.map(city => <CityCard key={city.id} city={city} locale={locale} onNavigate={openDossier} selected={selectedIds.includes(city.id)} onToggle={() => toggleCity(city.id)} full={selectedIds.length >= MAX_SHORTLIST_CITIES} featured />)}
        </div>
      </details>
    </section>
  );
}

function CityCard({ city, locale, onNavigate, featured, selected, onToggle, full }: {
  city: SmartCity; locale: Locale; onNavigate: (path: string, focus: string) => void; featured?: boolean;
  selected: boolean; onToggle: () => void; full: boolean;
}) {
  const dossierId = `invest-dossier-${featured ? "featured-" : ""}${city.id}`;
  const assessed = city.status !== "registered";
  const pitch = useMemo(() => assessed ? getInvestorPitchForLocale(city, locale) : null, [assessed, city, locale]);
  const identityMeta = [
    getDistinctProvinceName(city, locale),
    assessed ? `SCITI ${city.compositeScore.toFixed(1)}` : translate(locale, { en: "Unassessed", th: "ยังไม่ประเมิน", zh: "待评估" }),
  ].filter(Boolean).join(" · ");
  const addLabel = translate(locale, { en: "Compare", th: "เทียบ", zh: "对比" });
  const compareButton = <button type="button" className="filter-chip atlas-compare-toggle" aria-pressed={selected}
    aria-label={`${addLabel} ${getCityName(city, locale)}`} disabled={full && !selected} onClick={onToggle}>
    {selected && <span aria-hidden="true">✓ </span>}{addLabel}
  </button>;
  if (!pitch) return (
    <article data-atlas-city-id={city.id} className="atlas-row">
      <h3 className="atlas-row-name">{getCityName(city, locale)}</h3>
      <div className="atlas-row-actions">{compareButton}<button type="button" id={dossierId} className="atlas-row-open" onClick={() => onNavigate(`/city/${city.id}`, dossierId)}>
        {translate(locale, { en: "Dossier", th: "แฟ้ม", zh: "档案" })} →
      </button></div>
      <p className="atlas-row-meta">{identityMeta}</p>
    </article>
  );
  const repeatedNamePrefix = [getCityName(city, locale), city.nameEn, city.nameTh]
    .flatMap(name => [" — ", " – ", ": ", "："].map(separator => `${name}${separator}`))
    .find(prefix => pitch.headline.startsWith(prefix));
  const headline = repeatedNamePrefix ? pitch.headline.slice(repeatedNamePrefix.length) : pitch.headline;

  // The full investment story is earned content and every word of it stays.
  // What changes is WHEN it is open. Open 118 times over, each card grew to
  // 966px and /invest ran to 54,618px — a wall of equal-weight blocks with
  // no reading order, which is the exact failure this section exists to
  // fix: finding the city where the capital fits. Optional featured reading
  // and each directory story remain available in named disclosures.
  const story = (
    <>
      <p style={{ font: "400 var(--text-body) var(--font)", color: "var(--2)", lineHeight: 1.6, margin: 0 }}>
        {pitch.whyLook}
      </p>

      <div style={{ borderTop: "1px solid var(--5)", paddingTop: ".6rem", marginTop: ".2rem" }}>
        <p style={{ font: "500 var(--text-body) var(--font)", color: "var(--teal-text)", margin: 0, lineHeight: 1.5 }}>
          {pitch.competitiveEdge}
        </p>
      </div>

      <div>
        <span style={{ font: "700 var(--text-micro) var(--mono)", color: "var(--gold-ink)", textTransform: "uppercase", letterSpacing: ".08em" }}>
          {translate(locale, { en: "Proposal to investigate", th: "ข้อเสนอที่ควรศึกษาต่อ", zh: "待调查的设想" })}
        </span>
        <p style={{ font: "400 var(--text-body) var(--font)", color: "var(--2)", lineHeight: 1.6, margin: ".15rem 0 0" }}>
          {pitch.opportunity}
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".5rem" }}>
        <div>
          <span style={{ font: "700 var(--text-micro) var(--mono)", color: "var(--3)", textTransform: "uppercase", letterSpacing: ".08em" }}>
            {translate(locale, { en: "Possible audience", th: "กลุ่มที่อาจสนใจ", zh: "潜在对象" })}
          </span>
          <p style={{ font: "400 var(--text-body) var(--font)", color: "var(--2)", lineHeight: 1.55, margin: ".15rem 0 0" }}>
            {pitch.idealInvestor}
          </p>
        </div>
        <div>
          <span style={{ font: "700 var(--text-micro) var(--mono)", color: "var(--3)", textTransform: "uppercase", letterSpacing: ".08em" }}>
            {translate(locale, { en: "Risk", th: "ความเสี่ยง", zh: "风险" })}
          </span>
          <p style={{ font: "400 var(--text-body) var(--font)", color: "var(--2)", lineHeight: 1.55, margin: ".15rem 0 0" }}>
            {pitch.riskNote}
          </p>
        </div>
      </div>

      <div style={{ borderTop: "1px solid var(--5)", paddingTop: ".6rem", marginTop: "auto" }}>
        <span style={{ font: "700 var(--text-micro) var(--mono)", color: "var(--ink)", textTransform: "uppercase", letterSpacing: ".08em" }}>
          {translate(locale, { en: "Next step", th: "ขั้นตอนถัดไป", zh: "下一步" })}
        </span>
        <p style={{ font: "400 var(--text-body) var(--font)", color: "var(--2)", lineHeight: 1.6, margin: ".15rem 0 0" }}>
          {pitch.nextStep}
        </p>
      </div>
    </>
  );

  const meta = [
    TIER_LABELS[locale][city.tier],
    identityMeta,
    pitch.investabilityLabel,
    ...pitch.tags.slice(0, 2),
  ].filter(Boolean).join(" · ");

  return (
    <article data-atlas-city-id={city.id} className={featured ? "atlas-row atlas-row-featured" : "atlas-row"}>
      <h3 className="atlas-row-name">{getCityName(city, locale)}</h3>
      <div className="atlas-row-actions">{compareButton}<button
        type="button"
        id={dossierId} className="atlas-row-open"
        aria-label={translate(locale, { en: "Open city dossier →", th: "เปิดแฟ้มเมือง →", zh: "打开城市档案 →" })}
        onClick={() => onNavigate(`/city/${city.id}`, dossierId)}
      >
        {translate(locale, { en: "Dossier", th: "แฟ้ม", zh: "档案" })} →
      </button></div>
      <p className="atlas-row-meta">{meta}</p>
      <p className="investment-atlas-headline">{headline}</p>
      {featured ? <div className="city-story-body">{story}</div> : (
        <details className="city-story">
          <summary className="city-story-toggle">
            {translate(locale, { en: "Read the full story", th: "อ่านเรื่องราวฉบับเต็ม", zh: "阅读完整故事" })}
          </summary>
          <div className="city-story-body">{story}</div>
        </details>
      )}
    </article>
  );
}
