// 纯 JS 的光栅化器：在 Node 里跑真实 game.js，把 Canvas 画布渲染成 PNG。
// 文字绘制会被记录下来，交给 tools/overlay.py 用真实中文字体叠加。
// 用法: node tools/render.mjs <name> [search]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/?([A-Za-z]:)/, '$1')), '..');
const NAME = process.argv[2] || 'shot';
const SEARCH = process.argv[3] || '';
const SIZE = (process.argv[4] || '390x844').split('x');
const W = parseInt(SIZE[0], 10) || 390;
const H = parseInt(SIZE[1], 10) || 844;

/* ---------------- color ---------------- */
const colorCache = new Map();
function parseColor(c) {
  if (colorCache.has(c)) return colorCache.get(c);
  let out = [0, 0, 0, 255];
  if (typeof c !== 'string') { colorCache.set(c, out); return out; }
  const s = c.trim();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    if (h.length === 6) {
      out = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 255];
    } else if (h.length === 8) {
      out = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), parseInt(h.slice(6, 8), 16)];
    }
  } else if (s.startsWith('rgba') || s.startsWith('rgb')) {
    const m = s.match(/[-\d.]+/g);
    if (m) {
      out = [Math.round(+m[0]), Math.round(+m[1]), Math.round(+m[2]), Math.round((m[3] !== undefined ? +m[3] : 1) * 255)];
    }
  }
  colorCache.set(c, out);
  return out;
}

/* ---------------- bitmap ---------------- */
class Bitmap {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  px(x, y, col, alpha) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const a = (col[3] / 255) * alpha;
    if (a <= 0) return;
    const i = (y * this.w + x) * 4;
    const d = this.d;
    if (a >= 1) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; return; }
    d[i] = d[i] * (1 - a) + col[0] * a;
    d[i + 1] = d[i + 1] * (1 - a) + col[1] * a;
    d[i + 2] = d[i + 2] * (1 - a) + col[2] * a;
    d[i + 3] = Math.min(255, d[i + 3] * (1 - a) + 255 * a);
  }
}

/* ---------------- transform ---------------- */
const I = () => [1, 0, 0, 1, 0, 0];const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/* ---------------- gradient ---------------- */
function gradAt(g, t) {
  const s = g.stops;
  if (!s || !s.length) return [0, 0, 0, 255];
  t = Math.max(0, Math.min(1, t));
  if (t <= s[0].o) return s[0].c;
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i], b = s[i + 1];
    if (t <= b.o) {
      const k = b.o - a.o < 1e-6 ? 0 : (t - a.o) / (b.o - a.o);
      return [
        Math.round(a.c[0] + (b.c[0] - a.c[0]) * k),
        Math.round(a.c[1] + (b.c[1] - a.c[1]) * k),
        Math.round(a.c[2] + (b.c[2] - a.c[2]) * k),
        Math.round(a.c[3] + (b.c[3] - a.c[3]) * k),
      ];
    }
  }
  return s[s.length - 1].c;
}

