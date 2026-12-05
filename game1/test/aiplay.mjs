// AI 试玩：验证关卡可通关、胜负条件与 UI 结算正常
import { createGameEnv, layoutOf } from './harness.mjs';

const env = createGameEnv();
const { W, H } = env;
const L = layoutOf(W, H);

const CARD_INDEX = { sunflower: 0, peashooter: 1, wallnut: 2, snowpea: 3, cherry: 4 };
const COST = { sunflower: 50, peashooter: 100, wallnut: 50, snowpea: 175, cherry: 150 };
const slotW = Math.min(96, (W - 16) / 6);
const cardSx = (W - slotW * 6) / 2;
const cardY = H - L.cardH + 5 + (L.cardH - 10) / 2;
const cardCenter = (i) => ({ x: cardSx + i * slotW + slotW / 2, y: cardY });
const cellCenter = (r, c) => ({ x: L.bx + (c + 0.5) * L.cell, y: L.by + (r + 0.5) * L.cell });

function plant(type, row, col) {
  const G = env.G;
  if (row < 0 || row > 4 || col < 0 || col > 8) return false;
  if (G.grid[row][col]) return false;
  if (G.sun < COST[type] || G.cd[type] > 0) return false;
  const c = cardCenter(CARD_INDEX[type]);
  env.tap(c.x, c.y);
  const p = cellCenter(row, col);
  env.tap(p.x, p.y);
  return true;
}

function aiTick() {
  const G = env.G;
  if (!G || G.state !== 'play') return;

  for (const s of G.suns) env.tap(s.x, s.y);

  const hasShooter = (row) => G.plants.some((p) => p.row === row && (p.type === 'peashooter' || p.type === 'snowpea'));
  const nearest = (row) => {
    let best = null;
    for (const z of G.zombies) if (z.row === row && (!best || z.x < best.x)) best = z;
    return best;
  };

  // 1) 救火：哪行来了僵尸而没火力，先补一个射手
  for (let r = 0; r < 5; r++) {
    const z = nearest(r);
    if (!z) continue;
    if (!hasShooter(r) && z.x < 8.5) {
      const start = Math.max(0, Math.min(4, Math.floor(z.x) - 1));
      for (let c = start; c >= 0; c--) if (plant('peashooter', r, c)) return;
    }
    if (hasShooter(r) && z.x < 3.2) {
      for (let c = 7; c >= 5; c--) if (plant('wallnut', r, c)) return;
    }
  }

  // 2) 经济：先铺向日葵
  const sunflowers = G.plants.filter((p) => p.type === 'sunflower').length;
  if (sunflowers < 5 && G.sun >= 50) {
    for (let r = 0; r < 5; r++) if (plant('sunflower', r, 0)) return;
  }

  // 3) 加火力
  if (G.sun >= 100) {
    for (let r = 0; r < 5; r++) for (let c = 1; c <= 3; c++) if (plant('peashooter', r, c)) return;
  }

  // 4) 富余时补坚果
  if (G.sun >= 250) {
    for (let r = 0; r < 5; r++) for (let c = 7; c >= 6; c--) if (plant('wallnut', r, c)) return;
  }
}

env.framesFor(0.5);
env.sandbox.window.GameAPI.start();

let outcome = 'running';
let firstWin = 0;
try {
  env.framesFor(240, (i) => {
    if (i % 12 === 0) aiTick();
    if (env.G.state === 'win' && !firstWin) { firstWin = env.G.elapsed; outcome = 'win'; }
    if (env.G.state === 'lose') outcome = 'lose';
  });
} catch (e) {
  outcome = 'crash';
  console.log(e.message);
}

const t = env.texts();
console.log('结局:', outcome, '  用时:', Math.floor(firstWin || env.G.elapsed), '秒');
console.log('击杀:', env.G.kills, ' 剩余阳光:', env.G.sun, ' 植物:', env.G.plants.length, ' 僵尸:', env.G.zombies.length);
console.log('最佳记录(localStorage):', env.G.best);
console.log('结算文案:', t.filter((x) => /守住了|脑子|再来一局/.test(x)).slice(0, 4));
console.log('错误数:', env.errors.length);
for (const e of env.errors.slice(0, 3)) console.log(e);
process.exit(env.errors.length || outcome === 'crash' ? 1 : 0);
