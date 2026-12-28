/** What lies on the ground under each lens, drawn once to a square picture that
 *  the model wears. One pixel is about a metre. */
import { readCover, readStreets, readWalk, unstep, type Building, type CityFormFile, type Lens, type Line } from "./data";

export const SIDE = 2000;
const HALF = SIDE / 2;
export const PAPER = "#f4f2ea", NIGHT = "#0d1b29", WATER = "#c3d7e2";
export const FLOW: [number, string, number][] = [[0.5, "#2c4255", 1.4], [0.95, "#4f86ad", 2.4], [1.2, "#f99d1b", 5], [1.4, "#fff1cf", 9]];
export const LYNCH = { paths: "#d98218", edges: "#12354e", districts: "#007190", nodes: "#111314", landmarks: "#a72144" };
export const GREEN = { tree: "#2e6b3e", low: "#9aba74" };

function mixInk(value: number): [string, number] {
  const i = Math.min(FLOW.length - 1, Math.max(1, FLOW.findIndex(([v]) => v >= value) === -1 ? FLOW.length - 1 : FLOW.findIndex(([v]) => v >= value)));
  const [v0, a, w0] = FLOW[i - 1], [v1, b, w1] = FLOW[i], f = Math.max(0, Math.min(1, (value - v0) / (v1 - v0)));
  const part = (c: string, k: number) => parseInt(c.slice(1 + k * 2, 3 + k * 2), 16);
  return [`rgb(${[0, 1, 2].map(k => Math.round(part(a, k) + (part(b, k) - part(a, k)) * f)).join()})`, w0 + (w1 - w0) * f];
}

