import { readCompareLocale } from "./investorShortlist";
import { useEffect, lazy, Suspense, useState } from "react";
import { parseRoute, getRouteKey, isMunicipalContextCity, type Route } from "./routing";
import { syncDocumentMeta } from "./siteMeta";
import { ResponsiveImage } from "./mediaAssets";
import TopbarNav from "./TopbarNav";
import type { Locale } from "./types";
import { trackVisitor } from "./visitorTracking";
import { openChat } from "./chatEvents";
import { ErrorBoundary } from "./ErrorBoundary";
import { PAGE_HERO_ASSETS, type StaticHeroKind } from "./pageHeroAssets";

import HomePage from "./HomePage";
import { ResearchNotes } from "./NewsStrip";
import RankingsPage from "./RankingsPage";

// CityDetailPage carries the full 118-city dossier machinery (~250 kB of
// research, facts, and analysis text), so it loads as its own chunk. The
// warm-up below keeps both entry paths fast: direct /city/ links (the
// primary shared surface, §11.8) start fetching immediately — in parallel
// with the app booting — and everyone else prefetches on first idle, so
// click-throughs from Home/Rankings hit a warm cache.
const cityDetailImport = () => import("./CityDetailPage");
const CityDetailPage = lazy(cityDetailImport);
const municipalDetailImport = () => import("./LaemChabangPage");
const LaemChabangPage = lazy(municipalDetailImport);
const firstRoute = parseRoute(window.location.pathname);
if (firstRoute.kind === "city" && isMunicipalContextCity(firstRoute.cityId)) {
  municipalDetailImport();
} else if (firstRoute.kind === "city") {
  cityDetailImport();
} else if (typeof window.requestIdleCallback === "function") {
  window.requestIdleCallback(() => cityDetailImport(), { timeout: 4000 });
} else {
  window.setTimeout(cityDetailImport, 2500);
}

const MethodologyPage = lazy(() => import("./MethodologyPage"));
const StoryPage = lazy(() => import("./StoryPage"));
const WhyPage = lazy(() => import("./WhyPage"));
const ShowcasePage = lazy(() => import("./ShowcasePage"));
const GeminiChat = lazy(() => import("./GeminiChat"));
const PartnershipsPage = lazy(() => import("./PartnershipsPage"));
const MapDashboardPage = lazy(() => import("./MapDashboardPage"));
const AsusPage = lazy(() => import("./AsusPage"));
const AuditPage = lazy(() => import("./AuditPage"));
const ReferencesPage = lazy(() => import("./ReferencesPage"));
const ProgramPage = lazy(() => import("./ProgramPage"));
const KnowledgePage = lazy(() => import("./KnowledgePage"));
const DiscoverPage = lazy(() => import("./DiscoverPage"));
const InvestPage = lazy(() => import("./InvestPage"));
const ComparePage = lazy(() => import("./ComparePage"));
const ScitiBingoPage = lazy(() => import("./ScitiBingoPage"));
const BaselinePage = lazy(() => import("./BaselinePage"));
const CityCanvasPage = lazy(() => import("./CityCanvasPage"));
const AboutPage = lazy(() => import("./AboutPage"));
const CreativeEconomyPage = lazy(() => import("./CreativeEconomyPage"));
import DataFeedback from "./DataFeedback";
import PageMascot from "./PageMascot";

const LOCALE_STORAGE_KEY = "smart-city-thailand-locale";
const THEME_STORAGE_KEY = "smart-city-thailand-theme";
type Theme = "light" | "dark";

function getInitialTheme(): Theme {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "dark") return "dark";
  return "light";
}

// Route-chunk fallback: five hairline bars in the page column, so a lazy
// page reads as arriving instead of popping in from blank. `.section` +
// the inline gutter keep the bars on the same left edge as the content
// that replaces them (`.loading-skeleton` alone pads to 0 on phones).
function PageSkeleton({ locale }: { locale: Locale }) {
  return (
    <div
      className="section loading-skeleton"
      style={{ paddingInline: "var(--gutter)" }}
      role="status"
      aria-live="polite"
      aria-label={locale === "th" ? "กำลังโหลดหน้า" : locale === "zh" ? "页面加载中" : "Loading page"}
    >
      <div className="skeleton-bar" />
      <div className="skeleton-bar" />
      <div className="skeleton-bar" />
      <div className="skeleton-bar" />
      <div className="skeleton-bar" />
    </div>
  );
}

