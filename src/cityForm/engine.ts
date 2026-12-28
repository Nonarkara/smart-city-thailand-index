/**
 * An architect's model of one square of a city, in plain WebGL2.
 *
 * Not a map engine: nothing here pans to another place, so there are no tiles, no
 * worker and no map library to download. In return the buildings can sink into a
 * figure-ground and rise again, and a thumb can still scroll the page past it.
 *
 * Heights are drawn twice as tall as they are and the page says so. A building
 * whose height nobody recorded or measured lies flat.
 */
import earcut from "earcut";
import { unstep, type Building, type CityFormFile, type Lens } from "./data";
import { SIDE } from "./ground";

export const RAISED = 2;
/** Side of the aerial photo the model lies on. It fades out before its own edge. */
export const AROUND = SIDE * 3;
const HALF = SIDE / 2, FOV = (30 * Math.PI) / 180;
const MODE: Record<Lens, number> = { height: 0, photo: 1, figure: 2, green: 3, image: 6, syntax: 4, walk: 5 };
/** Where each lens is best read from. A figure-ground is a plan. */
const VIEW: Record<Lens, { pitch: number; dist: number; tall: number; plan?: boolean }> = {
  height: { pitch: 32, dist: 3500, tall: 1 }, photo: { pitch: 38, dist: 3000, tall: 1 }, figure: { pitch: 90, dist: 3950, tall: 0, plan: true },
  green: { pitch: 46, dist: 4350, tall: 0.8 }, image: { pitch: 55, dist: 4500, tall: 0.2 }, syntax: { pitch: 48, dist: 4300, tall: 0.35 }, walk: { pitch: 55, dist: 4500, tall: 0.35 },
};

/** How the surroundings are toned: greyed, mixed towards a colour, shown at all.
 *  Quieter than the model, and absent from a figure-ground, whose white is the drawing. */
const PAPER = [0.96, 0.97, 0.98], DARK = [0.03, 0.07, 0.11];
const TONE: Record<Lens, { grey: number; mix: number; ink: number[]; show: number }> = {
  height: { grey: 0.35, mix: 0.28, ink: PAPER, show: 1 }, photo: { grey: 0, mix: 0, ink: PAPER, show: 1 }, figure: { grey: 1, mix: 1, ink: PAPER, show: 0 },
  green: { grey: 1, mix: 0.45, ink: PAPER, show: 1 }, image: { grey: 1, mix: 0.45, ink: PAPER, show: 1 }, syntax: { grey: 0.7, mix: 0.68, ink: DARK, show: 1 }, walk: { grey: 0.7, mix: 0.68, ink: DARK, show: 1 },
};

