// 共用的无头测试环境：最小 DOM/Canvas 桩 + 帧驱动 + 点击注入
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/?([A-Za-z]:)/, '$1')), '..');

function makeCtx() {
  const noop = () => {};
  const ctx = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '',
    textAlign: 'left', textBaseline: 'middle', globalAlpha: 1,
    imageSmoothingEnabled: false,
    fillRect: noop, strokeRect: noop, clearRect: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arcTo: noop, arc: noop, fill: noop, stroke: noop, clip: noop,
    save: noop, restore: noop, translate: noop, scale: noop, rotate: noop,
    setTransform: noop, drawImage: noop,
    fillText(t) { (ctx.texts = ctx.texts || []).push(String(t)); },
    measureText: (t) => ({ width: String(t).length * 8 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  };
  return ctx;
}

function makeCanvas(w = 300, h = 150) {
  const c = {
    width: w, height: h, style: {}, _ev: {},
    getContext() { if (!c._ctx) c._ctx = makeCtx(); return c._ctx; },
    addEventListener(t, fn) { (c._ev[t] = c._ev[t] || []).push(fn); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }),
  };
  return c;
}

export function createGameEnv(opts = {}) {
  const W = opts.W || 390;
  const H = opts.H || 844;
  const errors = [];
  const store = new Map();
  const mainCanvas = makeCanvas(W, H);

  const sandbox = {
    console, Math, Date, JSON, parseInt, parseFloat, isNaN, isFinite,
    String, Number, Array, Object, Promise, Map, Set,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout: () => {},
    requestAnimationFrame(cb) { sandbox.__raf = cb; return 1; },
    cancelAnimationFrame: () => {},
    performance: { now: () => Date.now() },
    navigator: { vibrate: () => true, userAgent: 'node' },
    URLSearchParams,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    location: { search: opts.search || '', href: 'http://localhost/' + (opts.search || '') },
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

  const code = fs.readFileSync(path.join(ROOT, 'src', 'game.js'), 'utf8');
  vm.createContext(sandbox);
  try {
    vm.runInContext(code, sandbox, { filename: 'game.js' });
  } catch (e) {
    errors.push('boot: ' + e.stack);
  }

  let t = 0;
  const down = mainCanvas._ev.pointerdown && mainCanvas._ev.pointerdown[0];

  return {
    W, H, sandbox, mainCanvas, errors,
    get G() { return sandbox.window.GameState; },
    tap(x, y) {
      if (!down) throw new Error('pointerdown 未注册');
      down({ preventDefault() {}, clientX: x, clientY: y });
    },
    frames(n, onFrame) {
      for (let i = 0; i < n; i++) {
        t += 1000 / 60;
        const cb = sandbox.__raf;
        if (!cb) throw new Error('rAF 链断裂');
        sandbox.__raf = null;
        mainCanvas.getContext('2d').texts = [];
        try { cb(t); } catch (e) { errors.push('frame: ' + e.stack); throw e; }
        if (onFrame) onFrame(i);
      }
    },
    framesFor(seconds, onFrame) { this.frames(Math.round(seconds * 60), onFrame); },
    texts() { return mainCanvas.getContext('2d').texts || []; },
  };
}

export function layoutOf(W, H) {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hudH = clamp(H * 0.085, 46, 74);
  const cardH = clamp(H * 0.135, 76, 108);
  const avail = H - hudH - cardH - 10;
  const gutter = Math.min(44, Math.max(30, W * 0.105));
  const usable = W - gutter;
  const cell = Math.floor(Math.min(usable / 9, avail / 5));
  const bw = cell * 9, bh = cell * 5;
  return {
    hudH, cardH, cell, gutter,
    bx: Math.floor(gutter + (usable - bw) / 2),
    by: Math.floor(hudH + (avail - bh) / 2),
    bw, bh, W, H,
  };
}
