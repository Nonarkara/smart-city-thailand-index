/** What each lens says about one square. Every sentence is built from a baked
 *  figure; nothing here is written about a particular city. */
import type { Locale } from "../types";
import { getFormRecord, inLocale, placeOf, type CityFormFile, type Lens, type MeasureId, type Spot } from "./data";

export type Say = Record<Locale, string>;
const say = (en: string, th: string, zh: string): Say => ({ en, th, zh });
const num = (v: number, digits = 0) => v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const LENS_NAME: Record<Lens, Say> = {
  height: say("Heights", "ความสูง", "高度"),
  photo: say("Photo", "ภาพถ่าย", "实景"),
  figure: say("Figure-ground", "ตึกกับที่ว่าง", "图底关系"),
  green: say("Green", "สีเขียว", "绿地"),
  image: say("ImageC", "จินตภาพเมือง", "城市意象"),
  syntax: say("Space Syntax", "สเปซซินแทกซ์", "空间句法"),
  walk: say("On foot", "เดินเท้า", "步行"),
};

/** The one line that says how to read the drawing. */
export const LENS_READING: Record<Lens, Say> = {
  height: say("Paler is lower, orange is tallest. Grey shapes lie flat because nobody has recorded or measured their height.", "สีอ่อนคือเตี้ย สีส้มคือสูงที่สุด รูปสีเทาวางราบเพราะยังไม่มีใครบันทึกหรือวัดความสูงไว้", "颜色越浅越低，橙色最高。灰色轮廓平放，因为没有高度记录或测量值。"),
  photo: say("A satellite photo laid over the measured buildings.", "ภาพถ่ายดาวเทียมวางทับอาคารที่วัดไว้", "卫星照片覆盖在实测建筑之上。"),
  figure: say("Black is building, paper is everything else: streets, yards, water. Architects read a town’s grain from it.", "สีดำคืออาคาร สีกระดาษคือที่เหลือทั้งหมด ถนน ลาน น้ำ สถาปนิกใช้อ่านเนื้อเมือง", "黑色是建筑，纸色是其余一切：街道、院落、水面。建筑师用它读城市肌理。"),
  green: say("Dark green is tree cover, light green is grass and shrubs, seen by satellite in 10 m squares.", "เขียวเข้มคือเรือนยอดไม้ เขียวอ่อนคือหญ้าและพุ่มไม้ เห็นจากดาวเทียมเป็นช่องละ 10 เมตร", "深绿是树冠，浅绿是草地和灌木，由卫星以 10 米方格识别。"),
  image: say("Image of the City, after Kevin Lynch: paths, edges, districts, nodes, landmarks. Read from an open map, not from residents’ own sketches.", "จินตภาพเมือง (Image of the City) ของเควิน ลินช์ มี 5 องค์ประกอบ เส้นทาง ขอบ ย่าน ชุมทาง ที่หมายตา อ่านจากแผนที่เปิด ไม่ใช่แผนที่ในใจที่ชาวเมืองวาดเอง", "凯文·林奇《城市意象》（Image of the City）五要素：路径、边界、区域、节点、地标。取自开放地图，并非居民手绘的心理地图。"),
  syntax: say("Bill Hillier’s space syntax: bright streets lie on the most ways with the least turning. A model of the network, not a count of people.", "สเปซซินแทกซ์ของบิล ฮิลลิเออร์ ถนนยิ่งสว่าง ยิ่งมีเส้นทางที่เลี้ยวน้อยที่สุดผ่านมาก เป็นแบบจำลองโครงข่าย ไม่ใช่การนับคน", "比尔·希列尔的空间句法：越亮的街道，处在越多“转弯最少”的路线上。这是路网模型，不是人流统计。"),
  walk: say("Streets light up as they are reached at 4.8 km/h from the centre. Dark streets take longer than 12 minutes.", "ถนนสว่างขึ้นเมื่อเดินไปถึง ที่ 4.8 กม./ชม. จากจุดกลาง ถนนที่ยังมืดใช้เวลาเกิน 12 นาที", "以每小时 4.8 公里从中心步行，走到的街道逐一亮起。仍暗的街道需要 12 分钟以上。"),
};

