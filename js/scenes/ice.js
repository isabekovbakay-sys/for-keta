// Этап 3 «Ледяное озеро»: Мишка скользит по льду, пока во что-нибудь не упрётся.
// Три маленьких озера подряд; огонёк берётся, даже если просто проехать по нему.
import { W, clamp, lerp, rand, seeded } from '../core.js';
import * as art from '../art.js';
import { drawSnowman as drawSnowmanFriend } from '../chars.js';
import { fmt } from '../strings.js';

const COLS = 6, ROWS = 7;

// B — Мишка, * — огонёк, R — камень, M — снеговик, P — ёлочка, L — бревно, . — лёд.
// par — кратчайшее решение в ходах (проверено перебором, тупиков нет ни из одной клетки).
const LEVELS = [
  { par: 2, map: [
    '......',
    '.P...M',
    '....*.',
    'R.....',
    '......',
    '......',
    '.B....',
  ] },
  { par: 3, map: [
    'P....P',
    '....*.',
    '...R..',
    '.....M',
    '......',
    '......',
    '.B..L.',
  ] },
  { par: 4, map: [
    '.P....',
    '..R...',
    'ML....',
    '......',
    '.*...R',
    'P.....',
    '..MB..',
  ] },
];

const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const DIR_KEYS = ['up', 'right', 'down', 'left'];
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const P = art.PAL;
const M = 20; // запас фона по краям (для тряски экрана)

function parse(level) {
  const grid = [];
  let start = null, star = null;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = level.map[y][x];
      grid.push('RMPL'.includes(ch) ? ch : '');
      if (ch === 'B') start = { x, y };
      if (ch === '*') star = { x, y };
    }
  }
  return { grid, start, star, par: level.par };
}

// Поле: по центру между y = 70 и h - 80, клетки чуть меньше на низких экранах
function layout(h) {
  const top = 70, bottom = h - 80;
  const cell = clamp(Math.floor((bottom - top - 10) / ROWS), 52, 58);
  const bw = cell * COLS, bh = cell * ROWS;
  return { cell, bw, bh, bx: (W - bw) / 2, by: Math.round(top + (bottom - top - bh) / 2) };
}

// Большой Снеговик-герой стоит на берегу под озером справа (не на льду): основание и масштаб
function snowmanSpot(h, L) {
  const top = L.by + L.bh + 24; // ниже снежного вала
  const s = clamp((h - top - 8) / 64, 0.8, 1.15);
  return { x: W - 50, y: Math.min(h - 6, top + 64 * s + 2), s };
}

// ---------- препятствия (x, y — центр клетки, c — размер клетки) ----------
function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(30,70,140,.24)';
  art.ellipse(ctx, x, y, rx, ry);
}

