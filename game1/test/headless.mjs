// 冒烟测试：菜单 → 开局 → 种植 → 收阳光 → 跑完整局，检查不崩且能正常结束
import { createGameEnv, layoutOf } from './harness.mjs';

const env = createGameEnv();
const { W, H } = env;
const L = layoutOf(W, H);

const slotW = Math.min(96, (W - 16) / 6);
const cardSx = (W - slotW * 6) / 2;
const cardY = H - L.cardH + 5 + (L.cardH - 10) / 2;
const cardCenter = (i) => ({ x: cardSx + i * slotW + slotW / 2, y: cardY });
const cellCenter = (r, c) => ({ x: L.bx + (c + 0.5) * L.cell, y: L.by + (r + 0.5) * L.cell });

let fails = 0;
const check = (name, ok, extra) => {
  console.log((ok ? '✅' : '❌') + ' ' + name + (extra !== undefined ? '  → ' + extra : ''));
  if (!ok) fails++;
};

/* 1) 菜单 */
env.framesFor(1);
check('菜单渲染出「开始游戏」', env.texts().includes('开始游戏'));

/* 2) 点开始按钮 */
const bw = Math.min(Math.max(W * 0.56, 190), 300);
const bh = Math.min(Math.max(H * 0.072, 48), 62);
const by = Math.round(H * 0.60) + Math.round(H * 0.055);
env.tap(W / 2, by + bh / 2);
env.framesFor(0.2);
check('点击按钮进入游戏', env.G.state === 'play', env.G.state);

/* 3) 选卡 → 种植 */
env.tap(cardCenter(1).x, cardCenter(1).y);
env.framesFor(0.1);
check('选中豌豆射手', env.G.selected === 'peashooter', env.G.selected);
const c = cellCenter(2, 1);
env.tap(c.x, c.y);
env.framesFor(0.1);
check('种下植物', env.G.grid[2][1] !== null && env.G.grid[2][1].type === 'peashooter');
check('扣除阳光', env.G.sun === 125 - 100, env.G.sun);

/* 4) 冷却生效 */
env.tap(cardCenter(1).x, cardCenter(1).y);
env.framesFor(0.1);
const c2 = cellCenter(2, 2);
const before = env.G.plants.length;
env.tap(c2.x, c2.y);
env.framesFor(0.1);
check('冷却中无法再种', env.G.plants.length === before, env.G.plants.length);

/* 5) 铲子 */
env.tap(cardCenter(5).x, cardCenter(5).y);
env.framesFor(0.05);
check('切到铲子模式', env.G.shovel === true);
env.tap(cellCenter(2, 1).x, cellCenter(2, 1).y);
env.framesFor(0.05);
check('铲除植物', env.G.grid[2][1] === null);

/* 6) 跑完整局 */
env.framesFor(240, (i) => {
  if (i % 30 === 0 && env.G.state === 'play') {
    for (const s of env.G.suns) env.tap(s.x, s.y);
  }
});
const st = env.G.state;
check('一局能正常结束', st === 'win' || st === 'lose', st);
check('结束时渲染出结算面板', env.texts().some((t) => /再来一局/.test(t)));

console.log('---');
console.log('错误数:', env.errors.length);
for (const e of env.errors.slice(0, 3)) console.log(e);
process.exit(fails || env.errors.length ? 1 : 0);
