import CopyCompareLink from "./CopyCompareLink";
import { investmentMetricDisplay, investmentMetricKeys } from "./investmentMetrics";
// ---------------------------------------------------------------------------
// ComparePage — side-by-side city basket (up to 5 cities)
// ---------------------------------------------------------------------------
// Adapted from slic-index v3 SideBySidePage, scaled from 5 pillars to SCITI's
// 7 scoring pillars. User-curated basket with search + region filter; mobile
// uses horizontal scroll-snap one-column-per-city.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useCitySummaries } from "./cityApi";
import {
  getCityName,
  getDistinctProvinceName,
  getProvinceName,
  translate,
} from "./cityPresentation";
import { getCityLeadPhoto } from "./cityHeritage";
import { ResponsiveImage } from "./mediaAssets";
import { SCITI_DATA_CUTOFF_ISO } from "./methodologySpec";
import { SCORING_PILLARS } from "./scoring";
import {
  LEAGUE_LABELS,
  PILLAR_COLORS,
  PILLAR_LABELS,
  PILLAR_WEIGHTS,
  TIER_LABELS,
  type Locale,
  type ScoringPillar,
  type SmartCity,
} from "./types";
import { toAppPath } from "./routing";
import { REGION_LABELS, REGIONS_ORDERED, type Region } from "./regions";

import InvestorWaterBrief from "./InvestorWaterBrief";
import { isWaterPair, MAX_SHORTLIST_CITIES, readShortlist, shortlistParams, shortlistPath, WATER_TOPIC } from "./investorShortlist";
import { getFormRecord, type MeasureId } from "./cityForm/data";
import { figure, measureName } from "./cityForm/copy";

const FORM_COMPARE_KEYS: readonly MeasureId[] = ["built", "height", "green", "reach", "top10"];

interface Props {
  locale: Locale;
  onNavigate: (path: string) => void;
  guide?: ReactNode;
}

const MAX_BASKET = MAX_SHORTLIST_CITIES;

type RegionFilter = Region | "all";

// --- PillarStrip: fixed 220px, 7 colour segments weighted by contribution ---
function PillarStrip({ city }: { city: SmartCity }) {
  const TOTAL = 220;
  return (
    <span className="pillar-strip" aria-hidden="true">
      {SCORING_PILLARS.map(pillar => {
        const contribution = (city.scores[pillar] * PILLAR_WEIGHTS[pillar]) / 10000;
        const width = Math.max(0, TOTAL * contribution);
        return (
          <span
            key={pillar}
            className="pillar-strip-seg"
            style={{ width: `${width}px`, background: PILLAR_COLORS[pillar] }}
            title={`${pillar} ${city.scores[pillar]}`}
          />
        );
      })}
    </span>
  );
}

// --- CityRadar: heptagon spider over the 7 pillars (0-100 scale) ---
//
// The labels were the defect. Measured in the browser: "Hospitality"
// began 27px LEFT of the SVG's own box, so it was clipped, and
// "Environment" overlapped "Wellbeing" by 15px. A 160-unit box cannot
// hold labels up to 76 units wide.
//
// The box now has the room the labels need, and each label is anchored
// AWAY from the centre — a label on the left grows leftward, one on the
// right grows rightward. The two labels that share a baseline therefore
// grow in opposite directions and can never meet, in any language.
function CityRadar({ city, locale }: { city: SmartCity; locale: Locale }) {
  const W = 276;
  const H = 124;
  const CX = 142;
  const CY = 65;
  const R = 46;
  const RING = 56;
  const n = SCORING_PILLARS.length;
  const label = PILLAR_LABELS[locale];

  const points = SCORING_PILLARS.map((pillar, i) => {
    const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const v = Math.min(1, city.scores[pillar] / 100);
    return {
      pillar,
      x: CX + Math.cos(angle) * R * v,
      y: CY + Math.sin(angle) * R * v,
      lx: CX + Math.cos(angle) * RING,
      ly: CY + Math.sin(angle) * RING,
    };
  });
  const ring = (radius: number) => SCORING_PILLARS.map((_, i) => {
    const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return `${CX + Math.cos(angle) * radius},${CY + Math.sin(angle) * radius}`;
  }).join(" ");
  const poly = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <svg
      className="lens-radar compare-radar"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={getCityName(city, locale)}
    >
      <polygon className="lens-radar-grid" points={ring(R)} />
      <polygon className="lens-radar-grid-inner" points={ring(R / 2)} />
      <polygon className="lens-radar-shape" points={poly} />
      {points.map(p => (
        <circle
          key={p.pillar}
          cx={p.x}
          cy={p.y}
          r={2.5}
          fill={PILLAR_COLORS[p.pillar as ScoringPillar]}
        />
      ))}
      {points.map(p => (
        <text
          key={p.pillar}
          x={p.lx}
          y={p.ly}
          className="lens-radar-label"
          textAnchor={
            Math.abs(p.lx - CX) < 2 ? "middle" : p.lx < CX ? "end" : "start"
          }
          dominantBaseline="middle"
        >
          {label[p.pillar as ScoringPillar]}
        </text>
      ))}
    </svg>
  );
}

