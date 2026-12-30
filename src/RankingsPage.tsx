import { lazy, Suspense, useEffect, useMemo, useState } from "react";

// ComparisonGrid renders only after the user enters compare mode, and it
// drags the full cityResearch corpus (~100 kB) with it — lazy keeps that
// out of the rankings page's initial load.
const ComparisonGrid = lazy(() => import("./ComparisonGrid"));
import CityFingerprint from "./CityFingerprint";
const RankingsMapView = lazy(() => import("./RankingsMapView"));
import { getCityLeadPhoto } from "./cityHeritage";
import { ResponsiveImage } from "./mediaAssets";
import { useCitySummaries } from "./cityApi";
import { getMoneyballProfile } from "./cityAnalytics";
import {
  getCityName,
  getCityRealityLabel,
  getCityStatusLabel,
  getDistinctProvinceName,
  translate,
} from "./cityPresentation";
import { MONEYBALL_PICKS } from "./moneyballPicks";
import {
  PRESET_LENSES,
  computePresetScore,
  getPresetById,
  type PresetLens,
} from "./presetLenses";
import type { CityTier, Locale, ScoringPillar, SmartCity } from "./types";
import { PILLAR_COLORS, PILLAR_LABELS, PILLAR_WEIGHTS, TIER_LABELS, LEAGUE_LABELS } from "./types";
import { REGION_LABELS } from "./regions";
import { toAppPath } from "./routing";

interface Props {
  locale: Locale;
  onNavigate: (path: string) => void;
  guide?: React.ReactNode;
}

type RegionFilter = SmartCity["region"] | "all";
type TierFilter = CityTier | "all";
type StatusFilter = SmartCity["status"] | "all";

type ViewMode = "directory" | "compare" | "map" | "gallery";
const viewModes: readonly ViewMode[] = ["directory", "compare", "map", "gallery"];
const tiers: readonly TierFilter[] = ["all", "alpha", "beta", "gamma"];
const statuses: readonly StatusFilter[] = ["all", "certified", "promotion"];
const regions: readonly RegionFilter[] = ["all", "bangkok", "north", "northeast", "central", "east", "south"];

function readOption<T extends string>(value: string | null, choices: readonly T[], fallback: T): T {
  return choices.find(choice => choice === value) ?? fallback;
}

function replaceRankingUrl(values: Record<string, string>, ids: string[]) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  url.searchParams.delete("city");
  for (const id of ids) url.searchParams.append("city", id);
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
}


const PILLAR_ORDER: ScoringPillar[] = [
  "livability",
  "economy",
  "safety",
  "wellbeing",
  "environment",
  "hospitality",
  "digital",
];

// REGION_LABELS lives in regions.ts so HomePage + RankingsPage + future
// surfaces share one trilingual source.

function percentile(value: number, all: number[]): number {
  if (all.length <= 1) return 100;
  const below = all.filter(v => v < value).length;
  return Math.round((below / (all.length - 1)) * 100);
}

function tierSymbol(tier: CityTier): string {
  return tier === "alpha" ? "α" : tier === "beta" ? "β" : "γ";
}

const PILLAR_SHORT_LABELS: Record<Locale, Record<ScoringPillar, string>> = {
  en: {
    livability: "LIV",
    economy: "ECO",
    safety: "SAF",
    wellbeing: "WEL",
    environment: "ENV",
    hospitality: "HOS",
    digital: "DIG",
  },
  th: {
    livability: "อยู่",
    economy: "ศก",
    safety: "ปลอด",
    wellbeing: "ชีวิต",
    environment: "สิ่งแวด",
    hospitality: "ไมตรี",
    digital: "ดิจิ",
  },
  zh: {
    livability: "宜居",
    economy: "经济",
    safety: "安全",
    wellbeing: "福祉",
    environment: "环境",
    hospitality: "人文",
    digital: "数字",
  },
};