const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in float h; layout(location=2) in float id;
uniform mat4 vp; uniform float rise, tall;
out vec3 w; out float vh; flat out float vid;
void main(){
  float k = clamp(rise*1.7 - length(p.xy)/${HALF * 1.45}.0*.7, 0., 1.); k = k*k*(3.-2.*k);
  w = vec3(p.xy, p.z*${RAISED}.0*tall*k + (h>0. ? 0. : .0)); vh = h; vid = id;
  gl_Position = vp*vec4(w,1.);
}`;
const LOOK = `
uniform sampler2D ta, tb; uniform float k, minute; uniform int ma, mb;
const vec3 night = vec3(.051,.106,.161);
vec3 walkInk(vec4 t){
  float m = t.g > .02 ? t.r/t.g*14. : 99., on = smoothstep(.25,.6,t.g);
  float in_ = 1.-smoothstep(minute-.15, minute+.15, m-.5);
  vec3 ink = mix(vec3(1.,.95,.81), vec3(.976,.616,.106), clamp(m/6.,0.,1.)); ink = mix(ink, vec3(.85,.42,.05), clamp((m-6.)/6.,0.,1.));
  return mix(night, mix(vec3(.17,.26,.33), ink, in_), on);
}
vec3 ground(sampler2D t, int m, vec2 uv){ vec4 c = texture(t, uv); return m==5 ? walkInk(c) : c.rgb; }`;
const FRAG = `#version 300 es
precision highp float; in vec3 w; in float vh; flat in float vid; out vec4 o; uniform float isGround, picked, peak; uniform vec3 eye; ${LOOK}
vec3 ramp(float h){
  if(h<=0.) return vec3(.835,.82,.77);
  vec3 a=vec3(.90,.925,.94), b=vec3(.55,.68,.76), c=vec3(.07,.21,.31), d=vec3(.976,.616,.106);
  vec3 cold = h<6. ? mix(a,b,clamp((h-2.)/4.,0.,1.)) : mix(b,c,clamp((h-6.)/22.,0.,1.));
  return mix(cold, d, smoothstep(peak*.62, peak*.86, h));
}
vec3 edge(int m){ return m==4||m==5 ? night*.7 : m==1 ? vec3(.27,.28,.25) : vec3(.80,.78,.71); }
vec3 skin(int m, sampler2D t, vec2 uv, bool roof){
  if(m==0) return ramp(vh);
  if(m==1) return roof ? texture(t,uv).rgb : textureLod(t,uv,3.).rgb*.82;
  if(m==2) return vec3(.067,.075,.078);
  if(m==3) return vh>0. ? vec3(.93,.925,.9) : vec3(.86,.85,.81);
  // Lynch: the drawing lies over the roofs too, so no building hides a landmark.
  if(m==6) return roof ? texture(t,uv).rgb : vec3(.80,.785,.74);
  return vh>0. ? vec3(.115,.2,.28) : vec3(.085,.155,.22);
}
void main(){
  vec2 uv = w.xy/${SIDE}.0+.5; uv.y = 1.-uv.y;
  if(isGround>.5){
    if(isGround>1.5){ vec3 s = mix(edge(ma), edge(mb), k); o=vec4(s,1.); return; }
    o = vec4(mix(ground(ta,ma,uv), ground(tb,mb,uv), k),1.); return;
  }
  vec3 n = normalize(cross(dFdx(w),dFdy(w))); if(dot(n,eye)<0.) n=-n;
  bool roof = n.z>.7;
  float lit = roof ? 1. : .58+.34*max(dot(n, normalize(vec3(.55,-.75,.35))),0.);
  if(!roof) lit *= mix(.84,1.,smoothstep(0.,14.,w.z));
  vec3 a = skin(ma,ta,uv,roof), b = skin(mb,tb,uv,roof);
  a *= ma==2?1.:lit; b *= mb==2?1.:lit;
  o = vec4(mix(a,b,k),1.);
  if(abs(vid-picked)<.5) o.rgb = vec3(.976,.616,.106)*lit;
}`;
const PICK = `#version 300 es
precision highp float; in vec3 w; in float vh; flat in float vid; out vec4 o;
void main(){ float v=vid+1.; o=vec4(mod(v,256.),mod(floor(v/256.),256.),floor(v/65536.),255.)/255.; }`;
const DOT_V = `#version 300 es
layout(location=0) in vec2 p; uniform mat4 vp; uniform float size; void main(){ gl_Position=vp*vec4(p,3.,1.); gl_PointSize=size; }`;
const DOT_F = `#version 300 es
precision mediump float; out vec4 o; uniform float show; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; o=vec4(1.,1.,1.,show*smoothstep(.5,.34,d)); }`;

const LAND_V = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 vp; out vec2 w; void main(){ w=p.xy; gl_Position=vp*vec4(p,1.); }`;
const LAND_F = `#version 300 es
precision highp float; in vec2 w; out vec4 o; uniform sampler2D t; uniform float grey, mx, show; uniform vec3 ink;
void main(){
  vec2 uv = w/${AROUND}.0+.5; vec3 c = texture(t, vec2(uv.x, 1.-uv.y)).rgb;
  c = mix(mix(c, vec3(dot(c, vec3(.3,.59,.11))), grey), ink, mx);
  float a = show*(1.-smoothstep(${HALF * 1.3}.0, ${AROUND / 2}.0, length(w)));
  o = vec4(c*a, a);
}`;

/** x, y, z: the spot the camera looks at and turns about. */
export interface Camera { turn: number; pitch: number; dist: number; x: number; y: number; z: number }
export interface Projected { x: number; y: number; ground: number; front: boolean }

function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const p = gl.createProgram()!;
  for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  }
  gl.linkProgram(p);
  const at = new Map<string, WebGLUniformLocation | null>();
  return { p, u: (name: string) => { if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name)); return at.get(name)!; } };
}

