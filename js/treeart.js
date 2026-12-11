// Большая новогодняя ёлка: используется во вступлении, на карте и в финале.
import { PAL, LIGHTS, glow, circle, drawStar, drawOrnament, hexA } from './art.js';

const TIERS = 5;
// Полуширина ёлки на высоте u (0 — низ, 1 — макушка), в долях высоты
const halfW = (u) => 0.4 * (1 - u) + 0.015;

// Лампочки гирлянды: 4 нити, [x, u] в долях высоты (x от оси ёлки)
export const BULBS = (() => {
  const out = [];
  const rows = [[0.17, 5], [0.34, 4], [0.51, 4], [0.68, 3]];
  rows.forEach(([u, n], r) => {
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n * 2 - 1;                 // -1..1 вдоль нити
      const dir = r % 2 ? -1 : 1;
      const uu = u + dir * s * 0.045 - (1 - s * s) * 0.03;
      out.push([s * halfW(uu) * 0.82, uu, r]);
    }
  });
  return out;
})();

// Места для четырёх шаров-воспоминаний
export const ORNAMENT_SPOTS = [[-0.17, 0.2], [0.13, 0.36], [-0.09, 0.53], [0.06, 0.7]];
export const ORNAMENT_COLORS = ['#ff7b7b', '#7bd5ff', '#8cf0b0', '#c7a6ff'];

export const treePoint = (x, y, H, nx, u) => [x + nx * H, y - u * H];

// x, y — основание ствола, H — высота.
// o: { t, lit: сколько лампочек горит (0..16, можно дробно), star: 0..1 яркость верхней звезды,
//      ornaments: [0..1 x4] — насколько «проявлен» каждый шар, aura: 0..1 общее сияние }
export function drawBigTree(ctx, x, y, H, o = {}) {
  const { t = 0, lit = 0, star = 0, ornaments = null, aura = 0, snow = true } = o;

  if (aura > 0) {
    glow(ctx, x, y - H * 0.5, H * 0.95, PAL.gold, 0.22 * aura);
    glow(ctx, x, y - H * 0.55, H * 0.6, '#fff3c4', 0.16 * aura);
  }
  // тень и ствол
  ctx.fillStyle = 'rgba(10,20,55,.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + H * 0.005, H * 0.3, H * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a26';
  ctx.fillRect(x - H * 0.035, y - H * 0.1, H * 0.07, H * 0.1);

  // ярусы снизу вверх
  for (let i = 0; i < TIERS; i++) {
    const u0 = 0.07 + i * 0.16;
    const by = y - u0 * H;
    const hw = (0.385 - i * 0.065) * H;
    const th = 0.29 * H;
    const g = ctx.createLinearGradient(0, by - th, 0, by);
    const k = 0.25 + 0.75 * Math.min(1, lit / 16 + aura * 0.4);
    g.addColorStop(0, i % 2 ? '#2b8f6a' : '#237a5b');
    g.addColorStop(1, k > 0.6 ? '#135a45' : '#0d3f33');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, by - th);
    ctx.quadraticCurveTo(x + hw * 0.45, by - th * 0.35, x + hw, by);
    // зубчатый низ яруса
    const teeth = 5;
    for (let j = 0; j < teeth; j++) {
      const x1 = x + hw - (2 * hw * (j + 1)) / teeth;
      const xm = x + hw - (2 * hw * (j + 0.5)) / teeth;
      ctx.quadraticCurveTo(xm, by + th * 0.12, x1, by - th * 0.02);
    }
    ctx.quadraticCurveTo(x - hw * 0.45, by - th * 0.35, x, by - th);
    ctx.fill();
    if (snow) {
      ctx.fillStyle = 'rgba(238,244,255,.9)';
      ctx.beginPath();
      ctx.moveTo(x, by - th);
      ctx.quadraticCurveTo(x + hw * 0.26, by - th * 0.62, x + hw * 0.44, by - th * 0.42);
      ctx.quadraticCurveTo(x + hw * 0.24, by - th * 0.5, x + hw * 0.1, by - th * 0.4);
      ctx.quadraticCurveTo(x - hw * 0.08, by - th * 0.56, x - hw * 0.3, by - th * 0.42);
      ctx.quadraticCurveTo(x - hw * 0.24, by - th * 0.66, x, by - th);
      ctx.fill();
    }
  }

  // нити гирлянды
  ctx.strokeStyle = 'rgba(8,30,26,.55)';
  ctx.lineWidth = Math.max(1, H * 0.006);
  for (let r = 0; r < 4; r++) {
    const pts = BULBS.filter((b) => b[2] === r);
    ctx.beginPath();
    pts.forEach((b, i) => {
      const [px, py] = treePoint(x, y, H, b[0], b[1]);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke();
  }
  // лампочки
  const br = Math.max(1.6, H * 0.014);
  BULBS.forEach((b, i) => {
    const [px, py] = treePoint(x, y, H, b[0], b[1]);
    const on = Math.max(0, Math.min(1, lit - i));
    const col = LIGHTS[i % LIGHTS.length];
    if (on > 0) {
      const tw = 0.7 + 0.3 * Math.sin(t * 3 + i * 1.7);
      glow(ctx, px, py, br * 5.5, col, 0.55 * on * tw);
      ctx.fillStyle = col;
      circle(ctx, px, py, br * (0.9 + 0.2 * on));
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      circle(ctx, px - br * 0.25, py - br * 0.25, br * 0.35);
    } else {
      ctx.fillStyle = 'rgba(120,140,170,.55)';
      circle(ctx, px, py, br * 0.8);
    }
  });

  // шары-воспоминания
  if (ornaments) {
    ORNAMENT_SPOTS.forEach((s, i) => {
      const a = ornaments[i] || 0;
      if (a <= 0) return;
      const [px, py] = treePoint(x, y, H, s[0], s[1]);
      ctx.save();
      ctx.globalAlpha *= Math.min(1, a);
      drawOrnament(ctx, px, py + Math.sin(t * 1.6 + i) * H * 0.004, H * 0.042, ORNAMENT_COLORS[i], { glowA: 0.4 });
      ctx.restore();
    });
  }

  // звезда на макушке
  const sx = x, sy = y - H * 1.035;
  if (star > 0) {
    glow(ctx, sx, sy, H * 0.42 * star, '#fff3c4', 0.35 * star);
    // лучи
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t * 0.25);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      const len = H * (0.2 + 0.05 * Math.sin(t * 2 + i)) * star;
      const g = ctx.createLinearGradient(0, 0, 0, -len);
      g.addColorStop(0, hexA(PAL.gold, 0.5 * star));
      g.addColorStop(1, hexA(PAL.gold, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-H * 0.012, 0);
      ctx.lineTo(0, -len);
      ctx.lineTo(H * 0.012, 0);
      ctx.fill();
    }
    ctx.restore();
    drawStar(ctx, sx, sy, H * 0.07 * (0.85 + 0.15 * star), { glowA: 0.7 * star, rot: Math.sin(t * 1.2) * 0.08 });
  } else {
    ctx.save();
    ctx.globalAlpha *= 0.5;
    drawStar(ctx, sx, sy, H * 0.055, { color: '#6c7aa8', glowA: 0 });
    ctx.restore();
  }
}