export function drawGround(lens: Lens, file: CityFormFile, buildings: Building[], size: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(size / SIDE, 0, 0, -size / SIDE, size / 2, size / 2);
  ctx.lineCap = ctx.lineJoin = "round";
  // On a phone the board is a third as wide, so its lines are drawn heavier.
  const heavy = size < 1800 ? 2 : 1.2;
  const night = lens === "syntax" || lens === "walk";
  const trace = (line: Line, close = false) => { line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (close) ctx.closePath(); };
  const stroke = (lines: Line[], colour: string, width: number, dash: number[] = []) => {
    ctx.beginPath(); for (const line of lines) trace(line);
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
  };
  const pools = (colour: string) => {
    ctx.fillStyle = colour;
    for (const pool of file.water) { ctx.beginPath(); for (const ring of pool) trace(unstep(ring), true); ctx.fill("evenodd"); }
  };

  if (lens === "walk") {
    // Not a picture but a timetable: red is the minute, green marks a street.
    ctx.fillStyle = "#000"; ctx.fillRect(-HALF, -HALF, SIDE, SIDE);
    const streets = readWalk(file).sort((a, b) => (b.t || 99) - (a.t || 99));
    for (const { t, line } of streets) stroke([line], `rgb(${t ? Math.round((t / 14) * 255) : 255},255,0)`, 8 * heavy);
    return canvas;
  }

  ctx.fillStyle = night ? NIGHT : PAPER;
  ctx.fillRect(-HALF, -HALF, SIDE, SIDE);
  const streets = readStreets(file), rails = file.rails.map(r => unstep(r));

  if (lens === "green") {
    const cover = readCover(file);
    for (let i = 0; i < cover.length; i++) {
      const ink = cover[i] === "t" ? GREEN.tree : cover[i] === "l" ? GREEN.low : cover[i] === "w" ? WATER : null;
      if (!ink) continue;
      ctx.fillStyle = ink;
      ctx.fillRect(-HALF + (i % 200) * 10 - 0.3, HALF - Math.floor(i / 200) * 10 - 10.3, 10.6, 10.6);
    }
    return canvas;
  }
  pools(night ? "#16324a" : lens === "figure" ? "#e3e6e2" : WATER);

  if (lens === "height") {
    // Shade cast to the north-west, only by buildings whose height is known.
    const shade = document.createElement("canvas");
    shade.width = shade.height = size;
    const s = shade.getContext("2d")!;
    s.setTransform(ctx.getTransform());
    s.fillStyle = "#12354e";
    for (const b of buildings) {
      if (!b.h) continue;
      const dx = -b.h * 1.5, dy = b.h * 1.1, ring = b.rings[0];
      s.beginPath();
      ring.forEach(([x, y], i) => (i ? s.lineTo(x + dx, y + dy) : s.moveTo(x + dx, y + dy)));
      s.closePath(); s.fill();
      ring.forEach(([x, y], i) => {
        const [u, v] = ring[(i + 1) % ring.length];
        s.beginPath(); s.moveTo(x, y); s.lineTo(u, v); s.lineTo(u + dx, v + dy); s.lineTo(x + dx, y + dy); s.closePath(); s.fill();
      });
    }
    stroke(streets.map(q => q.line), "#e2dfd3", 9);
    stroke(streets.map(q => q.line), "#ffffff", 6.5);
    stroke(rails, "#8a98a4", 2, [9, 6]);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.17; ctx.drawImage(shade, 0, 0); ctx.restore();
  }
  if (lens === "image") {
    stroke(streets.map(q => q.line), "#e6e3d8", 5);
    for (const d of file.image.districts) { ctx.beginPath(); ctx.arc(d.x, d.y, 130, 0, 7); ctx.fillStyle = "rgba(0,113,144,.13)"; ctx.fill(); ctx.strokeStyle = LYNCH.districts; ctx.lineWidth = 3; ctx.setLineDash([12, 9]); ctx.stroke(); ctx.setLineDash([]); }
    stroke(file.image.edges.map(l => unstep(l)), "#a9c3d3", 17);
    stroke(file.image.edges.map(l => unstep(l)), LYNCH.edges, 9, [3, 15]);
    stroke(file.image.paths.map(l => unstep(l)), PAPER, 17 * heavy);
    stroke(file.image.paths.map(l => unstep(l)), LYNCH.paths, 10 * heavy);
    for (const n of file.image.nodes) { ctx.beginPath(); ctx.arc(n.x, n.y, 17, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = LYNCH.nodes; ctx.lineWidth = 8; ctx.stroke(); }
    for (const l of file.image.landmarks) { ctx.beginPath(); ctx.moveTo(l.x, l.y + 24); ctx.lineTo(l.x + 21, l.y - 14); ctx.lineTo(l.x - 21, l.y - 14); ctx.closePath(); ctx.fillStyle = LYNCH.landmarks; ctx.strokeStyle = "#fff"; ctx.lineWidth = 6; ctx.stroke(); ctx.fill(); }
  }
  if (lens === "syntax") {
    stroke(rails, "#38526a", 2, [9, 6]);
    for (const q of [...streets].sort((a, b) => a.through - b.through)) { const [ink, width] = mixInk(q.through); stroke([q.line], ink, width * heavy); }
  }
  return canvas;
}

/** A piece of ground as a satellite sees it, pieced together from the imagery tiles
 *  the hub uses: the square itself, or the wider country it is cut from. */
export async function loadPhoto([lng, lat]: [number, number], size: number, side = SIDE, zoom = size > 1600 ? 17 : 16): Promise<HTMLCanvasElement> {
  const n = 2 ** zoom, metres = (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / n, span = side / metres;
  const left = ((lng + 180) / 360) * n - span / 2, top = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n - span / 2;
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!, one = size / span;
  canvas.width = canvas.height = size;
  ctx.fillStyle = "#8b938a"; ctx.fillRect(0, 0, size, size);
  const tile = (x: number, y: number) => new Promise<boolean>(done => {
    const image = new Image(), late = setTimeout(() => done(false), 15_000), end = (ok: boolean) => { clearTimeout(late); done(ok); };
    image.crossOrigin = "anonymous";
    // A hair larger than its place, so no seam shows between two.
    image.onload = () => { ctx.drawImage(image, (x - left) * one - 0.5, (y - top) * one - 0.5, one + 1, one + 1); end(true); };
    image.onerror = () => end(false);
    image.src = `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
  });
  const wanted: Promise<boolean>[] = [];
  for (let x = Math.floor(left); x < left + span; x++) for (let y = Math.floor(top); y < top + span; y++) wanted.push(tile(x, y));
  const got = await Promise.all(wanted);
  // A picture with holes would be read as empty ground.
  if (got.some(ok => !ok)) throw new Error("photo");
  return canvas;
}
