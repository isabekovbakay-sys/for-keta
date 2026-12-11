// Этап 2 «Гирлянда»: поворачивай кусочки провода, чтобы ток дошёл от розетки до всех лампочек.
// Поле 4×4, головоломка — случайное остовное дерево от розетки, поэтому решение есть всегда.
import { W, clamp, lerp, rand, ease, seeded } from '../core.js';
import * as art from '../art.js';
import { drawOwl } from '../chars.js';
import { fmt } from '../strings.js';

const N = 4;
const CELLS = N * N;
const DX = [0, 1, 0, -1]; // С, В, Ю, З — биты 1, 2, 4, 8
const DY = [-1, 0, 1, 0];
const HALF_PI = Math.PI / 2;
const HELP_AFTER = 15;    // через сколько секунд игры появляется кнопка подсказки
const MAX_PARTS = 150;
const FONT = 'Comfortaa, "Trebuchet MS", system-ui, sans-serif';

const rot1 = (m) => ((m << 1) & 15) | (m >> 3);
const rotN = (m, k) => { for (let i = 0; i < (k & 3); i++) m = rot1(m); return m; };
const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);

// Формы в «каноническом» положении: конец смотрит вверх, прямой вертикальный, угол С+В, тройник С+В+Ю
const CANON = { end: 1, straight: 5, corner: 3, tee: 7 };

const COL = {
  panel: 'rgba(15,24,70,.74)',
  sheen: 'rgba(150,180,255,.07)',
  line: 'rgba(150,180,255,.26)',
  warm: '#ffd98a',
  shadow: 'rgba(3,6,24,.55)',
  cordOff: '#2a4353',
  cordOn: '#157a52',
  coreOff: '#7c8fb0',
  coreOn: '#ffe9b5',
  halo: '#ffbd52',
  capOff: '#3a4d63',
  capOn: '#c9a24a',
};
const FAR_PINE = { snow: false, color: '#143560', dark: '#0e2850', alpha: 0.95 };
const DASH = [5, 6];
const NO_DASH = [];
const MID_PINE = { snow: true, color: '#17614d', dark: '#0d4238' };