/* ---------------- raster context ---------------- */
function makeRasterCtx(bitmap, recorder) {
  const st = {
    fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, lineWidth: 1,
    font: '10px sans-serif', textAlign: 'left', textBaseline: 'middle',
    imageSmoothingEnabled: false,
  };
  let m = I();
  const stack = [];
  let pts = [];
  let cur = null;

  const ctx = {
    get fillStyle() { return st.fillStyle; }, set fillStyle(v) { st.fillStyle = v; },
    get strokeStyle() { return st.strokeStyle; }, set strokeStyle(v) { st.strokeStyle = v; },
    get globalAlpha() { return st.globalAlpha; }, set globalAlpha(v) { st.globalAlpha = v; },
    get lineWidth() { return st.lineWidth; }, set lineWidth(v) { st.lineWidth = v; },
    get font() { return st.font; }, set font(v) { st.font = v; },
    get textAlign() { return st.textAlign; }, set textAlign(v) { st.textAlign = v; },
    get textBaseline() { return st.textBaseline; }, set textBaseline(v) { st.textBaseline = v; },
    get imageSmoothingEnabled() { return st.imageSmoothingEnabled; }, set imageSmoothingEnabled(v) { st.imageSmoothingEnabled = v; },

    save() { stack.push([m.slice(), st.fillStyle, st.globalAlpha, st.font, st.textAlign]); },
    restore() {
      const s = stack.pop();
      if (s) { m = s[0]; st.fillStyle = s[1]; st.globalAlpha = s[2]; st.font = s[3]; st.textAlign = s[4]; }
    },
    // game.js 只用 setTransform 来应用 devicePixelRatio；光栅器按 CSS px 渲染，故重置为单位矩阵
    setTransform() { m = I(); },
    translate(x, y) { m = mul(m, [1, 0, 0, 1, x, y]); },
    scale(x, y) { m = mul(m, [x, 0, 0, y, 0, 0]); },
    rotate() {},
    clip() {},
    beginPath() { pts = []; cur = null; },
    moveTo(x, y) { cur = apply(m, x, y); pts.push(cur); },
    lineTo(x, y) { cur = apply(m, x, y); pts.push(cur); },
    closePath() { if (pts.length) pts.push(pts[0].slice()); },
    arc(cx, cy, r, a0, a1) {
      const n = Math.max(8, Math.round(r * 2));
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * (i / n);
        pts.push(apply(m, cx + Math.cos(a) * r, cy + Math.sin(a) * r));
      }
    },
    arcTo(x1, y1, x2, y2, r) {
      const p0 = cur ? cur : apply(m, x1, y1);
      const p1 = apply(m, x1, y1);
      const p2 = apply(m, x2, y2);
      const v1 = [p0[0] - p1[0], p0[1] - p1[1]];
      const v2 = [p2[0] - p1[0], p2[1] - p1[1]];
      const l1 = Math.hypot(v1[0], v1[1]) || 1;
      const l2 = Math.hypot(v2[0], v2[1]) || 1;
      const u1 = [v1[0] / l1, v1[1] / l1];
      const u2 = [v2[0] / l2, v2[1] / l2];
      const dot = Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]));
      const theta = Math.acos(dot);
      if (theta < 0.001 || theta > Math.PI - 0.001) { pts.push(p1); cur = p1; return; }
      const dist = Math.min(r / Math.tan(theta / 2), l1 * 0.5, l2 * 0.5);
      const t1 = [p1[0] + u1[0] * dist, p1[1] + u1[1] * dist];
      const t2 = [p1[0] + u2[0] * dist, p1[1] + u2[1] * dist];
      pts.push(t1);
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        const x = (1 - t) * (1 - t) * t1[0] + 2 * (1 - t) * t * p1[0] + t * t * t2[0];
        const y = (1 - t) * (1 - t) * t1[1] + 2 * (1 - t) * t * p1[1] + t * t * t2[1];
        pts.push([x, y]);
      }
      cur = t2;
    },
    rect(x, y, w, h) {
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
    },
    fill() { fillPoly(pts); },
    stroke() { /* 只用于卡片描边，忽略 */ },

    fillRect(x, y, w, h) {
      const p0 = apply(m, x, y);
      const p1 = apply(m, x + w, y + h);
      const x0 = Math.round(Math.min(p0[0], p1[0]));
      const x1 = Math.round(Math.max(p0[0], p1[0]));
      const y0 = Math.round(Math.min(p0[1], p1[1]));
      const y1 = Math.round(Math.max(p0[1], p1[1]));
      const a = st.globalAlpha;
      const fs = st.fillStyle;
      if (fs && fs._grad) {
        for (let yy = y0; yy < y1; yy++) {
          const t = (yy - p0[1]) / Math.max(1, p1[1] - p0[1]);
          const col = gradAt(fs, t);
          for (let xx = x0; xx < x1; xx++) bitmap.px(xx, yy, col, a);
        }
        return;
      }
      const col = parseColor(fs);
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) bitmap.px(xx, yy, col, a);
    },
    clearRect(x, y, w, h) {
      const p0 = apply(m, x, y);
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const i = ((p0[1] + yy) * bitmap.w + (p0[0] + xx)) * 4;
        if (i >= 0 && i < bitmap.d.length) { bitmap.d[i + 3] = 0; }
      }
    },
    drawImage(img, dx, dy, dw, dh) {
      if (!img || !img._bmp) return;
      const sw = img._bmp.w, sh = img._bmp.h;
      let dwv = dw === undefined ? sw : dw;
      let dhv = dh === undefined ? sh : dh;
      const col = parseColor(st.fillStyle); // not used
      const p = apply(m, dx, dy);
      const q = apply(m, dx + dwv, dy + dhv);
      const x0 = Math.round(Math.min(p[0], q[0]));
      const x1 = Math.round(Math.max(p[0], q[1]));
      const w = Math.max(0, Math.round(Math.abs(q[0] - p[0])));
      const h = Math.max(0, Math.round(Math.abs(q[1] - p[1])));
      if (w === 0 || h === 0) return;
      const a = st.globalAlpha;
      for (let yy = 0; yy < h; yy++) {
        const sy = Math.min(sh - 1, Math.floor((yy * sh) / h));
        for (let xx = 0; xx < w; xx++) {
          const sx = Math.min(sw - 1, Math.floor((xx * sw) / w));
          const si = (sy * sw + sx) * 4;
          const src = img._bmp.d;
          if (src[si + 3] === 0) continue;
          bitmap.px(x0 + xx, Math.round(p[1]) + yy, [src[si], src[si + 1], src[si + 2], src[si + 3]], a);
        }
      }
    },
    measureText(t) { return { width: String(t).length * 8 }; },
    fillText(t, x, y) {
      const p = apply(m, x, y);
      const f = st.font || '';
      const size = (f.match(/(\d+(?:\.\d+)?)px/) || [0, 12])[1] | 0;
      const weight = /bold|900|800|700/.test(f) ? '700' : '400';
      recorder.push({
        text: String(t), x: p[0], y: p[1], size,
        color: st.fillStyle, align: st.textAlign, baseline: st.textBaseline,
        alpha: st.globalAlpha, weight,
      });
    },
    createLinearGradient() {
      return {
        _grad: true,
        stops: [],
        addColorStop(o, c) { this.stops.push({ o, c: parseColor(c) }); },
      };
    },
    createRadialGradient() {
      return {
        _grad: true,
        stops: [],
        addColorStop(o, c) { this.stops.push({ o, c: parseColor(c) }); },
      };
    },
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  };

  function fillPoly(poly) {
    if (poly.length < 3) return;
    const col = parseColor(st.fillStyle);
    const a = st.globalAlpha;
    let minY = Infinity, maxY = -Infinity;
    for (const p of poly) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const sy = y + 0.5;
      const xs = [];
      for (let i = 0; i < poly.length; i++) {
        const p1 = poly[i], p2 = poly[(i + 1) % poly.length];
        if ((p1[1] <= sy && p2[1] > sy) || (p2[1] <= sy && p1[1] > sy)) {
          xs.push(p1[0] + ((sy - p1[1]) / (p2[1] - p1[1])) * (p2[0] - p1[0]));
        }
      }
      xs.sort((a2, b2) => a2 - b2);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.floor(xs[i]); x < Math.ceil(xs[i + 1]); x++) {
          bitmap.px(x, y, col, a);
        }
      }
    }
  }

  return ctx;
}

