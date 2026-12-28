import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CityModel } from "./cityForm/engine";
import { LENSES, alike, readBuildings, formIndex, getFormRecord, inLocale, loadCityForm, placeOf, type Building, type CityFormFile, type Lens } from "./cityForm/data";
import { LENS_NAME, LENS_READING, SOURCE_LINE, allMeasures, figure, finding, headline, heightWords, measureName, others, standing, tags, type Tag } from "./cityForm/copy";
import { getCityById } from "./cityData";
import { getCityName, translate } from "./cityPresentation";
import { toAppPath } from "./routing";
import type { Locale } from "./types";
import "./cityForm/cityForm.css";

const readLens = (): Lens => {
  const asked = new URLSearchParams(window.location.search).get("lens");
  return LENSES.find(l => l === asked) ?? "height";
};
const wantsStill = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Many places are named on the map in Thai alone; say so, or a phone picks its own looped face. */
const thai = (words: string) => (/[\u0E00-\u0E7F]/.test(words) ? "th" : undefined);
type State = "waiting" | "loading" | "ready" | "failed" | "no-3d";

/** One city, seven ways of looking. The square is baked, so opening this tab
 *  costs one small file; nothing is fetched until the panel is on screen. */
export default function CityForm({ cityId, cityName, locale, onNavigate }: { cityId: string; cityName: string; locale: Locale; onNavigate: (path: string) => void }) {
  const record = getFormRecord(cityId);
  const [lens, setLens] = useState<Lens>(readLens);
  const [state, setState] = useState<State>("waiting");
  const [file, setFile] = useState<CityFormFile | null>(null);
  const [moving, setMoving] = useState(() => !wantsStill());
  const [photo, setPhoto] = useState<"idle" | "loading" | "failed">("idle");
  const [picked, setPicked] = useState<{ index: number; tag: Tag } | null>(null);
  const [near, setNear] = useState<Tag | null>(null);
  const [asks, setAsks] = useState(0), [life, setLife] = useState(0);
  const [around, setAround] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const stage = useRef<HTMLDivElement>(null), floats = useRef<HTMLDivElement>(null), minutes = useRef<HTMLSpanElement>(null);
  const model = useRef<CityModel | null>(null), parts = useRef<{ file: CityFormFile; buildings: Building[]; size: number } | null>(null);
  const lensNow = useRef(lens);
  const shown = useRef<Tag[]>([]);
  const t = (en: string, th: string, zh: string) => translate(locale, { en, th, zh });
  const anchor = record ? inLocale(record.name, locale) : "";

  const labels = useMemo(() => {
    if (!file) return [];
    const list = tags(file, lens, locale, anchor, narrow ? 3 : 5);
    return picked ? [picked.tag, ...list.slice(0, narrow ? 2 : 4)] : list;
  }, [file, lens, locale, anchor, picked, narrow]);
  useEffect(() => { shown.current = labels; model.current?.wake(); }, [labels]);

  /** Stand each numbered pin on its place, clear of the others. The words are in the key below, never on the model. */
  const place = useCallback(() => {
    const box = floats.current, now = model.current, host = stage.current;
    if (!box || !now || !host) return;
    const w = host.clientWidth, h = host.clientHeight, taken: { l: number; r: number; t: number; b: number }[] = [];
    const nodes = Array.from(box.children) as HTMLElement[];
    shown.current.forEach((tag, i) => {
      const node = nodes[i];
      if (!node) return;
      const at = now.project(tag.x, tag.y, tag.z), nw = node.offsetWidth, nh = node.offsetHeight;
      const off = !at.front || at.x < 6 || at.x > w - 6 || at.y < 24 || at.y > h - 4;
      let top = at.y - 14 - nh;
      const left = Math.max(6, Math.min(w - nw - 6, at.x - nw / 2));
      for (let n = 0; n < 6; n++) { const hit = taken.find(b => left < b.r + 2 && left + nw > b.l - 2 && top < b.b + 2 && top + nh > b.t - 2); if (!hit) break; top = hit.t - nh - 3; }
      const show = !off && top > 2;
      node.style.opacity = show ? "1" : "0";
      if (!show) return;
      taken.push({ l: left, r: left + nw, t: top, b: top + nh });
      node.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      node.style.zIndex = String(Math.max(0, Math.round(top))); // a stem passes behind the pins below it
      const line = node.lastElementChild as HTMLElement;
      line.style.left = `${(at.x - left).toFixed(1)}px`;
      line.style.height = `${Math.max(0, at.y - top - nh).toFixed(1)}px`;
    });
    if (minutes.current) minutes.current.textContent = String(Math.round(now.minutes));
  }, []);

  useEffect(() => {
    const host = stage.current;
    if (!host || !record) return;
    const stop = new AbortController();
    let made: CityModel | null = null, begun = false, visible = false;
    const measure = () => {
      const w = host.clientWidth, h = host.clientHeight;
      setNarrow(w < 560);
      if (w && h) made?.resize(w, h, Math.min(w < 560 ? 1.75 : 2, window.devicePixelRatio || 1));
    };
    const begin = async () => {
      begun = true;
      setState("loading");
      let data: CityFormFile;
      try { data = await loadCityForm(cityId, stop.signal); } catch { if (!stop.signal.aborted) { begun = false; setState("failed"); } return; }
      if (stop.signal.aborted) return;
      setFile(data);
      try {
        const [{ CityModel: Model, AROUND }, { drawGround, loadPhoto }] = await Promise.all([import("./cityForm/engine"), import("./cityForm/ground")]);
        if (stop.signal.aborted) return;
        const canvas = document.createElement("canvas"), buildings = readBuildings(data), size = host.clientWidth < 560 ? 1536 : 2048;
        host.prepend(canvas);
        // The photo comes from elsewhere, so the model starts from its own data.
        const first = lensNow.current === "photo" ? "height" : lensNow.current;
        made = new Model(canvas, data, buildings, first, drawGround(first, data, buildings, size), wantsStill());
        parts.current = { file: data, buildings, size };
        model.current = made;
        made.onFrame = place;
        // Phones take the picture away from a page in the background, and give it back.
        canvas.addEventListener("webglcontextlost", e => {
          if (stop.signal.aborted) return;
          e.preventDefault(); setState("loading");
          setTimeout(() => { if (!stop.signal.aborted) setState("no-3d"); }, 5000);
        });
        canvas.addEventListener("webglcontextrestored", () => { if (!stop.signal.aborted) setLife(n => n + 1); });
        measure();
        setState("ready");
        if (visible) made.start();
        // The land around comes last and from elsewhere; without it the model stands on its own.
        if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) void loadPhoto(data.at, 1536, AROUND, 15).then(land => { if (!stop.signal.aborted) { made?.surround(land); setAround(true); } }, () => {});
      } catch { host.querySelector("canvas")?.remove(); setState("no-3d"); }
    };
    const watch = typeof IntersectionObserver === "function" ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !begun) void begin();
      if (visible) made?.start(); else made?.sleep();
    }, { rootMargin: "120px" }) : null;
    const sized = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    watch?.observe(host); sized?.observe(host);
    return () => { stop.abort(); watch?.disconnect(); sized?.disconnect(); made?.destroy(); model.current = null; parts.current = null; host.querySelector("canvas")?.remove(); };
  }, [cityId, record, place, life]);

  // Draw a lens the first time it is asked for, then show it.
  useEffect(() => {
    lensNow.current = lens;
    const now = model.current, have = parts.current;
    if (state !== "ready" || !now || !have) return;
    let gone = false;
    const show = async () => {
      const { drawGround, loadPhoto } = await import("./cityForm/ground");
      if (gone) return;
      if (!now.has(lens)) {
        if (lens !== "photo") now.setPicture(lens, drawGround(lens, have.file, have.buildings, have.size));
        else {
          setPhoto("loading");
          try { const image = await loadPhoto(have.file.at, have.size); if (gone) return; now.setPicture(lens, image); setPhoto("idle"); } catch { if (!gone) setPhoto("failed"); return; }
        }
      }
      now.show(lens);
    };
    void show();
    return () => { gone = true; };
  }, [lens, state, asks]);

  useEffect(() => { model.current?.play(moving); }, [moving, state]);

  useEffect(() => {
    const applyLens = (next: Lens) => {
      if (next === lensNow.current) return;
      setPicked(null); setNear(null); if (model.current) model.current.picked = -1;
      setPhoto("idle"); setLens(next); setAsks(n => n + 1);
    };
    const onPop = () => applyLens(readLens());
    const onLensEvent = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      const found = LENSES.find(l => l === detail);
      if (found) applyLens(found);
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("sciti:form-lens", onLensEvent);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("sciti:form-lens", onLensEvent);
    };
  }, []);

  const choose = (next: Lens) => {
    setPicked(null); setNear(null); if (model.current) model.current.picked = -1;
    setPhoto("idle"); setLens(next); setAsks(n => n + 1);
    const url = new URL(window.location.href);
    url.searchParams.set("lens", next);
    window.history.replaceState(window.history.state, "", url);
  };

  const at = (tag: Tag) => near !== null && near.x === tag.x && near.y === tag.y;
  const visit = (tag: Tag | null) => {
    const to = tag && !at(tag) ? tag : null;
    if (to && (!picked || picked.tag !== to)) {
      setPicked(null);
      if (model.current) model.current.picked = -1;
    }
    setNear(to);
    model.current?.goTo(to);
  };
  const zoom = (by: number) => { if (model.current?.zoom(by)) setNear(null); };
  // Sideways turns the model; up and down stays with the page on a phone.
  const drag = useRef<{ id: number; x: number; y: number; x0: number; y0: number; far: number; turning: boolean } | null>(null);
  // Turning by hand ends the slow turn, not the walkers or the clock.
  const rest = () => { if (lens !== "syntax" && lens !== "walk") setMoving(false); };
  const onDown = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest("button")) return; drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0, turning: false }; };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.far += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY;
    // A thumb on its way down the page is not turning the model.
    if (d.far > 6 && (e.pointerType === "mouse" || Math.abs(d.x - d.x0) > 1.5 * Math.abs(d.y - d.y0))) d.turning = true;
    if (d.turning) { stage.current?.setPointerCapture?.(e.pointerId); model.current?.turnBy(-dx * 0.32, e.pointerType === "mouse" ? dy * 0.22 : 0); rest(); }
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current, box = stage.current?.getBoundingClientRect();
    drag.current = null;
    if (d && d.far <= 6 && box) pickAt(e.clientX - box.left, e.clientY - box.top, e.pointerType === "mouse" ? 3 : 16);
  };
  const pickAt = (px: number, py: number, reach: number) => {
    const now = model.current, have = parts.current;
    if (!now || !have) return;
    const index = now.buildingAt(px, py, reach), one = have.buildings[index];
    now.picked = one ? index : -1;
    if (!one) { setPicked(null); now.wake(); return; }
    setNear(null);
    const ring = one.rings[0], x = ring.reduce((s, p) => s + p[0], 0) / ring.length, y = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    setPicked({ index, tag: { x, y, z: one.h, title: have.file.names[index] ?? t("This building", "อาคารนี้", "这栋建筑"), value: one.h ? heightWords(one, locale) : t("an outline with no recorded height", "มีเพียงขอบอาคาร ยังไม่มีบันทึกความสูง", "只有轮廓，没有高度记录") } });
  };
  const onKey = (e: React.KeyboardEvent) => {
    const host = stage.current;
    if (e.target !== host) return;
    const step: Record<string, () => void> = { ArrowLeft: () => model.current?.turnBy(-12), ArrowRight: () => model.current?.turnBy(12), ArrowUp: () => model.current?.turnBy(0, 6), ArrowDown: () => model.current?.turnBy(0, -6), "+": () => zoom(0.82), "=": () => zoom(0.82), "-": () => zoom(1.22), Escape: () => visit(null), Enter: () => host && pickAt(host.clientWidth / 2, host.clientHeight / 2, 40) };
    if (!step[e.key]) return;
    e.preventDefault(); step[e.key]();
    if (e.key.startsWith("Arrow")) rest();
  };

  if (!record) return (
    <section className="section city-form-none">
      <h3>{t("This site has not been placed on the map", "ยังระบุตำแหน่งพื้นที่นี้บนแผนที่ไม่ได้", "尚未在地图上定位此地")}</h3>
      <p>{t(`The registry names ${cityName}, but no public map or project document we found gives a place that matches it. A model of a guessed square would show somebody else’s town.`, `ทะเบียนมีชื่อ${cityName} แต่ยังไม่พบแผนที่สาธารณะหรือเอกสารโครงการที่ระบุตำแหน่งตรงกัน หากเดาตำแหน่ง แบบจำลองจะกลายเป็นเมืองของคนอื่น`, `登记册中有${cityName}，但我们没有找到能与之对应的公开地图或项目文件。凭猜测建模，展示的会是别人的城镇。`)}</p>
    </section>
  );

  /** The building you tapped is the dot; the named places keep their numbers. */
  const pin = (i: number) => (picked ? (i ? i : "•") : i + 1);
  const kin = alike(cityId).flatMap(id => { const city = getCityById(id), form = getFormRecord(id); return city && form ? [{ id, name: getCityName(city, locale), form }] : []; });
  const compareKinPath = kin.length > 0
    ? `/compare?${[cityId, ...kin.map(k => k.id)].map(id => `city=${encodeURIComponent(id)}`).join("&")}`
    : null;
  const main = headline(lens), place3 = main ? placeOf(cityId, main) : null, order = main ? standing(cityId, main, locale) : null;
  const count = file ? file.counts.landmarks + file.counts.nodes + file.counts.districts : 0;
  return (
    <section className="section city-form" aria-labelledby={`city-form-${cityId}`}>
      <header className="city-form-head">
        <h3 id={`city-form-${cityId}`}>{t(`Two kilometres around ${anchor}`, `สองกิโลเมตรรอบ${anchor}`, `${anchor}周边两公里`)}</h3>
        <div className="city-form-lenses" role="group" aria-label={t("Ways of looking", "มุมมอง", "观看方式")}>
          {LENSES.map(l => <button key={l} type="button" aria-pressed={l === lens} onClick={() => choose(l)}>{LENS_NAME[l][locale]}</button>)}
        </div>
      </header>
      <div className="city-form-body">
        <div className="city-form-view">
        <div className="city-form-stage" ref={stage} data-lens={lens} data-state={state} tabIndex={0} role="application" aria-roledescription={t("3D model", "แบบจำลองสามมิติ", "三维模型")}
          aria-label={t(`3D model of ${anchor}. ${LENS_READING[lens].en} Arrow keys turn it, plus and minus zoom, Enter names the building in the middle.`, `แบบจำลองสามมิติของ${anchor} ${LENS_READING[lens].th} ใช้ปุ่มลูกศรเพื่อหมุน บวกลบเพื่อซูม Enter เพื่อดูอาคารตรงกลาง`, `${anchor}三维模型。${LENS_READING[lens].zh}方向键旋转，加减键缩放，回车键说明中央的建筑。`)}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current = null; }} onKeyDown={onKey}>
          <div className="city-form-floats" ref={floats} aria-hidden="true">
            {state === "ready" && labels.map((tag, i) => <div key={`${lens}-${i}-${tag.title}`} className={(picked && i === 0) || at(tag) ? "is-picked" : undefined}>{pin(i)}<i /></div>)}
          </div>
          <p className="visually-hidden" role="status">{picked ? `${picked.tag.title}, ${picked.tag.value}` : ""}</p>
          {state !== "ready" && <p className="city-form-note" role="status">{
            state === "failed" ? t("The model did not load. Check the connection and open this tab again.", "โหลดแบบจำลองไม่สำเร็จ ตรวจการเชื่อมต่อแล้วเปิดแท็บนี้อีกครั้ง", "模型未能加载。请检查网络后重新打开此标签。")
            : state === "no-3d" ? t("This browser cannot draw 3D here. The figures are still below.", "เบราว์เซอร์นี้แสดงภาพสามมิติไม่ได้ แต่ยังดูตัวเลขได้", "此浏览器无法显示三维画面，但仍可查看数据。")
            : t("Setting out the buildings", "กำลังวางอาคาร", "正在摆放建筑")}</p>}
          {photo !== "idle" && lens === "photo" && <p className="city-form-note" role="status">{photo === "loading" ? t("Fetching the satellite photo", "กำลังโหลดภาพดาวเทียม", "正在获取卫星照片") : t("The satellite photo did not arrive. The other views need no outside picture.", "ภาพดาวเทียมไม่มา มุมมองอื่นไม่ต้องใช้ภาพจากภายนอก", "卫星照片未能获取。其他视图不依赖外部图片。")}</p>}
          {state === "ready" && <div className="city-form-tools">
            {lens === "walk" && <output><span ref={minutes}>0</span> {t("min", "นาที", "分钟")}</output>}
            {lens !== "figure" && <button type="button" onClick={() => setMoving(v => !v)} aria-label={moving ? t("Pause the movement", "หยุดการเคลื่อนไหว", "暂停") : t("Start the movement", "เริ่มการเคลื่อนไหว", "播放")}>{moving ? "❙❙" : "▶\uFE0E"}</button>}
            <button type="button" onClick={() => zoom(1.22)} aria-label={t("Zoom out", "ซูมออก", "缩小")}>−</button>
            <button type="button" onClick={() => zoom(0.82)} aria-label={t("Zoom in", "ซูมเข้า", "放大")}>+</button>
            {near && (
              <button
                type="button"
                className="city-form-reset"
                onClick={() => visit(null)}
                aria-label={t("Back to whole square", "กลับสู่มุมมองทั้งพื้นที่", "返回全貌")}
                title={t("Back to whole square", "กลับสู่มุมมองทั้งพื้นที่", "返回全貌")}
              >
                ↺
              </button>
            )}
          </div>}
        </div>
        {state === "ready" && <ol className="city-form-key" aria-label={t("Places on the model. Choose one to fly there, again to come back.", "สถานที่บนแบบจำลอง เลือกเพื่อเข้าไปดูใกล้ ๆ เลือกซ้ำเพื่อกลับ", "模型上的地点。选择即可飞近查看，再选一次返回。")}>
          {labels.map((tag, i) => <li key={`${lens}-${i}-${tag.title}`} className={(picked && i === 0) || at(tag) ? "is-picked" : undefined}><button type="button" aria-pressed={at(tag)} onClick={() => visit(tag)}><i aria-hidden="true">{pin(i)}</i><span><b lang={thai(tag.title)}>{tag.title}</b> <span lang={thai(tag.value)}>{tag.value}</span></span></button></li>)}
        </ol>}
        </div>
        <div className="city-form-says" aria-live="polite">
          <p className="city-form-finding">
            <strong>{main ? figure(main, record[main], locale) : file ? count : "—"}</strong>
            {file && <span>{finding(cityId, lens, file, locale).split(/([\u0E00-\u0E7F][\u0E00-\u0E7F ]*)/).map((run, i) => i % 2 ? <span key={i} lang="th">{run}</span> : run)}</span>}
          </p>
          {place3 && order && <figure className="city-form-place">
            <svg viewBox="0 0 230 22" role="img" aria-label={order} preserveAspectRatio="none">
              {place3.all.map((v, i) => <line key={i} x1={i * 2 + 1} x2={i * 2 + 1} y1={22} y2={22 - 3 - 17 * ((v - place3.all[0]) / (place3.all[place3.all.length - 1] - place3.all[0] || 1))} className={i === place3.all.indexOf(place3.value) ? "is-here" : undefined} />)}
            </svg>
            <figcaption>{order}</figcaption>
          </figure>}
          {others(lens).length > 0 && <dl>{others(lens).map(id => <div key={id}><dt>{measureName(id, locale)}</dt><dd>{figure(id, record[id], locale)}</dd></div>)}</dl>}
          {lens === "image" && file && <dl className="is-lynch">{([["paths", t("Paths", "เส้นทาง", "路径")], ["edges", t("Edges", "ขอบ", "边界")], ["districts", t("Districts", "ย่าน", "区域")], ["nodes", t("Nodes", "ชุมทาง", "节点")], ["landmarks", t("Landmarks", "ที่หมายตา", "地标")]] as const).map(([k, name]) => <div key={k} data-element={k}><dt>{name}</dt><dd>{k === "edges" ? (file.counts.edges ? "✓" : "—") : file.counts[k]}</dd></div>)}</dl>}
          <div className="city-form-kin">
            <div className="city-form-kin-head">
              <h4>{t("Most alike in shape", "เมืองที่รูปทรงใกล้เคียงที่สุด", "形态最相近的城市")}</h4>
              {compareKinPath && (
                <a
                  className="city-form-kin-compare"
                  href={toAppPath(compareKinPath)}
                  onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); onNavigate(compareKinPath); }}
                >
                  {t(`Compare these ${kin.length + 1} →`, `เทียบทั้ง ${kin.length + 1} เมือง →`, `对比这 ${kin.length + 1} 座城市 →`)}
                </a>
              )}
            </div>
            <ul>{kin.map(({ id, name, form }) => <li key={id}><a href={`/city/${id}?section=form&lens=${lens}`} onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); onNavigate(`/city/${id}?section=form&lens=${lens}`); }}>{name}</a>{main && <span>{figure(main, form[main], locale)}</span>}</li>)}</ul>
          </div>
          <p className="city-form-reading">{LENS_READING[lens][locale]}</p>
          <p className="city-form-source">
            {t(`One 2 × 2 km square, not the whole city, and not part of the SCITI score. Heights drawn twice as tall; known for ${record.known}% of buildings.`, `พื้นที่ 2 × 2 กม. ช่องเดียว ไม่ใช่ทั้งเมือง และไม่นำไปคิดคะแนน SCITI ความสูงวาดเป็นสองเท่าของจริง ทราบความสูง ${record.known}% ของอาคาร`, `仅为一个 2 × 2 公里样方，不代表整座城市，也不计入 SCITI 评分。高度按两倍绘制；${record.known}% 的建筑有高度数据。`)}{" "}
            {SOURCE_LINE[lens]}{around && lens !== "photo" && lens !== "figure" && t(" · surroundings © Esri, Maxar, Earthstar Geographics", " · พื้นที่โดยรอบ © Esri, Maxar, Earthstar Geographics", " · 周边影像 © Esri, Maxar, Earthstar Geographics")}, {lens === "walk" ? formIndex.walkedOn : formIndex.bakedAt}. <a href={`https://www.openstreetmap.org/${record.osm}`} target="_blank" rel="noopener noreferrer">{t("Centre point", "จุดกลาง", "中心点")} ↗</a> · <a href={`https://hub.nonarkara.org/`} target="_blank" rel="noopener noreferrer">{t("Measured with Cityhub", "วัดด้วย Cityhub", "由 Cityhub 测量")} ↗</a>
          </p>
        </div>
      </div>
      <table className="city-form-print">
        <caption>{t(`Two kilometres around ${anchor}: measured ${formIndex.bakedAt}, walks ${formIndex.walkedOn}`, `สองกิโลเมตรรอบ${anchor} วัดเมื่อ ${formIndex.bakedAt} การเดิน ${formIndex.walkedOn}`, `${anchor}周边两公里，测量于 ${formIndex.bakedAt}，步行 ${formIndex.walkedOn}`)}</caption>
        <tbody>{allMeasures.map(id => <tr key={id}><th scope="row">{measureName(id, locale)}</th><td>{figure(id, record[id], locale)}</td><td>{standing(cityId, id, locale)}</td></tr>)}</tbody>
      </table>
    </section>
  );
}