// Свечение заранее рисуется в маленькие холсты, чтобы не создавать градиенты каждый кадр
const glowCache = {};
function glowSprite(color) {
  if (glowCache[color]) return glowCache[color];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, art.hexA(color, 0.8));
  gr.addColorStop(0.35, art.hexA(color, 0.32));
  gr.addColorStop(1, art.hexA(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowCache[color] = c;
  return c;
}

// ---------- генерация ----------
// Случайное остовное дерево: растим от розетки, степень узла не больше 3 (крестовин нет), у розетки один выход.
function growTree(rnd) {
  const src = (N - 1) * N + Math.floor(rnd() * N); // розетка в нижнем ряду, «у земли»
  const masks = new Array(CELLS).fill(0);
  const depth = new Array(CELLS).fill(0);
  const seen = new Array(CELLS).fill(false);
  seen[src] = true;
  const active = [src];
  let count = 1;
  while (active.length) {
    const ai = rnd() < 0.5 ? active.length - 1 : Math.floor(rnd() * active.length);
    const cur = active[ai];
    const cap = cur === src ? 1 : 3;
    const free = [];
    if (bits(masks[cur]) < cap) {
      for (let d = 0; d < 4; d++) {
        const c = (cur % N) + DX[d], r = Math.floor(cur / N) + DY[d];
        if (c < 0 || r < 0 || c >= N || r >= N) continue;
        if (!seen[r * N + c]) free.push(d);
      }
    }
    if (!free.length) { active.splice(ai, 1); continue; }
    const d = free[Math.floor(rnd() * free.length)];
    const j = (Math.floor(cur / N) + DY[d]) * N + (cur % N) + DX[d];
    masks[cur] |= 1 << d;
    masks[j] |= 1 << ((d + 2) & 3);
    seen[j] = true;
    depth[j] = depth[cur] + 1;
    active.push(j);
    count++;
  }
  if (count !== CELLS) return null;
  let leaves = 0;
  for (let i = 0; i < CELLS; i++) if (i !== src && bits(masks[i]) === 1) leaves++;
  return { src, masks, depth, leaves };
}

function makeTree(rnd) {
  let best = null;
  for (let i = 0; i < 400; i++) {
    const tr = growTree(rnd);
    if (!tr) continue;
    if (tr.leaves >= 5 && tr.leaves <= 7) return tr;
    if (!best || Math.abs(tr.leaves - 6) < Math.abs(best.leaves - 6)) best = tr;
  }
  return best;
}

// Сова смотрит за работой: на заснеженной ветке в верхнем углу (над полем),
// а если экран низкий и над полем нет места — на пеньке внизу справа. Только украшение, в игре не участвует.
function drawOwlPerch(ctx, h, y0, t) {
  const gap = y0 - 64;
  ctx.lineCap = 'round';
  if (gap >= 50) {
    const s = clamp((gap - 18) / 46, 0.74, 1);
    const x = 50, y = y0 - 10 - 4 * s;
    ctx.fillStyle = MID_PINE.dark;   // хвоя у края экрана
    art.ellipse(ctx, 3, y + 1 * s, 14 * s, 5 * s, -0.5);
    ctx.fillStyle = MID_PINE.color;
    art.ellipse(ctx, 4 + 12 * s, y + 3.5 * s, 10 * s, 3.6 * s, -0.3);
    ctx.fillStyle = '#5a3a26';       // ветка: толще у ствола, тоньше к концу
    ctx.beginPath();
    ctx.moveTo(-8, y + 5.5 * s);
    ctx.quadraticCurveTo(44, y + 2.5 * s, x + 46 * s, y - 0.5 * s);
    ctx.lineTo(x + 46 * s, y + 1.8 * s);
    ctx.quadraticCurveTo(44, y + 8 * s, -8, y + 13 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a3a26';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(x + 27 * s, y + 2 * s);
    ctx.lineTo(x + 40 * s, y - 8 * s);
    ctx.stroke();
    ctx.fillStyle = art.PAL.snow;    // снег на ветке
    art.ellipse(ctx, 10, y + 4.2 * s, 19 * s, 2.7 * s, -0.06);
    art.ellipse(ctx, x + 31 * s, y - 0.2 * s, 12 * s, 2 * s, -0.07);
    art.circle(ctx, x + 40 * s, y - 8.4 * s, 2 * s);
    drawOwl(ctx, x, y + 1.6 * s, s, { t, dir: 1 });
  } else {
    const x = W - 42, y = h - 21;
    ctx.fillStyle = 'rgba(10,20,55,.2)';
    art.ellipse(ctx, x, y, 17, 4);
    ctx.fillStyle = '#5a3a26';
    art.roundRect(ctx, x - 11, y - 12, 22, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#74492f';
    art.ellipse(ctx, x, y - 12, 11, 3.4);
    ctx.fillStyle = art.PAL.snow;
    art.ellipse(ctx, x - 3, y - 13, 7, 2.2);
    drawOwl(ctx, x, y - 12.5, 0.8, { t, dir: -1 });
  }
}

export default function create(game, done, opts) {
  const S = game.T.stages.garland;
  const seedIndex = opts && opts.index ? +opts.index : 0;
  const rnd = seedIndex ? seeded(seedIndex * 7919 + 13) : Math.random;

  const L = { size: 84, gap: 6, step: 90, x0: 0, y0: 0, h: -1 };
  const queue = new Int8Array(CELLS);
  const pdist = new Int8Array(CELLS);
  let tiles = [];
  let src = 0;
  let bulbMax = 0;
  let litShown = -1;
  let started = false, solved = false, won = false, doneCalled = false;
  let playT = 0, winT = 0, wavePh = 0, burstI = 0, idleT = 0;
  let helpA = 0, helpPress = 0, helpW = 150, helpGrad = null;
  let bearMood = 'happy', bearT = 0;
  let snow = null, snowFront = null, parts = null, forest = null;

  // ---------- раскладка ----------
  function layout(h) {
    if (h === L.h) return;
    L.h = h;
    const top = 70, bottom = h - 90;
    const avail = Math.min(W - 24, bottom - top);
    L.size = clamp(Math.floor((avail - L.gap * (N - 1)) / N), 64, 84);
    L.step = L.size + L.gap;
    const total = L.size * N + L.gap * (N - 1);
    L.x0 = (W - total) / 2;
    L.y0 = Math.max(top, top + (bottom - top - total) * 0.42);
    for (const t of tiles) {
      t.x = L.x0 + t.c * L.step + L.size / 2;
      t.y = L.y0 + t.r * L.step + L.size / 2;
    }
  }

  // ---------- состояние плиток ----------
  const curMask = (t) => rotN(t.sol, t.k);
  const isWrong = (t) => !t.src && curMask(t) !== t.sol;
  const turnsNeeded = (t) => {
    if (!isWrong(t)) return 0;
    for (let n = 1; n < 4; n++) if (rotN(t.sol, t.k + n) === t.sol) return n;
    return 0;
  };
  const spinOffset = (t) => (t.spin ? t.a0 * (1 - ease.back(t.at)) : 0);

  // Кто сейчас под током: обход в ширину от розетки по взаимно состыкованным концам
  function recompute() {
    pdist.fill(-1);
    let head = 0, tail = 0;
    queue[tail++] = src;
    pdist[src] = 0;
    while (head < tail) {
      const i = queue[head++];
      const t = tiles[i];
      const m = t.spin ? 0 : curMask(t);
      for (let d = 0; d < 4; d++) {
        if (!(m & (1 << d))) continue;
        const c = t.c + DX[d], r = t.r + DY[d];
        if (c < 0 || r < 0 || c >= N || r >= N) continue;
        const j = r * N + c;
        if (pdist[j] >= 0) continue;
        const o = tiles[j];
        const om = o.spin ? 0 : curMask(o);
        if (!(om & (1 << ((d + 2) & 3)))) continue;
        pdist[j] = pdist[i] + 1;
        queue[tail++] = j;
      }
    }
    let minNew = 99;
    for (let i = 0; i < CELLS; i++) if (pdist[i] >= 0 && !tiles[i].on && pdist[i] < minNew) minNew = pdist[i];
    for (let i = 0; i < CELLS; i++) {
      const t = tiles[i];
      if (pdist[i] >= 0) {
        t.dist = pdist[i];
        if (!t.on) { t.on = true; t.delay = (pdist[i] - minNew) * 0.055; }
      } else if (t.on) {
        t.on = false;
        if (t.shown) { t.shown = false; if (t.bulb >= 0) showHud(); }
      }
    }
    if (tail === CELLS && !solved) solved = true; // все 16 под током — победа (ждём, пока добежит свет)
  }

  function countLit(shownOnly) {
    let n = 0;
    for (const t of tiles) if (t.bulb >= 0 && (shownOnly ? t.shown : t.on)) n++;
    return n;
  }

  function showHud() {
    if (!started || doneCalled) return;
    const n = countLit(true);
    if (n === litShown) return;
    litShown = n;
    game.ui.hud(fmt(S.hud, { n, max: bulbMax }));
  }

  function spark(x, y, o) {
    if (parts.count + (o.n || 12) > MAX_PARTS) return;
    parts.emit(x, y, o);
  }

  function build() {
    const tree = makeTree(rnd);
    src = tree.src;
    tiles = [];
    let bulb = 0;
    for (let i = 0; i < CELLS; i++) {
      const sol = tree.masks[i];
      const n = bits(sol);
      const type = n === 1 ? 'end' : n === 3 ? 'tee' : (sol === 5 || sol === 10) ? 'straight' : 'corner';
      let base = 0;
      while (rotN(CANON[type], base) !== sol) base++;
      const t = {
        i, c: i % N, r: Math.floor(i / N), x: 0, y: 0,
        sol, type, base, depth: tree.depth[i], src: i === src, bulb: -1,
        k: 0, spin: false, a0: 0, at: 1, dur: 0.2,
        on: false, shown: false, delay: 0, g: 0, dist: 0,
        locked: false, press: 0, flash: 0, wig: 0, ph: rnd() * 6.28,
        color: '', colorOff: '', colorLight: '', sprite: null,
      };
      if (type === 'end' && !t.src) {
        t.bulb = bulb++;
        t.color = art.LIGHTS[t.bulb % art.LIGHTS.length];
        t.colorOff = art.shade(t.color, -0.62);
        t.colorLight = art.shade(t.color, 0.55);
        t.sprite = glowSprite(t.color);
      }
      tiles.push(t);
    }
    bulbMax = bulb;

    // Перемешиваем: 9–10 плиток стоят неверно (чаще в одном-двух поворотах от цели), остальные уже на месте
    const others = tiles.filter((t) => !t.src);
    for (let attempt = 0; attempt < 60; attempt++) {
      for (let i = others.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        const tmp = others[i]; others[i] = others[j]; others[j] = tmp;
      }
      const wrong = 9 + Math.floor(rnd() * 2);
      others.forEach((t, idx) => {
        if (idx >= wrong) { t.k = 0; return; }
        if (t.type === 'straight') { t.k = 1; return; }
        const p = rnd();
        const need = p < 0.5 ? 1 : p < 0.82 ? 2 : 3;
        t.k = (4 - need) & 3;
      });
      for (const t of tiles) { t.on = false; t.shown = false; }
      solved = false;
      recompute();
      const wrongNow = tiles.filter(isWrong).length;
      if (!solved && wrongNow >= 8 && countLit(false) <= 2) break;
    }
    solved = false;
    // стартовое состояние показываем сразу, без «пробегания» тока и без звуков
    for (const t of tiles) { t.delay = 0; t.shown = t.on; t.g = t.on ? 1 : 0; }
  }

  // ---------- действия ----------
  function tapTile(t) {
    t.press = 1;
    if (t.src) {
      game.audio.sfx('tap');
      spark(t.x, t.y, { n: 5, colors: [art.PAL.gold, '#fff'], speed: [30, 90], life: [0.3, 0.6], size: [1.5, 3], gravity: 60, shape: 'star' });
      return;
    }
    if (t.locked) { // закреплённая подсказкой плитка уже стоит верно
      t.wig = 1;
      game.audio.sfx('tap');
      bearMood = 'oops'; bearT = 0.7;
      return;
    }
    const off = spinOffset(t);
    t.k = (t.k + 1) & 3;
    t.a0 = off - HALF_PI;
    t.at = 0;
    t.dur = 0.22;
    t.spin = true;
    game.audio.sfx('rotate');
    game.audio.vibrate(8);
    recompute();
  }

  // Подсказка: ставит на место одну неверную плитку (ближайшую к розетке по проводу) и закрепляет её
  function useHint() {
    let best = null;
    for (const t of tiles) if (isWrong(t) && (!best || t.depth < best.depth)) best = t;
    helpPress = 1;
    if (!best) return;
    const n = turnsNeeded(best);
    const off = spinOffset(best);
    best.k = (best.k + n) & 3;
    best.a0 = off - n * HALF_PI;
    best.at = 0;
    best.dur = 0.3 + n * 0.07;
    best.spin = true;
    best.locked = true;
    best.flash = 1;
    game.audio.sfx('magic');
    game.audio.vibrate(15);
    spark(best.x, best.y, { n: 10, colors: [art.PAL.gold, '#fff'], speed: [40, 130], life: [0.4, 0.8], size: [2, 4], gravity: 40, shape: 'star' });
    bearMood = 'wow'; bearT = 0.8;
    recompute();
  }

  function helpRect() {
    return { x: W / 2, y: game.h - 46, w: helpW, h: 46 };
  }

  function celebrate() {
    won = true;
    winT = 0;
    burstI = 0;
    game.audio.sfx('star');
    game.audio.vibrate(30);
    bearMood = 'wow'; bearT = 99;
  }

  // ---------- рисование ----------
  function wirePath(ctx, type, e, r) {
    ctx.beginPath();
    if (type === 'end') {
      ctx.moveTo(0, -e); ctx.lineTo(0, -r * 1.5);
    } else if (type === 'straight') {
      ctx.moveTo(0, -e); ctx.lineTo(0, e);
    } else if (type === 'corner') {
      const q = e * 0.5;
      ctx.moveTo(0, -e); ctx.lineTo(0, -q); ctx.quadraticCurveTo(0, 0, q, 0); ctx.lineTo(e, 0);
    } else {
      ctx.moveTo(0, -e); ctx.lineTo(0, e); ctx.moveTo(0, 0); ctx.lineTo(e, 0);
    }
  }

  function bulbPath(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.85);
    ctx.bezierCurveTo(-r * 1.3, -r * 0.25, -r * 0.95, r * 0.95, 0, r * 1.3);
    ctx.bezierCurveTo(r * 0.95, r * 0.95, r * 1.3, -r * 0.25, r * 0.42, -r * 0.85);
    ctx.closePath();
  }

  function drawPanel(ctx, t, sc) {
    const s = L.size, r = s * 0.17, g = t.g;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.scale(sc, sc);
    art.roundRect(ctx, -s / 2, -s / 2, s, s, r);
    ctx.fillStyle = COL.panel;
    ctx.fill();
    if (g > 0.01) { ctx.globalAlpha = 0.1 * g; ctx.fillStyle = COL.warm; ctx.fill(); ctx.globalAlpha = 1; }
    if (t.flash > 0) { ctx.globalAlpha = t.flash * 0.45; ctx.fillStyle = '#fff3cf'; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = COL.line;
    ctx.stroke();
    if (g > 0.01) { ctx.globalAlpha = 0.4 * g; ctx.strokeStyle = COL.warm; ctx.stroke(); ctx.globalAlpha = 1; }
    if (t.locked || t.src) { // закреплённые и розетка — в золотой рамке
      ctx.lineWidth = 2;
      ctx.globalAlpha = t.src ? 0.9 : 0.75;
      ctx.strokeStyle = art.PAL.gold;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    art.roundRect(ctx, -s / 2 + 3, -s / 2 + 3, s - 6, s * 0.4, r - 3);
    ctx.fillStyle = COL.sheen;
    ctx.fill();
    if (t.locked) { // золотая кнопка-гвоздик в углу
      const px = -s / 2 + 12, py = -s / 2 + 12;
      ctx.fillStyle = '#a5701f';
      art.circle(ctx, px, py + 0.8, 4.6);
      ctx.fillStyle = art.PAL.gold;
      art.circle(ctx, px, py, 4.2);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      art.circle(ctx, px - 1.3, py - 1.3, 1.3);
    }
    if (t.src) { // молния в углу: здесь ток
      const bx = s / 2 - 13, by = -s / 2 + 14, k = 1.05;
      ctx.fillStyle = art.PAL.gold;
      ctx.beginPath();
      ctx.moveTo(bx + 2 * k, by - 7 * k); ctx.lineTo(bx - 4.5 * k, by + 1 * k); ctx.lineTo(bx - 0.5 * k, by + 1 * k);
      ctx.lineTo(bx - 2 * k, by + 7 * k); ctx.lineTo(bx + 4.5 * k, by - 1 * k); ctx.lineTo(bx + 0.5 * k, by - 1 * k);
      ctx.closePath();
      ctx.fill();
    }
    if (t.flash > 0) { // расходящееся кольцо подсказки
      const k = 1 - t.flash;
      ctx.globalAlpha = t.flash * 0.9;
      ctx.lineWidth = 3;
      ctx.strokeStyle = art.PAL.gold;
      art.roundRect(ctx, -s / 2 - k * 10, -s / 2 - k * 10, s + k * 20, s + k * 20, r + k * 8);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawWire(ctx, t, sc, wave, amp) {
    const s = L.size, e = s / 2, cw = s * 0.115, R = s * 0.185, g = t.g;
    const ang = (t.base + t.k) * HALF_PI + spinOffset(t) + Math.sin(t.wig * 22) * t.wig * 0.12;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.scale(sc, sc);
    ctx.rotate(ang);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    wirePath(ctx, t.type, e, t.src ? 0 : R);
    ctx.strokeStyle = COL.shadow;
    ctx.lineWidth = cw + 4;
    ctx.stroke();
    if (g > 0.01) {
      const a = g * (0.2 + 0.3 * amp * wave);
      ctx.globalCompositeOperation = 'lighter'; // свет складывается, а не красит стекло в коричневый
      ctx.strokeStyle = COL.halo;
      ctx.globalAlpha = a * 0.5;
      ctx.lineWidth = cw + 14 + 6 * amp * wave;
      ctx.stroke();
      ctx.globalAlpha = Math.min(1, a * 1.1);
      ctx.lineWidth = cw + 6;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.strokeStyle = COL.cordOff;
    ctx.lineWidth = cw;
    ctx.stroke();
    if (g > 0.01) { ctx.globalAlpha = g; ctx.strokeStyle = COL.cordOn; ctx.stroke(); ctx.globalAlpha = 1; }
    if (g < 0.99) { // витой шнур: пунктирный блик, пока тока нет
      ctx.globalAlpha = 1 - g;
      ctx.setLineDash(DASH);
      ctx.strokeStyle = COL.coreOff;
      ctx.lineWidth = cw * 0.32;
      ctx.stroke();
      ctx.setLineDash(NO_DASH);
      ctx.globalAlpha = 1;
    }
    if (g > 0.01) {
      ctx.globalAlpha = g;
      ctx.strokeStyle = COL.coreOn;
      ctx.lineWidth = cw * (0.44 + 0.1 * amp * wave);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (t.type === 'tee') { // узелок-разветвитель
      ctx.fillStyle = COL.shadow;
      art.circle(ctx, 0, 0, cw * 0.95);
      ctx.fillStyle = COL.cordOff;
      art.circle(ctx, 0, 0, cw * 0.78);
      if (g > 0.01) { ctx.globalAlpha = g; ctx.fillStyle = COL.cordOn; art.circle(ctx, 0, 0, cw * 0.78); ctx.globalAlpha = 1; }
      ctx.fillStyle = COL.coreOff;
      art.circle(ctx, 0, 0, cw * 0.3);
      if (g > 0.01) { ctx.globalAlpha = g; ctx.fillStyle = COL.coreOn; art.circle(ctx, 0, 0, cw * 0.34); ctx.globalAlpha = 1; }
    }

    if (t.bulb >= 0) {
      const tw = won ? 0.78 + 0.22 * Math.sin(game.t * 3.1 + t.ph) : 0.92 + 0.08 * Math.sin(game.t * 2.3 + t.ph);
      if (g > 0.01) {
        const gr = R * (5.2 + 1.6 * amp * wave);
        ctx.globalAlpha = g * tw * 0.9;
        ctx.drawImage(t.sprite, -gr / 2, R * 0.25 - gr / 2, gr, gr);
        ctx.globalAlpha = 1;
      }
      // патрон
      ctx.fillStyle = COL.shadow;
      art.roundRect(ctx, -R * 0.62, -R * 1.62, R * 1.24, R * 0.92, 3);
      ctx.fill();
      ctx.fillStyle = COL.capOff;
      art.roundRect(ctx, -R * 0.5, -R * 1.52, R, R * 0.74, 2.5);
      ctx.fill();
      if (g > 0.01) { ctx.globalAlpha = g; ctx.fillStyle = COL.capOn; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.fillStyle = 'rgba(8,12,40,.3)';
      ctx.fillRect(-R * 0.5, -R * 1.28, R, 1.4);
      ctx.fillRect(-R * 0.5, -R * 1.02, R, 1.4);
      // колба
      bulbPath(ctx, R);
      ctx.fillStyle = t.colorOff;
      ctx.fill();
      if (g > 0.01) { ctx.globalAlpha = g * (0.85 + 0.15 * tw); ctx.fillStyle = t.color; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(6,10,36,.5)';
      ctx.stroke();
      if (g > 0.01) {
        ctx.globalAlpha = g * 0.75 * tw;
        ctx.fillStyle = t.colorLight;
        art.ellipse(ctx, 0, R * 0.32, R * 0.5, R * 0.62);
        ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = 0.3 + 0.5 * g;
      ctx.fillStyle = '#fff';
      art.ellipse(ctx, -R * 0.42, -R * 0.05, R * 0.15, R * 0.33, 0.35);
      ctx.globalAlpha = 1;
    }

    if (t.src) { // розетка: всегда «смотрит» прямо, провод выходит из-под неё
      ctx.rotate(-ang);
      const b = s * 0.5, pulse = 0.5 + 0.5 * Math.sin(game.t * 3);
      const gr = b * (2.3 + 0.3 * pulse + 0.6 * amp * wave);
      ctx.globalAlpha = 0.75 + 0.25 * pulse;
      ctx.drawImage(glowSprite(art.PAL.goldDeep), -gr / 2, -gr / 2, gr, gr);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#b06c18';
      art.roundRect(ctx, -b / 2, -b / 2 + 3, b, b, b * 0.24);
      ctx.fill();
      ctx.fillStyle = '#ffe7ad';
      art.roundRect(ctx, -b / 2, -b / 2, b, b, b * 0.24);
      ctx.fill();
      ctx.fillStyle = '#f3c873';
      art.circle(ctx, 0, 0, b * 0.33);
      ctx.fillStyle = '#fff6dc';
      art.circle(ctx, 0, -1, b * 0.3);
      ctx.fillStyle = art.PAL.ink;
      art.circle(ctx, -b * 0.13, 0, b * 0.062);
      art.circle(ctx, b * 0.13, 0, b * 0.062);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      art.ellipse(ctx, -b * 0.26, -b * 0.34, b * 0.12, b * 0.05, -0.5);
    }
    ctx.restore();
  }

  function drawHelp(ctx, h) {
    if (helpA <= 0.01) return;
    const r = helpRect();
    ctx.font = `700 16px ${FONT}`;
    helpW = Math.max(150, Math.ceil(ctx.measureText(S.help).width) + 70);
    const bw = helpW, bh = r.h;
    const sc = ease.back(clamp(helpA, 0, 1)) * (1 + Math.sin(game.t * 3.2) * 0.02) * (1 - helpPress * 0.06);
    ctx.save();
    ctx.translate(r.x, r.y + helpPress * 3);
    ctx.scale(sc, sc);
    ctx.globalAlpha = clamp(helpA * 1.5, 0, 1);
    ctx.fillStyle = 'rgba(10,20,55,.25)';
    art.roundRect(ctx, -bw / 2 + 2, -bh / 2 + 9, bw - 4, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#c47a1c';
    art.roundRect(ctx, -bw / 2, -bh / 2 + 4 - helpPress * 3, bw, bh, bh / 2);
    ctx.fill();
    if (!helpGrad) {
      helpGrad = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
      helpGrad.addColorStop(0, '#ffe7ad');
      helpGrad.addColorStop(0.45, art.PAL.gold);
      helpGrad.addColorStop(1, art.PAL.goldDeep);
    }
    ctx.fillStyle = helpGrad;
    art.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    art.roundRect(ctx, -bw / 2 + 8, -bh / 2 + 4, bw - 16, bh * 0.3, bh * 0.15);
    ctx.fill();
    // значок-искорка и подпись
    const tw = bw - 70;
    ctx.fillStyle = '#fff';
    art.starPath(ctx, -tw / 2 - 9, 0, 9, game.t * 0.8, 4, 0.38);
    ctx.fill();
    ctx.fillStyle = art.PAL.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(S.help, 11, 1);
    ctx.restore();
  }

  return {
    enter() {
      snow = new art.Snow(46, true);
      snowFront = new art.Snow(12);
      parts = new art.Particles();
      const r = seeded(2027);
      forest = { far: [], near: [] };
      for (let i = 0; i < 14; i++) forest.far.push({ x: -14 + i * 32 + r() * 16, s: 0.15 + r() * 0.13, dy: r() * 8 });
      forest.near = [
        { x: -6, s: 0.46, dy: 8 }, { x: 46, s: 0.25, dy: 16 },
        { x: W + 8, s: 0.5, dy: 6 }, { x: W - 50, s: 0.28, dy: 18 },
      ];
      build();
      L.h = -1;
      layout(game.h);
    },

    start() {
      started = true;
      playT = 0;
      litShown = -1;
      showHud();
      game.ui.hint(S.hint, 3000);
    },

    update(dt) {
      layout(game.h);
      snow.update(dt, 0.12);
      snowFront.update(dt, 0.18);
      parts.update(dt);
      helpPress = Math.max(0, helpPress - dt * 6);
      if (bearT > 0 && bearT < 50) { bearT -= dt; if (bearT <= 0) bearMood = 'happy'; }
      if (!started) return;

      let spun = false, allShown = true;
      for (const t of tiles) {
        if (t.press > 0) t.press = Math.max(0, t.press - dt * 6);
        if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 1.5);
        if (t.wig > 0) t.wig = Math.max(0, t.wig - dt * 3);
        if (t.spin) {
          t.at += dt / t.dur;
          if (t.at >= 1) { t.at = 1; t.spin = false; spun = true; }
        }
      }
      if (spun) recompute(); // провод встал на место — ток бежит дальше

      for (const t of tiles) {
        if (t.on && !t.shown) {
          t.delay -= dt;
          if (t.delay <= 0) {
            t.shown = true;
            if (t.bulb >= 0) { // лампочка загорелась
              game.audio.sfx('light', t.bulb);
              spark(t.x, t.y, { n: 9, colors: [t.color, '#fff'], speed: [40, 120], life: [0.35, 0.75], size: [2, 3.6], gravity: 50, shape: 'star' });
              showHud();
              if (!solved && bearT < 50) { bearMood = 'wow'; bearT = 0.6; }
            }
          }
        }
        const target = t.shown ? 1 : 0;
        t.g += (target - t.g) * Math.min(1, dt * (target ? 12 : 16));
        if (!t.shown) allShown = false;
      }

      if (!solved) {
        playT += dt;
        if (playT >= HELP_AFTER) helpA = Math.min(1, helpA + dt * 2.6);
      } else {
        helpA = Math.max(0, helpA - dt * 4);
        if (!won && allShown) celebrate();
      }

      if (won) {
        winT += dt;
        wavePh += dt * lerp(11, 2.6, clamp(winT / 1.8, 0, 1));
        // искры по очереди вдоль гирлянды
        while (burstI < CELLS && winT > burstI * 0.045) {
          const t = tiles[burstI++];
          if (t.bulb >= 0) {
            spark(t.x, t.y, { n: 12, colors: [t.color, '#fff', art.PAL.gold], speed: [60, 190], life: [0.5, 1.1], size: [2, 4.2], gravity: 70, shape: 'star' });
          } else if (t.src) {
            spark(t.x, t.y, { n: 14, colors: [art.PAL.gold, '#fff'], speed: [50, 160], life: [0.5, 1], size: [2, 4], gravity: 60, shape: 'star' });
          }
        }
        if (winT >= 1.05 && !doneCalled) { doneCalled = true; done(); }
        // спокойное мерцание после победы
        idleT -= dt;
        if (idleT <= 0 && winT > 1.2) {
          idleT = rand(0.25, 0.5);
          const t = tiles[Math.floor(Math.random() * CELLS)];
          if (t.bulb >= 0 && parts.count < 50) {
            spark(t.x + rand(-10, 10), t.y + rand(-10, 10), { n: 2, colors: [t.color, '#fff'], speed: [10, 40], life: [0.5, 1], size: [1.6, 3], gravity: -14, shape: 'star' });
          }
        }
      } else {
        wavePh += dt * 4;
      }
    },

    draw(ctx, w, h) {
      layout(h);
      const time = game.t;
      art.drawSky(ctx, w, h, time, { moonX: w * 0.8, moonY: clamp(L.y0 - 26, 58, 98), moonR: 17 });

      // лес и снег
      for (const p of forest.far) art.drawPine(ctx, p.x, h - 62 + p.dy + h * p.s * 0.12, h * p.s, FAR_PINE);
      art.drawHill(ctx, w, h, h - 74, 6, 11, '#8ea2d6');
      snow.draw(ctx, w, h);
      for (const p of forest.near) art.drawPine(ctx, p.x, h - 50 + p.dy, h * p.s, MID_PINE);
      art.drawHill(ctx, w, h, h - 52, 7, 23, art.PAL.snowShade);
      art.drawHill(ctx, w, h, h - 30, 6, 31, art.PAL.snow);

      // медвежонок наблюдает из угла
      const hop = won ? Math.abs(Math.sin(winT * 7)) * 9 * Math.max(0.25, 1 - winT * 0.4) : 0;
      art.drawBear(ctx, 46, h - 20 - hop, 0.74, { t: time, dir: 1, mood: won && winT > 1.4 ? 'happy' : bearMood, arms: won || bearMood === 'wow' ? 'up' : 'down' });
      drawOwlPerch(ctx, h, L.y0, time);

      const amp = won ? lerp(1, 0.3, clamp(winT / 1.8, 0, 1)) : 0.12;
      if (won) { // тёплое зарево от зажжённой гирлянды
        const gr = L.step * 6.4, a = 0.16 + 0.1 * amp;
        ctx.globalAlpha = a;
        ctx.drawImage(glowSprite(art.PAL.goldDeep), W / 2 - gr / 2, L.y0 + L.step * 2 - gr / 2, gr, gr);
        ctx.globalAlpha = 1;
      }

      for (const t of tiles) {
        const wave = 0.5 + 0.5 * Math.sin(wavePh - t.dist * 0.55);
        const sc = 1 - t.press * 0.05 + (won ? 0.045 * amp * wave : 0) + (t.flash > 0 ? 0.05 * t.flash : 0);
        t.sc = sc;
        t.wave = wave;
        if (!t.spin) drawPanel(ctx, t, sc);
      }
      for (const t of tiles) if (t.spin) drawPanel(ctx, t, t.sc);
      for (const t of tiles) if (!t.spin) drawWire(ctx, t, t.sc, t.wave, amp);
      for (const t of tiles) if (t.spin) drawWire(ctx, t, t.sc * 1.04, t.wave, amp);

      parts.draw(ctx);
      snowFront.draw(ctx, w, h);
      drawHelp(ctx, h);
    },

    pointer(type, x, y) {
      if (type !== 'down' || !started || solved) return;
      layout(game.h);
      if (helpA > 0.5) {
        const r = helpRect();
        if (Math.abs(x - r.x) <= r.w / 2 + 8 && Math.abs(y - r.y) <= r.h / 2 + 10) { useHint(); return; }
      }
      const c = Math.floor((x - L.x0 + L.gap / 2) / L.step);
      const r = Math.floor((y - L.y0 + L.gap / 2) / L.step);
      if (c < 0 || r < 0 || c >= N || r >= N) return;
      tapTile(tiles[r * N + c]);
    },

    exit() {
      tiles = [];
      parts = null;
      helpGrad = null;
    },

    // Для автотестов: снимок состояния (только чтение)
    debug() {
      const r = helpRect();
      return {
        size: L.size, x0: L.x0, y0: L.y0, bottom: L.y0 + L.size * N + L.gap * (N - 1), h: game.h,
        lit: countLit(true), max: bulbMax, solved, won, playT: Math.round(playT * 10) / 10,
        wrong: tiles.filter(isWrong).length, parts: parts ? parts.count : 0,
        help: { x: r.x, y: r.y, w: r.w, visible: helpA > 0.5 },
        tiles: tiles.map((t) => ({
          i: t.i, x: Math.round(t.x), y: Math.round(t.y), type: t.type, src: t.src, need: turnsNeeded(t), on: t.on, locked: t.locked,
        })),
      };
    },
  };
}