function mesh(buildings: Building[]) {
  const pos: number[] = [], extra: number[] = [], index: number[] = [];
  buildings.forEach(({ rings, h, base }, id) => {
    const top = h || 0.35, put = (x: number, y: number, z: number) => { pos.push(x, y, z); extra.push(h, id); return pos.length / 3 - 1; };
    const flat = rings.flat(2), holes: number[] = [];
    let n = 0;
    for (const r of rings.slice(0, -1)) holes.push(n += r.length);
    const first = pos.length / 3;
    for (const ring of rings) for (const [x, y] of ring) put(x, y, top);
    for (const i of earcut(flat, holes.length ? holes : undefined, 2)) index.push(first + i);
    if (h) for (const ring of rings) ring.forEach(([x, y], i) => {
      const [u, v] = ring[(i + 1) % ring.length], a = put(x, y, base), b = put(u, v, base), c = put(u, v, top), d = put(x, y, top);
      index.push(a, b, c, a, c, d);
    });
  });
  return { pos: new Float32Array(pos), extra: new Float32Array(extra), index: new Uint32Array(index) };
}

export class CityModel {
  readonly camera: Camera = { turn: 24, pitch: 32, dist: 3500, x: 0, y: 0, z: 0 };
  private aim: Camera = { ...this.camera };
  private readonly gl: WebGL2RenderingContext;
  private main; private pick; private dots; private land;
  private vao; private count = 0; private slab; private dotVao; private dotBuffer;
  private landVao; private around: WebGLTexture | null = null; private aroundAt = 0;
  private textures = new Map<Lens, WebGLTexture>();
  private from: Lens; private lens: Lens;
  private blend = 1; private rise = 0; private tall = 1; private minuteAt = 0;
  private trips: { line: [number, number][]; d: number[] }[];
  private walkers: { trip: number; at: number; i: number }[] = [];
  private vp = new Float32Array(16);
  private last = 0; private frame = 0;
  private asleep = true;
  private readonly peak: number;
  private eye = [0, 0, 1];
  private size = { w: 1, h: 1, ratio: 1 };
  picked = -1;
  turning = true;
  still: boolean;
  onFrame: (() => void) | null = null;