function drawRock(ctx, x, y, c) {
  shadow(ctx, x, y + c * 0.31, c * 0.43, c * 0.1);
  ctx.fillStyle = '#5c6996';
  ctx.beginPath();
  ctx.moveTo(x - c * 0.39, y + c * 0.31);
  ctx.quadraticCurveTo(x - c * 0.46, y - c * 0.04, x - c * 0.21, y - c * 0.24);
  ctx.quadraticCurveTo(x + c * 0.02, y - c * 0.42, x + c * 0.25, y - c * 0.2);
  ctx.quadraticCurveTo(x + c * 0.47, y + c * 0.02, x + c * 0.39, y + c * 0.31);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8391bd';
  ctx.beginPath();
  ctx.moveTo(x - c * 0.31, y + c * 0.24);
  ctx.quadraticCurveTo(x - c * 0.36, y - c * 0.02, x - c * 0.17, y - c * 0.19);
  ctx.quadraticCurveTo(x - c * 0.01, y - c * 0.04, x - c * 0.06, y + c * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4b5782';
  ctx.beginPath();
  ctx.moveTo(x + c * 0.1, y + c * 0.31);
  ctx.quadraticCurveTo(x + c * 0.12, y + c * 0.08, x + c * 0.3, y + c * 0.04);
  ctx.quadraticCurveTo(x + c * 0.42, y + c * 0.14, x + c * 0.39, y + c * 0.31);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = P.snow;
  ctx.beginPath();
  ctx.moveTo(x - c * 0.28, y - c * 0.15);
  ctx.quadraticCurveTo(x, y - c * 0.5, x + c * 0.3, y - c * 0.13);
  ctx.quadraticCurveTo(x + c * 0.18, y - c * 0.05, x + c * 0.07, y - c * 0.13);
  ctx.quadraticCurveTo(x - c * 0.05, y - c * 0.01, x - c * 0.14, y - c * 0.12);
  ctx.quadraticCurveTo(x - c * 0.2, y - c * 0.07, x - c * 0.28, y - c * 0.15);
  ctx.fill();
}

function drawSnowman(ctx, x, y, c) {
  shadow(ctx, x, y + c * 0.33, c * 0.34, c * 0.09);
  ctx.strokeStyle = '#6b4634';
  ctx.lineWidth = Math.max(1.4, c * 0.03);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - c * 0.2, y + c * 0.04); ctx.lineTo(x - c * 0.37, y - c * 0.1);
  ctx.moveTo(x - c * 0.31, y - c * 0.05); ctx.lineTo(x - c * 0.36, y + c * 0.0);
  ctx.moveTo(x + c * 0.2, y + c * 0.04); ctx.lineTo(x + c * 0.37, y - c * 0.12);
  ctx.moveTo(x + c * 0.31, y - c * 0.07); ctx.lineTo(x + c * 0.38, y - c * 0.04);
  ctx.stroke();
  ctx.fillStyle = P.snowShade;
  art.circle(ctx, x, y + c * 0.12, c * 0.25);
  ctx.fillStyle = '#fff';
  art.circle(ctx, x - c * 0.025, y + c * 0.1, c * 0.22);
  ctx.fillStyle = P.snowShade;
  art.circle(ctx, x, y - c * 0.2, c * 0.175);
  ctx.fillStyle = '#fff';
  art.circle(ctx, x - c * 0.02, y - c * 0.215, c * 0.155);
  // шарфик
  ctx.fillStyle = P.teal;
  art.roundRect(ctx, x - c * 0.16, y - c * 0.1, c * 0.32, c * 0.075, c * 0.035);
  ctx.fill();
  art.roundRect(ctx, x + c * 0.05, y - c * 0.07, c * 0.07, c * 0.15, c * 0.03);
  ctx.fill();
  // шапочка-ведёрко
  ctx.fillStyle = P.night3;
  ctx.beginPath();
  ctx.moveTo(x - c * 0.12, y - c * 0.34);
  ctx.lineTo(x - c * 0.09, y - c * 0.48);
  ctx.lineTo(x + c * 0.09, y - c * 0.48);
  ctx.lineTo(x + c * 0.12, y - c * 0.34);
  ctx.closePath();
  ctx.fill();
  // лицо
  ctx.fillStyle = P.ink;
  art.circle(ctx, x - c * 0.07, y - c * 0.245, c * 0.022);
  art.circle(ctx, x + c * 0.05, y - c * 0.245, c * 0.022);
  art.circle(ctx, x - c * 0.01, y + c * 0.04, c * 0.02);
  art.circle(ctx, x - c * 0.01, y + c * 0.14, c * 0.02);
  ctx.fillStyle = '#ff8a3c';
  ctx.beginPath();
  ctx.moveTo(x - c * 0.02, y - c * 0.215);
  ctx.lineTo(x + c * 0.15, y - c * 0.18);
  ctx.lineTo(x - c * 0.02, y - c * 0.16);
  ctx.closePath();
  ctx.fill();
}

function drawPineOb(ctx, x, y, c) {
  shadow(ctx, x, y + c * 0.34, c * 0.38, c * 0.09);
  ctx.fillStyle = P.snow;
  art.ellipse(ctx, x, y + c * 0.31, c * 0.26, c * 0.08);
  art.drawPine(ctx, x, y + c * 0.33, c * 0.96);
}

function drawLog(ctx, x, y, c) {
  shadow(ctx, x, y + c * 0.29, c * 0.46, c * 0.09);
  ctx.fillStyle = '#74492f';
  art.roundRect(ctx, x - c * 0.43, y - c * 0.04, c * 0.82, c * 0.32, c * 0.15);
  ctx.fill();
  ctx.fillStyle = '#5a3723';
  art.roundRect(ctx, x - c * 0.43, y + c * 0.14, c * 0.82, c * 0.14, c * 0.07);
  ctx.fill();
  ctx.fillStyle = '#5a3723';
  ctx.fillRect(x - c * 0.26, y + c * 0.05, c * 0.16, c * 0.025);
  ctx.fillRect(x - c * 0.02, y + c * 0.1, c * 0.2, c * 0.025);
  // спил
  ctx.fillStyle = '#e0b483';
  art.ellipse(ctx, x + c * 0.36, y + c * 0.12, c * 0.085, c * 0.16);
  ctx.strokeStyle = '#b98a5c';
  ctx.lineWidth = Math.max(1, c * 0.02);
  ctx.beginPath();
  ctx.ellipse(x + c * 0.36, y + c * 0.12, c * 0.045, c * 0.09, 0, 0, Math.PI * 2);
  ctx.stroke();
  // сучок
  ctx.fillStyle = '#74492f';
  art.roundRect(ctx, x - c * 0.2, y - c * 0.14, c * 0.08, c * 0.14, c * 0.03);
  ctx.fill();
  // снег сверху
  ctx.fillStyle = P.snow;
  ctx.beginPath();
  ctx.moveTo(x - c * 0.4, y + c * 0.04);
  ctx.quadraticCurveTo(x - c * 0.36, y - c * 0.12, x - c * 0.12, y - c * 0.09);
  ctx.quadraticCurveTo(x + c * 0.08, y - c * 0.16, x + c * 0.3, y - c * 0.07);
  ctx.quadraticCurveTo(x + c * 0.36, y - c * 0.02, x + c * 0.3, y + c * 0.03);
  ctx.quadraticCurveTo(x + c * 0.18, y - c * 0.01, x + c * 0.08, y + c * 0.05);
  ctx.quadraticCurveTo(x - c * 0.06, y - c * 0.01, x - c * 0.2, y + c * 0.05);
  ctx.quadraticCurveTo(x - c * 0.32, y + c * 0.0, x - c * 0.4, y + c * 0.04);
  ctx.fill();
}