// ---------------------------------------------------------------------------
// PillarExtremes — where a city peaks and where it is weak.
// Seven 100-scale bars per row were tried here: among the top ten the gaps are
// two to six points, which no eye can resolve, so the bars cost a line of height
// per row and told the reader nothing. The decision-relevant fact is the
// extremes. All seven values stay on the row's hover/screen-reader text and on
// the dossier, where one city is read against its own seven axes.
// ---------------------------------------------------------------------------
function PillarExtremes({ city, locale }: { city: SmartCity; locale: Locale }) {
  if (city.status === "registered") return null;
  const ranked = [...PILLAR_ORDER].sort((x, y) => city.scores[y] - city.scores[x]);
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  const all = PILLAR_ORDER.map(pillar => {
    const label = PILLAR_LABELS[locale][pillar];
    const value = city.scores[pillar];
    const weight = PILLAR_WEIGHTS[pillar];
    if (locale === "th") return `${label} ${value}, น้ำหนัก ${weight}%`;
    if (locale === "zh") return `${label} ${value}，权重 ${weight}%`;
    return `${label} ${value}, ${weight}% weight`;
  }).join("; ");
  const summary = translate(locale, {
    en: `Strongest pillar ${PILLAR_LABELS.en[best]} ${city.scores[best]}; weakest ${PILLAR_LABELS.en[worst]} ${city.scores[worst]}. All pillars: ${all}`,
    th: `เสาหลักเด่นสุด ${PILLAR_LABELS.th[best]} ${city.scores[best]} อ่อนสุด ${PILLAR_LABELS.th[worst]} ${city.scores[worst]} ทุกเสาหลัก: ${all}`,
    zh: `最强支柱 ${PILLAR_LABELS.zh[best]} ${city.scores[best]}；最弱 ${PILLAR_LABELS.zh[worst]} ${city.scores[worst]}。全部支柱：${all}`,
  });
  return (
    <span className="rank-row-extremes" role="img" aria-label={summary} title={summary}>
      <span className="rank-extreme"><span aria-hidden="true">▲</span> {PILLAR_SHORT_LABELS[locale][best]} <b>{city.scores[best]}</b></span>
      <span className="rank-extreme rank-extreme-low"><span aria-hidden="true">▼</span> {PILLAR_SHORT_LABELS[locale][worst]} <b>{city.scores[worst]}</b></span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// LensRadar — 140×140 heptagon spider visualising lens weights
// ---------------------------------------------------------------------------
function LensRadar({ lens, locale }: { lens: PresetLens; locale: Locale }) {
  const SIZE = 160;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const R = 52;
  const MAX_WEIGHT = 40; // scale: max plausible lens weight
  const n = PILLAR_ORDER.length;

  const points = PILLAR_ORDER.map((pillar, i) => {
    const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const v = Math.min(1, lens.weights[pillar] / MAX_WEIGHT);
    return {
      pillar,
      x: CX + Math.cos(angle) * R * v,
      y: CY + Math.sin(angle) * R * v,
      lx: CX + Math.cos(angle) * (R + 10),
      ly: CY + Math.sin(angle) * (R + 10),
    };
  });
  const ring = (radius: number) => PILLAR_ORDER.map((_, i) => {
    const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return `${CX + Math.cos(angle) * radius},${CY + Math.sin(angle) * radius}`;
  }).join(" ");
  const poly = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <svg
      className="lens-radar"
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={translate(locale, lens.label)}
    >
      <polygon className="lens-radar-grid" points={ring(R)} />
      <polygon className="lens-radar-grid-inner" points={ring(R / 2)} />
      <polygon className="lens-radar-shape" points={poly} />
      {points.map(p => (
        <circle key={p.pillar} cx={p.x} cy={p.y} r={2} fill={PILLAR_COLORS[p.pillar]} />
      ))}
      {points.map(p => (
        <text
          key={p.pillar}
          x={p.lx}
          y={p.ly}
          className="lens-radar-label"
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {PILLAR_LABELS[locale][p.pillar].slice(0, 3).toUpperCase()}
        </text>
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// MoneyballPicksStrip — preserved from Phase 10
// ---------------------------------------------------------------------------
function MoneyballPicksStrip({
  locale,
  onNavigate,
  cities,
}: {
  locale: Locale;
  onNavigate: (path: string) => void;
  cities: SmartCity[];
}) {
  const cityById = useMemo(() => new Map(cities.map(c => [c.id, c])), [cities]);
  const visible = MONEYBALL_PICKS.filter(pick => cityById.has(pick.cityId));

  return (
    <div className="picks-strip">
      {visible.map(pick => {
        const city = cityById.get(pick.cityId)!;
        const cityPath = `/city/${city.id}`;
        return (
          <a
            key={pick.cityId}
            href={toAppPath(cityPath)}
            className="pick-card"
            onClick={event => {
              event.preventDefault();
              onNavigate(cityPath);
            }}
          >
            <p className="pick-kicker">{translate(locale, pick.kicker)}</p>
            <h3 className="pick-name">
              {getCityName(city, locale)}{" "}
              <span className="pick-tier" aria-hidden="true">· {tierSymbol(city.tier)}</span>
            </h3>
            <p className="pick-why">{translate(locale, pick.why)}</p>
            <div className="pick-chips">
              {pick.chips.map((chip, idx) => (
                <div key={idx} className="pick-chip">
                  <span className="pick-chip-label">{translate(locale, typeof chip.label === "function" ? chip.label(city) : chip.label)}</span>
                  <span className="pick-chip-value">{chip.value(city)}</span>
                </div>
              ))}
            </div>
          </a>
        );
      })}
    </div>
  );
}

export default function RankingsPage({ locale, onNavigate, guide }: Props) {
  const { data: cities } = useCitySummaries();
  const [initial] = useState(() => new URLSearchParams(window.location.search));
  // A compare link with fewer than two cities has nothing to compare; open the directory instead.
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const view = readOption(initial.get("view"), viewModes, "directory");
    return view === "compare" && new Set(initial.getAll("city")).size < 2 ? "directory" : view;
  });
  const [lensId, setLensId] = useState<string>(() => getPresetById(initial.get("lens") ?? "balanced").id);
  const [tierFilter, setTierFilter] = useState<TierFilter>(() => readOption(initial.get("tier"), tiers, "all"));
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() => readOption(initial.get("status"), statuses, "all"));
  const [regionFilter, setRegionFilter] = useState<RegionFilter>(() => readOption(initial.get("region"), regions, "all"));
  const [query, setQuery] = useState(() => initial.get("q") ?? "");
  const [compareMode, setCompareMode] = useState(() => initial.get("select") === "1");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    [...new Set(initial.getAll("city").filter(id => cities.some(city => city.id === id && city.status !== "registered")))].slice(0, 5),
  );
  // Progressive disclosure. The directory renders all 118 cities by default,
  // which measured 16,294px tall at 1440 — a wall with no hierarchy: the eye
  // lands on row 01 and has no way to know a row 90 exists. Webflow rule 6
  // (white space) and rule 2 (hierarchy) both fail at that length. The first
  // RANK_CAP rows carry the story; the rest are one deliberate click away, and
  // the count is stated so the reader knows the wall is capped, not truncated.
  const [showAll, setShowAll] = useState(() => initial.get("all") === "1");

  useEffect(() => {
    replaceRankingUrl({
      q: query,
      lens: lensId === "balanced" ? "" : lensId,
      tier: tierFilter === "all" ? "" : tierFilter,
      status: statusFilter === "all" ? "" : statusFilter,
      region: regionFilter === "all" ? "" : regionFilter,
      view: viewMode === "directory" ? "" : viewMode,
      select: compareMode ? "1" : "",
      all: showAll ? "1" : "",
    }, selectedIds);
  }, [query, lensId, tierFilter, statusFilter, regionFilter, viewMode, compareMode, showAll, selectedIds]);

  const t = (copy: { en: string; th: string; zh: string }) => translate(locale, copy);
  const lens = getPresetById(lensId);
  const unassessed = t({ en: "Unassessed", th: "ยังไม่ประเมิน", zh: "待评估" });
  const isBalanced = lens.id === "balanced";

  const enriched = useMemo(
    () =>
      cities.map(city => {
        if (city.status === "registered") return { city, edgeCount: 0, lensScore: null };
        const edgeCount = getMoneyballProfile(city).edges.filter(e => e.advantage).length;
        const lensScore = isBalanced
          ? city.compositeScore
          : computePresetScore(city, lens);
        return { city, edgeCount, lensScore };
      }),
    [cities, lens, isBalanced],
  );

  const lensScoreValues = useMemo(() => enriched.flatMap(e => e.lensScore === null ? [] : [e.lensScore]).sort((a, b) => b - a), [enriched]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter(({ city }) => {
      if (tierFilter !== "all" && (city.status === "registered" || city.tier !== tierFilter)) return false;
      if (statusFilter !== "all" && city.status !== statusFilter) return false;
      if (regionFilter !== "all" && city.region !== regionFilter) return false;
      if (q.length > 0) {
        const hay = [city.nameEn, city.nameTh, city.province, city.provinceTh, city.id]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, tierFilter, statusFilter, regionFilter, query]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => (b.lensScore ?? -1) - (a.lensScore ?? -1));
  }, [filtered]);

  // A filter in play means the reader already chose what they want — never cap
  // a narrowed result set. Only the unfiltered 118-city default is capped.
  const filtersActive =
    query.trim() !== "" ||
    tierFilter !== "all" ||
    statusFilter !== "all" ||
    regionFilter !== "all";
  const RANK_CAP = 25;
  const capped = !filtersActive && !showAll && sorted.length > RANK_CAP;
  const visibleSorted = capped ? sorted.slice(0, RANK_CAP) : sorted;
  const hiddenCount = sorted.length - visibleSorted.length;

  // Top-1 per tier under the active lens (full unfiltered set, so the panel
  // is stable regardless of filters)
  const topByTier = useMemo(() => {
    const byTier: Record<CityTier, { city: SmartCity; lensScore: number } | undefined> = {
      alpha: undefined,
      beta: undefined,
      gamma: undefined,
    };
    for (const entry of enriched) {
      if (entry.lensScore === null) continue;
      const t = entry.city.tier;
      if (!byTier[t] || entry.lensScore > byTier[t]!.lensScore) {
        byTier[t] = { city: entry.city, lensScore: entry.lensScore };
      }
    }
    return byTier;
  }, [enriched]);

  const toggleSelect = (id: string) => {
    setSelectedIds(current => {
      if (current.includes(id)) return current.filter(x => x !== id);
      if (current.length >= 3) return current;
      return [...current, id];
    });
  };

  return (
    <div className="rankings-page">
      <div className="rankings-column">
        <section className="page-hero section reveal visible">
          <h1 className="hero-title">
            {t({
              en: "Thailand’s smart city rankings",
              th: "อันดับเมืองอัจฉริยะไทย",
              zh: "泰国智慧城市排名",
            })}
          </h1>
          <div className="rankings-primary-search">
            <input
              type="search"
              className="directory-search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={t({ en: "Search city or province", th: "ค้นหาเมืองหรือจังหวัด", zh: "搜索城市或府" })}
              aria-label={t({ en: "Search", th: "ค้นหา", zh: "搜索" })}
            />
            <button
              type="button"
              className="icon-action"
              onClick={() => onNavigate(`/canvas/top10`)}
              aria-label={t({ en: "Download Top 10 Canvas", th: "ดาวน์โหลดแคนวาส 10 อันดับ", zh: "下载前十名画布" })}
              title={t({ en: "Download Top 10 Canvas", th: "ดาวน์โหลดแคนวาส 10 อันดับ", zh: "下载前十名画布" })}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
            </button>
          </div>
        </section>
        {guide}

        <section className="section reveal visible">
          <label className="lens-select-label">
            <span className="visually-hidden">{t({ en: "Choose a purpose", th: "เลือกวัตถุประสงค์", zh: "选择用途" })}</span>
            <select value={lensId} onChange={event => setLensId(event.target.value as typeof lensId)}>
              {PRESET_LENSES.map(preset => <option key={preset.id} value={preset.id}>{translate(locale, preset.label)}</option>)}
            </select>
          </label>
          <details className="lens-method-details">
            <summary><span className="lens-screening-note">{translate(locale, lens.tagline)}</span><span className="lens-method-toggle"><span className="lens-method-label">{t({ en: "Weights and limits", th: "น้ำหนักและข้อจำกัด", zh: "权重与局限" })}</span></span></summary>
          <div className="lens-panel">
            <div className="lens-panel-copy">
              <p className="lens-panel-label">{translate(locale, lens.label)}</p>
              <p className="lens-panel-tagline">{translate(locale, lens.tagline)}</p>
              <p className="lens-panel-flavour">{translate(locale, lens.flavour)}</p>
            </div>
            <div className="lens-panel-radar">
              <LensRadar key={lens.id} lens={lens} locale={locale} />
            </div>
            <div className="lens-panel-top">
              <p className="lens-panel-top-label">
                {t({ en: "Top under this lens", th: "อันดับหนึ่งของเลนส์นี้", zh: "此镜头下的第一" })}
              </p>
              {(["alpha", "beta", "gamma"] as CityTier[]).map(tier => {
                const entry = topByTier[tier];
                if (!entry) return null;
                const cityPath = `/city/${entry.city.id}`;
                return (
                  <a
                    key={tier}
                    href={toAppPath(cityPath)}
                    className="lens-panel-top-row"
                    onClick={event => {
                      event.preventDefault();
                      onNavigate(cityPath);
                    }}
                  >
                    <span className="lens-panel-top-tier">{tierSymbol(tier)} {TIER_LABELS[locale][tier]}</span>
                    <span className="lens-panel-top-name">{getCityName(entry.city, locale)}</span>
                    <span className="lens-panel-top-score">{entry.lensScore.toFixed(1)}</span>
                  </a>
                );
              })}
            </div>
          </div>
          </details>
        </section>

        <section className="section reveal visible">
          {/* View-mode tabs — Phase 19 added the "map" view backed by GISTDA layers */}
          <div className="ranking-view-tabs" role="tablist" aria-label={t({ en: "View mode", th: "โหมดการดู", zh: "视图模式" })}>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "directory"}
              className={`ranking-view-tab ${viewMode === "directory" ? "active" : ""}`}
              onClick={() => setViewMode("directory")}
            >
              <span className="ranking-view-tab-icon" aria-hidden="true">▌▍▎</span>
              {t({ en: "Capacities", th: "ขีดความสามารถ", zh: "能力" })}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "gallery"}
              className={`ranking-view-tab ${viewMode === "gallery" ? "active" : ""}`}
              onClick={() => setViewMode("gallery")}
            >
              <span className="ranking-view-tab-icon" aria-hidden="true">⊞</span>
              {t({ en: "Gallery", th: "แกลเลอรี", zh: "图册" })}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "map"}
              className={`ranking-view-tab ${viewMode === "map" ? "active" : ""}`}
              onClick={() => setViewMode("map")}
            >
              <span className="ranking-view-tab-icon" aria-hidden="true">⌖</span>
              {t({ en: "Map", th: "แผนที่", zh: "地图" })}
            </button>
          </div>

          {viewMode === "map" ? (
            <Suspense fallback={<p role="status">{t({ en: "Loading map…", th: "กำลังโหลดแผนที่…", zh: "正在加载地图…" })}</p>}>
              <RankingsMapView locale={locale} cities={sorted.map(entry => entry.city)} onNavigate={onNavigate} />
            </Suspense>
          ) : viewMode === "gallery" ? (
            /* ─── GALLERY VIEW — editorial photo + fingerprint cards ─── */
            <><div className="rankings-gallery">
              {visibleSorted.map(({ city, lensScore }) => {
                const photo = getCityLeadPhoto(city);
                const provinceName = getDistinctProvinceName(city, locale);
                const cityName = getCityName(city, locale);
                const tierSym = city.tier === "alpha" ? "α" : city.tier === "beta" ? "β" : "γ";
                return (
                  <button
                    key={city.id}
                    type="button"
                    className="gallery-card"
                    onClick={() => onNavigate(`/city/${city.id}`)}
                    aria-label={[cityName, provinceName, lensScore?.toFixed(1) ?? unassessed].filter(Boolean).join(" — ")}
                  >
                    <div className="gallery-card-photo-wrap">
                      <ResponsiveImage
                        src={photo.src}
                        alt={cityName}
                        className="gallery-card-photo"
                        sizes="(max-width: 600px) 100vw, (max-width: 960px) 50vw, 33vw"
                        style={{ objectPosition: photo.objectPosition }}
                      />
                      <div className="gallery-card-overlay">
                        {lensScore !== null && <><span className="gallery-card-rank">
                          {String(lensScoreValues.indexOf(lensScore) + 1).padStart(2, "0")}
                        </span>
                        <CityFingerprint
                          scores={city.scores}
                          size={72}
                          fillOpacity={0.22}
                          showDots={true}
                          showGrid={true}
                          cityName={cityName}
                          className="gallery-card-fingerprint"
                        /></>}
                      </div>
                    </div>
                    <div className="gallery-card-body">
                      <div className="gallery-card-head">
                        <span className="gallery-card-name">{cityName}</span>
                        <span className="gallery-card-score">{lensScore?.toFixed(1) ?? unassessed}</span>
                      </div>
                      <div className="gallery-card-meta">
                        {provinceName && <span className="gallery-card-province">{provinceName}</span>}
                        {lensScore !== null && <span className={`gallery-card-tier gallery-card-tier-${city.tier}`}>{tierSym} {TIER_LABELS[locale][city.tier]}</span>}
                      </div>
                      {photo.culturalHero && <span className="gallery-card-photo-note">{t({ en: "Photo:", th: "ภาพ:", zh: "图：" })} {photo.culturalHero.title[locale]}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
            {capped && <div className="rank-list-more">
              <button type="button" className="filter-chip rank-list-more-btn" onClick={() => setShowAll(true)}>
                {t({ en: `Show all ${sorted.length}`, th: `ดูทั้งหมด ${sorted.length}`, zh: `显示全部 ${sorted.length}` })}
              </button>
            </div>}</>
          ) : (<>
          <div className="directory-toolbar">


            <select aria-label={t({ en: "Tier filter", th: "ตัวกรองระดับ", zh: "层级筛选" })} value={tierFilter}
              onChange={event => setTierFilter(event.target.value as TierFilter)}>
              <option value="all">{t({ en: "All tiers", th: "ทุกระดับ", zh: "所有层级" })}</option>
              {(["alpha", "beta", "gamma"] as const).map(key => <option key={key} value={key}>{TIER_LABELS[locale][key]}</option>)}
            </select>
            <select aria-label={t({ en: "Status filter", th: "ตัวกรองสถานะ", zh: "状态筛选" })} value={statusFilter}
              onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">{t({ en: "All statuses", th: "ทุกสถานะ", zh: "所有状态" })}</option>
              {(["certified", "promotion"] as const).map(key => <option key={key} value={key}>{getCityStatusLabel(key, locale)}</option>)}
            </select>
            <select aria-label={t({ en: "Region filter", th: "ตัวกรองภาค", zh: "区域筛选" })} value={regionFilter}
              onChange={event => setRegionFilter(event.target.value as RegionFilter)}>
              {(["all", "bangkok", "north", "northeast", "central", "east", "south"] as const).map(key => (
                <option key={key} value={key}>{key === "all" ? t({ en: "All regions", th: "ทุกภูมิภาค", zh: "所有地区" }) : REGION_LABELS[locale][key]}</option>
              ))}
            </select>

            <button
              type="button"
              className={`btn-tab ${compareMode ? "active" : ""}`}
              onClick={() => {
                setCompareMode(current => !current);
                if (compareMode) {
                  setSelectedIds([]);
                  setViewMode("directory");
                }
              }}
              aria-pressed={compareMode}
              aria-label={compareMode ? t({ en: "Exit compare mode", th: "ออกจากโหมดเปรียบเทียบ", zh: "退出对比模式" }) : t({ en: "Compare mode", th: "โหมดเปรียบเทียบ", zh: "对比模式" })}
              title={compareMode ? t({ en: "Exit compare mode", th: "ออกจากโหมดเปรียบเทียบ", zh: "退出对比模式" }) : t({ en: "Compare mode", th: "โหมดเปรียบเทียบ", zh: "对比模式" })}
            >
              {compareMode
                ? t({ en: "Exit compare", th: "ออกจากการเปรียบเทียบ", zh: "退出对比" })
                : t({ en: "Compare", th: "เปรียบเทียบ", zh: "对比" })}
            </button>
          </div>

          {viewMode === "directory" ? (
            <div className="rank-list-wrap">
              <ol className="rank-list">
                {visibleSorted.map(({ city, edgeCount, lensScore }) => {
                  const pct = lensScore === null ? null : percentile(lensScore, lensScoreValues);
                  const isSelected = selectedIds.includes(city.id);
                  const cityPath = `/city/${city.id}`;
                  const handleClick = (event: React.MouseEvent) => {
                    event.preventDefault();
                    if (compareMode && lensScore !== null) toggleSelect(city.id);
                    else onNavigate(cityPath);
                  };
                  return (
                    <li
                      key={city.id}
                      className={`rank-row ${isSelected ? "is-selected" : ""}`}
                    >
                      <a
                        href={toAppPath(cityPath)}
                        className="rank-row-link"
                        onClick={handleClick}
                      >
                        <span className="rank-row-num">{lensScore === null ? "—" : String(lensScoreValues.indexOf(lensScore) + 1).padStart(2, "0")}</span>
                        {/* xs fingerprint — unique per-city visual marker */}
                        {lensScore !== null && <CityFingerprint
                          scores={city.scores}
                          size={32}
                          fillOpacity={0.14}
                          showDots={false}
                          showGrid={false}
                          cityName={getCityName(city, locale)}
                          className="rank-row-fingerprint"
                        />}
                        <div className="rank-row-body">
                          <div className="rank-row-head">
                            <span className="rank-row-name">
                              {getCityName(city, locale)}
                              {lensScore !== null && <span className="rank-row-tier" aria-hidden="true">
                                {" "}· {tierSymbol(city.tier)}
                              </span>}
                            </span>
                            <span className="rank-row-caption">
                              {[getDistinctProvinceName(city, locale), getCityStatusLabel(city.status, locale), getCityRealityLabel(city.reality, locale)].filter(Boolean).join(" · ")}
                              {city.league ? (
                                <>
                                  {" "}· <span className="league-badge">{LEAGUE_LABELS[locale][city.league]}</span>
                                </>
                              ) : null}
                            </span>
                            <PillarExtremes city={city} locale={locale} />
                          </div>
                        </div>
                        <span className="rank-row-meta">
                          <span className={lensScore === null ? "rank-row-score rank-row-unassessed" : "rank-row-score"}>{lensScore?.toFixed(1) ?? unassessed}</span>
                          {pct !== null && <span className="rank-row-sub">
                            <span className="rank-row-pct">p{pct}</span>
                            <span className={`rank-row-edges ${edgeCount >= 3 ? "is-strong" : ""}`}>
                              {edgeCount} {t({ en: "edges", th: "จุดเด่น", zh: "优势" })}
                            </span>
                          </span>}
                        </span>
                      </a>
                    </li>
                  );
                })}
                {sorted.length === 0 && (
                  <li className="rank-row-empty">
                    <span style={{ display: "block", marginBottom: ".75rem" }}>
                      {t({ en: "No cities match these filters.", th: "ไม่มีเมืองตรงกับตัวกรอง", zh: "无城市符合当前筛选。" })}
                    </span>
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() => {
                        setQuery("");
                        setTierFilter("all");
                        setStatusFilter("all");
                        setRegionFilter("all");
                      }}
                    >
                      {t({ en: "Clear filters", th: "ล้างตัวกรอง", zh: "清除筛选" })}
                    </button>
                  </li>
                )}
              </ol>

              {hiddenCount > 0 && (
                <div className="rank-list-more">
                  <span className="rank-list-more-count">
                    {t({
                      en: `Showing ${visibleSorted.length} of ${sorted.length} cities`,
                      th: `แสดง ${visibleSorted.length} จาก ${sorted.length} เมือง`,
                      zh: `显示 ${visibleSorted.length} / ${sorted.length} 座城市`,
                    })}
                  </span>
                  <button
                    type="button"
                    className="filter-chip rank-list-more-btn"
                    onClick={() => setShowAll(true)}
                  >
                    {t({
                      en: `Show all ${sorted.length}`,
                      th: `ดูทั้งหมด ${sorted.length}`,
                      zh: `显示全部 ${sorted.length}`,
                    })}
                  </button>
                </div>
              )}
              {!filtersActive && !capped && showAll && sorted.length > RANK_CAP && (
                <div className="rank-list-more">
                  <button
                    type="button"
                    className="filter-chip rank-list-more-btn"
                    onClick={() => setShowAll(false)}
                  >
                    {t({ en: "Collapse to top 25", th: "ย่อเหลือ 25 อันดับ", zh: "收起至前 25" })}
                  </button>
                </div>
              )}

              {compareMode && selectedIds.length >= 2 && (
                <div className="compare-launch-bar">
                  <span className="compare-launch-count">
                    {t({
                      en: `${selectedIds.length} selected`,
                      th: `เลือกแล้ว ${selectedIds.length}`,
                      zh: `已选 ${selectedIds.length}`,
                    })}
                  </span>
                  <button type="button" className="btn-primary" onClick={() => setViewMode("compare")}>
                    {t({ en: "Compare →", th: "เปรียบเทียบ →", zh: "对比 →" })}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="compare-view-wrap">
              <button type="button" className="btn-tab" onClick={() => setViewMode("directory")}>
                {t({ en: "← Back to directory", th: "← กลับสู่สารบบ", zh: "← 返回名录" })}
              </button>
              <Suspense fallback={<div className="loading" role="status" aria-live="polite" aria-label="Loading comparison" />}>
                <ComparisonGrid locale={locale} preselectedIds={selectedIds} onSelectionChange={setSelectedIds} onNavigate={onNavigate} />
              </Suspense>
            </div>
          )}
          </>)}
        </section>
        <section className="section reveal visible">
          <div className="picks-section-header">
            <p className="eyebrow">{t({ en: "Editor's picks", th: "คัดสรรโดยบรรณาธิการ", zh: "编辑精选" })}</p>
            <h2 className="picks-section-title">
              {t({ en: "Seven cities worth a second look", th: "เจ็ดเมืองที่ควรมองครั้งที่สอง", zh: "七座值得重新审视的城市" })}
            </h2>
            <p className="picks-note">{t(MONEYBALL_PICKS[0].chips[0].anchor)}</p>
          </div>
          <MoneyballPicksStrip locale={locale} onNavigate={onNavigate} cities={cities} />
        </section>
      </div>
    </div>
  );
}