  constructor(readonly canvas: HTMLCanvasElement, file: CityFormFile, readonly buildings: Building[], lens: Lens, picture: TexImageSource, still: boolean) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "default" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.still = still; this.moving = !still; this.minuteAt = still ? 12 : 0;
    this.from = this.lens = lens;
    this.main = program(gl, VERT, FRAG);
    this.pick = program(gl, VERT, PICK);
    this.dots = program(gl, DOT_V, DOT_F);
    this.land = program(gl, LAND_V, LAND_F);
    const m = mesh(buildings), buffer = (data: Float32Array | Uint32Array, target: number = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
    this.count = m.index.length;
    // Orange belongs to this square's own tallest, whatever that is.
    this.peak = Math.max(12, buildings.reduce((top, b) => Math.max(top, b.h), 0));
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    buffer(m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buffer(m.extra); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 8, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 8, 4);
    buffer(m.index, gl.ELEMENT_ARRAY_BUFFER);
    // The sheet, then the edge of the board it lies on.
    const q = HALF, z = -9, sides = [[-q, -q, q, -q], [q, -q, q, q], [q, q, -q, q], [-q, q, -q, -q]].flatMap(([a, b, c, d]) => [a, b, 0, c, d, 0, c, d, z, a, b, 0, c, d, z, a, b, z]);
    this.slab = gl.createVertexArray();
    gl.bindVertexArray(this.slab);
    buffer(new Float32Array([-q, -q, 0, q, -q, 0, q, q, 0, -q, -q, 0, q, q, 0, -q, q, 0, ...sides]));
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    // The country the square was cut from, level with the foot of the board.
    const l = AROUND / 2;
    this.landVao = gl.createVertexArray();
    gl.bindVertexArray(this.landVao);
    buffer(new Float32Array([-l, -l, z, l, -l, z, l, l, z, -l, -l, z, l, l, z, -l, l, z]));
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.dotVao = gl.createVertexArray();
    gl.bindVertexArray(this.dotVao);
    this.dotBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuffer);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.trips = file.trips.map(flat => { const line = unstep(flat, 1); let d = 0; return { line, d: line.map((p, i) => (i ? (d += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1])) : 0)) }; }).filter(t => t.d[t.d.length - 1] > 60);
    if (this.trips.length) this.walkers = Array.from({ length: 420 }, (_, i) => { const trip = i % this.trips.length, d = this.trips[trip].d; return { trip, at: Math.random() * d[d.length - 1], i: 1 }; });
    this.setPicture(lens, picture);
    const view = VIEW[lens];
    this.tall = view.tall;
    Object.assign(this.camera, { pitch: view.pitch, dist: view.dist * (still ? 1 : 1.25), turn: view.plan ? 0 : 24 });
    this.aim = { ...this.camera, dist: view.dist };
    this.turning = this.moving && !view.plan;
    if (still) this.rise = 1;
  }

  has(lens: Lens) { return this.textures.has(lens); }
  setPicture(lens: Lens, picture: TexImageSource) { this.textures.set(lens, this.texture(picture)); }
  /** Lay the model on an aerial photo of the land around it. */
  surround(picture: TexImageSource) { this.around = this.texture(picture); this.aroundAt = this.still ? 1 : 0; this.wake(); }
  private texture(picture: TexImageSource) {
    const { gl } = this, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
    return t;
  }

  show(lens: Lens) {
    if (lens === this.lens) return;
    const plan = VIEW[lens].plan, was = VIEW[this.lens].plan;
    this.from = this.lens; this.lens = lens; this.blend = this.still ? 1 : 0; this.picked = -1; this.minuteAt = this.moving ? 0 : 12;
    // The short way round to north, and back to an angle when leaving a plan.
    const north = Math.round(this.camera.turn / 360) * 360;
    this.aim = { pitch: VIEW[lens].pitch, dist: VIEW[lens].dist, turn: plan ? north : was ? north + 24 : this.camera.turn, x: 0, y: 0, z: 0 };
    this.turning = this.moving && !plan;
    this.wake();
  }
  turnBy(turn: number, pitch = 0) {
    this.turning = false;
    this.aim.turn += turn; this.camera.turn += turn;
    this.aim.pitch = this.camera.pitch = Math.max(16, Math.min(90, this.camera.pitch + pitch));
    this.wake();
  }
  /** Zooming back out to the whole square also returns to its middle. Says whether that happened. */
  zoom(by: number) {
    this.aim.dist = Math.max(900, Math.min(5200, this.aim.dist * by));
    const whole = by > 1 && this.aim.dist > 2600; // two steps back from a house, one from a tower
    if (whole) this.aim.x = this.aim.y = this.aim.z = 0;
    this.wake();
    return whole;
  }
  /** Fly to one place, or back to the whole square. A tower is looked at halfway up, from further off. */
  goTo(spot: { x: number; y: number; z: number } | null) {
    const up = (spot?.z ?? 0) * RAISED * VIEW[this.lens].tall;
    Object.assign(this.aim, spot ? { x: spot.x, y: spot.y, z: up / 2, dist: 1500 + up * 2.4 } : { x: 0, y: 0, z: 0, dist: VIEW[this.lens].dist });
    this.wake();
  }
  get minutes() { return Math.min(12, Math.max(0, this.minuteAt)); }

  resize(w: number, h: number, ratio: number) {
    this.size = { w, h, ratio };
    this.canvas.width = Math.max(1, Math.round(w * ratio)); this.canvas.height = Math.max(1, Math.round(h * ratio));
    this.wake();
  }
  sleep() { this.asleep = true; cancelAnimationFrame(this.frame); this.frame = 0; }
  start() { this.asleep = false; this.wake(); }
  wake() { if (!this.asleep && !this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }

  /** Whether anything will look different next frame. */
  private get busy() {
    const { camera: c, aim: a } = this;
    return this.turning || (this.around !== null && this.aroundAt < 1) || this.blend < 1 || this.rise < 1 || Math.abs(c.dist - a.dist) > 1 || Math.abs(c.x - a.x) + Math.abs(c.y - a.y) + Math.abs(c.z - a.z) > 0.5 || Math.abs(c.pitch - a.pitch) > 0.05 || Math.abs(c.turn - a.turn) > 0.05
      || Math.abs(this.tall - VIEW[this.lens].tall) > 0.004 || (this.moving && (this.lens === "syntax" || (this.lens === "walk" && this.minuteAt < 12)));
  }
  moving = true;
  /** Pause holds everything where it is; play is an answer, so it outranks a system setting. */
  play(on: boolean) {
    if (on && !this.moving && this.minuteAt >= 12) this.minuteAt = 0;
    this.moving = on; this.turning = on && !VIEW[this.lens].plan;
    this.wake();
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (this.asleep || this.gl.isContextLost()) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const ease = this.still ? 1 : 1 - Math.exp(-dt * 3.6), { camera: c, aim: a } = this;
    if (this.turning) a.turn += dt * 3.2;
    c.turn += (a.turn - c.turn) * (this.turning && Math.abs(a.turn - c.turn) < 3 ? 1 : ease);
    c.pitch += (a.pitch - c.pitch) * ease; c.dist += (a.dist - c.dist) * ease;
    c.x += (a.x - c.x) * ease; c.y += (a.y - c.y) * ease; c.z += (a.z - c.z) * ease;
    this.tall += (VIEW[this.lens].tall - this.tall) * ease;
    this.blend = Math.min(1, this.blend + (this.still ? 1 : dt / 0.9));
    this.rise = Math.min(1, this.rise + dt / 1.9);
    if (this.around) this.aroundAt = Math.min(1, this.aroundAt + dt / 1.2);
    if (this.lens === "walk" && this.moving) this.minuteAt = Math.min(12, this.minuteAt + dt * 1.7);
    this.draw(dt);
    this.onFrame?.();
    if (this.busy) this.frame = requestAnimationFrame(this.tick);
  };

  private matrix() {
    const { w, h } = this.size, { turn, pitch, dist } = this.camera;
    const t = (turn * Math.PI) / 180, p = (pitch * Math.PI) / 180;
    // A tall narrow screen sees less across, so the camera stands further back.
    const away = dist * Math.max(1, 1.12 / Math.max(0.55, Math.min(1.12, w / h)));
    const b = [Math.sin(t) * Math.cos(p), -Math.cos(t) * Math.cos(p), Math.sin(p)], r = [Math.cos(t), Math.sin(t), 0];
    const u = [b[1] * r[2] - b[2] * r[1], b[2] * r[0] - b[0] * r[2], b[0] * r[1] - b[1] * r[0]];
    this.eye = b;
    const near = away * 0.12, far = away * 3, f = 1 / Math.tan(FOV / 2), A = (far + near) / (near - far), B = (2 * far * near) / (near - far);
    const row = (v: number[], s: number) => [v[0] * s, v[1] * s, v[2] * s];
    // The near corner of a tilted board hangs lower than the far one rises.
    const lift = 0.13 * Math.cos(p);
    const x = row(r, f / (w / h)), zc = row(b, A), wc = row(b, -1), y = row(u, f).map((v, i) => v + wc[i] * lift);
    this.vp.set([x[0], y[0], zc[0], wc[0], x[1], y[1], zc[1], wc[1], x[2], y[2], zc[2], wc[2], 0, away * lift, -away * A + B, away]);
    for (let i = 0; i < 4; i++) this.vp[12 + i] -= this.vp[i] * this.camera.x + this.vp[4 + i] * this.camera.y + this.vp[8 + i] * this.camera.z;
  }
  project(x: number, y: number, z: number): Projected {
    const m = this.vp, at = (q: number) => { const w = m[3] * x + m[7] * y + m[11] * q + m[15]; return [(((m[0] * x + m[4] * y + m[8] * q + m[12]) / w) * 0.5 + 0.5) * this.size.w, (0.5 - ((m[1] * x + m[5] * y + m[9] * q + m[13]) / w) * 0.5) * this.size.h, w]; };
    const top = at(z * RAISED * this.tall * Math.min(1, this.rise)), foot = at(0);
    return { x: top[0], y: top[1], ground: foot[1], front: top[2] > 0 };
  }

  private draw(dt: number) {
    const { gl, main } = this;
    this.matrix();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    if (this.around) {
      const { land } = this, a = TONE[this.from], b = TONE[this.lens], k = this.blend, mid = (x: number, y: number) => x + (y - x) * k;
      gl.useProgram(land.p);
      gl.uniformMatrix4fv(land.u("vp"), false, this.vp);
      gl.uniform1i(land.u("t"), 0); gl.uniform1f(land.u("grey"), mid(a.grey, b.grey)); gl.uniform1f(land.u("mx"), mid(a.mix, b.mix)); gl.uniform1f(land.u("show"), mid(a.show, b.show) * this.aroundAt);
      gl.uniform3f(land.u("ink"), mid(a.ink[0], b.ink[0]), mid(a.ink[1], b.ink[1]), mid(a.ink[2], b.ink[2]));
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.around);
      gl.bindVertexArray(this.landVao); gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.useProgram(main.p);
    gl.uniformMatrix4fv(main.u("vp"), false, this.vp);
    gl.uniform1f(main.u("rise"), this.rise); gl.uniform1f(main.u("tall"), this.tall); gl.uniform1f(main.u("k"), this.blend * this.blend * (3 - 2 * this.blend));
    gl.uniform1i(main.u("ma"), MODE[this.from]); gl.uniform1i(main.u("mb"), MODE[this.lens]);
    gl.uniform1f(main.u("minute"), this.minutes); gl.uniform1f(main.u("picked"), this.picked); gl.uniform1f(main.u("peak"), this.peak); gl.uniform3f(main.u("eye"), this.eye[0], this.eye[1], this.eye[2]);
    gl.uniform1i(main.u("ta"), 0); gl.uniform1i(main.u("tb"), 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.textures.get(this.from)!);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textures.get(this.lens)!);
    gl.bindVertexArray(this.slab);
    gl.vertexAttrib1f(1, 0); gl.vertexAttrib1f(2, -5);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.uniform1f(main.u("isGround"), 1); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.uniform1f(main.u("tall"), 1); gl.uniform1f(main.u("isGround"), 2); gl.drawArrays(gl.TRIANGLES, 6, 24);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.uniform1f(main.u("tall"), this.tall); gl.uniform1f(main.u("isGround"), 0);
    gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);

    if (this.lens === "syntax" && this.walkers.length) {
      const at = new Float32Array(this.walkers.length * 2);
      this.walkers.forEach((one, n) => {
        let trip = this.trips[one.trip];
        one.at += !this.moving ? 0 : dt * 38;
        if (one.at >= trip.d[trip.d.length - 1]) { one.trip = Math.floor(Math.random() * this.trips.length); one.at = 0; one.i = 1; trip = this.trips[one.trip]; }
        while (trip.d[one.i] < one.at) one.i++;
        const a = trip.line[one.i - 1], b = trip.line[one.i], f = (one.at - trip.d[one.i - 1]) / (trip.d[one.i] - trip.d[one.i - 1] || 1);
        const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, on = Math.max(Math.abs(x), Math.abs(y)) < HALF - 4;
        // Off the board is off the model: parked far below the camera's sight.
        at[n * 2] = on ? x : 1e7; at[n * 2 + 1] = on ? y : 1e7;
      });
      gl.useProgram(this.dots.p); gl.bindVertexArray(this.dotVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuffer); gl.bufferData(gl.ARRAY_BUFFER, at, gl.DYNAMIC_DRAW);
      gl.uniformMatrix4fv(this.dots.u("vp"), false, this.vp); gl.uniform1f(this.dots.u("size"), (this.size.w < 560 ? 2.4 : 3.2) * this.size.ratio); gl.uniform1f(this.dots.u("show"), this.blend);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.POINTS, 0, this.walkers.length);
      gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  /** The building nearest a point of the canvas, no further off than `reach` pixels, or -1. */
  buildingAt(x: number, y: number, reach: number): number {
    const { gl, pick } = this, w = this.canvas.width, h = this.canvas.height, fb = gl.createFramebuffer(), colour = gl.createRenderbuffer(), depth = gl.createRenderbuffer(), r = Math.round(reach * this.size.ratio), side = r * 2 + 1, out = new Uint8Array(side * side * 4);
    this.matrix();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.bindRenderbuffer(gl.RENDERBUFFER, colour); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colour);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(pick.p); gl.uniformMatrix4fv(pick.u("vp"), false, this.vp); gl.uniform1f(pick.u("rise"), this.rise); gl.uniform1f(pick.u("tall"), this.tall);
    gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
    gl.readPixels(Math.round(x * this.size.ratio) - r, Math.round(h - y * this.size.ratio) - r, side, side, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(colour); gl.deleteRenderbuffer(depth);
    let found = -1, near = r * r + 1;
    for (let i = 0; i < side * side; i++) {
      const id = out[i * 4] + out[i * 4 + 1] * 256 + out[i * 4 + 2] * 65536 - 1, off = (i % side - r) ** 2 + (Math.floor(i / side) - r) ** 2;
      if (id >= 0 && off < near) { near = off; found = id; }
    }
    return found;
  }

  destroy() { this.sleep(); this.onFrame = null; this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