const DRAW_OB = { R: drawRock, M: drawSnowman, P: drawPineOb, L: drawLog };

// Трещины на льду (в долях поля)
const CRACKS = [
  [[0.07, 0.3], [0.19, 0.355], [0.27, 0.33], [0.4, 0.41]],
  [[0.19, 0.355], [0.215, 0.44]],
  [[0.96, 0.62], [0.83, 0.655], [0.74, 0.735], [0.6, 0.755]],
  [[0.83, 0.655], [0.8, 0.585]],
  [[0.44, 0.97], [0.5, 0.885], [0.465, 0.83]],
  [[0.58, 0.04], [0.66, 0.115], [0.76, 0.125]],
];

// ---------- неподвижный фон (рисуется один раз на свой холст) ----------
function buildBackdrop(k, h, L) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil((W + M * 2) * k);
  cv.height = Math.ceil((h + M * 2) * k);
  const g = cv.getContext('2d');
  g.setTransform(k, 0, 0, k, M * k, M * k);
  const { cell: c, bx, by, bw, bh } = L;
  const hz = Math.max(36, by * 0.62 - 8); // линия горизонта
  const r = seeded(2025);

  // небо и дальние горы
  art.drawSky(g, W, hz + 40, 0, {
    aurora: false, moonX: W * 0.8, moonY: Math.max(19, hz * 0.4), moonR: clamp(hz * 0.15, 11, 20),
  });
  art.drawMountains(g, W, h, hz + 6, clamp(hz * 0.5, 16, 64), 31, '#46549c', true);
  art.drawMountains(g, W, h, hz + 8, clamp(hz * 0.3, 10, 40), 9, '#5868ae', false, 140);

  // снежный берег
  art.drawHill(g, W, h, hz, 4, 12, '#8ea2d9');
  const gg = g.createLinearGradient(0, hz + 6, 0, h);
  gg.addColorStop(0, '#8ea2d9');
  gg.addColorStop(0.3, '#b1c1ec');
  gg.addColorStop(1, '#c6d3f4');
  g.fillStyle = gg;
  g.fillRect(-M, hz + 6, W + M * 2, h - hz + M);
  // дальний лесок на горизонте
  for (let i = 0; i < 11; i++) {
    const x = -6 + i * 40 + r() * 16;
    art.drawPine(g, x, hz + 6 + r() * 4, 20 + r() * 14, { color: '#1b5a55', dark: '#134046', alpha: 0.95 });
  }
  // мягкие сугробы
  for (let i = 0; i < 16; i++) {
    const x = r() * W, y = hz + 14 + r() * (h - hz);
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.2)' : 'rgba(120,140,205,.16)';
    art.ellipse(g, x, y, 26 + r() * 34, 5 + r() * 5);
  }

  // снежный вал вокруг озера
  const bumps = [];
  const ex = 7, x0 = bx - ex, y0 = by - ex, x1 = bx + bw + ex, y1 = by + bh + ex;
  for (let x = x0 + 10; x <= x1 - 10; x += 13) {
    bumps.push([x + r() * 4, y0 + r() * 3, 9 + r() * 5]);
    bumps.push([x + r() * 4, y1 - r() * 3, 9 + r() * 5]);
  }
  for (let y = y0 + 10; y <= y1 - 10; y += 13) {
    bumps.push([x0 + r() * 3, y + r() * 4, 9 + r() * 5]);
    bumps.push([x1 - r() * 3, y + r() * 4, 9 + r() * 5]);
  }
  g.fillStyle = '#8b9fd6';
  art.roundRect(g, x0 - 6, y0 - 2, x1 - x0 + 12, y1 - y0 + 14, 30);
  g.fill();
  for (const b of bumps) art.circle(g, b[0], b[1] + 6, b[2] + 1);
  g.fillStyle = '#edf3ff';
  art.roundRect(g, x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8, 28);
  g.fill();
  for (const b of bumps) art.circle(g, b[0], b[1], b[2]);

  // лёд
  const pad = 4;
  g.save();
  art.roundRect(g, bx - pad, by - pad, bw + pad * 2, bh + pad * 2, 20);
  g.clip();
  const ig = g.createLinearGradient(0, by, 0, by + bh);
  ig.addColorStop(0, '#cdecff');
  ig.addColorStop(0.55, '#b4dffb');
  ig.addColorStop(1, '#9bcef3');
  g.fillStyle = ig;
  g.fillRect(bx - pad, by - pad, bw + pad * 2, bh + pad * 2);
  art.glow(g, bx + bw * 0.22, by + bh * 0.8, c * 2.8, P.iceDeep, 0.3);
  art.glow(g, bx + bw * 0.85, by + bh * 0.5, c * 2.2, P.iceDeep, 0.16);
  art.glow(g, bx + bw * 0.74, by + bh * 0.15, c * 2.4, '#ffffff', 0.42);
  // отблески
  const band = (xo, wd, a) => {
    const sk = bh * 0.42;
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath();
    g.moveTo(bx + xo, by - pad);
    g.lineTo(bx + xo + wd, by - pad);
    g.lineTo(bx + xo + wd - sk, by + bh + pad);
    g.lineTo(bx + xo - sk, by + bh + pad);
    g.closePath();
    g.fill();
  };
  band(bw * 0.5, 36, 0.16);
  band(bw * 0.66, 10, 0.2);
  band(bw * 1.08, 54, 0.13);
  band(bw * 0.2, 7, 0.16);
  // едва заметная сетка клеток
  g.strokeStyle = 'rgba(86,150,214,.2)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 1; i < COLS; i++) { g.moveTo(bx + i * c, by + 6); g.lineTo(bx + i * c, by + bh - 6); }
  for (let j = 1; j < ROWS; j++) { g.moveTo(bx + 6, by + j * c); g.lineTo(bx + bw - 6, by + j * c); }
  g.stroke();
  // трещины
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = pass ? 'rgba(255,255,255,.8)' : 'rgba(64,124,196,.32)';
    g.lineWidth = pass ? 1.3 : 1.1;
    g.beginPath();
    for (const cr of CRACKS) {
      cr.forEach((p, i) => {
        const px = bx + p[0] * bw + (pass ? 0 : 1), py = by + p[1] * bh + (pass ? 0 : 1.2);
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      });
    }
    g.stroke();
  }
  // блёстки
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 14; i++) art.circle(g, bx + r() * bw, by + r() * bh, 0.7 + r() * 0.8);
  // кромка
  g.strokeStyle = 'rgba(82,150,216,.75)';
  g.lineWidth = 5;
  art.roundRect(g, bx - pad, by - pad, bw + pad * 2, bh + pad * 2, 20);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 1.5;
  art.roundRect(g, bx - pad + 3.5, by - pad + 3.5, bw + pad * 2 - 7, bh + pad * 2 - 7, 17);
  g.stroke();
  g.restore();

  // ёлки на берегу: сверху, по бокам и снизу (угол с кнопкой «Заново» свободен)
  const pines = [];
  const SM = snowmanSpot(h, L);
  const topZone = by - 16 - hz;
  for (let i = 0; i < 7; i++) {
    const x = 16 + i * 60 + (r() - 0.5) * 22;
    const size = clamp(34 + r() * 26 + topZone * 0.25, 34, 84);
    pines.push([x, by - 15 - r() * Math.max(0, topZone - 14) * 0.7, size]);
  }
  for (let y = by + 46; y < by + bh - 10; y += 84) {
    pines.push([4 + r() * 5, y + r() * 20, 34 + r() * 8]);
    pines.push([W - 4 - r() * 5, y + 30 + r() * 20, 34 + r() * 8]);
  }
  for (let y = by + bh + 62, row = 0; y < h + 34; y += 64, row++) {
    for (let i = 0; i < 5; i++) {
      const size = 38 + r() * 14 + row * 10;
      const x = 30 + i * 84 + (row % 2) * 40 + (r() - 0.5) * 30;
      const base = y + r() * 12;
      if (x < 134 && base > h - 74 && base - size < h - 8) continue; // место кнопки
      if (i === 2 && row === 0) continue;
      if (base > SM.y - 4 && base - size < SM.y + 4 && Math.abs(x - SM.x) < 24 * SM.s + size * 0.36) continue; // не заслонять Снеговика
      pines.push([x, base, size]);
    }
  }
  pines.sort((a, b) => a[1] - b[1]);
  for (const p of pines) {
    g.fillStyle = 'rgba(40,60,130,.2)';
    art.ellipse(g, p[0], p[1], p[2] * 0.3, p[2] * 0.06);
    art.drawPine(g, p[0], p[1], p[2]);
  }

  // ночная дымка сверху
  const tg = g.createLinearGradient(0, 0, 0, hz + 110);
  tg.addColorStop(0, 'rgba(7,11,34,.55)');
  tg.addColorStop(0.5, 'rgba(14,22,64,.26)');
  tg.addColorStop(1, 'rgba(14,22,64,0)');
  g.fillStyle = tg;
  g.fillRect(-M, -M, W + M * 2, hz + 110 + M);
  return cv;
}

