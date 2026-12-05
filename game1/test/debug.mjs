import { createGameEnv, layoutOf } from './harness.mjs';

const env = createGameEnv();
const { W, H } = env;
const L = layoutOf(W, H);
const CARD_INDEX = { sunflower: 0, peashooter: 1, wallnut: 2, snowpea: 3, cherry: 4 };
const slotW = Math.min(96, (W - 16) / 6);
const cardSx = (W - slotW * 6) / 2;
const cardY = H - L.cardH + 5 + (L.cardH - 10) / 2;
const cardCenter = (i) => ({ x: cardSx + i * slotW + slotW / 2, y: cardY });
const cellCenter = (r, c) => ({ x: L.bx + (c + 0.5) * L.cell, y: L.by + (r + 0.5) * L.cell });

const BUILD = [
  [2, 'sunflower', 0], [1, 'sunflower', 0], [3, 'sunflower', 0],
  [0, 'peashooter', 1], [1, 'peashooter', 1], [2, 'peashooter', 1],
  [3, 'peashooter', 1], [4, 'peashooter', 1],
];
const COST = { sunflower: 50, peashooter: 100, wallnut: 50, snowpea: 175, cherry: 150 };

env.framesFor(0.5);
env.sandbox.window.GameAPI.start();

let tick = 0;
env.framesFor(70, (i) => {
  const G = env.G;
  if (i % 12 === 0 && G.state === 'play') {
    for (const s of G.suns) env.tap(s.x, s.y);
    for (const [row, type, col] of BUILD) {
      if (G.grid[row][col]) continue;
      if (G.sun < COST[type] || G.cd[type] > 0) break;
      const c = cardCenter(CARD_INDEX[type]);
      env.tap(c.x, c.y);
      const p = cellCenter(row, col);
      env.tap(p.x, p.y);
      break;
    }
  }
  if (i % 360 === 0) {
    const G2 = env.G;
    console.log(
      `t=${Math.floor(G2.elapsed)}s sun=${G2.sun} 植物=${G2.plants.map((p) => p.type[0] + p.row + ',' + p.col).join('|')}`,
      `僵尸=${G2.zombies.map((z) => z.row + ':' + Math.round(z.x * 10) / 10 + ':' + Math.round(z.hp)).join('|')}`,
      `豌豆=${G2.peas.length} 击杀=${G2.kills} state=${G2.state}`
    );
  }
});
