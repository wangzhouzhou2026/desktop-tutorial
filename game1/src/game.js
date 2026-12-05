/* =========================================================
   像素花园保卫战 · Pixel Garden Defense
   Single-file, zero-dependency, mobile-first tower defense.
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- constants ---------------- */
  const COLS = 9;
  const ROWS = 5;
  const START_SUN = 125;
  const TAU = Math.PI * 2;
  const FONT = 'system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rndi = (a, b) => Math.floor(rnd(a, b + 1));

  const C = {
    ink: '#160f08',
    grass1: '#67bd38',
    grass2: '#57aa2c',
    grassEdge: '#38741a',
    petal: '#ffd23f',
    petal2: '#f8c22c',
    petalD: '#d98f10',
    face: '#8a5a24',
    faceD: '#5d3a12',
    leaf: '#56a52b',
    leafD: '#31701a',
    leafL: '#8fd455',
    stem: '#4e9427',
    skin: '#a9c47c',
    skinD: '#7c9755',
    shirt: '#5b6473',
    shirtD: '#363d49',
    metal: '#c9d3dd',
    metalD: '#7f8b98',
    cone: '#f08a2c',
    coneD: '#b85910',
    ice: '#a8e2ff',
    iceD: '#469fce',
    red: '#e8452c',
    redD: '#9e1226',
    brown: '#a2703c',
    brownD: '#6b4623',
    brownL: '#c48f57',
    white: '#fffaf0',
    black: '#120d08',
    sun: '#ffd93d',
    sunCore: '#fff6bf',
    sunEdge: '#f2a71b',
    uiText: '#f7ecd6',
    uiDim: '#9c8b6e',
    panel: 'rgba(22,14,7,0.94)',
  };

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  /* ---------------- pixel sprite factory ---------------- */
  function sprite(w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d');
    const api = {
      px(x, y, col) {
        x = Math.round(x); y = Math.round(y);
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      },
      rect(x, y, ww, hh, col) {
        x = Math.round(x); y = Math.round(y);
        g.fillStyle = col;
        g.fillRect(x, y, Math.round(ww), Math.round(hh));
      },
      disc(cx, cy, r, col) {
        for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
          for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
            const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
            if (dx * dx + dy * dy <= r * r) api.px(x, y, col);
          }
        }
      },
    };
    draw(api);
    return cv;
  }

  /* ---------------- sprite art ---------------- */
  const SPR = {};

  function buildSprites() {
    /* --- sun --- */
    SPR.sun = sprite(14, 14, (s) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        s.disc(7 + Math.cos(a) * 5.2, 7 + Math.sin(a) * 5.2, 1.3, C.sunEdge);
      }
      s.disc(7, 7, 4.4, C.sunEdge);
      s.disc(7, 7, 3.6, C.sun);
      s.disc(7, 7, 2.0, C.sunCore);
    });

    /* --- sunflower --- */
    SPR.sunflower = sprite(16, 16, (s) => {
      s.rect(7, 10, 2, 6, C.stem);
      s.rect(3, 12, 4, 2, C.leafD);
      s.rect(4, 12, 3, 1, C.leaf);
      s.rect(9, 13, 4, 2, C.leafD);
      s.rect(9, 13, 3, 1, C.leaf);
      /* 先铺深色花瓣轮廓，再叠亮色花瓣，缝隙自然形成描边 */
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2;
        s.disc(8 + Math.cos(a) * 4.6, 6 + Math.sin(a) * 4.6, 2.6, '#b8730f');
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2;
        s.disc(8 + Math.cos(a) * 4.6, 6 + Math.sin(a) * 4.6, 2.0, '#ffd94a');
      }
      s.disc(8, 6, 3.4, '#5c3a12');
      s.disc(8, 6, 2.9, '#c98a3c');
      s.disc(7.4, 5.2, 1.8, '#e6b268');
      s.rect(6, 4, 1, 2, '#33200a');
      s.rect(9, 4, 1, 2, '#33200a');
      s.rect(7, 7, 3, 1, '#33200a');
    });

    /* --- shooters --- */
    const shooter = (h1, h2, h3) =>
      sprite(16, 18, (s) => {
        s.rect(6, 11, 2, 7, C.stem);
        s.rect(3, 13, 4, 2, C.leafD);
        s.rect(4, 13, 3, 1, C.leaf);
        s.rect(9, 14, 4, 2, C.leafD);
        s.rect(9, 14, 3, 1, C.leaf);
        /* 炮管 */
        s.rect(9, 3, 6, 7, h2);
        s.rect(10, 4, 5, 5, h1);
        s.rect(11, 5, 3, 3, h3);
        s.rect(14, 5, 2, 3, '#0d2606');
        /* 头 */
        s.disc(6, 7, 5.0, h2);
        s.disc(6, 7, 4.1, h1);
        s.disc(4.6, 5.6, 2.2, h3);
        s.rect(3, 5, 2, 2, '#0d2606');
        s.px(3, 5, '#e9ffd8');
        s.rect(3, 9, 3, 1, h2);
      });
    SPR.peashooter = shooter(C.leaf, C.leafD, C.leafL);
    SPR.snowpea = shooter('#9ad9f5', '#3d92c2', '#d6f2ff');

    /* --- wallnut --- */
    SPR.wallnut = sprite(16, 18, (s) => {
      s.disc(8, 9, 7.3, C.brownD);
      s.disc(8, 9, 6.4, C.brown);
      s.disc(6, 7, 2.7, C.brownL);
      s.rect(5, 8, 2, 3, C.ink);
      s.rect(9, 8, 2, 3, C.ink);
      s.rect(6, 13, 4, 1, C.brownD);
      s.px(12, 6, C.brownD); s.px(11, 7, C.brownD);
      s.px(12, 8, C.brownD); s.px(13, 9, C.brownD);
    });

    /* --- cherry bomb --- */
    SPR.cherry = sprite(16, 16, (s) => {
      s.rect(7, 1, 1, 6, C.stem);
      s.rect(8, 2, 1, 5, C.stem);
      s.rect(9, 1, 4, 1, C.leaf);
      s.rect(3, 1, 4, 1, C.leaf);
      s.disc(5, 10, 4.3, C.redD);
      s.disc(5, 10, 3.6, C.red);
      s.disc(11, 10, 4.3, C.redD);
      s.disc(11, 10, 3.6, C.red);
      s.rect(3, 8, 2, 2, C.white);
      s.rect(9, 8, 2, 2, C.white);
      s.px(3, 8, C.ink); s.px(9, 8, C.ink);
      s.rect(3, 12, 2, 1, C.ink);
      s.rect(9, 12, 2, 1, C.ink);
    });

    /* --- peas --- */
    SPR.pea = sprite(6, 6, (s) => {
      s.disc(3, 3, 3, C.leafD);
      s.disc(3, 3, 2.2, C.leafL);
    });
    SPR.icepea = sprite(7, 7, (s) => {
      s.disc(3.5, 3.5, 3.4, C.iceD);
      s.disc(3.5, 3.5, 2.6, C.ice);
    });

    /* --- shovel --- */
    SPR.shovel = sprite(16, 16, (s) => {
      s.rect(7, 1, 2, 8, C.brown);
      s.rect(6, 0, 4, 2, C.brownD);
      s.rect(5, 8, 6, 2, C.metalD);
      for (let y = 10; y < 16; y++) {
        const w = 6 - (y - 10);
        s.rect(8 - w, y, w * 2, 1, C.metal);
      }
      s.rect(3, 10, 2, 1, C.metalD);
    });

    /* --- 割草机 --- */
    SPR.mower = sprite(16, 14, (s) => {
      s.rect(12, 0, 3, 2, C.metalD);
      s.rect(12, 1, 2, 4, C.metalD);
      s.rect(3, 4, 10, 6, '#b8342a');
      s.rect(3, 4, 10, 2, '#e04a35');
      s.rect(5, 6, 4, 1, '#ffb3a0');
      s.rect(2, 8, 12, 2, C.metalD);
      s.disc(4, 11, 2.2, '#2c3e50');
      s.disc(4, 11, 1, C.metal);
      s.disc(12, 11, 2.2, '#2c3e50');
      s.disc(12, 11, 1, C.metal);
    });

    /* --- zombies --- */
    SPR.zombie = {};
    ['normal', 'cone', 'bucket'].forEach((type) => {
      SPR.zombie[type] = [0, 1].map((f) =>
        sprite(16, 22, (s) => {
          const l1 = f === 0 ? 0 : 1;
          s.rect(5, 18, 3, 4, C.shirtD);
          s.rect(10, 18 + l1, 3, 4 - l1, C.shirtD);
          s.rect(5, 21, 3, 1, C.ink);
          if (l1 === 0) s.rect(10, 21, 3, 1, C.ink);
          s.rect(4, 10, 8, 9, C.shirt);
          s.rect(4, 10, 8, 3, C.shirtD);
          s.rect(11, 11, 4, 2, C.skin);
          s.rect(2, 12, 2, 4, C.skin);
          s.disc(8, 6, 4.8, C.skinD);
          s.disc(8, 6, 4.0, C.skin);
          s.rect(4, 1, 8, 2, C.ink);
          s.rect(3, 2, 2, 2, C.ink);
          s.rect(11, 2, 2, 2, C.ink);
          s.rect(5, 5, 2, 2, C.white);
          s.rect(9, 5, 2, 2, C.white);
          s.px(5, 5, C.ink); s.px(10, 5, C.ink);
          s.rect(6, 8, 4, 2, C.ink);
          s.px(7, 8, C.white); s.px(9, 8, C.white);
          if (type === 'cone') {
            for (let y = 0; y < 7; y++) {
              const w = 1 + Math.floor(y * 0.85);
              s.rect(8 - w, y, w * 2, 1, y % 2 ? C.cone : C.coneD);
            }
            s.rect(2, 6, 12, 1, C.coneD);
          }
          if (type === 'bucket') {
            s.rect(3, 1, 10, 6, C.metal);
            s.rect(3, 1, 10, 1, C.metalD);
            s.rect(3, 6, 10, 1, C.metalD);
            s.rect(3, 1, 1, 6, C.metalD);
            s.rect(12, 1, 1, 6, C.metalD);
            s.rect(5, 3, 2, 2, C.white);
          }
        })
      );
    });
  }

  /* ---------------- audio ---------------- */
  const Sfx = {
    ctx: null,
    on: true,
    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { this.ctx = null; }
    },
    tone(freq, dur, type, vol, slideTo) {
      if (!this.on || !this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    noise(dur, vol, freq) {
      if (!this.on || !this.ctx) return;
      const t = this.ctx.currentTime;
      const n = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq || 900;
      const g = this.ctx.createGain();
      g.gain.value = vol || 0.08;
      src.connect(f).connect(g).connect(this.ctx.destination);
      src.start(t);
    },
    plant() { this.tone(320, 0.1, 'square', 0.05, 520); },
    shoot() { this.tone(760, 0.05, 'square', 0.028, 480); },
    hit() { this.noise(0.06, 0.05, 1400); },
    sun() { this.tone(880, 0.09, 'sine', 0.07, 1320); },
    boom() { this.noise(0.35, 0.16, 320); this.tone(90, 0.3, 'sawtooth', 0.09, 40); },
    eat() { this.tone(140, 0.11, 'sawtooth', 0.035, 90); },
    deny() { this.tone(180, 0.1, 'square', 0.05, 120); },
    mower() { this.noise(0.35, 0.11, 620); this.tone(110, 0.35, 'sawtooth', 0.07, 200); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'triangle', 0.07), i * 110)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.07), i * 140)); },
  };

  /* ---------------- layout ---------------- */
  const L = { W: 0, H: 0, cell: 0, bx: 0, by: 0, bw: 0, bh: 0, hudH: 0, cardH: 0 };

  function layout() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    L.W = window.innerWidth;
    L.H = window.innerHeight;
    canvas.width = Math.floor(L.W * dpr);
    canvas.height = Math.floor(L.H * dpr);
    canvas.style.width = L.W + 'px';
    canvas.style.height = L.H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    L.hudH = clamp(L.H * 0.085, 46, 74);
    L.cardH = clamp(L.H * 0.135, 76, 108);
    const avail = L.H - L.hudH - L.cardH - 10;
    /* 左侧留出割草机的位置 */
    const gutter = Math.min(44, Math.max(30, L.W * 0.105));
    const usable = L.W - gutter;
    L.cell = Math.floor(Math.min(usable / COLS, avail / ROWS));
    L.bw = L.cell * COLS;
    L.bh = L.cell * ROWS;
    L.bx = Math.floor(gutter + (usable - L.bw) / 2);
    L.by = Math.floor(L.hudH + (avail - L.bh) / 2);
    L.gutter = gutter;
  }

  /* ---------------- data ---------------- */
  const PLANT_DEF = {
    sunflower: { name: '向日葵', cost: 50, cd: 7, hp: 300, spr: 'sunflower' },
    peashooter: { name: '豌豆射手', cost: 100, cd: 7, hp: 300, spr: 'peashooter' },
    wallnut: { name: '坚果墙', cost: 50, cd: 22, hp: 1200, spr: 'wallnut' },
    snowpea: { name: '寒冰射手', cost: 175, cd: 9, hp: 300, spr: 'snowpea' },
    cherry: { name: '樱桃炸弹', cost: 150, cd: 35, hp: 9999, spr: 'cherry' },
  };
  const CARD_ORDER = ['sunflower', 'peashooter', 'wallnut', 'snowpea', 'cherry'];

  const ZOMBIE_DEF = {
    normal: { hp: 220, speed: 0.28, eat: 55, dmg: 0 },
    cone: { hp: 420, speed: 0.28, eat: 55, dmg: 0 },
    bucket: { hp: 650, speed: 0.26, eat: 55, dmg: 0 },
  };

  const LEVEL = {
    name: '前院 · 白天',
    waves: [
      { at: 12, list: [{ type: 'normal', n: 1, gap: 0 }] },
      { at: 40, list: [{ type: 'normal', n: 2, gap: 3.2 }, { type: 'cone', n: 1, gap: 0 }] },
      {
        at: 72,
        list: [
          { type: 'normal', n: 3, gap: 2.4 },
          { type: 'cone', n: 2, gap: 4.5 },
          { type: 'bucket', n: 1, gap: 0 },
        ],
      },
    ],
  };

  /* ---------------- game state ---------------- */
  const G = {
    state: 'menu',
    t: 0,
    elapsed: 0,
    sun: START_SUN,
    grid: [],
    plants: [],
    zombies: [],
    peas: [],
    suns: [],
    fx: [],
    spawnQ: [],
    allSpawned: false,
    waveNo: 0,
    totalWaves: LEVEL.waves.length,
    sunTimer: 4,
    cd: {},
    selected: null,
    shovel: false,
    banner: null,
    kills: 0,
    shake: 0,
    best: 0,
  };

  let buttons = [];
  let cardRects = [];

  function resetGame() {
    G.t = 0;
    G.elapsed = 0;
    G.sun = START_SUN;
    G.grid = [];
    for (let r = 0; r < ROWS; r++) {
      G.grid.push(new Array(COLS).fill(null));
    }
    G.plants = [];
    G.zombies = [];
    G.peas = [];
    G.suns = [];
    G.fx = [];
    G.spawnQ = [];
    G.allSpawned = false;
    G.waveNo = 0;
    G.sunTimer = 4.5;
    G.mowers = [];
    for (let r = 0; r < ROWS; r++) G.mowers.push({ row: r, state: 'idle', x: -0.34 });
    G.cd = {};
    CARD_ORDER.forEach((k) => { G.cd[k] = 0; });
    G.selected = null;
    G.shovel = false;
    G.banner = null;
    G.kills = 0;
    G.shake = 0;
    buildQueue();
  }

  function buildQueue() {
    const q = [];
    LEVEL.waves.forEach((w, wi) => {
      w.list.forEach((item) => {
        for (let i = 0; i < item.n; i++) {
          q.push({ t: w.at + i * item.gap, type: item.type, wave: wi });
        }
      });
    });
    q.sort((a, b) => a.t - b.t);
    G.spawnQ = q;
  }

  function startGame() {
    resetGame();
    G.state = 'play';
    setBanner('僵尸来了！', 2.2);
  }

  function setBanner(txt, dur) {
    G.banner = { txt, t: dur, max: dur };
  }

  /* ---------------- helpers ---------------- */
  function cellX(col) { return L.bx + (col + 0.5) * L.cell; }
  function cellY(row) { return L.by + (row + 0.5) * L.cell; }

  function occupiedNeighbour(row, col) {
    let n = 0;
    for (let r = -1; r <= 1; r++) {
      for (let c = -1; c <= 1; c++) {
        const rr = row + r, cc = col + c;
        if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) continue;
        if (G.grid[rr][cc]) n++;
      }
    }
    return n;
  }

  function pickRow() {
    let best = rndi(0, ROWS - 1);
    let bestScore = -1;
    for (let i = 0; i < 6; i++) {
      const r = rndi(0, ROWS - 1);
      const near = G.zombies.filter((z) => z.row === r).length;
      const score = near === 0 ? 1 : 0;
      if (score > bestScore) { bestScore = score; best = r; }
    }
    return best;
  }

  function addSun(x, y, value, fromSky) {
    G.suns.push({
      x, y,
      vy: fromSky ? 42 : -30,
      targetY: y + (fromSky ? rnd(40, 110) : 0),
      value: value,
      life: 0,
      maxLife: 9,
      collected: false,
      anim: 0,
    });
  }

  function floatText(x, y, txt, color) {
    G.fx.push({ kind: 'text', x, y, txt, color: color || '#ffe680', life: 0.9, max: 0.9 });
  }

  function burst(x, y, n, color, spread) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU);
      const sp = rnd(30, spread || 160);
      G.fx.push({
        kind: 'p', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: rnd(0.25, 0.6), max: 0.6,
        color, size: rnd(2, 4),
      });
    }
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    G.t += dt;
    G.elapsed += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 40);
    for (const k in G.cd) if (G.cd[k] > 0) G.cd[k] = Math.max(0, G.cd[k] - dt);
    if (G.banner) {
      G.banner.t -= dt;
      if (G.banner.t <= 0) G.banner = null;
    }

    /* sky sun */
    G.sunTimer -= dt;
    if (G.sunTimer <= 0) {
      G.sunTimer = rnd(7.5, 10.5);
      addSun(rnd(L.bx + 20, L.bx + L.bw - 20), L.by - 30, 25, true);
    }

    /* wave triggers */
    const nextWave = G.waveNo;
    if (nextWave < LEVEL.waves.length && G.elapsed >= LEVEL.waves[nextWave].at) {
      G.waveNo++;
      if (G.waveNo === LEVEL.waves.length) setBanner('最后一波！', 2.4);
      else if (G.waveNo > 1) setBanner('第 ' + G.waveNo + ' 波', 1.8);
    }

    /* zombie spawning */
    while (G.spawnQ.length && G.spawnQ[0].t <= G.elapsed) {
      const item = G.spawnQ.shift();
      spawnZombie(item.type, pickRow());
    }
    if (!G.spawnQ.length) G.allSpawned = true;

    /* suns */
    for (let i = G.suns.length - 1; i >= 0; i--) {
      const s = G.suns[i];
      s.anim += dt;
      if (s.y < s.targetY) {
        s.y = Math.min(s.targetY, s.y + s.vy * dt);
      } else {
        s.y = s.targetY;
        s.life += dt;
      }
      if (s.life > s.maxLife || s.collected) G.suns.splice(i, 1);
    }

    /* plants */
    for (let i = G.plants.length - 1; i >= 0; i--) {
      const p = G.plants[i];
      p.t += dt;
      const def = PLANT_DEF[p.type];

      if (p.type === 'sunflower') {
        p.produce -= dt;
        if (p.produce <= 0) {
          p.produce = 9;
          addSun(cellX(p.col) + rnd(-8, 8), cellY(p.row) + 6, 25, false);
          p.pop = 1;
        }
      }

      if (p.type === 'peashooter' || p.type === 'snowpea') {
        p.fire -= dt;
        const target = G.zombies.some((z) => z.row === p.row && z.x > p.col - 0.35);
        if (target && p.fire <= 0) {
          p.fire = 1.4;
          const px = L.bx + (p.col + 0.78) * L.cell;
          const py = L.by + (p.row + 0.38) * L.cell;
          G.peas.push({
            x: px, y: py, row: p.row,
            vx: L.cell * 6.5,
            ice: p.type === 'snowpea',
          });
          Sfx.shoot();
          p.pop = 1;
        }
      }

      if (p.type === 'cherry') {
        p.fuse -= dt;
        if (p.fuse <= 0) {
          explode(p.col, p.row);
          removePlant(p);
        }
      }
      if (p.pop > 0) p.pop = Math.max(0, p.pop - dt * 4);
      if (p.hp <= 0) removePlant(p);
    }

    /* peas */
    for (let i = G.peas.length - 1; i >= 0; i--) {
      const pe = G.peas[i];
      pe.x += pe.vx * dt;
      if (pe.x > L.bx + L.bw + 20) { G.peas.splice(i, 1); continue; }
      let hit = null;
      for (const z of G.zombies) {
        if (z.row !== pe.row) continue;
        const zx = L.bx + z.x * L.cell;
        if (pe.x > zx - L.cell * 0.42 && pe.x < zx + L.cell * 0.42) { hit = z; break; }
      }
      if (hit) {
        damageZombie(hit, 20);
        if (pe.ice && hit.hp > 0) { hit.slow = 3; }
        burst(pe.x, pe.y, 3, pe.ice ? C.ice : C.leafL, 90);
        G.peas.splice(i, 1);
        Sfx.hit();
      }
    }

    /* 割草机 */
    for (const m of G.mowers) {
      if (m.state !== 'run') continue;
      m.x += 9 * dt;
      for (const z of G.zombies) {
        if (z.row !== m.row) continue;
        if (z.x <= m.x + 0.5 && z.x > m.x - 1.3) z.hp = 0;
      }
      if (m.x > COLS + 0.6) m.state = 'gone';
    }

    /* zombies */
    for (let i = G.zombies.length - 1; i >= 0; i--) {
      const z = G.zombies[i];
      z.t += dt;
      if (z.slow > 0) z.slow -= dt;
      const speed = ZOMBIE_DEF[z.type].speed * (z.slow > 0 ? 0.5 : 1);

      const col = Math.floor(z.x);
      const target = col >= 0 && col < COLS ? G.grid[z.row][col] : null;
      if (target && target.type !== 'cherry') {
        z.eating = true;
        z.anim += dt * 2;
        target.hp -= ZOMBIE_DEF[z.type].eat * dt;
        if (Math.random() < dt * 2.5) Sfx.eat();
        if (target.hp <= 0) {
          burst(cellX(target.col), cellY(target.row), 8, C.leaf, 120);
          removePlant(target);
        }
      } else {
        z.eating = false;
        z.x -= speed * dt;
        z.anim += dt * (speed * 6);
      }

      if (z.hp <= 0) {
        G.kills++;
        burst(L.bx + z.x * L.cell, L.by + (z.row + 0.6) * L.cell, 10, C.skin, 150);
        G.zombies.splice(i, 1);
        continue;
      }
      if (z.x < 0.18) {
        const m = G.mowers[z.row];
        if (m.state === 'idle') {
          m.state = 'run';
          G.shake = 6;
          Sfx.mower();
        } else if (m.state === 'gone') {
          lose();
          return;
        }
      }
    }

    /* fx */
    for (let i = G.fx.length - 1; i >= 0; i--) {
      const f = G.fx[i];
      f.life -= dt;
      if (f.kind === 'p') {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 320 * dt;
      } else if (f.kind === 'text') {
        f.y -= 34 * dt;
      }
      if (f.life <= 0) G.fx.splice(i, 1);
    }

    /* win check */
    if (G.allSpawned && G.zombies.length === 0 && G.elapsed > 6) win();
  }

  function spawnZombie(type, row) {
    const def = ZOMBIE_DEF[type];
    G.zombies.push({
      type, row,
      x: COLS + 0.6,
      hp: def.hp, maxHp: def.hp,
      t: 0, anim: rnd(0, 3),
      slow: 0, eating: false,
      flash: 0,
    });
  }

  function damageZombie(z, dmg) {
    z.hp -= dmg;
    z.flash = 0.12;
  }

  function removePlant(p) {
    if (!p) return;
    const idx = G.plants.indexOf(p);
    if (idx >= 0) G.plants.splice(idx, 1);
    if (p.row >= 0 && p.col >= 0 && G.grid[p.row] && G.grid[p.row][p.col] === p) {
      G.grid[p.row][p.col] = null;
    }
  }

  function explode(col, row) {
    const cx = cellX(col), cy = cellY(row);
    G.fx.push({ kind: 'boom', x: cx, y: cy, life: 0.5, max: 0.5, r: L.cell * 1.9 });
    burst(cx, cy, 26, C.cone, 300);
    burst(cx, cy, 14, C.red, 220);
    G.shake = 10;
    Sfx.boom();
    for (const z of G.zombies) {
      if (Math.abs(z.row - row) <= 1 && Math.abs(z.x - (col + 0.5)) <= 1.6) {
        z.hp -= 1800;
        z.flash = 0.2;
      }
    }
    /* also shake nearby UI */
  }

  function win() {
    if (G.state !== 'play') return;
    G.state = 'win';
    const t = Math.floor(G.elapsed);
    if (G.best === 0 || t < G.best) {
      G.best = t;
      try { localStorage.setItem('pgd_best', String(t)); } catch (e) { /* 隐私模式忽略 */ }
    }
    Sfx.win();
  }

  function lose() {
    if (G.state !== 'play') return;
    G.state = 'lose';
    Sfx.lose();
  }

  /* ---------------- planting ---------------- */
  function tryPlant(row, col) {
    if (!G.selected) return;
    const type = G.selected;
    const def = PLANT_DEF[type];
    if (G.grid[row][col]) { Sfx.deny(); return; }
    if (G.cd[type] > 0) { Sfx.deny(); return; }
    if (G.sun < def.cost) {
      Sfx.deny();
      floatText(cellX(col), cellY(row) - L.cell * 0.4, '阳光不足', '#ff9a8a');
      return;
    }
    G.sun -= def.cost;
    G.cd[type] = def.cd;
    const p = {
      type, row, col,
      hp: def.hp, maxHp: def.hp,
      t: 0, pop: 1,
      produce: 5.5,
      fire: 0.35,
      fuse: type === 'cherry' ? 1.1 : 0,
    };
    G.grid[row][col] = p;
    G.plants.push(p);
    G.selected = null;
    Sfx.plant();
    if (navigator.vibrate) navigator.vibrate(8);
    burst(cellX(col), cellY(row) + L.cell * 0.3, 6, C.grassEdge, 80);
  }

  function shovelAt(row, col) {
    const p = G.grid[row][col];
    if (p) {
      removePlant(p);
      G.sun += Math.floor(PLANT_DEF[p.type].cost * 0.5);
      Sfx.tone(300, 0.08, 'triangle', 0.05, 200);
      G.shovel = false;
    }
  }

  /* ---------------- draw ---------------- */
  function text(str, x, y, size, color, align, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, L.H);
    g.addColorStop(0, '#1e2a16');
    g.addColorStop(0.45, '#20301a');
    g.addColorStop(1, '#141c10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, L.W, L.H);
  }

  function drawScene() {
    const top = L.hudH;
    const bottom = L.H - L.cardH;
    const h = bottom - top;
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, '#1d2c13');
    g.addColorStop(0.5, '#25371a');
    g.addColorStop(1, '#15200e');
    ctx.fillStyle = g;
    ctx.fillRect(0, top, L.W, h);

    /* 远处草纹 */
    const rows = 30;
    for (let i = 0; i < rows; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(150,220,110,0.035)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, top + (i * h) / rows, L.W, h / rows);
    }

    /* 草坪两侧的草簇 */
    ctx.fillStyle = 'rgba(90,170,45,0.35)';
    const tuftY = L.by + L.bh + 14;
    for (let i = 1; i < 7; i++) {
      const x = (L.W / 7) * i;
      ctx.fillRect(x - 1, tuftY, 2, 8);
      ctx.fillRect(x - 4, tuftY + 3, 2, 5);
      ctx.fillRect(x + 2, tuftY + 3, 2, 5);
    }

    /* 木板栅栏 */
    const fenceY = L.by - 46;
    if (fenceY > L.hudH + 2) {
      const fh = 34;
      ctx.fillStyle = '#452d18';
      ctx.fillRect(0, fenceY + 8, L.W, 6);
      ctx.fillRect(0, fenceY + 21, L.W, 6);
      for (let x = -4; x < L.W + 40; x += 46) {
        ctx.fillStyle = '#6b4a2a';
        ctx.fillRect(x, fenceY, 10, fh);
        ctx.fillStyle = '#8a6240';
        ctx.fillRect(x, fenceY, 3, fh);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(x + 8, fenceY, 2, fh);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, fenceY + fh, L.W, 8);
    }

    /* 石板小径 */
    const pathY = L.by + L.bh + 16;
    if (pathY + 44 < L.H - L.cardH) {
      ctx.fillStyle = '#33281a';
      ctx.fillRect(0, pathY, L.W, 46);
      for (let i = 0; i < 30; i++) {
        const x = (i * 83 + 17) % L.W;
        const y = pathY + 5 + ((i * 47) % 32);
        ctx.fillStyle = i % 3 ? '#54452c' : '#6b583a';
        ctx.fillRect(x, y, 11, 6);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, pathY, L.W, 3);
    }

    /* 草坪板下的投影 */
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(L.bx - 8, L.by + L.bh + 6, L.bw + 16, 10);
  }

  function drawBoard() {
    const { bx, by, cell, bw, bh } = L;
    /* soil frame */
    ctx.fillStyle = '#2e1f10';
    ctx.fillRect(bx - 6, by - 6, bw + 12, bh + 12);
    ctx.fillStyle = '#3d2a15';
    ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
    /* lawn */
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? C.grass1 : C.grass2;
        ctx.fillRect(bx + c * cell, by + r * cell, cell, cell);
      }
    }
    /* lawn edge shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(bx, by, bw, 2);
    ctx.fillRect(bx, by + bh - 2, bw, 2);
    ctx.fillRect(bx, by, 2, bh);
    ctx.fillRect(bx + bw - 2, by, 2, bh);

    /* grid dots */
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let r = 1; r < ROWS; r++) ctx.fillRect(bx, by + r * cell, bw, 1);
    for (let c = 1; c < COLS; c++) ctx.fillRect(bx + c * cell, by, 1, bh);
  }

  function drawMowers() {
    const cell = L.cell;
    for (const m of G.mowers) {
      if (m.state === 'gone') continue;
      const w = cell * 0.95;
      const h = w * (14 / 16);
      const x = L.bx + m.x * cell - w / 2;
      const y = L.by + (m.row + 1) * cell - h - cell * 0.02;
      if (m.state === 'run') {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#cfd8dc';
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(x - 10 - i * 7, y + h * 0.3 + i * 3, 6, 2);
        }
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(SPR.mower, x, y, w, h);
    }
  }

  function drawPlants() {
    const cell = L.cell;
    const list = G.plants.slice().sort((a, b) => a.row - b.row);
    for (const p of list) {
      const spr = SPR[PLANT_DEF[p.type].spr];
      const size = cell * 0.94;
      const bob = Math.sin(p.t * 2.2) * cell * 0.014 + (p.pop > 0 ? Math.sin(p.pop * Math.PI) * cell * 0.05 : 0);
      const x = L.bx + p.col * cell + (cell - size) / 2;
      const y = L.by + p.row * cell + (cell - size) + cell * 0.02 + bob;
      if (p.type === 'cherry') {
        const fl = 0.5 + 0.5 * Math.sin(p.t * 18);
        ctx.globalAlpha = 0.5 + fl * 0.5;
      }
      ctx.drawImage(spr, x, y, size, size);
      ctx.globalAlpha = 1;

      if (p.hp < p.maxHp && p.type !== 'cherry') {
        const bw2 = cell * 0.6;
        const bx2 = L.bx + p.col * cell + (cell - bw2) / 2;
        const by2 = L.by + p.row * cell + 3;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(bx2, by2, bw2, 4);
        ctx.fillStyle = p.hp / p.maxHp > 0.5 ? '#7ee06a' : p.hp / p.maxHp > 0.25 ? '#ffd23f' : '#ff6b5b';
        ctx.fillRect(bx2, by2, bw2 * (p.hp / p.maxHp), 4);
      }
    }
  }

  function drawZombies() {
    const cell = L.cell;
    const list = G.zombies.slice().sort((a, b) => a.row - b.row);
    for (const z of list) {
      const frames = SPR.zombie[z.type];
      const frame = Math.floor(z.anim) % 2;
      const w = cell * 0.95;
      const h = w * (22 / 16);
      const x = L.bx + z.x * cell - w / 2;
      const y = L.by + (z.row + 1) * cell - h + cell * 0.02;
      if (z.flash > 0) {
        z.flash -= 1 / 60;
        ctx.globalAlpha = 0.85;
      }
      ctx.drawImage(frames[frame], x, y, w, h);
      ctx.globalAlpha = 1;

      if (z.slow > 0) {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = C.ice;
        ctx.fillRect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8);
        ctx.globalAlpha = 1;
      }

      if (z.hp < z.maxHp) {
        const bw2 = cell * 0.7;
        const bx2 = L.bx + z.x * cell - bw2 / 2;
        const by2 = y - 6;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(bx2, by2, bw2, 4);
        ctx.fillStyle = '#ff6b5b';
        ctx.fillRect(bx2, by2, bw2 * clamp(z.hp / z.maxHp, 0, 1), 4);
      }
    }
  }

  function drawPeas() {
    for (const pe of G.peas) {
      const spr = pe.ice ? SPR.icepea : SPR.pea;
      const size = L.cell * (pe.ice ? 0.28 : 0.24);
      ctx.drawImage(spr, pe.x - size / 2, pe.y - size / 2, size, size);
    }
  }

  function drawSuns() {
    for (const s of G.suns) {
      const size = L.cell * 0.5;
      const pulse = 1 + Math.sin(s.anim * 6) * 0.07;
      const fade = s.life > s.maxLife - 2 ? 0.35 + 0.65 * Math.abs(Math.sin(s.life * 8)) : 1;
      ctx.globalAlpha = fade;
      ctx.drawImage(SPR.sun, s.x - size * pulse / 2, s.y - size * pulse / 2, size * pulse, size * pulse);
      ctx.globalAlpha = 1;
    }
  }

  function drawFx() {
    for (const f of G.fx) {
      const k = f.life / f.max;
      if (f.kind === 'p') {
        ctx.globalAlpha = k;
        ctx.fillStyle = f.color;
        ctx.fillRect(f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
      } else if (f.kind === 'text') {
        ctx.globalAlpha = clamp(k * 1.6, 0, 1);
        text(f.txt, f.x, f.y, L.cell * 0.3, f.color, 'center');
      } else if (f.kind === 'boom') {
        ctx.globalAlpha = k * 0.75;
        ctx.fillStyle = '#ffb03a';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (1 - k * 0.75), 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fff2c0';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (1 - k * 0.75) * 0.5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawHUD() {
    const h = L.hudH;
    ctx.fillStyle = C.panel;
    ctx.fillRect(0, 0, L.W, h);
    ctx.fillStyle = 'rgba(255,210,63,0.12)';
    ctx.fillRect(0, h - 2, L.W, 2);

    /* sun counter */
    const sunSize = h * 0.56;
    const pulse = 1 + Math.sin(G.t * 3) * 0.04;
    ctx.drawImage(SPR.sun, 10, h / 2 - sunSize * pulse / 2, sunSize * pulse, sunSize * pulse);
    text(String(G.sun), 10 + sunSize + 6, h / 2 + 1, Math.round(h * 0.46), '#ffd93d');

    /* wave info */
    const waveTxt = G.waveNo > 0 ? '第 ' + G.waveNo + ' / ' + G.totalWaves + ' 波' : '准备';
    text(waveTxt, L.W / 2, h * 0.36, Math.round(h * 0.26), C.uiText, 'center');
    const prog = clamp(G.elapsed / (LEVEL.waves[LEVEL.waves.length - 1].at + 30), 0, 1);
    const pbW = Math.min(L.W * 0.3, 150);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(L.W / 2 - pbW / 2, h * 0.62, pbW, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#8fd455';
    roundRect(L.W / 2 - pbW / 2, h * 0.62, pbW * prog, 5, 2.5);
    ctx.fill();

    /* pause */
    const bs = Math.min(h * 0.6, 40);
    const bxx = L.W - bs - 10;
    const byy = h / 2 - bs / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    roundRect(bxx, byy, bs, bs, 8);
    ctx.fill();
    ctx.fillStyle = C.uiText;
    const pw = bs * 0.14;
    ctx.fillRect(bxx + bs * 0.33 - pw / 2, byy + bs * 0.28, pw, bs * 0.44);
    ctx.fillRect(bxx + bs * 0.67 - pw / 2, byy + bs * 0.28, pw, bs * 0.44);
    buttons.push({ x: bxx, y: byy, w: bs, h: bs, act: () => pauseGame() });
  }

  function drawCards() {
    const total = CARD_ORDER.length + 1;
    const pad = 8;
    const slotW = Math.min(96, (L.W - pad * 2) / total);
    const barW = slotW * total;
    const sx = (L.W - barW) / 2;
    const top = L.H - L.cardH;
    const ch = L.cardH - 10;
    cardRects = [];

    ctx.fillStyle = C.panel;
    ctx.fillRect(0, top, L.W, L.cardH);

    for (let i = 0; i < CARD_ORDER.length; i++) {
      const key = CARD_ORDER[i];
      const def = PLANT_DEF[key];
      const x = sx + i * slotW + 3;
      const y = top + 5;
      const w = slotW - 6;
      const cx = x + w / 2;
      const cdLeft = G.cd[key];
      const affordable = G.sun >= def.cost;
      const ready = cdLeft <= 0 && affordable;
      const isSel = G.selected === key;

      ctx.fillStyle = isSel ? '#f2c14e' : 'rgba(255,255,255,0.07)';
      roundRect(x, y, w, ch, 8);
      ctx.fill();
      if (isSel) {
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 2;
        roundRect(x, y, w, ch, 8);
        ctx.stroke();
      }

      const spr = SPR[def.spr];
      const ss = Math.min(w * 0.72, ch * 0.55);
      ctx.globalAlpha = ready ? 1 : 0.45;
      ctx.drawImage(spr, cx - ss / 2, y + ch * 0.22 - ss * 0.35, ss, ss * (spr.height / spr.width));
      ctx.globalAlpha = 1;

      text(String(def.cost), cx, y + ch * 0.82, Math.round(ch * 0.2), affordable ? '#ffd93d' : '#ff7a6a', 'center');

      if (cdLeft > 0) {
        const ratio = cdLeft / def.cd;
        ctx.fillStyle = 'rgba(8,5,2,0.68)';
        ctx.save();
        roundRect(x, y, w, ch, 8);
        ctx.clip();
        ctx.fillRect(x, y, w, ch * ratio);
        ctx.restore();
        text(cdLeft.toFixed(1), cx, y + ch / 2, Math.round(ch * 0.24), '#ffffff', 'center');
      }

      cardRects.push({ x, y, w, h: ch, key });
    }

    /* shovel */
    const xi = sx + CARD_ORDER.length * slotW + 3;
    const yi = top + 5;
    const wi = slotW - 6;
    ctx.fillStyle = G.shovel ? '#f2c14e' : 'rgba(255,255,255,0.07)';
    roundRect(xi, yi, wi, ch, 8);
    ctx.fill();
    const ss2 = Math.min(wi * 0.62, ch * 0.5);
    ctx.drawImage(SPR.shovel, xi + wi / 2 - ss2 / 2, yi + ch * 0.2, ss2, ss2);
    text('铲子', xi + wi / 2, yi + ch * 0.82, Math.round(ch * 0.17), C.uiDim, 'center');
    cardRects.push({ x: xi, y: yi, w: wi, h: ch, key: 'shovel' });
  }

  function drawPreview() {
    if (!G.selected) return;
    const m = G.pointer;
    if (!m || m.x < L.bx || m.x > L.bx + L.bw || m.y < L.by || m.y > L.by + L.bh) return;
    const col = Math.floor((m.x - L.bx) / L.cell);
    const row = Math.floor((m.y - L.by) / L.cell);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;
    const ok = !G.grid[row][col];
    ctx.fillStyle = ok ? 'rgba(255,255,255,0.18)' : 'rgba(255,60,40,0.22)';
    ctx.fillRect(L.bx + col * L.cell, L.by + row * L.cell, L.cell, L.cell);
    const spr = SPR[PLANT_DEF[G.selected].spr];
    ctx.globalAlpha = 0.6;
    ctx.drawImage(spr, L.bx + col * L.cell + L.cell * 0.05, L.by + row * L.cell + L.cell * 0.05, L.cell * 0.9, L.cell * 0.9);
    ctx.globalAlpha = 1;
  }

  function drawShovelCursor() {
    if (!G.shovel) return;
    const m = G.pointer;
    if (!m) return;
    const s = L.cell * 0.5;
    ctx.globalAlpha = 0.8;
    ctx.drawImage(SPR.shovel, m.x - s / 2, m.y - s / 2, s, s);
    ctx.globalAlpha = 1;
  }

  function drawBanner() {
    if (!G.banner) return;
    const b = G.banner;
    const k = b.t > b.max - 0.25 ? (b.max - b.t) / 0.25 : Math.min(1, b.t / 0.4);
    ctx.globalAlpha = clamp(k, 0, 1);
    const y = L.by + L.bh * 0.42;
    const size = Math.round(Math.min(L.W * 0.085, 40));
    text(b.txt, L.W / 2, y, size, '#ffd93d', 'center', '900');
    ctx.globalAlpha = 1;
  }

  /* ---------------- screens ---------------- */
  function drawMenu() {
    drawBackground();
    const cx = L.W / 2;

    /* 草坪舞台 */
    const bandTop = Math.round(L.H * 0.42);
    const bandBot = Math.round(L.H * 0.60);
    let band = 0;
    for (let y = bandTop; y < bandBot; y += 22, band++) {
      ctx.fillStyle = band % 2 ? C.grass1 : C.grass2;
      ctx.fillRect(0, y, L.W, 22);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, bandTop, L.W, 3);
    ctx.fillRect(0, bandBot - 3, L.W, 3);
    const gg = ctx.createLinearGradient(0, bandTop, 0, bandBot);
    gg.addColorStop(0, 'rgba(0,0,0,0.4)');
    gg.addColorStop(0.35, 'rgba(0,0,0,0)');
    gg.addColorStop(0.85, 'rgba(0,0,0,0.08)');
    gg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = gg;
    ctx.fillRect(0, bandTop, L.W, bandBot - bandTop);

    /* 标题 */
    const tsize = clamp(L.W * 0.115, 26, 56);
    text('像素花园', cx, L.H * 0.14, tsize, '#ffd93d', 'center', '900');
    text('保卫战', cx, L.H * 0.14 + tsize * 1.0, tsize, '#8fd455', 'center', '900');
    text('PIXEL GARDEN DEFENSE', cx, L.H * 0.14 + tsize * 1.85, Math.max(9, tsize * 0.21), '#9c8b6e', 'center', '600');

    /* 角色列队 */
    const cs = clamp(L.W * 0.185, 42, 82);
    const feet = bandBot - 10;
    const items = [
      { spr: SPR.sunflower, w: cs, h: cs },
      { spr: SPR.peashooter, w: cs, h: cs * 1.12 },
      { spr: SPR.zombie.normal[1], w: cs * 0.9, h: cs * 1.24 },
      { spr: SPR.zombie.cone[0], w: cs * 0.9, h: cs * 1.24 },
    ];
    const gap = cs * 0.14;
    const totalW = items.reduce((a, it) => a + it.w + gap, -gap);
    let px = cx - totalW / 2;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const bob = Math.sin(G.t * 2 + i * 1.3) * 2;
      ctx.drawImage(it.spr, px, feet - it.h + bob, it.w, it.h);
      px += it.w + gap;
    }

    /* 开始按钮 */
    const bw = clamp(L.W * 0.56, 190, 300);
    const bh = clamp(L.H * 0.072, 48, 62);
    const bx = cx - bw / 2;
    const by = bandBot + Math.round(L.H * 0.055);
    const pulse = 1 + Math.sin(G.t * 3) * 0.015;
    ctx.save();
    ctx.translate(cx, by + bh / 2);
    ctx.scale(pulse, pulse);
    ctx.translate(-cx, -(by + bh / 2));
    ctx.fillStyle = '#2f6b16';
    roundRect(bx, by + 5, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#7cc94a';
    roundRect(bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(bx + 4, by + 3, bw - 8, bh * 0.34, bh / 2);
    ctx.fill();
    text('开始游戏', cx, by + bh / 2 + 1, Math.round(bh * 0.42), '#16240c', 'center', '900');
    ctx.restore();
    buttons.push({ x: bx, y: by, w: bw, h: bh, act: () => { Sfx.init(); startGame(); } });

    /* 操作提示 */
    const fs = clamp(L.W * 0.036, 11, 15);
    const tips = ['点卡片选植物 · 点草坪种下去', '点阳光收取 · 撑过三波僵尸'];
    let ty = by + bh + 26;
    for (let i = 0; i < tips.length; i++) {
      text(tips[i], cx, ty, fs, '#8fa97a', 'center', '500');
      ty += fs * 1.75;
    }

    if (G.best > 0) {
      text('最佳 ' + G.best + ' 秒', cx, L.H - 26, fs, '#6f8f54', 'center', '600');
    }
  }

  function drawPauseOverlay() {
    ctx.fillStyle = 'rgba(6,4,2,0.72)';
    ctx.fillRect(0, 0, L.W, L.H);
    const cx = L.W / 2;
    const pw = Math.min(L.W * 0.82, 340);
    const ph = Math.min(L.H * 0.42, 340);
    const px = (L.W - pw) / 2;
    const py = (L.H - ph) / 2;
    ctx.fillStyle = 'rgba(14,10,5,0.95)';
    roundRect(px, py, pw, ph, 20);
    ctx.fill();

    text('暂停', cx, py + ph * 0.15, clamp(L.W * 0.095, 24, 42), '#ffd93d', 'center', '900');

    const bw = pw * 0.74;
    const bh = clamp(L.H * 0.062, 42, 54);
    const bx = cx - bw / 2;
    let by = py + ph * 0.31;
    const gap = bh * 0.34;
    const fsBtn = Math.round(bh * 0.38);

    ctx.fillStyle = '#4f9a2a';
    roundRect(bx, by, bw, bh, bh / 2);
    ctx.fill();
    text('继续', cx, by + bh / 2 + 1, fsBtn, '#12200a', 'center', '900');
    buttons.push({ x: bx, y: by, w: bw, h: bh, act: () => { G.state = 'play'; } });

    by += bh + gap;
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    roundRect(bx, by, bw, bh, bh / 2);
    ctx.fill();
    text('重新开始', cx, by + bh / 2 + 1, fsBtn, C.uiText, 'center', '700');
    buttons.push({ x: bx, y: by, w: bw, h: bh, act: () => startGame() });

    by += bh + gap;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    roundRect(bx, by, bw, bh, bh / 2);
    ctx.fill();
    text('返回主菜单', cx, by + bh / 2 + 1, fsBtn, C.uiDim, 'center', '700');
    buttons.push({ x: bx, y: by, w: bw, h: bh, act: () => { G.state = 'menu'; } });
  }

  function drawEndOverlay(winFlag) {
    ctx.fillStyle = winFlag ? 'rgba(4,12,4,0.8)' : 'rgba(16,2,2,0.82)';
    ctx.fillRect(0, 0, L.W, L.H);
    const cx = L.W / 2;
    const pw = Math.min(L.W * 0.86, 380);
    const ph = Math.min(L.H * 0.46, 390);
    const px = (L.W - pw) / 2;
    const py = (L.H - ph) / 2 - L.H * 0.03;

    ctx.fillStyle = 'rgba(14,10,5,0.95)';
    roundRect(px, py, pw, ph, 22);
    ctx.fill();

    const title = winFlag ? '守住了！' : '僵尸进家了';
    text(title, cx, py + ph * 0.15, clamp(L.W * 0.085, 22, 40), winFlag ? '#8fd455' : '#ff6b5b', 'center', '900');

    const fs = clamp(L.W * 0.04, 12, 17);
    let ly = py + ph * 0.31;
    if (winFlag) {
      text('用时 ' + Math.floor(G.elapsed) + ' 秒', cx, ly, fs, C.uiText, 'center', '600');
      ly += fs * 1.85;
      text('击杀 ' + G.kills + ' 只僵尸', cx, ly, fs, C.uiText, 'center', '600');
      ly += fs * 1.85;
      text('剩余阳光 ' + G.sun, cx, ly, fs, '#ffd93d', 'center', '600');
    } else {
      text('坚持了 ' + Math.floor(G.elapsed) + ' 秒', cx, ly, fs, C.uiText, 'center', '600');
      ly += fs * 1.85;
      text('击杀 ' + G.kills + ' 只僵尸', cx, ly, fs, C.uiText, 'center', '600');
      ly += fs * 1.85;
      text('别让僵尸走完整条草坪', cx, ly, fs, C.uiDim, 'center', '500');
    }

    const bw = pw * 0.74;
    const bh = clamp(L.H * 0.062, 42, 54);
    const bx = cx - bw / 2;
    let by = py + ph * 0.68;
    const gap = bh * 0.34;
    const fsBtn = Math.round(bh * 0.38);

    ctx.fillStyle = '#4f9a2a';
    roundRect(bx, by, bw, bh, bh / 2);
    ctx.fill();
    text('再来一局', cx, by + bh / 2 + 1, fsBtn, '#12200a', 'center', '900');
    buttons.push({ x: bx, y: by, w: bw, h: bh, act: () => startGame() });

    by += bh + gap;
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    roundRect(bx, by, bw, bh, bh / 2);
    ctx.fill();
    text('返回主菜单', cx, by + bh / 2 + 1, fsBtn, C.uiText, 'center', '700');
    buttons.push({ x: bx, y: by, w: bw, h: bh, act: () => { G.state = 'menu'; } });
  }

  /* ---------------- main draw ---------------- */
  function draw() {
    ctx.save();
    buttons = [];
    ctx.imageSmoothingEnabled = false;

    if (G.state === 'menu') {
      drawMenu();
      ctx.restore();
      return;
    }

    drawBackground();
    drawScene();

    if (G.shake > 0) {
      ctx.translate(rnd(-G.shake, G.shake) * 0.5, rnd(-G.shake, G.shake) * 0.5);
    }

    drawBoard();
    drawMowers();
    drawPlants();
    drawZombies();
    drawPeas();
    drawSuns();
    drawPreview();
    drawFx();
    ctx.restore();

    ctx.save();
    drawHUD();
    drawCards();
    drawShovelCursor();
    drawBanner();

    if (G.state === 'pause') drawPauseOverlay();
    if (G.state === 'win') drawEndOverlay(true);
    if (G.state === 'lose') drawEndOverlay(false);
    ctx.restore();
  }

  /* ---------------- input ---------------- */
  G.pointer = null;

  function hitButton(x, y) {
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  }

  function onPointer(x, y) {
    G.pointer = { x, y };
    const btn = hitButton(x, y);
    if (btn) { btn.act(); return; }

    if (G.state !== 'play') return;

    /* suns first (they float above the board) */
    for (let i = G.suns.length - 1; i >= 0; i--) {
      const s = G.suns[i];
      const d = Math.hypot(x - s.x, y - s.y);
      if (d < L.cell * 0.55) {
        G.sun += s.value;
        s.collected = true;
        floatText(s.x, s.y - 8, '+' + s.value, '#ffe680');
        burst(s.x, s.y, 6, '#ffe680', 90);
        Sfx.sun();
        return;
      }
    }

    /* cards */
    for (const r of cardRects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        if (r.key === 'shovel') {
          G.shovel = !G.shovel;
          G.selected = null;
        } else {
          if (G.selected === r.key) { G.selected = null; }
          else {
            G.selected = r.key;
            G.shovel = false;
          }
          Sfx.tone(600, 0.05, 'triangle', 0.03);
        }
        return;
      }
    }

    /* board */
    if (x >= L.bx && x <= L.bx + L.bw && y >= L.by && y <= L.by + L.bh) {
      const col = Math.floor((x - L.bx) / L.cell);
      const row = Math.floor((y - L.by) / L.cell);
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;
      if (G.shovel) { shovelAt(row, col); return; }
      if (G.selected) { tryPlant(row, col); return; }
      /* tap a plant with nothing selected: small feedback */
      if (G.grid[row][col]) Sfx.tone(420, 0.05, 'sine', 0.03);
      return;
    }

    /* tap empty area -> deselect */
    G.selected = null;
    G.shovel = false;
  }

  function pauseGame() {
    if (G.state === 'play') G.state = 'pause';
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    Sfx.init();
    const r = canvas.getBoundingClientRect();
    onPointer(e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    G.pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === ' ') {
      if (G.state === 'play') pauseGame();
      else if (G.state === 'pause') G.state = 'play';
    }
    if (G.state === 'play') {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= CARD_ORDER.length) {
        G.selected = CARD_ORDER[n - 1];
        G.shovel = false;
      }
    }
  });

  window.addEventListener('resize', () => {
    layout();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.state === 'play') pauseGame();
  });

  /* ---------------- loop ---------------- */
  let last = 0;
  function frame(ts) {
    const t = ts / 1000;
    let dt = last ? t - last : 0;
    last = t;
    if (dt > 0.06) dt = 0.06;
    if (dt < 0) dt = 0;

    if (G.state === 'play') update(dt);
    else G.t += dt;

    draw();
    requestAnimationFrame(frame);
  }

  /* ---------------- boot ---------------- */
  buildSprites();
  layout();
  resetGame();
  try {
    const b = parseInt(localStorage.getItem('pgd_best') || '0', 10);
    if (b > 0) G.best = b;
  } catch (e) { /* ignore */ }

  /* 调试/自动化用 */
  window.GameState = G;
  window.GameAPI = { start: startGame, layout, SPR, L, COLS, ROWS };

  /* dev preview: ?demo=1 */
  if (new URLSearchParams(location.search).has('demo')) {
    G.state = 'play';
    G.elapsed = 30;
    G.waveNo = 2;
    G.sun = 325;
    G.sunTimer = 999;
    const deck = [
      [0, 'sunflower'], [0, 'peashooter'], [1, 'sunflower'], [1, 'peashooter'],
      [2, 'wallnut'], [2, 'peashooter'], [3, 'sunflower'], [3, 'snowpea'],
      [4, 'peashooter'], [1, 'wallnut'], [4, 'sunflower'],
    ];
    deck.forEach(([r, t], i) => {
      const c = i % 5;
      const p = {
        type: t, row: r, col: c,
        hp: PLANT_DEF[t].hp, maxHp: PLANT_DEF[t].hp,
        t: Math.random() * 5, pop: 0, produce: 5.5, fire: 0.2, fuse: 0,
      };
      if (!G.grid[r][c]) { G.grid[r][c] = p; G.plants.push(p); }
    });
    [[0, 8.2, 'normal'], [2, 7.4, 'cone'], [4, 8.8, 'bucket'], [1, 6.2, 'normal'], [3, 5.4, 'cone']]
      .forEach(([r, x, ty]) => {
        G.zombies.push({
          type: ty, row: r, x,
          hp: ZOMBIE_DEF[ty].hp, maxHp: ZOMBIE_DEF[ty].hp,
          t: 0, anim: Math.random() * 2, slow: 0, eating: false, flash: 0,
        });
      });
    G.suns.push({ x: L.bx + L.cell * 2.5, y: L.by + L.cell * 1.5, vy: 0, targetY: L.by + L.cell * 1.5, value: 25, life: 0, maxLife: 9, collected: false, anim: 0 });
    G.suns.push({ x: L.bx + L.cell * 6.5, y: L.by + L.cell * 3.2, vy: 0, targetY: L.by + L.cell * 3.2, value: 25, life: 0, maxLife: 9, collected: false, anim: 0 });
  }

  requestAnimationFrame(frame);
})();