export default function create(game, done, opts) {
  const S = game.T.stages.ice;
  const sfx = (name, arg) => game.audio.sfx(name, arg);

  let mode = 'frozen';   // frozen | idle | slide | won | trans | finale | done
  let lvl = 0, level = null;
  let bear = null;       // { x, y } клетка, fx, fy — плавное положение
  let facing = 1, moves = 0, idleT = 0, modeT = 0;
  let slide = null, squash = null, oopsT = 0, starTaken = false, starPop = 0;
  let marks = [];        // следы коньков, в клетках
  let tip = null;        // подсказанное направление
  let swapped = false, doneCalled = false, sparkT = 0, dustT = 0;
  let ptr = null, resetDown = false, playT = 0; // playT — время с начала игры (кнопка ждёт, пока уйдёт подсказка)
  let waveT = 0;         // сколько ещё секунд Снеговик на берегу машет рукой (после каждого пройденного озера)
  let snow = null, parts = null;
  let bg = null, bgH = 0, bgK = 0;
  let L = layout(game.h);
  const btn = { x: 12, y: 0, w: 96, h: 36 };

  const blocked = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || level.grid[y * COLS + x] !== '';
  const cx = (gx) => L.bx + (gx + 0.5) * L.cell;
  const cy = (gy) => L.by + (gy + 0.5) * L.cell;

  // Куда доедет Мишка из клетки (x, y): конечная клетка, длина пути и на каком шаге встретится огонёк
  function run(x, y, d) {
    let n = 0, starAt = 0;
    while (!blocked(x + d[0], y + d[1])) {
      x += d[0]; y += d[1]; n++;
      if (!starAt && x === level.star.x && y === level.star.y) starAt = n;
    }
    return { x, y, n, starAt };
  }

  // Первый ход кратчайшего решения из текущей клетки (для мягкой подсказки)
  function bestDir() {
    const seen = new Set([bear.y * COLS + bear.x]);
    let queue = [{ x: bear.x, y: bear.y, first: null }];
    while (queue.length) {
      const next = [];
      for (const s of queue) {
        for (const key of DIR_KEYS) {
          const e = run(s.x, s.y, DIRS[key]);
          if (!e.n) continue;
          const first = s.first || key;
          if (e.starAt) return first;
          const id = e.y * COLS + e.x;
          if (seen.has(id)) continue;
          seen.add(id);
          next.push({ x: e.x, y: e.y, first });
        }
      }
      queue = next;
    }
    return null;
  }

  function loadLevel(i) {
    lvl = i;
    level = parse(LEVELS[i]);
    bear = { x: level.start.x, y: level.start.y, fx: level.start.x, fy: level.start.y };
    facing = level.star.x < level.start.x ? -1 : 1;
    marks = [];
    moves = 0; idleT = 0;
    slide = null; squash = null; oopsT = 0;
    starTaken = false; starPop = 0;
    tip = bestDir();
  }

  function showHud() {
    game.ui.hud(fmt(S.hud, { n: lvl + 1, max: LEVELS.length }));
  }

  function setMode(m) { mode = m; modeT = 0; }

  function puff(x, y, angle, n = 10) {
    parts.emit(x, y, {
      n, colors: ['#fff', P.snow, P.snowShade], speed: [30, 95], life: [0.3, 0.6], size: [1.4, 3.2],
      gravity: 70, shape: 'snow', angle, spread: Math.PI * 1.1,
    });
  }

  function tryMove(key) {
    if (mode !== 'idle') return;
    const d = DIRS[key];
    const e = run(bear.x, bear.y, d);
    idleT = 0;
    if (d[0]) facing = d[0];
    if (!e.n) {
      // упёрлись сразу: смешно, а не обидно
      squash = { t: 0, d, k: 0.7 };
      oopsT = 0.55;
      sfx('bump');
      puff(cx(bear.x) + d[0] * L.cell * 0.42, cy(bear.y) + d[1] * L.cell * 0.4 + L.cell * 0.1, Math.atan2(-d[1], -d[0]), 6);
      return;
    }
    moves++;
    slide = { x0: bear.x, y0: bear.y, x1: e.x, y1: e.y, n: e.n, d, t: 0, dur: 0.11 + e.n * 0.072, starAt: e.starAt };
    marks.push({ x0: bear.x, y0: bear.y, x1: bear.x, y1: bear.y });
    if (marks.length > 40) marks.shift();
    bear.x = e.x; bear.y = e.y;
    oopsT = 0;
    setMode('slide');
    sfx('slide');
  }

  function takeStar() {
    starTaken = true;
    starPop = 1;
    sfx('star');
    game.audio.vibrate(20);
    const x = cx(level.star.x), y = cy(level.star.y) - L.cell * 0.08;
    parts.emit(x, y, {
      n: 22, colors: [P.gold, '#fff', P.goldDeep], speed: [60, 190], life: [0.5, 1.0], size: [2.4, 5],
      gravity: 90, shape: 'star',
    });
  }

  function endSlide() {
    const d = slide.d;
    bear.fx = bear.x; bear.fy = bear.y;
    const m = marks[marks.length - 1];
    m.x1 = bear.x; m.y1 = bear.y;
    squash = { t: 0, d, k: 1 };
    sfx('bump');
    game.shake = Math.max(game.shake, 2.5);
    puff(cx(bear.x) + d[0] * L.cell * 0.42, cy(bear.y) + d[1] * L.cell * 0.4 + L.cell * 0.12, Math.atan2(-d[1], -d[0]));
    slide = null;
    if (starTaken) {
      waveT = 1.1;
      if (lvl === LEVELS.length - 1) {
        setMode('finale');
        sfx('magic');
        game.audio.vibrate(30);
        const x = cx(bear.x), y = cy(bear.y);
        parts.emit(x, y - L.cell * 0.6, {
          n: 46, colors: art.LIGHTS, speed: [90, 260], life: [0.9, 1.6], size: [2.5, 4.5],
          gravity: 220, shape: 'confetti', spread: Math.PI * 1.3, drag: 1.2,
        });
        parts.emit(x, y - L.cell * 0.3, {
          n: 18, colors: [P.gold, '#fff'], speed: [50, 170], life: [0.6, 1.2], size: [2.5, 5], gravity: 60, shape: 'star',
        });
      } else {
        setMode('won');
      }
    } else {
      setMode('idle');
      tip = bestDir();
    }
  }

  function resetLevel() {
    if (mode !== 'idle') return;
    sfx('pop');
    if (bear.x !== level.start.x || bear.y !== level.start.y) {
      puff(cx(bear.x), cy(bear.y) + L.cell * 0.2, -Math.PI / 2, 8);
    }
    bear.x = bear.fx = level.start.x;
    bear.y = bear.fy = level.start.y;
    facing = level.star.x < level.start.x ? -1 : 1;
    marks = [];
    moves = 0; idleT = 0; oopsT = 0;
    squash = { t: 0, d: DIRS.down, k: 0.8 };
    puff(cx(bear.x), cy(bear.y) + L.cell * 0.3, -Math.PI / 2, 8);
    tip = bestDir();
  }

  const inBtn = (x, y) => mode !== 'frozen' && playT > 3.3 && x >= btn.x - 6 && x <= btn.x + btn.w + 6 && y >= btn.y - 6 && y <= btn.y + btn.h + 8;
  const swipeDir = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));

  function tap(x, y) {
    const mg = L.cell * 0.5;
    if (x < L.bx - mg || x > L.bx + L.bw + mg || y < Math.max(64, L.by - mg) || y > L.by + L.bh + mg) return;
    const dx = x - cx(bear.x), dy = y - cy(bear.y);
    if (Math.max(Math.abs(dx), Math.abs(dy)) < L.cell * 0.4) return; // нажали на самого Мишку
    tryMove(swipeDir(dx, dy));
  }

  // ---------- рисование слоя уровня ----------
  function drawMarks(ctx) {
    if (!marks.length) return;
    const c = L.cell, off = c * 0.075, fy = c * 0.3;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? 'rgba(255,255,255,.6)' : 'rgba(70,130,200,.2)';
      ctx.lineWidth = pass ? 1.4 : 2.6;
      ctx.beginPath();
      for (const m of marks) {
        const ax = cx(m.x0), ay = cy(m.y0) + fy, bx2 = cx(m.x1), by2 = cy(m.y1) + fy;
        const horiz = m.y0 === m.y1;
        const ox = horiz ? 0 : off, oy = horiz ? off : 0;
        ctx.moveTo(ax - ox, ay - oy); ctx.lineTo(bx2 - ox, by2 - oy);
        ctx.moveTo(ax + ox, ay + oy); ctx.lineTo(bx2 + ox, by2 + oy);
      }
      ctx.stroke();
    }
  }

  function drawChevrons(ctx, t) {
    const c = L.cell, x = cx(bear.x), y = cy(bear.y);
    const showTip = tip && (idleT > 7 || moves >= level.par + 3);
    const pulse = Math.sin(t * 3.2) * c * 0.035;
    const appear = clamp(idleT * 4, 0, 1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const key of DIR_KEYS) {
      const d = DIRS[key];
      const free = !blocked(bear.x + d[0], bear.y + d[1]);
      const hot = showTip && key === tip;
      const r = (key === 'up' ? c * 0.8 : key === 'down' ? c * 0.62 : c * 0.68) + (free ? pulse : 0) + (hot ? Math.sin(t * 6) * c * 0.05 : 0);
      const px = x + d[0] * r, py = y + d[1] * r - (d[0] ? c * 0.06 : 0);
      const sz = c * (hot ? 0.15 : 0.12);
      const nx = -d[1], ny = d[0];
      if (hot) art.glow(ctx, px, py, c * 0.5, P.gold, 0.5 * appear);
      for (let pass = hot ? 0 : 1; pass < 2; pass++) {
        ctx.strokeStyle = pass
          ? (hot ? P.gold : `rgba(38,88,170,${(free ? 0.5 : 0.14) * appear})`)
          : 'rgba(26,19,48,.55)';
        ctx.lineWidth = pass ? (hot ? 3.4 : 2.6) : 6;
        ctx.beginPath();
        ctx.moveTo(px - d[0] * sz * 0.5 + nx * sz, py - d[1] * sz * 0.5 + ny * sz);
        ctx.lineTo(px + d[0] * sz * 0.5, py + d[1] * sz * 0.5);
        ctx.lineTo(px - d[0] * sz * 0.5 - nx * sz, py - d[1] * sz * 0.5 - ny * sz);
        ctx.stroke();
      }
    }
  }

  function drawStarAt(ctx, t) {
    const c = L.cell, x = cx(level.star.x), y = cy(level.star.y);
    if (starTaken) {
      if (starPop > 0) {
        ctx.strokeStyle = `rgba(255,217,138,${starPop * 0.8})`;
        ctx.lineWidth = 3 * starPop;
        ctx.beginPath();
        ctx.arc(x, y - c * 0.08, c * (0.25 + (1 - starPop) * 0.7), 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }
    const bob = Math.sin(t * 2.6) * c * 0.04;
    ctx.fillStyle = 'rgba(255,200,110,.3)';
    art.ellipse(ctx, x, y + c * 0.3, c * 0.26 - bob * 0.5, c * 0.07);
    art.drawStar(ctx, x, y - c * 0.08 + bob, c * 0.2, { glowA: 0.5 + Math.sin(t * 3.4) * 0.12, rot: Math.sin(t * 1.4) * 0.14 });
  }

  function drawBearAt(ctx, t) {
    const c = L.cell;
    const x = cx(bear.fx), y = cy(bear.fy) + c * 0.34;
    let sx = 1, sy = 1, rot = 0, mood = 'happy', arms = 'down', glowA = 0;
    if (squash) {
      const u = squash.t / 0.26;
      const k = Math.sin(Math.PI * Math.min(1, u * 1.4)) * (1 - u) * squash.k;
      if (squash.d[0]) { sx = 1 - 0.24 * k; sy = 1 + 0.14 * k; rot = squash.d[0] * 0.1 * k; } else { sy = 1 - 0.2 * k; sx = 1 + 0.16 * k; }
    }
    if (mode === 'slide' && slide) {
      mood = 'wow';
      rot = -slide.d[0] * 0.13 * (1 - slide.t);
      if (slide.d[1]) sy = 1 + 0.05 * (1 - slide.t);
    } else if (oopsT > 0) {
      mood = 'oops';
    }
    if (mode === 'won' || mode === 'finale' || mode === 'done') {
      arms = 'up';
      glowA = mode === 'won' ? 0.25 : 0.32 + Math.sin(t * 3) * 0.06;
    }
    const hop = (mode === 'finale' || mode === 'done') ? Math.abs(Math.sin(t * 5.2)) * c * 0.09 : mode === 'won' ? Math.abs(Math.sin(modeT * 9)) * c * 0.07 : 0;
    ctx.save();
    ctx.translate(x, y);
    if (hop > 0.5) { ctx.fillStyle = 'rgba(10,20,55,.2)'; art.ellipse(ctx, 0, 1, c * 0.2, c * 0.05); }
    ctx.translate(0, -hop);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    art.drawBear(ctx, 0, 0, (c / 57) * 0.66, { t, dir: facing, mood, arms, glowA, shadow: hop <= 0.5 });
    ctx.restore();
  }

  function drawBoard(ctx, t) {
    const c = L.cell;
    drawMarks(ctx);
    if (mode === 'idle') drawChevrons(ctx, t);
    const bearRow = clamp(Math.round(bear.fy), 0, ROWS - 1);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const ch = level.grid[y * COLS + x];
        if (ch) DRAW_OB[ch](ctx, cx(x), cy(y), c);
      }
      if (level.star.y === y) drawStarAt(ctx, t);
      if (bearRow === y) drawBearAt(ctx, t);
    }
  }

  function drawButton(ctx) {
    if (mode === 'frozen' || mode === 'finale' || mode === 'done') return;
    ctx.font = '700 13px Comfortaa, "Trebuchet MS", system-ui, sans-serif';
    btn.w = Math.ceil(ctx.measureText(S.reset).width) + 46;
    btn.y = game.h - 22 - btn.h;
    const show = clamp((playT - 3.3) / 0.4, 0, 1);
    if (show <= 0) return;
    const active = mode === 'idle' && moves > 0;
    ctx.save();
    ctx.globalAlpha = (active ? 1 : 0.6) * show;
    ctx.fillStyle = resetDown ? 'rgba(40,54,120,.8)' : 'rgba(10,16,50,.62)';
    art.roundRect(ctx, btn.x, btn.y, btn.w, btn.h, btn.h / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // значок «по кругу»
    const ix = btn.x + 19, iy = btn.y + btn.h / 2;
    ctx.strokeStyle = P.gold;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ix, iy, 6, -0.3 * Math.PI, 1.35 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = P.gold;
    ctx.beginPath();
    ctx.moveTo(ix + 1.2, iy - 9.4);
    ctx.lineTo(ix + 7.2, iy - 5.6);
    ctx.lineTo(ix + 1.6, iy - 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(S.reset, btn.x + 33, iy + 1);
    ctx.restore();
  }

  return {
    enter() {
      L = layout(game.h);
      snow = new art.Snow(38);
      parts = new art.Particles();
      loadLevel(0);
      setMode('frozen');
    },

    start() {
      if (mode !== 'frozen') return;
      setMode('idle');
      showHud();
      game.ui.hint(S.hint, 3000);
    },

    update(dt) {
      L = layout(game.h);
      modeT += dt;
      if (mode !== 'frozen') playT += dt;
      snow.update(dt, 0.25);
      parts.update(dt);
      if (oopsT > 0) oopsT -= dt;
      if (starPop > 0) starPop = Math.max(0, starPop - dt * 2.6);
      if (waveT > 0) waveT = Math.max(0, waveT - dt);
      if (squash) { squash.t += dt; if (squash.t >= 0.26) squash = null; }

      if (mode === 'idle') {
        idleT += dt;
      } else if (mode === 'slide') {
        const s = slide;
        s.t = Math.min(1, s.t + dt / s.dur);
        const p = 1 - Math.pow(1 - s.t, 1.8); // быстро, с лёгким торможением в конце
        bear.fx = lerp(s.x0, s.x1, p);
        bear.fy = lerp(s.y0, s.y1, p);
        const m = marks[marks.length - 1];
        m.x1 = bear.fx; m.y1 = bear.fy;
        if (!starTaken && s.starAt && p * s.n >= s.starAt - 0.4) takeStar();
        dustT -= dt;
        if (dustT <= 0 && parts.count < 120) {
          dustT = 0.035;
          parts.emit(cx(bear.fx) - s.d[0] * L.cell * 0.2, cy(bear.fy) + L.cell * 0.3 - s.d[1] * L.cell * 0.2, {
            n: 1, colors: ['#fff', P.ice], speed: [8, 30], life: [0.2, 0.4], size: [1.2, 2.4], gravity: 20, shape: 'snow',
          });
        }
        if (s.t >= 1) endSlide();
      } else if (mode === 'won') {
        sparkT -= dt;
        if (sparkT <= 0) {
          sparkT = 0.09;
          parts.emit(cx(bear.x) + rand(-1, 1) * L.cell * 0.5, cy(bear.y) + rand(-0.7, 0.3) * L.cell, {
            n: 2, colors: [P.gold, '#fff'], speed: [10, 50], life: [0.35, 0.7], size: [2, 4.2], gravity: -20, shape: 'star',
          });
        }
        if (modeT >= 0.6) { setMode('trans'); swapped = false; }
      } else if (mode === 'trans') {
        if (!swapped && modeT >= 0.3) {
          swapped = true;
          loadLevel(lvl + 1);
          showHud();
          sfx('whoosh');
        }
        if (modeT >= 0.72) setMode('idle');
      } else if (mode === 'finale' || mode === 'done') {
        sparkT -= dt;
        if (sparkT <= 0 && parts.count < 110) {
          sparkT = mode === 'finale' ? 0.12 : 0.3;
          parts.emit(cx(bear.x) + rand(-1, 1) * L.cell * 0.8, cy(bear.y) + rand(-1, 0.3) * L.cell, {
            n: 2, colors: [P.gold, '#fff', P.pink], speed: [10, 60], life: [0.5, 0.9], size: [2, 4.5], gravity: -18, shape: 'star',
          });
        }
        if (mode === 'finale' && modeT >= 1 && !doneCalled) {
          doneCalled = true;
          setMode('done');
          done();
        }
      }
    },

    draw(ctx, w, h) {
      const t = game.t;
      L = layout(h);
      const k = ctx.getTransform().a || 1;
      if (!bg || bgH !== h || bgK !== k) { bg = buildBackdrop(k, h, L); bgH = h; bgK = k; }
      ctx.drawImage(bg, -M, -M, W + M * 2, h + M * 2);
      const sm = snowmanSpot(h, L);
      drawSnowmanFriend(ctx, sm.x, sm.y, sm.s, { t, dir: -1, wave: clamp(Math.min(waveT * 5, (1.1 - waveT) * 8), 0, 1) });

      // уровень: при смене озера старое уезжает и тает, новое въезжает
      let alpha = 1, shift = 0;
      if (mode === 'trans') {
        if (modeT < 0.3) { const u = modeT / 0.3; alpha = 1 - u; shift = -u * u * 34; } else {
          const u = clamp((modeT - 0.3) / 0.42, 0, 1);
          alpha = u; shift = (1 - u) * (1 - u) * 34;
        }
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(shift, 0);
      drawBoard(ctx, t);
      ctx.restore();

      parts.draw(ctx);
      snow.draw(ctx, w, h);
      drawButton(ctx);
    },

    pointer(type, x, y) {
      if (type === 'down') {
        ptr = { x, y, used: false, onBtn: inBtn(x, y) };
        resetDown = ptr.onBtn && mode === 'idle';
        return;
      }
      if (!ptr) return;
      const dx = x - ptr.x, dy = y - ptr.y;
      const far = Math.max(Math.abs(dx), Math.abs(dy)) >= 24;
      if (type === 'move') {
        if (!ptr.used && far) {
          ptr.used = true;
          resetDown = false;
          tryMove(swipeDir(dx, dy));
        }
        return;
      }
      // up
      const p = ptr;
      ptr = null;
      resetDown = false;
      if (p.used) return;
      if (far) { tryMove(swipeDir(dx, dy)); return; }
      if (p.onBtn) { if (inBtn(x, y)) resetLevel(); return; }
      if (mode === 'idle') tap(x, y);
    },

    key(k) {
      if (KEYS[k]) tryMove(KEYS[k]);
    },

    exit() {
      bg = null;
      ptr = null;
      if (parts) parts.p.length = 0;
    },
  };
}