// Top nav lives in src/TopbarNav.tsx — 5 grouped dropdowns
// (Home · Rankings · Method · Stories · Network).

// The three institutional marks. These are the transparent variants built
// by scripts/build-transparent-logos.py: the shipped JPEGs carry an opaque
// white ground, which showed as a box floating over the hero photo once
// the marks moved into the glass topbar.
const MDES_LOGO = {
  src: "/mdes_logo.png",
  width: 381,
  height: 132,
};

const DEPA_LOGO = {
  src: "/depa_logo.png",
  width: 1182,
  height: 798,
};

// The emblem alone, not the full "SMARTCITY / ไทยแลนด์" lockup: at header
// size the wordmark is an illegible smudge, and the emblem is the mark.
const SMART_CITY_LOGO = {
  src: "/smart_city_thailand_emblem.png",
  width: 365,
  height: 439,
};

const SLIC_LOGO = {
  src: "/slic_logo.png",
  width: 200,
  height: 200,
};

const newsItems = [
  {
    date: "2026-03-18",
    titleEn: "SLIC Index V2 launched at Smart City Summit & Expo 2026 in Taipei",
    titleTh: "SLIC Index V2 เปิดตัวบนเวที SCSE 2026 ไทเป",
    titleZh: "SLIC Index V2 在 2026 台北智慧城市展发布",
    url: "https://slic.nonarkara.org/",
    source: "SLIC Index",
  },
  {
    date: "2026-03-17",
    titleEn: "Dr. Non keynotes City Vision in Action stage at SCSE Taipei — Taiwan VP opens event",
    titleTh: "ดร.ณณ ขึ้นเวที City Vision in Action ที่ SCSE ไทเป รองประธานาธิบดีไต้หวันเปิดงาน",
    titleZh: "Non 博士在台北 SCSE City Vision in Action 主舞台发表主题演讲，台湾副总统开幕",
    url: "https://en.smartcity.org.tw/index.php/en-us/",
    source: "SCSE 2026",
  },
  {
    date: "2026-03",
    titleEn: "depa advances smart city from grassroots — upgrading safety and quality of life nationwide",
    titleTh: "depa ต่อยอดเมืองอัจฉริยะจากฐานราก ยกระดับความปลอดภัยและคุณภาพชีวิตทั่วประเทศ",
    titleZh: "depa 从基层推进智慧城市，提升全国安全与生活质量",
    url: "https://www.nexttopbrand.com/2026/03/depa.html",
    source: "NextTopBrand",
  },
  {
    date: "2025-11-05",
    titleEn: "Minister of Digital Economy: smart cities are a key solution to improving people's lives",
    titleTh: "รัฐมนตรีดิจิทัลชี้สมาร์ทซิตี้เป็นโซลูชันหลักยกระดับคุณภาพชีวิต",
    titleZh: "数字经济部长：智慧城市是改善民生的关键方案",
    url: "https://en.moneyandbanking.co.th/2025/206803/",
    source: "Money & Banking",
  },
  {
    date: "2025-11",
    titleEn: "Phuket Tinicon Valley receives Smart City Local logo — 43 new promotion zones certified",
    titleTh: "ภูเก็ตทินิคอนวัลเลย์ได้รับตราสัญลักษณ์ — ประกาศเขตส่งเสริม 43 แห่ง",
    titleZh: "普吉 Tinicon Valley 获得智慧城市标识，新增 43 个推广区",
    url: "https://www.depa.or.th/th/smart-city-plan/existing-smart-city",
    source: "depa",
  },
  {
    date: "2025",
    titleEn: "depa pushes Smart City targeting 105 inclusive cities by 2027",
    titleTh: "depa ผลักดันเมืองอัจฉริยะ เป้า 105 เมืองภายในปี 2570",
    titleZh: "depa 推动智慧城市计划，目标到 2027 年达到 105 座包容型城市",
    url: "https://www.nationthailand.com/blogs/sustaination/40057822",
    source: "Nation Thailand",
  },
];