export const SOURCE_LINE: Record<Lens, string> = {
  height: "Overture Maps, OpenStreetMap · Google Open Buildings 2.5D Temporal 2023",
  photo: "© Esri, Maxar, Earthstar Geographics · Overture Maps",
  figure: "Overture Maps, OpenStreetMap", green: "ESA WorldCover 2021", image: "© OpenStreetMap contributors",
  syntax: "Overture Maps, OpenStreetMap", walk: "Overture Maps, OpenStreetMap",
};

const MEASURE: Record<MeasureId, { name: Say; unit: Say; digits: number; more: Say; less: Say }> = {
  built: { name: say("Ground under buildings", "พื้นที่ใต้อาคาร", "建筑占地"), unit: say("%", "%", "%"), digits: 0, more: say("More built up than", "มีอาคารหนาแน่นกว่า", "建筑覆盖高于"), less: say("Less built up than", "มีอาคารเบาบางกว่า", "建筑覆盖低于") },
  perKm2: { name: say("Buildings per km²", "อาคารต่อ ตร.กม.", "每平方公里建筑"), unit: say("", "", ""), digits: 0, more: say("More buildings than", "มีอาคารมากกว่า", "建筑数量多于"), less: say("Fewer buildings than", "มีอาคารน้อยกว่า", "建筑数量少于") },
  footprint: { name: say("Typical footprint", "ขนาดอาคารทั่วไป", "典型建筑基底"), unit: say(" m²", " ตร.ม.", " 平方米"), digits: 0, more: say("Larger footprints than", "อาคารใหญ่กว่า", "基底大于"), less: say("Smaller footprints than", "อาคารเล็กกว่า", "基底小于") },
  height: { name: say("Typical height", "ความสูงทั่วไป", "典型高度"), unit: say(" m", " ม.", " 米"), digits: 1, more: say("Taller than", "สูงกว่า", "高于"), less: say("Lower than", "เตี้ยกว่า", "低于") },
  green: { name: say("Green cover", "พื้นที่สีเขียว", "绿化覆盖"), unit: say("%", "%", "%"), digits: 0, more: say("Greener than", "เขียวกว่า", "绿化高于"), less: say("Less green than", "เขียวน้อยกว่า", "绿化低于") },
  trees: { name: say("Tree cover", "เรือนยอดไม้", "树冠覆盖"), unit: say("%", "%", "%"), digits: 0, more: say("More trees than", "ต้นไม้มากกว่า", "树冠多于"), less: say("Fewer trees than", "ต้นไม้น้อยกว่า", "树冠少于") },
  water: { name: say("Water", "ผืนน้ำ", "水面"), unit: say("%", "%", "%"), digits: 0, more: say("More water than", "น้ำมากกว่า", "水面多于"), less: say("Less water than", "น้ำน้อยกว่า", "水面少于") },
  reach: { name: say("Reached in 10 minutes", "เดินถึงใน 10 นาที", "10 分钟可达"), unit: say("%", "%", "%"), digits: 0, more: say("Clearly easier to cross on foot than", "เดินถึงกันได้มากกว่าอย่างชัดเจน เมื่อเทียบกับ", "步行可达性明显高于"), less: say("Clearly harder to cross on foot than", "เดินถึงกันได้น้อยกว่าอย่างชัดเจน เมื่อเทียบกับ", "步行可达性明显低于") },
  detour: { name: say("Walk per straight metre", "เดินจริงต่อระยะตรง", "步行绕行系数"), unit: say("×", " เท่า", " 倍"), digits: 2, more: say("Clearly longer detours than", "ต้องอ้อมมากกว่าอย่างชัดเจน เมื่อเทียบกับ", "绕行明显多于"), less: say("Clearly shorter detours than", "อ้อมน้อยกว่าอย่างชัดเจน เมื่อเทียบกับ", "绕行明显少于") },
  turns: { name: say("Right angles turned between streets", "จำนวนมุมฉากที่เลี้ยวระหว่างถนน", "街道间转过的直角数"), unit: say("", "", ""), digits: 1, more: say("More turning than", "เลี้ยวมากกว่า", "转弯多于"), less: say("Less turning than", "เลี้ยวน้อยกว่า", "转弯少于") },
  top10: { name: say("Modelled routes on the busiest tenth", "เส้นทางจำลองบนถนนหลักหนึ่งในสิบ", "最繁忙十分之一街道的模拟路线"), unit: say("%", "%", "%"), digits: 0, more: say("More concentrated than", "กระจุกตัวกว่า", "集中度高于"), less: say("More spread out than", "กระจายตัวกว่า", "分散度高于") },
};
export const figure = (id: MeasureId, value: number | null, locale: Locale) => (value === null ? "—" : num(value, MEASURE[id].digits) + MEASURE[id].unit[locale]);
export const measureName = (id: MeasureId, locale: Locale) => MEASURE[id].name[locale];