export default function ComparePage({ locale, onNavigate, guide }: Props) {
  const { data: cities, error } = useCitySummaries();
  const allCities = cities;
  const unassessed = translate(locale, { en: "Unassessed", th: "ยังไม่ประเมิน", zh: "待评估" });

  // Seed basket with top 3 composite-score cities
  const initialIds = useMemo(
    () =>
      allCities.filter(city => city.assessmentStatus !== "unassessed")
        .sort((a, b) => b.compositeScore - a.compositeScore)
        .slice(0, 3)
        .map(c => c.id),
    [allCities],
  );
  const validIds = useMemo(() => new Set(allCities.map(city => city.id)), [allCities]);
  const [selection, setSelection] = useState(() => window.location.search);
  const params = new URLSearchParams(selection);
  const focus = params.get("view") !== "full";
  const waterTopic = params.get("topic") === WATER_TOPIC;
  const selectedIds = params.has("city") || params.has("basket") || waterTopic
    ? readShortlist(params, validIds) : initialIds;
  const showWater = waterTopic && isWaterPair(selectedIds);
  const shareUrl = new URL(toAppPath(shortlistPath(selectedIds, showWater, locale, !focus)), window.location.origin).href;

  useEffect(() => {
    const sync = () => setSelection(window.location.search);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const selectCities = (ids: string[], showFull = !focus) => {
    const url = new URL(window.location.href);
    url.search = shortlistParams(ids, waterTopic, locale, showFull).toString();
    window.history.replaceState(window.history.state, "", url);
    setSelection(url.search);
  };
  const [isAdding, setIsAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [regionFilter, setRegionFilter] = useState<RegionFilter>("all");
  const addCityRef = useRef<HTMLButtonElement>(null);
  const basketTitleRef = useRef<HTMLHeadingElement>(null);
  const focusBasketAction = () => requestAnimationFrame(() => {
    const target = addCityRef.current ?? basketTitleRef.current;
    if (!target) return;
    const box = target.getBoundingClientRect();
    const chromeBottom = document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0;
    if (box.top < chromeBottom || box.bottom > window.innerHeight) {
      target.scrollIntoView({ block: "center", behavior: "instant" });
    }
    target.focus({ preventScroll: true });
  });
  const closePicker = () => {
    setIsAdding(false);
    focusBasketAction();
  };

  const selectedCities = selectedIds
    .map(id => allCities.find(c => c.id === id))
    .filter(city => city !== undefined);

  const handleRemove = (id: string) => {
    selectCities(selectedIds.filter(pid => pid !== id));
    focusBasketAction();
  };

  const handleAdd = (id: string) => {
    if (selectedIds.includes(id)) return;
    if (selectedIds.length >= MAX_BASKET) return;
    selectCities([...selectedIds, id]);
    closePicker();
    setSearch("");
  };

  const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase();
  const q = normalize(search);
  const filtered = allCities
    .filter(c => !selectedIds.includes(c.id))
    .filter(c => regionFilter === "all" || c.region === regionFilter)
    .filter(c => !q || [c.id, ...(["en", "th", "zh"] as const).flatMap(language =>
      [getCityName(c, language), getProvinceName(c, language)])].some(value => normalize(value).includes(q)))
    .slice(0, 16);

  const heading = translate(locale, {
    en: "Compare cities side by side",
    th: "เปรียบเทียบเมืองเคียงข้างกัน",
    zh: "并排比较城市",
  });
  return <>
    {!showWater && guide}
    <section className="page-hero section compare-page">
      {error && <p role="status">{translate(locale, {
        en: "Showing saved research baseline",
        th: "กำลังแสดงข้อมูลฐานวิจัยที่บันทึกไว้",
        zh: "正在显示已保存的研究基线",
      })} · {SCITI_DATA_CUTOFF_ISO.slice(0, 10)}</p>}
      {showWater && <InvestorWaterBrief locale={locale} ids={selectedIds} focus={focus} onFocus={() => selectCities(selectedIds, focus)} />}
      <div className="compare-dashboard" id="compare-dashboard" hidden={showWater && focus}>
      {showWater ? <h2 className="compare-title">{heading}</h2> : <h1 className="compare-title">{heading}</h1>}

      {/* ─── Basket chips ─── */}
      <div className="compare-basket">
        <div className="compare-basket-heading">
          <h3 className="compare-basket-title" ref={basketTitleRef} tabIndex={-1}>
            {translate(locale, {
              en: "Selected cities",
              th: "เมืองที่เลือก",
              zh: "已选城市",
            })}
            <span className="compare-basket-count">
              {selectedCities.length}/{MAX_BASKET}
            </span>
          </h3>
          {selectedIds.length < MAX_BASKET && !isAdding && (
            <button
              type="button"
              ref={addCityRef}
              className="compare-chip-add"
              onClick={() => setIsAdding(true)}
            >
              + {translate(locale, { en: "Add city", th: "เพิ่มเมือง", zh: "添加城市" })}
            </button>
          )}
        </div>
        <div className="compare-basket-chips">
          {selectedCities.map(city => (
            <div key={city.id} className={city.assessmentStatus === "unassessed" ? "compare-chip" : `compare-chip tier-${city.tier}`}>
              {city.assessmentStatus !== "unassessed" && <span className="compare-chip-tier" aria-hidden="true">
                {city.tier === "alpha" ? "\u03B1" : city.tier === "beta" ? "\u03B2" : "\u03B3"}
              </span>}
              <span className="compare-chip-name">{getCityName(city, locale)}</span>
              <button
                type="button"
                className="compare-chip-remove"
                onClick={() => handleRemove(city.id)}
                aria-label={translate(locale, {
                  en: `Remove ${city.nameEn}`,
                  th: `ลบ ${city.nameTh}`,
                  zh: `移除 ${city.nameEn}`,
                })}
              >
                &times;
              </button>
            </div>
          ))}

        </div>

        {isAdding && (
          <div className="compare-picker" onKeyDown={event => { if (event.key === "Escape") closePicker(); }}>
            <div className="compare-picker-controls">
              <input
                className="compare-search"
                type="text"
                placeholder={translate(locale, {
                  en: "Search city or province...",
                  th: "ค้นหาเมืองหรือจังหวัด...",
                  zh: "搜索城市或府...",
                })}
                aria-label={translate(locale, { en: "Search city or province", th: "ค้นหาเมืองหรือจังหวัด", zh: "搜索城市或府" })}
                value={search}
                onChange={e => setSearch(e.target.value)}
                autoFocus
              />
              <select
                className="compare-region-select"
                value={regionFilter}
                onChange={e => setRegionFilter(e.target.value as RegionFilter)}
                aria-label={translate(locale, {
                  en: "Filter by region",
                  th: "กรองตามภูมิภาค",
                  zh: "按区域筛选",
                })}
              >
                <option value="all">{REGION_LABELS[locale].all}</option>
                {REGIONS_ORDERED.map(r => (
                  <option key={r} value={r}>
                    {REGION_LABELS[locale][r]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="compare-picker-close"
                onClick={closePicker}
                aria-label={translate(locale, { en: "Close", th: "ปิด", zh: "关闭" })}
              >
                &times;
              </button>
            </div>
            <div className="compare-picker-list">
              {filtered.length === 0 && (
                <p className="compare-picker-empty">
                  {translate(locale, {
                    en: "No cities match.",
                    th: "ไม่พบเมืองที่ตรงกับเงื่อนไข",
                    zh: "没有匹配的城市。",
                  })}
                </p>
              )}
              {filtered.map(c => (
                <button
                  type="button"
                  key={c.id}
                  className="compare-picker-item"
                  onClick={() => handleAdd(c.id)}
                >
                  <span className="compare-picker-name">{getCityName(c, locale)}</span>
                  <span className="compare-picker-meta">
                    {[getDistinctProvinceName(c, locale), REGION_LABELS[locale][c.region]].filter(Boolean).join(" · ")}
                  </span>
                  {c.league && (
                    <span className="league-badge compare-picker-league">
                      {LEAGUE_LABELS[locale][c.league]}
                    </span>
                  )}
                  <span className="compare-picker-score">{c.assessmentStatus === "unassessed" ? unassessed : c.compositeScore.toFixed(1)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {!showWater && selectedIds.length > 0 && <div className="investor-water-actions compare-share">
        <CopyCompareLink key={shareUrl} locale={locale} url={shareUrl} />
      </div>}
      {/* ─── Compare grid ─── */}
      {selectedCities.length === 0 ? (
        <div className="compare-empty">
          <span style={{ display: "block", marginBottom: ".75rem" }}>
            {translate(locale, {
              en: "Add at least one city to begin comparing.",
              th: "เพิ่มเมืองอย่างน้อยหนึ่งเมืองเพื่อเริ่มเปรียบเทียบ",
              zh: "至少添加一座城市以开始对比。",
            })}
          </span>
          <button type="button" className="filter-chip" onClick={() => selectCities(initialIds)}>
            {translate(locale, { en: "Compare top 3", th: "เปรียบเทียบ 3 อันดับแรก", zh: "对比前三名" })}
          </button>
        </div>
      ) : (
        <div
          className="compare-grid"
          style={{ "--compare-cols": selectedCities.length } as React.CSSProperties}
        >
          {selectedCities.map(city => {
            const assessed = city.assessmentStatus !== "unassessed";
            const form = getFormRecord(city.id);
            const photo = getCityLeadPhoto(city);
            const topHighlights = city.highlights.slice(0, 3);
            return (
              <article
                key={city.id}
                className={assessed ? `compare-column tier-border-${city.tier}` : "compare-column"}
              >
                <button
                  type="button"
                  className="compare-col-hero"
                  onClick={() => onNavigate(`/city/${city.id}`)}
                  aria-label={translate(locale, {
                    en: `Open ${city.nameEn}`,
                    th: `เปิดโปรไฟล์ ${city.nameTh}`,
                    zh: `打开 ${city.nameEn}`,
                  })}
                >
                  <ResponsiveImage
                    src={photo.src}
                    alt={getCityName(city, locale)}
                    className="compare-col-hero-img"
                    style={{ objectPosition: photo.objectPosition ?? "center center" }}
                    loading="lazy"
                  />
                  {photo.culturalHero && <span className="photo-place">{translate(locale, { en: "Photo:", th: "ภาพ:", zh: "图：" })} {photo.culturalHero.title[locale]}</span>}
                </button>

                <header className="compare-col-header">
                  <h3 className="compare-col-name">{getCityName(city, locale)}</h3>
                  {getDistinctProvinceName(city, locale) && <p className="compare-col-province">{getDistinctProvinceName(city, locale)}</p>}
                  <div className="compare-col-badges">
                    {assessed && <span className={`compare-tier-badge tier-${city.tier}`}>
                      {TIER_LABELS[locale][city.tier]}
                    </span>}
                    <span className="league-badge">
                      {REGION_LABELS[locale][city.region]}
                    </span>
                    {city.league && (
                      <span className="league-badge">{LEAGUE_LABELS[locale][city.league]}</span>
                    )}
                  </div>
                </header>

                {assessed ? <>
                  <div className="compare-col-score">
                    <span className="compare-col-score-num">{city.compositeScore.toFixed(1)}</span>
                    <span className="compare-col-score-label">
                      {translate(locale, { en: "Composite", th: "คะแนนรวม", zh: "综合分" })}
                    </span>
                  </div>

                  <div className="compare-col-radar">
                    <CityRadar city={city} locale={locale} />
                  </div>

                  <div className="compare-col-strip">
                    <PillarStrip city={city} />
                  </div>

                  <ul className="compare-col-pillars">
                    {SCORING_PILLARS.map(pillar => (
                      <li key={pillar} className="compare-col-pillar-row">
                        <span
                          className="compare-col-pillar-dot"
                          style={{ background: PILLAR_COLORS[pillar] }}
                          aria-hidden="true"
                        />
                        <span className="compare-col-pillar-label">
                          {PILLAR_LABELS[locale][pillar]}
                        </span>
                        <span className="compare-col-pillar-score">
                          {city.scores[pillar].toFixed(0)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </> : <p className="compare-col-score">{unassessed}</p>}

                <div className="compare-col-investment">
                  <p className="compare-col-investment-label">
                    {translate(locale, {
                      en: "Investment metrics",
                      th: "ตัวชี้วัดการลงทุน",
                      zh: "投资指标",
                    })}
                  </p>
                  <ul className="compare-col-investment-list">
                    {investmentMetricKeys.map(key => {
                      const metric = investmentMetricDisplay(city, key, locale);
                      return <li key={key}>
                        <span className="label">{metric.label}</span>
                        <span className="value">{metric.value}</span>
                        {metric.note && <a className="compare-metric-source" href={metric.source}>{metric.note} ↗</a>}
                      </li>;
                    })}
                  </ul>
                </div>

                {form && (
                  <div className="compare-col-form">
                    <p className="compare-col-investment-label">
                      {translate(locale, {
                        en: "Urban form · 2 × 2 km",
                        th: "รูปทรงเมือง · 2 × 2 กม.",
                        zh: "城市形态 · 2 × 2 公里",
                      })}
                    </p>
                    <ul className="compare-col-investment-list">
                      {FORM_COMPARE_KEYS.map(key => (
                        <li key={key}>
                          <span className="label">{measureName(key, locale)}</span>
                          <span className="value">{figure(key, form[key], locale)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {topHighlights.length > 0 && (
                  <div className="compare-col-highlights">
                    <p className="compare-col-highlights-label">
                      {translate(locale, {
                        en: "Legacy claims · unverified",
                        th: "ข้อกล่าวอ้างเดิม · ยังไม่ยืนยัน",
                        zh: "既有陈述 · 未核验",
                      })}
                    </p>
                    <ul>
                      {topHighlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="compare-col-actions">
                  <button
                    type="button"
                    className="compare-col-open"
                    onClick={() => onNavigate(`/city/${city.id}`)}
                  >
                    {translate(locale, {
                      en: "Open profile",
                      th: "เปิดโปรไฟล์",
                      zh: "查看档案",
                    })}
                    {" \u2192"}
                  </button>
                  {form && (
                    <button
                      type="button"
                      className="compare-col-3d"
                      onClick={() => onNavigate(`/city/${city.id}?section=form`)}
                    >
                      {translate(locale, {
                        en: "3D city \u2192",
                        th: "เมือง 3 มิติ \u2192",
                        zh: "3D 城市 \u2192",
                      })}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>
    </section>
  </>;
}