function getInitialLocale(): Locale {
  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored === "en" || stored === "th" || stored === "zh") {
    return stored;
  }
  return "en";
}

function PagePhotoHero({ route, locale }: { route: Route; locale: Locale }) {
  if (route.kind === "home" || route.kind === "city" || route.kind === "showcase" || route.kind === "canvas") return null;
  const hero = PAGE_HERO_ASSETS[route.kind as StaticHeroKind];
  if (!hero) return null;
  const compact = ["rankings", "compare", "invest", "discover", "baseline"].includes(route.kind);

  return (
    <section className={`route-photo-hero route-photo-hero-${route.kind}${compact ? " route-photo-context" : ""}`} aria-label={hero.title[locale]}>
      <ResponsiveImage
        src={hero.src}
        alt={hero.place}
        className="route-photo-hero-img"
        style={{ objectPosition: hero.objectPosition ?? "center center" }}
        loading="eager"
      />
      <div className="route-photo-hero-overlay">
        <span className="route-photo-hero-place">{hero.place}</span>
        {route.kind === "bingo" ? null : compact ? <details>
          <summary className="route-photo-hero-title">{hero.title[locale]}</summary>
          <p className="route-photo-hero-desc">{hero.description[locale]}</p>
        </details> : <>
          <p className="route-photo-hero-title">{hero.title[locale]}</p>
          <p className="route-photo-hero-desc">{hero.description[locale]}</p>
        </>}
      </div>
    </section>
  );
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.pathname));
  const [preferredLocale, setPreferredLocale] = useState<Locale>(getInitialLocale);
  const [linkedLocale, setLinkedLocale] = useState(() => readCompareLocale(new URL(window.location.href)));
  const locale = linkedLocale ?? preferredLocale;
  const setLocale = (value: Locale) => {
    setPreferredLocale(value);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, value);
    if (linkedLocale) {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", value);
      window.history.replaceState(window.history.state, "", url);
      setLinkedLocale(value);
    }
  };
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [topbarScrolled, setTopbarScrolled] = useState(false);
  const isDashboardRoute = route.kind === "home";
  const isCanvasRoute = route.kind === "canvas";
  const isBingoRoute = route.kind === "bingo";

  useEffect(() => {
    const sync = () => {
      setRoute(parseRoute(window.location.pathname));
      setLinkedLocale(readCompareLocale(new URL(window.location.href)));
      setMobileMenuOpen(false);
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  useEffect(() => {
    // Use more specific BCP-47 tags — zh-Hans for Simplified Chinese
    document.documentElement.lang = locale === "zh" ? "zh-Hans" : locale;
  }, [locale]);

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    syncDocumentMeta(route.path, locale);
  }, [locale, route]);

  // Scroll-aware topbar: add .topbar-scrolled after 4 px to reveal a subtle separator
  useEffect(() => {
    const handleScroll = () => setTopbarScrolled(window.scrollY > 4);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Sticky sub-bars read the real header height, not a guessed 48px (Thai/CN lockups run taller).
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".topbar");
    if (!bar) return;
    const set = () => {
      // Measure the expanded navigation before deciding whether it fits. Width
      // breakpoints alone miss enlarged text and longer translated labels.
      bar.classList.remove("topbar-compact");
      const brand = bar.querySelector<HTMLElement>(".topbar-brand");
      const links = bar.querySelector<HTMLElement>(".nav-links");
      if (brand && links && links.offsetWidth && window.innerWidth > 900) {
        const b = brand.getBoundingClientRect(), n = links.getBoundingClientRect();
        const edge = bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight);
        const name = brand.querySelector<HTMLElement>(".brand-name");
        const nameStyle = name && getComputedStyle(name);
        const line = nameStyle && (parseFloat(nameStyle.lineHeight) || parseFloat(nameStyle.fontSize) * 1.5);
        const crushedBrand = brand.scrollWidth > brand.clientWidth + 1 || Boolean(name && line && name.offsetHeight > line * 2.1);
        bar.classList.toggle("topbar-compact", crushedBrand || n.left < b.right + 8 || n.right > edge + 1);
      }
      document.documentElement.style.setProperty("--topbar-h", `${bar.offsetHeight}px`);
    };
    set();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    for (const el of bar.querySelectorAll(".topbar-brand, .nav-links")) ro.observe(el);
    window.addEventListener("resize", set);
    return () => { ro.disconnect(); window.removeEventListener("resize", set); };
  }, []);

  // Track visitor once per session (fire-and-forget to Google Sheets)
  useEffect(() => { trackVisitor(window.location.pathname); }, []);

  const navigate = (path: string) => {
    const base = import.meta.env.BASE_URL || "/";
    const fullPath = path.startsWith(base) ? path : base.replace(/\/$/, "") + path;
    if (window.location.pathname + window.location.search + window.location.hash !== fullPath) {
      window.history.pushState({}, "", fullPath);
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    const url = new URL(fullPath, window.location.origin);
    setRoute(parseRoute(url.pathname));
    setLinkedLocale(readCompareLocale(url));
    setMobileMenuOpen(false);
  };

  const toggleTheme = () => setTheme(t => t === "light" ? "dark" : "light");

  const brandName = locale === "th" ? "ดัชนีเมืองอัจฉริยะไทย" : locale === "zh" ? "泰国智慧城市指数" : "Smart City Thailand Index";

  return (
    <div className={`page-shell ${isDashboardRoute ? "page-shell-dashboard" : ""} ${isCanvasRoute ? "page-shell-canvas" : ""}`}>
      {isDashboardRoute && (
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Dataset",
            "name": "SCITI - Smart City Thailand Index",
            "description": "Thailand smart-city data platform: city profiles, research estimates, source records, comparisons and provincial cultural context. Data scope, dates and limitations are disclosed.",
            "url": "https://sciti.nonarkara.org/",
            "creator": {
              "@type": "Organization",
              "name": "Digital Economy Promotion Agency (depa)"
            },
            "license": "https://creativecommons.org/licenses/by/4.0/",
            "inLanguage": ["th", "en", "zh-Hans"],
            "keywords": ["Thailand", "Smart City", "City Data", "Research Evidence", "Provincial Context"]
          })}
        </script>
      )}
      {/* ─── HEADER — ONE LINE ─── */}
      <a href="#main-content" className="skip-link">{locale === "th" ? "ข้ามไปยังเนื้อหา" : locale === "zh" ? "跳转到主要内容" : "Skip to content"}</a>
      {!isCanvasRoute && (
        <nav className={`topbar${topbarScrolled ? " topbar-scrolled" : ""}`}>
        {/* One band, one hierarchy. The three institutional marks and the
            product wordmark used to sit in two stacked rows — a whole row of
            height given to 130 pixels of logos, then a second row for the
            name. That second row was the spatial hallucination. Now the
            marks lead the line, a hairline separates them from the product,
            and the navigation anchors the right edge. */}
        <div className="topbar-brand">
          <div className="institutional-logos">
            <div className="institutional-logo-container">
              <ResponsiveImage
                src={MDES_LOGO.src}
                alt={locale === "th" ? "กระทรวงดิจิทัลเพื่อเศรษฐกิจและสังคม" : "Ministry of Digital Economy and Society"}
                className="institutional-logo"
                width={MDES_LOGO.width}
                height={MDES_LOGO.height}
                loading="eager"
              />
            </div>
            <div className="institutional-logo-container">
              <ResponsiveImage
                src={DEPA_LOGO.src}
                alt={locale === "th" ? "สำนักงานส่งเสริมเศรษฐกิจดิจิทัล" : "Digital Economy Promotion Agency (depa)"}
                className="institutional-logo"
                width={DEPA_LOGO.width}
                height={DEPA_LOGO.height}
                loading="eager"
              />
            </div>
            {/* The Smart City Thailand seal, once, in the same line as the
                two institutions behind the programme. It used to sit in the
                topbar lockup directly below, and printing the same square
                mark twice 44 pixels apart read as a mistake rather than as
                branding. */}
            <div className="institutional-logo-container">
              <ResponsiveImage
                src={SMART_CITY_LOGO.src}
                alt={locale === "th" ? "สำนักงานเมืองอัจฉริยะไทย" : locale === "zh" ? "泰国智慧城市办公室" : "Smart City Thailand Office"}
                className="institutional-logo"
                width={SMART_CITY_LOGO.width}
                height={SMART_CITY_LOGO.height}
                loading="eager"
              />
            </div>
          </div>
          <span className="topbar-rule" aria-hidden="true" />
          <button type="button" className="brand-lockup" aria-label={brandName} onClick={() => navigate("/")}>
            <span className="brand-name">{brandName}</span>
            <span className="brand-short" aria-hidden="true">SCITI</span>
          </button>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className="nav-toggle"
            aria-expanded={mobileMenuOpen}
            aria-label={
              mobileMenuOpen
                ? locale === "th"
                  ? "ปิดเมนูนำทาง"
                  : locale === "zh"
                    ? "关闭导航菜单"
                    : "Close navigation menu"
                : locale === "th"
                  ? "เปิดเมนูนำทาง"
                  : locale === "zh"
                    ? "打开导航菜单"
                    : "Open navigation menu"
            }
            onClick={() => setMobileMenuOpen(open => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <div className={`nav-links ${mobileMenuOpen ? "nav-links-open" : ""}`}>
            {/* Phase 2.4 \u2014 13 flat items consolidated into 5 grouped dropdowns */}
            <TopbarNav
              locale={locale}
              currentKind={route.kind}
              currentCityId={route.kind === "city" ? route.cityId : undefined}
              onNavigate={navigate}
              mobileOpen={mobileMenuOpen}
              onClose={() => setMobileMenuOpen(false)}
            />
            <button
              type="button"
              className="theme-toggle"
              aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
              onClick={toggleTheme}
            >
              {theme === "light" ? "\u263E" : "\u2600"}
            </button>
            {/* The assistant, in the navigation. Below 1280px the content
                column has no gutter, so a fixed button would cover the
                words being read; there it belongs with the other
                controls. Above 1280px the floating button takes over and
                this entry is hidden, so it is never in two places at
                once. */}
            <button
              type="button"
              className="chat-nav-btn"
              aria-label={
                locale === "th"
                  ? "ถามเกี่ยวกับเมืองอัจฉริยะไทย"
                  : locale === "zh"
                    ? "询问泰国智慧城市"
                    : "Ask about Thai smart cities"
              }
              onClick={() => {
                setMobileMenuOpen(false);
                openChat();
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </button>
            <div
              className="locale-segmented"
              role="group"
              aria-label={locale === "th" ? "เลือกภาษา" : locale === "zh" ? "选择语言" : "Select language"}
            >
              <button
                type="button"
                className="locale-segmented-btn"
                aria-pressed={locale === "en"}
                aria-label="English"
                onClick={() => setLocale("en")}
              >
                EN
              </button>
              <button
                type="button"
                className="locale-segmented-btn"
                aria-pressed={locale === "th"}
                aria-label="ภาษาไทย"
                onClick={() => setLocale("th")}
              >
                TH
              </button>
              <button
                type="button"
                className="locale-segmented-btn"
                aria-pressed={locale === "zh"}
                aria-label="中文"
                onClick={() => setLocale("zh")}
              >
                CN
              </button>
            </div>
          </div>
        </div>
      </nav>
      )}

      {/* ─── CONTENT ─── */}
      <main id="main-content" data-page-path={route.path} className={`page-frame ${isDashboardRoute ? "page-frame-dashboard" : ""} ${isCanvasRoute ? "page-frame-canvas" : ""}`} key={getRouteKey(route)}>
        {!["home","city","canvas","bingo","map","rankings","compare"].includes(route.kind) && <PageMascot kind={route.kind} locale={locale} photo={PAGE_HERO_ASSETS[route.kind as StaticHeroKind] ? <PagePhotoHero route={route} locale={locale} /> : undefined} />}
        {isCanvasRoute && <PageMascot kind="canvas" locale={locale} />}
        <ErrorBoundary locale={locale}>
          <Suspense fallback={<PageSkeleton locale={locale} />}>
            {route.kind === "rankings" ? (
              <RankingsPage locale={locale} onNavigate={navigate} guide={<PageMascot kind="rankings" locale={locale} photo={<PagePhotoHero route={route} locale={locale} />} />} />
            ) : route.kind === "methodology" ? (
              <MethodologyPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "story" ? (
              <StoryPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "why" ? (
              <WhyPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "showcase" ? (
              <ShowcasePage locale={locale} onNavigate={navigate} />
            ) : route.kind === "partners" ? (
              <PartnershipsPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "map" ? (
              <MapDashboardPage locale={locale} onNavigate={navigate} guide={<PageMascot kind="map" locale={locale} photo={<PagePhotoHero route={route} locale={locale} />} />} />
            ) : route.kind === "asus" ? (
              <AsusPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "audit" ? (
              <AuditPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "references" ? (
              <ReferencesPage locale={locale} />
            ) : route.kind === "program" ? (
              <ProgramPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "knowledge" ? (
              <KnowledgePage locale={locale} onNavigate={navigate} />
            ) : route.kind === "discover" ? (
              <DiscoverPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "invest" ? (
              <InvestPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "compare" ? (
              <ComparePage locale={locale} onNavigate={navigate} guide={<PageMascot kind="compare" locale={locale} photo={<PagePhotoHero route={route} locale={locale} />} />} />
            ) : route.kind === "bingo" ? (
              <ScitiBingoPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "baseline" ? (
              <BaselinePage locale={locale} onNavigate={navigate} />
            ) : route.kind === "city" ? (
              isMunicipalContextCity(route.cityId) ? <LaemChabangPage locale={locale} /> : <CityDetailPage cityId={route.cityId} locale={locale} onNavigate={navigate} />
            ) : route.kind === "canvas" ? (
              <CityCanvasPage cityId={route.cityId} locale={locale} onNavigate={navigate} />
            ) : route.kind === "about" ? (
              <AboutPage locale={locale} onNavigate={navigate} />
            ) : route.kind === "creative-economy" ? (
              <CreativeEconomyPage locale={locale} onNavigate={navigate} />
            ) : (
              <HomePage locale={locale} onNavigate={navigate} />
            )}
          </Suspense>
        </ErrorBoundary>

        {!isCanvasRoute && !isBingoRoute && <DataFeedback locale={locale} />}
      </main>

      {(!isDashboardRoute && !isCanvasRoute && !isBingoRoute) && (
        <>
          {/* ─── NEWS FEED ─── */}
          <section className="news-section">
            <div className="section">
              <p className="eyebrow">{locale === "th" ? "ข่าวสาร" : locale === "zh" ? "资讯" : "News feed"}</p>
              <h2>{locale === "th" ? "ข่าวล่าสุด" : locale === "zh" ? "最新动态" : "Latest"}</h2>
              <div className="news-grid">
                {newsItems.map((item, i) => (
                  <a key={i} href={item.url} target="_blank" rel="noopener noreferrer" className="news-item">
                    <span className="news-date">{item.date}</span>
                    <span className="news-title">{locale === "th" ? item.titleTh : locale === "zh" ? item.titleZh : item.titleEn}</span>
                    <span className="news-source">{item.source} →</span>
                  </a>
                ))}
              </div>
            </div>
          </section>

          {/* ─── NEWSLETTER SIGNUP ─── */}
          {/* No horizontal padding here — the .section inside carries the column
              gutter, and a wrapper gutter on top of it pushed this block 16px
              inboard of every other block on the page. */}
          <section className="newsletter-section" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)", padding: "16px 0", textAlign: "left" }}>
            <div className="section" style={{ maxWidth: "600px", margin: "0 auto" }}>
              {/* §11.7 — this ran at --text-display (32px) in an <h3>, which put
                  a 32px heading BELOW the 27.2px <h2> sections on every page and
                  inverted the outline. It is a footer utility panel, not a
                  section headline, so it sits at body weight. */}
              <h3 style={{ fontSize: "var(--text-body)", fontWeight: 700, marginBottom: "0.5rem", color: "var(--ink)" }}>
                {locale === "th" ? "ข่าวงานวิจัย" : locale === "zh" ? "研究更新" : "Research updates"}
              </h3>
              <p style={{ marginBottom: "1.5rem", color: "var(--2)" }}>
                {locale === "th"
                  ? "สอบถามทีมบรรณาธิการเกี่ยวกับงานวิจัยฉบับถัดไป"
                  : locale === "zh"
                    ? "向编辑团队咨询下一期研究发布。"
                    : "Ask the editorial team about upcoming research releases."}
              </p>
              <a className="cta-button" href="mailto:non.ar@depa.or.th?subject=SCITI%20research%20updates">
                {locale === "th" ? "ขอรับข่าวงานวิจัยทางอีเมล" : locale === "zh" ? "通过邮件申请研究更新" : "Request research updates by email"}
              </a>
            </div>
          </section>

          {/* ─── NEW FOOTER ─── */}
          <footer className="site-footer">
            <div className="section footer-core">
              <div className="footer-logos">
                <div className="institutional-logo-container"><ResponsiveImage src={MDES_LOGO.src} alt="MDES" className="footer-logo" width={MDES_LOGO.width} height={MDES_LOGO.height} /></div>
                <div className="institutional-logo-container"><ResponsiveImage src={DEPA_LOGO.src} alt="depa" className="footer-logo" width={DEPA_LOGO.width} height={DEPA_LOGO.height} /></div>
                <div className="institutional-logo-container"><ResponsiveImage src={SMART_CITY_LOGO.src} alt="Smart City Thailand" className="footer-logo" width={SMART_CITY_LOGO.width} height={SMART_CITY_LOGO.height} /></div>
                <div className="institutional-logo-container"><ResponsiveImage src={SLIC_LOGO.src} alt="SLIC Index" className="footer-logo" width={SLIC_LOGO.width} height={SLIC_LOGO.height} /></div>
              </div>

              <nav
                className="footer-nav"
                aria-label={locale === "th" ? "ลิงก์ท้ายเว็บ" : locale === "zh" ? "页脚链接" : "Footer links"}
                style={{ display: "flex", gap: "8px 20px", flexWrap: "wrap" }}
              >
                <button type="button" className="endpoint-link" onClick={() => navigate("/why")}>
                  {locale === "th" ? "ทำไมต้อง SCITI" : locale === "zh" ? "为什么是 SCITI" : "Why SCITI"}
                </button>
                <button type="button" className="endpoint-link" onClick={() => navigate("/map")}>
                  {locale === "th" ? "แผนที่ประเทศ" : locale === "zh" ? "全国地图" : "National Map"}
                </button>
              </nav>

              <details className="footer-fineprint">
                <summary>{locale === "th" ? "เกี่ยวกับโครงการ SCITI" : locale === "zh" ? "关于SCITI项目" : "About the SCITI project"}</summary>
                <p style={{ fontWeight: 600, color: "var(--ink)", marginBottom: "0.5rem", fontSize: "var(--text-body)" }}>
                  {locale === "th" ? "SCITI (sciti.nonarkara.org) -- แพลตฟอร์มข้อมูลเมืองอัจฉริยะไทย" : locale === "zh" ? "SCITI (sciti.nonarkara.org) —— 泰国智慧城市数据平台" : "SCITI (sciti.nonarkara.org) -- Thailand's smart-city data platform"}
                </p>
                <p style={{ fontWeight: 600, color: "var(--teal)", marginBottom: "1rem", fontSize: "var(--text-body)", letterSpacing: "0.05em", textTransform: "uppercase" as const }}>
                  {locale === "th" ? "ข้อมูลเมือง แหล่งอ้างอิง และเครื่องมือเปรียบเทียบ" : locale === "zh" ? "城市档案、来源与比较工具" : "City profiles, sources and comparison tools"}
                </p>
                <p style={{ marginBottom: "1rem", color: "var(--3)", lineHeight: "1.6" }}>
                  {locale === "th"
                    ? "SCITI เป็นต้นแบบเครื่องมือนโยบายสาธารณะดิจิทัลสำหรับเปรียบเทียบเมืองไทยด้วยข้อมูลฐานสาธารณะ งานวิจัยที่มีแหล่งอ้างอิง และวิธีรวมคะแนนแบบเปิดเผย โดยวางงานไว้ในบริบทของเครือข่ายย่านสร้างสรรค์ เมืองอัจฉริยะ และการกระจายโอกาสทางเศรษฐกิจของไทย"
                    : locale === "zh"
                      ? "SCITI 是一项数字公共政策工具原型，以公开基线、有来源的研究和透明的汇总方法比较泰国城市，并将成果置于泰国创意街区、智慧城市和经济机会下沉的政策语境中。"
                      : "SCITI is a digital public-policy prototype for comparing Thai cities through public baselines, source-linked research, and a transparent aggregation method. It places that work in the context of Thailand's creative districts, smart-city programme, and decentralized economic opportunity."}
                </p>
                <p style={{ marginBottom: "1rem", color: "var(--3)", lineHeight: "1.6" }}>
                  <strong style={{ color: "var(--3)" }}>{locale === "th" ? "การอ้างอิงข้อมูล: " : locale === "zh" ? "数据归属： " : "Data Attribution: "}</strong>
                  {locale === "th"
                    ? "ฉบับเผยแพร่นี้ผสานข้อมูลฐานสาธารณะระดับจังหวัด ทะเบียนและแพลตฟอร์มสาธารณะ รวมถึงดุลยพินิจทางวิจัยที่ระบุไว้อย่างชัดเจน แฟ้มเมืองและไฟล์ส่งออกแสดงสถาบันต้นทาง ระดับพื้นที่ ค่าความเชื่อมั่น และข้อจำกัด ไม่อ้างว่าทุกค่าเป็นข้อมูลเทศบาลหรือข้อมูลสด"
                    : locale === "zh"
                      ? "本版本结合省级公开基线、公开名录与平台记录，以及明确标注的研究判断。城市档案与导出文件说明来源机构、地理层级、置信度和局限；我们不声称每个值都是市级或实时数据。"
                      : "This release combines provincial public baselines, public registries and platform records, and explicitly labelled research judgement. City dossiers and exports disclose source institutions, geographic level, confidence, and limitations; not every value is claimed to be municipal or live."}
                </p>
                <p style={{ marginBottom: "1rem", color: "var(--3)", lineHeight: "1.6" }}>
                  <strong style={{ color: "var(--3)" }}>{locale === "th" ? "กิตติกรรมประกาศ: " : locale === "zh" ? "致谢： " : "Acknowledgments: "}</strong>
                  {locale === "th"
                    ? "หัวข้อสำหรับศึกษาเปรียบเทียบเพิ่มเติม ได้แก่ ข้อมูลวัฒนธรรมและโครงสร้างพื้นฐานของ Amsterdam, Barcelona, Buenos Aires, Seoul และ Singapore รายชื่อนี้ไม่ใช่การรับรองหรือความร่วมมืออย่างเป็นทางการ"
                    : locale === "zh"
                      ? "可进一步比较阿姆斯特丹、巴塞罗那、布宜诺斯艾利斯、首尔及新加坡的文化与基础设施数据工作。本清单不代表认可或正式合作。"
                      : "Further comparative reading can explore cultural and infrastructure data in Amsterdam, Barcelona, Buenos Aires, Seoul and Singapore. This list does not imply endorsement or a formal partnership."}
                </p>
                <p style={{ marginBottom: "1rem", color: "var(--3)", lineHeight: "1.6" }}>
                  <strong style={{ color: "var(--3)" }}>{locale === "th" ? "ติดต่อ: " : locale === "zh" ? "联系方式： " : "Contact: "}</strong>
                  {locale === "th"
                    ? "สอบถามข้อมูล เสนอความร่วมมือ หรือแจ้งแก้ไข ติดต่อทีม SCITI ได้ทาง sciti.nonarkara.org"
                    : locale === "zh"
                      ? "有关数据查询、合作提案或更正，请通过 sciti.nonarkara.org 联系 SCITI 团队。"
                      : "For data inquiries, partnership proposals, or corrections, contact the SCITI team via sciti.nonarkara.org"}
                </p>

              </details>
            </div>
            <ResearchNotes locale={locale} />
          </footer>
        </>
      )}

      {/* ─── GEMINI CHATBOT ─── */}
      {!isCanvasRoute && !isBingoRoute && (
        <Suspense fallback={null}>
          <GeminiChat locale={locale} />
        </Suspense>
      )}
    </div>
  );
}