/** "Greener than 78 of the other 114 squares." */
export function standing(city: string, id: MeasureId, locale: Locale): string | null {
  const place = placeOf(city, id);
  if (!place) return null;
  const more = place.below >= place.above, n = more ? place.below : place.above, lead = MEASURE[id][more ? "more" : "less"][locale];
  return locale === "th" ? `${lead} ${n} จากอีก ${place.others} พื้นที่` : locale === "zh" ? `${lead}其余 ${place.others} 个样方中的 ${n} 个` : `${lead} ${n} of the other ${place.others} squares`;
}

const HEAD: Record<Lens, MeasureId | null> = { height: "height", photo: "perKm2", figure: "built", green: "green", image: null, syntax: "top10", walk: "reach" };
const REST: Record<Lens, MeasureId[]> = { height: ["perKm2"], photo: ["built", "footprint"], figure: ["perKm2", "footprint"], green: ["trees", "water"], image: [], syntax: ["turns"], walk: ["detour"] };
export const headline = (lens: Lens) => HEAD[lens];
export const others = (lens: Lens) => REST[lens];
export const allMeasures = Object.keys(MEASURE) as MeasureId[];

/** The sentence beside the number. */
export function finding(id: string, lens: Lens, file: CityFormFile, locale: Locale): string {
  const f = file.facts, r = getFormRecord(id)!, name = (n: { en: string; th: string; zh?: string } | null) => (n ? inLocale(n, locale) : null);
  const pick = (s: Say) => s[locale];
  if (lens === "height") return r.height === null
    ? pick(say("Too few heights are known here to give a typical one. Buildings without one lie flat.", "ทราบความสูงของอาคารที่นี่น้อยเกินกว่าจะบอกค่าทั่วไปได้ อาคารที่ไม่ทราบความสูงจึงวางราบ", "此处已知高度的建筑太少，无法给出典型高度。高度未知的建筑均平放。"))
    : pick(say(`The middle height among buildings whose height is known, about ${Math.max(1, Math.round(r.height / 3))} ${Math.round(r.height / 3) > 1 ? "floors" : "floor"}. The tallest stands ${heightWords(f.tall!, "en")}.`, `ค่ากลางของอาคารที่ทราบความสูง ราว ${Math.max(1, Math.round(r.height / 3))} ชั้น หลังที่สูงที่สุดสูง${heightWords(f.tall!, "th")}`, `已知高度建筑的中位数，约 ${Math.max(1, Math.round(r.height / 3))} 层。最高的一座${heightWords(f.tall!, "zh")}。`));
  if (lens === "photo") return pick(say(`buildings on each square kilometre, ${num(file.count)} in all. The largest covers ${num(f.big.m2)} m².`, `หลังต่อตารางกิโลเมตร รวมทั้งหมด ${num(file.count)} หลัง หลังใหญ่ที่สุดกินพื้นที่ ${num(f.big.m2)} ตร.ม.`, `座建筑/平方公里，共 ${num(file.count)} 座，最大的一座占地 ${num(f.big.m2)} 平方米。`));
  if (lens === "figure") return pick(say(`of the ground lies under a building. In the densest quarter-kilometre it is ${f.dense.pct}%.`, `ของพื้นดินอยู่ใต้อาคาร ในช่วง 250 เมตรที่แน่นที่สุดสูงถึง ${f.dense.pct}%`, `的地面被建筑覆盖；最密的 250 米方格达到 ${f.dense.pct}%。`));
  if (lens === "green") return f.patch
    ? pick(say(`of the square is trees, grass or shrubs. The largest unbroken patch is ${num(f.patch.ha)} hectares.`, `ของพื้นที่เป็นต้นไม้ หญ้า หรือพุ่มไม้ ผืนที่ต่อเนื่องใหญ่ที่สุดกว้าง ${num(f.patch.ha)} เฮกตาร์`, `为树木、草地或灌木。最大的连片绿地为 ${num(f.patch.ha)} 公顷。`))
    : pick(say("of the square is trees, grass or shrubs, with no patch as large as half a hectare.", "ของพื้นที่เป็นต้นไม้ หญ้า หรือพุ่มไม้ ไม่มีผืนใดใหญ่ถึงครึ่งเฮกตาร์", "为树木、草地或灌木，没有一片达到半公顷。"));
  if (lens === "syntax") { const street = name(f.through.name); return pick(say(`of modelled routes run along the busiest tenth of the streets.${street ? ` ${street} carries among the most.` : ""}`, `ของเส้นทางในแบบจำลองผ่านถนนสายหลักเพียงหนึ่งในสิบ${street ? ` ${street}อยู่ในกลุ่มที่รับมากที่สุด` : ""}`, `的模拟路线集中在最繁忙的十分之一街道上。${street ? `${street}承载最多之一。` : ""}`)); }
  if (lens === "walk") { const [low, high] = r.reachRange.map(v => num(v)); return pick(say(`of the ten-minute circle can typically be reached on foot. Of up to 30 starting points within 300 m of the centre, half reach ${low} to ${high}%; the walk drawn, from the centre itself, ${num(r.drawn)}%. The rest takes longer, because the streets do not run straight there.`, `ของวงเดินสิบนาทีเดินไปถึงได้จริงโดยทั่วไป จากจุดเริ่มไม่เกิน 30 จุดในระยะ 300 เมตรรอบจุดกลาง ครึ่งหนึ่งไปได้ ${low}–${high}% เส้นทางที่วาดเริ่มจากจุดกลางพอดี ไปได้ ${num(r.drawn)}% ส่วนที่เหลือใช้เวลานานกว่านั้น เพราะถนนไม่ได้ตรงไปถึง`, `的十分钟步行圈通常可以走到。从中心 300 米内至多 30 个起点出发，半数起点可达 ${low}% 至 ${high}%；图中从正中心出发的步行可达 ${num(r.drawn)}%。其余需要更久，因为街道并非直达。`)); }
  const c = file.counts, thin = c.paths + c.districts + c.nodes + c.landmarks < 12;
  return pick(say(thin ? "Few places here carry a name on the open map. That is thin mapping, and says nothing about how residents picture the city." : "named places a stranger could steer by. Count them as what volunteers mapped, not as all there is.", thin ? "ที่นี่มีสถานที่ที่มีชื่อบนแผนที่เปิดน้อย แปลว่าแผนที่ยังบาง ไม่ได้บอกว่าชาวเมืองจำเมืองอย่างไร" : "จุดที่มีชื่อให้คนแปลกถิ่นใช้นำทาง นับเฉพาะที่อาสาสมัครลงแผนที่ ไม่ใช่ทั้งหมดที่มี", thin ? "这里在开放地图上有名称的地点很少，说明制图不足，并不代表居民如何认知城市。" : "个有名称的地点可供外来者辨认方向。这是志愿者标注的数量，并非全部。"));
}