/* ---------------- png ---------------- */
function crcTable() {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
}
const CRCT = crcTable();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRCT[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(bmp) {
  const { w, h, d } = bmp;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(d.buffer, d.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------------- DOM stub ---------------- */
const mainBmp = new Bitmap(W, H);
const texts = [];

function makeCanvas(w, h) {
  const bmp = new Bitmap(w, h);
  const c = {
    width: w, height: h, style: {}, _bmp: bmp, _ev: {},
    getContext() { if (!c._ctx) c._ctx = makeRasterCtx(bmp, texts); return c._ctx; },
    addEventListener(t, fn) { (c._ev[t] = c._ev[t] || []).push(fn); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
  };
  return c;
}

const mainCanvas = {
  width: W, height: H, style: {}, _bmp: mainBmp, _ev: {},
  getContext() { if (!this._ctx) this._ctx = makeRasterCtx(mainBmp, texts); return this._ctx; },
  addEventListener(t, fn) { (this._ev[t] = this._ev[t] || []).push(fn); },
  getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
};

const sandbox = {
  console, Math, Date, JSON, parseInt, parseFloat, isNaN, String, Number, Array, Object, Promise, Map, Set,
  setTimeout: (fn) => { try { fn(); } catch (e) { console.error(e); } return 0; },
  clearTimeout: () => {},
  requestAnimationFrame: (cb) => { sandbox.__raf = cb; return 1; },
  performance: { now: () => Date.now() },
  navigator: { vibrate: () => true },
  URLSearchParams,
  location: { search: SEARCH, href: 'file:///game.html' + SEARCH },
  document: {
    getElementById: () => mainCanvas,
    createElement: () => makeCanvas(16, 16),
    addEventListener: () => {},
    hidden: false,
  },
  window: {
    innerWidth: W, innerHeight: H, devicePixelRatio: 2,
    addEventListener: () => {},
    AudioContext: null, webkitAudioContext: null,
  },
};
sandbox.window.document = sandbox.document;
sandbox.globalThis = sandbox;
sandbox.self = sandbox.window;

const code = fs.readFileSync(path.join(ROOT, 'src/game.js'), 'utf8');
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'game.js' });

/* ---------------- pump frames ---------------- */
let t = 0;
function pump(frames) {
  for (let i = 0; i < frames; i++) {
    t += 1000 / 60;
    const cb = sandbox.__raf;
    sandbox.__raf = null;
    texts.length = 0; // 只保留最后一帧的文字绘制
    cb(t);
  }
}

if (SEARCH.includes('demo')) pump(90);
else pump(60);

/* 调试：直接摆出结算画面 */
if (SEARCH.includes('end=win')) {
  const g = sandbox.window.GameState;
  g.state = 'win';
  g.elapsed = 127;
  g.kills = 10;
  g.sun = 175;
  pump(2);
}
if (SEARCH.includes('end=lose')) {
  const g = sandbox.window.GameState;
  g.state = 'lose';
  g.elapsed = 64;
  g.kills = 3;
  pump(2);
}

const outDir = path.join(ROOT, 'out');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, NAME + '.png'), encodePNG(mainBmp));
fs.writeFileSync(path.join(outDir, NAME + '.json'), JSON.stringify({ w: W, h: H, texts }, null, 0));
console.log('rendered', NAME, 'texts:', texts.length, '->', path.join(outDir, NAME + '.png'));