/** A height, and who says so. */
export function heightWords({ h, src }: { h: number; src: number }, locale: Locale): string {
  const pick = (s: Say) => s[locale], v = num(h), w = num(Math.round(h));
  if (src === 1) return pick(say(`${v} m, as recorded in OpenStreetMap`, ` ${v} ม. ตามที่บันทึกใน OpenStreetMap`, `高 ${v} 米（OpenStreetMap 记录）`));
  if (src === 2) return pick(say(`about ${w} m, from its recorded floors`, `ราว ${w} ม. คิดจากจำนวนชั้นที่บันทึกไว้`, `约 ${w} 米（按记录层数推算）`));
  if (src === 4 && h >= 80) return pick(say("80 m or more, the most this satellite method can see", " 80 ม. ขึ้นไป ซึ่งเป็นเพดานของวิธีวัดจากดาวเทียมนี้", "在 80 米以上（卫星测量的上限）"));
  return pick(say(`about ${w} m, estimated from satellite images`, `ราว ${w} ม. ประเมินจากภาพดาวเทียม`, `约 ${w} 米（卫星影像估算）`));
}

export interface Tag extends Spot { z: number; title: string; value: string }
/** What floats over the model: the places the finding is about. */
export function tags(file: CityFormFile, lens: Lens, locale: Locale, anchor: string, most: number): Tag[] {
  const f = file.facts, pick = (s: Say) => s[locale], m = pick(say("m", "ม.", "米"));
  const here: Tag = { x: 0, y: 0, z: 12, title: anchor, value: pick(say("centre of the square", "จุดกลางของพื้นที่", "样方中心")) };
  const list: Tag[] = [];
  if (lens === "height") {
    if (f.tall) list.push({ ...f.tall, z: f.tall.h, title: f.tall.src === 4 && f.tall.h >= 80 ? `80+ ${m}` : `${num(Math.round(f.tall.h))} ${m}`, value: f.tall.name ?? pick(say("tallest building", "อาคารสูงที่สุด", "最高建筑")) });
    list.push(here);
    if (Math.hypot(f.big.x - (f.tall?.x ?? 9e3), f.big.y - (f.tall?.y ?? 9e3)) > 120) list.push({ ...f.big, z: f.big.h, title: `${num(f.big.m2)} ${pick(say("m²", "ตร.ม.", "平方米"))}`, value: f.big.name ?? pick(say("largest building", "อาคารใหญ่ที่สุด", "最大建筑")) });
  } else if (lens === "photo") list.push(here, { ...f.big, z: f.big.h, title: f.big.name ?? pick(say("Largest building", "อาคารใหญ่ที่สุด", "最大建筑")), value: `${num(f.big.m2)} ${pick(say("m²", "ตร.ม.", "平方米"))}` });
  else if (lens === "figure") list.push({ ...f.dense, z: 0, title: `${f.dense.pct}%`, value: pick(say("densest 250 m", "250 ม. ที่แน่นที่สุด", "最密 250 米")) }, { ...here, z: 0 });
  else if (lens === "green") { if (f.patch) list.push({ ...f.patch, z: 0, title: `${num(f.patch.ha)} ${pick(say("ha", "เฮกตาร์", "公顷"))}`, value: pick(say("largest green patch", "ผืนเขียวใหญ่ที่สุด", "最大绿地")) }); list.push(here); }
  else if (lens === "syntax") {
    const flow = (s: CityFormFile["facts"]["through"], what: Say) => list.push({ ...s, z: 0, title: s.name ? inLocale(s.name, locale) : pick(say("Unnamed street", "ถนนไม่มีชื่อบนแผนที่", "未命名街道")), value: pick(what) });
    flow(f.through, say("most ways pass here", "เส้นทางผ่านมากที่สุด", "经过路线最多"));
    if (Math.hypot(f.to.x - f.through.x, f.to.y - f.through.y) > 60) flow(f.to, say("easiest street to reach", "ถนนที่ไปถึงง่ายที่สุด", "最易到达的街道"));
  } else if (lens === "walk") list.push({ ...here, x: file.start[0], y: file.start[1], z: 0, value: pick(say("the walk starts here", "เริ่มเดินจากตรงนี้", "步行起点")) });
  else {
    const kind = { landmarks: say("landmark", "ที่หมายตา", "地标"), nodes: say("node", "ชุมทาง", "节点"), districts: say("district", "ย่าน", "区域") };
    // Best known first, but no two labels on one spot.
    for (const k of ["landmarks", "nodes", "landmarks", "districts", "landmarks", "nodes"] as const) {
      const next = file.image[k].find(p => list.every(q => Math.hypot(p.x - q.x, p.y - q.y) > 260));
      if (next) list.push({ x: next.x, y: next.y, z: 0, title: inLocale(next, locale), value: pick(kind[k]) });
    }
  }
  return list.slice(0, most);
}
