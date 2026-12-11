// Этап 1 «Звездопад»: Мишка с корзинкой ловит 12 золотых звёзд на снежной поляне.
// Проиграть нельзя: снежок в корзинке — просто смешно, пропущенная звезда тихо гаснет в снегу,
// а если звёзды долго не ловятся, они сами начинают тянуться к корзинке.
import { W, clamp, lerp, rand, pick, ease, seeded } from '../core.js';
import * as art from '../art.js';
import { drawBunny } from '../chars.js';
import { fmt } from '../strings.js';

const MAX = 12;
const BS = 1.3;            // масштаб Мишки
const RIM = 22;            // высота края корзинки над лапами (в единицах Мишки, до масштаба)
const RIM_HW = 24;         // половина ширины края корзинки (в тех же единицах)
const CATCH_HW = RIM_HW * BS + 11; // щедрая половина ширины ловли на экране
const MIN_X = 34, MAX_X = W - 34;
const STAR_R = 12;
const IN_R = 6.2;          // звезда внутри корзинки (в единицах Мишки)
const BUNNY_X = 66;        // где сидит Зайка (слева, у ёлок)

// Места звёзд в корзинке относительно центра края: [x, y (вниз глубже), поворот]
const SLOTS = [
  [-6, 3, 0.2], [7, 3.5, -0.3], [-16, 2, -0.5], [16, 2.5, 0.45],
  [0, -2, 0.1], [-11, -2.5, 0.5], [11, -2, -0.2],
  [-5, -7, -0.35], [6, -7.5, 0.3], [-15, -5.5, 0.15], [16, -6, -0.45],
  [0, -12, 0],
];
const SLOT_ORDER = SLOTS.map((_, i) => i).sort((a, b) => SLOTS[a][1] - SLOTS[b][1]);

// Та же формула, что в art.drawHill: чтобы ставить Мишку и ёлки точно на склон.
function hillFn(seed, amp) {
  const r = seeded(seed);
  const ph = r() * 10, ph2 = r() * 10;
  return (x, y0) => y0 + Math.sin(x * 0.012 + ph) * amp + Math.sin(x * 0.031 + ph2) * amp * 0.35;
}
const HILL_BACK = hillFn(3, 12);
const HILL_MID = hillFn(5, 10);
const HILL_FRONT = hillFn(9, 7);

const ground = (h) => h - clamp(h * 0.15, 92, 130);       // линия, где стоит Мишка
const footY = (x, h) => HILL_FRONT(x, ground(h) - 14) + 14;

// Одно готовое пятно света вместо нового градиента на каждую звезду в каждом кадре.
let glowSprite = null;
function glowAt(ctx, x, y, rx, a, ry = rx) {
  if (a <= 0 || rx <= 0) return;
  if (!glowSprite) {
    glowSprite = document.createElement('canvas');
    glowSprite.width = glowSprite.height = 128;
    const c = glowSprite.getContext('2d');
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,224,150,1)');
    g.addColorStop(0.35, 'rgba(255,205,120,.42)');
    g.addColorStop(1, 'rgba(255,190,100,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(glowSprite, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 1;
}

// ---------- корзинка (в единицах Мишки, начало координат — под лапами) ----------
function basketBack(ctx) {
  ctx.fillStyle = '#56311a';
  art.ellipse(ctx, 0, -RIM, RIM_HW, 6.5);
  ctx.strokeStyle = '#a66d35';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, -RIM, RIM_HW, 6.5, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
}

function basketFront(ctx) {
  ctx.beginPath();
  ctx.ellipse(0, -RIM, RIM_HW, 6.5, 0, Math.PI, 0, true);
  ctx.lineTo(19, -RIM + 13);
  ctx.quadraticCurveTo(18, -RIM + 19.6, 0, -RIM + 20);
  ctx.quadraticCurveTo(-18, -RIM + 19.6, -19, -RIM + 13);
  ctx.closePath();
  ctx.fillStyle = '#bd8043';
  ctx.fill();
  ctx.save();
  ctx.clip();
  // плетение: прутья и пояски
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(96,55,24,.55)';
  ctx.lineWidth = 1;
  for (let x = -21; x <= 21; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, -RIM);
    ctx.lineTo(x * 0.8, -RIM + 22);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8f5a2a';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 3; i++) {
    const yy = -RIM + 6.5 + i * 4.6;
    ctx.beginPath();
    ctx.moveTo(-26, yy);
    ctx.quadraticCurveTo(0, yy + 7, 26, yy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,228,175,.16)';
  ctx.fillRect(-22, -RIM, 9, 30);
  ctx.fillStyle = 'rgba(60,30,12,.18)';
  ctx.fillRect(11, -RIM, 14, 30);
  ctx.restore();
  // край
  ctx.strokeStyle = '#e6b06c';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, -RIM, RIM_HW, 6.5, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,205,.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -RIM - 0.6, RIM_HW - 1, 6, 0, 0.55 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();
}

function paws(ctx) {
  for (const sx of [-1, 1]) {
    ctx.fillStyle = art.PAL.furDark;
    art.ellipse(ctx, sx * (RIM_HW + 0.5), -RIM + 1.6, 5.6, 4.8, sx * 0.35);
    ctx.fillStyle = art.PAL.fur;
    art.ellipse(ctx, sx * (RIM_HW + 0.5), -RIM + 0.8, 5.2, 4.3, sx * 0.35);
  }
}

// Звезда в корзинке: с тёмно-золотой каёмкой, чтобы в куче каждая читалась отдельно.
const PILE_COLORS = ['#ffd98a', '#ffe8b4', '#ffc661'];
function pileStar(ctx, x, y, r, rot, color) {
  ctx.lineJoin = 'round';
  art.starPath(ctx, x, y + r * 0.08, r, -Math.PI / 2 + rot);
  ctx.fillStyle = ctx.strokeStyle = '#c4812a';
  ctx.lineWidth = r * 0.52;
  ctx.fill();
  ctx.stroke();
  art.drawStar(ctx, x, y, r, { glowA: 0, rot, color });
}

// Хвост падающей звезды: два сужающихся лучика без градиентов.
function starTail(ctx, x, y, len) {
  ctx.fillStyle = 'rgba(255,214,140,.26)';
  ctx.beginPath();
  ctx.moveTo(x - 8, y); ctx.lineTo(x, y - len); ctx.lineTo(x + 8, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,.3)';
  ctx.beginPath();
  ctx.moveTo(x - 4, y); ctx.lineTo(x, y - len * 0.72); ctx.lineTo(x + 4, y);
  ctx.closePath();
  ctx.fill();
}

function drawSnowball(ctx, x, y, r, vy) {
  ctx.fillStyle = '#fff';
  for (let k = 1; k <= 3; k++) {
    ctx.globalAlpha = 0.22 - k * 0.055;
    art.circle(ctx, x + Math.sin(y * 0.05 + k) * 2, y - k * vy * 0.05, r * (0.62 - k * 0.12));
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = art.PAL.snowDeep;
  art.circle(ctx, x, y, r + 1);
  ctx.fillStyle = art.PAL.snowShade;
  art.circle(ctx, x, y, r);
  ctx.fillStyle = art.PAL.snow;
  art.circle(ctx, x - r * 0.15, y - r * 0.2, r * 0.82);
  ctx.fillStyle = '#fff';
  art.ellipse(ctx, x - r * 0.38, y - r * 0.44, r * 0.24, r * 0.16, -0.6);
}

export default function create(game, done, opts) {
  const S = game.T.stages.catch;
  const PAL = art.PAL;
  const snowFar = new art.Snow(26, true);
  const snowNear = new art.Snow(20);
  const parts = new art.Particles();

  let started = false, won = false, finished = false;
  let n = 0;               // поймано звёзд
  let time = 0;            // секунд игры
  let winT = 0;            // секунд после победы
  let burst2 = false;
  let side = 1;            // с какой стороны Мишка ставит корзинку после победы
  let missStreak = 0, lastStarX = W / 2;
  let nextStar = 0.6, nextBall = 5.5;
  let pulse = 0, kick = 0, idleSpark = 0;
  let bunnyHop = 0;        // секунд осталось прыгать Зайке (радуется каждой пойманной звезде)
  const bear = { x: W / 2, target: W / 2, vx: 0, dir: 1, walk: 0, oops: 0, joy: 0 };
  const keys = { l: false, r: false };
  const items = [];        // падают: { kind, x, y, py, vy, ph, off, tr }
  const landed = [];       // упавшие мимо звёзды догорают в снегу: { x, y, t, rot }
  const slotT = new Array(MAX).fill(1);   // 0..1 — как далеко звезда «провалилась» в корзинку
  const slotFrom = SLOTS.map(() => [0, 0]);

  // искорки на снегу и ёлки по краям — один раз, без дрожания
  const rnd = seeded(2027);
  const twinkles = [];
  for (let i = 0; i < 18; i++) twinkles.push({ x: rnd() * W, d: 4 + rnd() * 90, p: rnd() * 6.28, sp: 1.2 + rnd() * 2.2 });
  const PINES_BACK = [[20, 74, 0.9], [60, 50, 0.85], [102, 34, 0.75], [296, 36, 0.75], [336, 56, 0.85], [374, 82, 0.9]];
  const PINES_MID = [[2, 120, 1], [390, 110, 1]];

  const setKey = (k, v) => {
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.l = v;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.r = v;
  };
  const onKeyUp = (e) => setKey(e.key, false);
  const onBlur = () => { keys.l = keys.r = false; };

  const rimY = (x, h) => footY(x, h) - RIM * BS;
  const hud = () => game.ui.hud(fmt(S.hud, { n, max: MAX }));

  function spawnStar(h, p, assist) {
    const range = lerp(150, 34, assist);
    let x = bear.x + rand(-range, range);
    if (n === 0 && time < 3) x = bear.x + pick([-1, 1]) * rand(50, 90); // первая — рядом: короткое понятное движение
    if (x < 38) x = 38 + (38 - x) * 0.6;
    if (x > W - 38) x = W - 38 - (x - (W - 38)) * 0.6;
    x = clamp(x, lastStarX - 170, lastStarX + 170);
    x = clamp(x, 38, W - 38);
    lastStarX = x;
    const y0 = -18;
    items.push({ kind: 'star', x, y: y0, py: y0, vy: (rimY(x, h) - y0) / lerp(2.9, 2.2, p), ph: rand(6.28), off: rand(2, 11), tr: 0 });
  }

  function spawnBall(h) {
    // подальше от звёзд, чтобы снежок не заслонял добычу
    let best = W / 2, bestD = -1;
    for (let k = 0; k < 4; k++) {
      const x = rand(40, W - 40);
      let d = 999;
      for (const it of items) if (it.kind === 'star') d = Math.min(d, Math.abs(it.x - x));
      if (d > bestD) { bestD = d; best = x; }
    }
    const y0 = -18;
    items.push({ kind: 'ball', x: best, y: y0, py: y0, vy: (rimY(best, h) - y0) / 2.5, ph: rand(6.28), off: rand(2, 11), tr: 0 });
  }

  function catchStar(it, fy) {
    n++;
    missStreak = Math.max(0, missStreak - 1);
    slotFrom[n - 1][0] = clamp((it.x - bear.x) / BS, -RIM_HW - 8, RIM_HW + 8);
    slotFrom[n - 1][1] = Math.min((it.y - fy) / BS, -RIM - 5);
    slotT[n - 1] = 0;
    pulse = 1; kick = 1; bear.joy = 0.35; bear.oops = 0;
    bunnyHop = 0.5;
    game.audio.sfx('catch', n);
    game.audio.vibrate(10);
    parts.emit(it.x, it.y, {
      n: 7, shape: 'star', colors: [PAL.gold, '#fff', PAL.goldDeep], speed: [50, 130], life: [0.35, 0.7],
      size: [2, 4.2], gravity: 90, angle: -Math.PI / 2, spread: Math.PI * 1.3,
    });
    hud();
    if (n >= MAX) win(fy);
  }

  function catchBall(it) {
    bear.oops = 0.85; bear.joy = 0; kick = 1.6;
    game.shake = 3;
    game.audio.sfx('puff');
    parts.emit(it.x, it.y, {
      n: 14, shape: 'snow', colors: ['#fff', PAL.snow, PAL.ice], speed: [40, 150], life: [0.4, 0.85],
      size: [1.6, 3.6], gravity: 260, angle: -Math.PI / 2, spread: Math.PI * 1.25,
    });
  }

  function win(fy) {
    won = true;
    winT = 0;
    keys.l = keys.r = false;
    bear.target = bear.x;
    side = bear.x < W / 2 ? 1 : -1;
    for (const it of items) {
      parts.emit(it.x, it.y, {
        n: 4, shape: it.kind === 'star' ? 'star' : 'snow', colors: it.kind === 'star' ? [PAL.gold, '#fff'] : ['#fff'],
        speed: [20, 70], life: [0.4, 0.8], size: [1.6, 3.2], gravity: 60,
      });
    }
    items.length = 0;
    game.shake = 5;
    game.audio.sfx('star');
    parts.emit(bear.x, fy - RIM * BS, {
      n: 34, shape: 'star', colors: [PAL.gold, '#fff', PAL.goldDeep, PAL.pink], speed: [110, 300], life: [0.7, 1.3],
      size: [2.4, 5], gravity: 190, angle: -Math.PI / 2, spread: Math.PI * 0.95, drag: 1.2,
    });
  }

  return {
    enter() {
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
    },

    start() {
      if (started) return;
      started = true;
      hud();
      game.ui.hint(S.hint, 3000);
    },

    update(dt) {
      const h = game.h;
      snowFar.update(dt, 0.1);
      snowNear.update(dt, 0.18);
      parts.update(dt);
      pulse = Math.max(0, pulse - dt * 2.6);
      kick = Math.max(0, kick - dt * 6);
      bunnyHop = Math.max(0, bunnyHop - dt);
      bear.oops = Math.max(0, bear.oops - dt);
      bear.joy = Math.max(0, bear.joy - dt);
      for (let i = 0; i < n; i++) if (slotT[i] < 1) slotT[i] = Math.min(1, slotT[i] + dt / 0.32);
      for (let i = landed.length - 1; i >= 0; i--) {
        landed[i].t += dt;
        if (landed[i].t > 1.7) landed.splice(i, 1);
      }

      // Мишка плавно идёт за пальцем
      if (started && !won) {
        const kd = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
        if (kd) bear.target = clamp(bear.target + kd * 330 * dt, MIN_X, MAX_X);
      }
      const px = bear.x;
      bear.x += (bear.target - bear.x) * (1 - Math.exp(-dt * 16));
      const v = dt > 0 ? (bear.x - px) / dt : 0;
      bear.vx = lerp(bear.vx, v, 1 - Math.exp(-dt * 12));
      bear.walk = clamp(Math.abs(bear.vx) / 90, 0, 1);
      if (bear.walk < 0.06) bear.walk = 0;
      if (Math.abs(bear.vx) > 30) bear.dir = bear.vx > 0 ? 1 : -1;

      if (started && !won) {
        time += dt;
        const p = n / MAX;
        // помощь: после промахов и после 18-й секунды звёзды всё сильнее тянутся к корзинке
        const assist = clamp(Math.max(missStreak * 0.34, (time - 18) / 10), 0, 1);
        nextStar -= dt;
        if (nextStar <= 0) {
          spawnStar(h, p, assist);
          nextStar = lerp(2.0, 1.4, p) * rand(0.92, 1.08) * (assist > 0.6 ? 0.85 : 1);
        }
        nextBall -= dt;
        if (nextBall <= 0) {
          spawnBall(h);
          nextBall = rand(3.2, 4.6);
        }

        const fy = footY(bear.x, h);
        const rim = fy - RIM * BS;
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.py = it.y;
          it.y += it.vy * dt;
          it.ph += dt;
          const dx = bear.x - it.x;
          if (it.kind === 'star') {
            let pull = assist * 170;
            if (rim - it.y < 80 && Math.abs(dx) < 76) pull = Math.max(pull, 60); // у самого края корзинки чуть примагничиваем
            if (pull > 0 && it.y > 64 && it.y < rim + 6) it.x += clamp(dx, -pull * dt, pull * dt);
            it.x += Math.cos(it.ph * 1.7) * 5 * dt;
            it.tr -= dt;
            if (it.tr <= 0 && it.y > 30 && parts.count < 120) {
              it.tr = 0.09;
              parts.emit(it.x + rand(-6, 6), it.y - 8, {
                n: 1, colors: [PAL.gold, '#fff'], speed: [4, 22], life: [0.35, 0.6], size: [1.6, 3], gravity: 18, shape: 'star',
              });
            }
          }
          const help = it.kind === 'star' ? assist : 0;   // с помощью корзинка ловит шире и чуть раньше
          if (it.y >= rim - 14 - help * 36 && it.py <= rim + 8 && Math.abs(it.x - bear.x) <= CATCH_HW + help * 16) {
            items.splice(i, 1);
            if (it.kind === 'star') catchStar(it, fy); else catchBall(it);
            if (won) break;
            continue;
          }
          const ly = footY(it.x, h) + it.off;
          if (it.y >= ly) {
            items.splice(i, 1);
            if (it.kind === 'star') {
              missStreak = Math.min(3, missStreak + 1);
              landed.push({ x: it.x, y: ly, t: 0, rot: rand(-0.5, 0.5) });
              parts.emit(it.x, ly - 4, {
                n: 6, shape: 'star', colors: [PAL.gold, '#fff'], speed: [25, 75], life: [0.35, 0.7], size: [1.6, 3.2],
                gravity: 110, angle: -Math.PI / 2, spread: Math.PI * 0.9,
              });
            } else {
              parts.emit(it.x, ly - 3, {
                n: 6, shape: 'snow', colors: ['#fff', PAL.snowShade], speed: [25, 80], life: [0.3, 0.55], size: [1.4, 2.8],
                gravity: 240, angle: -Math.PI / 2, spread: Math.PI * 0.9,
              });
            }
          }
        }
      }

      if (won) {
        winT += dt;
        const bx = bear.x + side * 47 * BS;
        const top = footY(bx, h) - RIM * BS - 8;
        if (!burst2 && winT > 0.3) {
          burst2 = true;
          parts.emit(bx, top, {
            n: 26, shape: 'confetti', colors: art.LIGHTS, speed: [120, 280], life: [0.8, 1.4], size: [2.4, 4],
            gravity: 240, angle: -Math.PI / 2, spread: Math.PI * 0.8, drag: 1.1,
          });
        }
        idleSpark -= dt;
        if (winT > 0.9 && idleSpark <= 0 && parts.count < 110) {
          idleSpark = rand(0.22, 0.4);
          parts.emit(bx + rand(-20, 20), top + rand(-4, 6), {
            n: 1, shape: 'star', colors: [PAL.gold, '#fff'], speed: [18, 46], life: [0.8, 1.4], size: [1.8, 3.4],
            gravity: -22, angle: -Math.PI / 2, spread: 0.9, drag: 0.6,
          });
        }
        if (!finished && winT >= 1.1) {
          finished = true;
          done();
        }
      }
    },

    draw(ctx, w, h) {
      const t = game.t;
      const g = ground(h);

      // ---- пейзаж ----
      art.drawSky(ctx, w, h, t, { moonX: w * 0.79, moonY: Math.max(116, h * 0.17), moonR: 22 });
      snowFar.draw(ctx, w, h);
      art.drawMountains(ctx, w, h, g - 60, clamp(h * 0.24, 140, 210), 11, '#1a2560', true);
      art.drawMountains(ctx, w, h, g - 34, clamp(h * 0.15, 86, 130), 23, '#27347a');
      art.drawHill(ctx, w, h, g - 58, 12, 3, '#8ea5dc');
      for (const [x, size, alpha] of PINES_BACK) art.drawPine(ctx, x, HILL_BACK(x, g - 58) + 6, size, { alpha });
      art.drawHill(ctx, w, h, g - 36, 10, 5, PAL.snowShade);
      for (const [x, size, alpha] of PINES_MID) art.drawPine(ctx, x, HILL_MID(x, g - 36) + 10, size, { alpha });
      // Зайка сидит в сторонке на дальнем сугробе: стесняется, но подпрыгивает от радости за каждую звезду
      const bunnyHappy = won || bunnyHop > 0;
      drawBunny(ctx, BUNNY_X, Math.min(HILL_MID(BUNNY_X, g - 36) + 9, HILL_FRONT(BUNNY_X, g - 14) - 2), 1, {
        t: won ? winT : bunnyHappy ? 0.5 - bunnyHop : t, dir: 1, mood: bunnyHappy ? 'happy' : 'shy',
      });
      art.drawHill(ctx, w, h, g - 14, 7, 9, PAL.snow);
      art.drawHill(ctx, w, h, g + 44, 6, 21, 'rgba(195,211,242,.5)');
      ctx.fillStyle = '#fff';
      for (const s of twinkles) {
        const a = Math.sin(t * s.sp + s.p);
        if (a < 0.35) continue;
        const y = HILL_FRONT(s.x, g - 14) + s.d;
        if (y > h) continue;
        ctx.globalAlpha = (a - 0.35) * 1.3;
        art.circle(ctx, s.x, y, 1.1);
      }
      ctx.globalAlpha = 1;

      // ---- звёзды, упавшие мимо: тихо догорают в снегу ----
      for (const s of landed) {
        const k = 1 - s.t / 1.7;
        glowAt(ctx, s.x, s.y - 3, 26, 0.5 * k, 12);
        ctx.globalAlpha = Math.min(1, k * 1.6);
        art.drawStar(ctx, s.x, s.y - 5 + s.t * 2, 8.5, { glowA: 0, rot: s.rot });
        ctx.globalAlpha = 1;
      }

      // ---- Мишка и корзинка ----
      const fy = footY(bear.x, h);
      const fill = n / MAX;
      const k = won ? ease.out(clamp(winT / 0.4, 0, 1)) : 0;       // корзинка переезжает на снег рядом
      const bx = bear.x + side * 47 * BS * k;
      const by = lerp(fy, footY(bx, h) + 2, k);
      const bob = won ? 0 : (bear.walk ? Math.abs(Math.sin(t * 11)) * -2.2 * bear.walk : Math.sin(t * 2.2) * 0.7) * BS;
      const cy = by + bob + kick * 2.2;                             // низ корзинки на экране
      const rim = cy - RIM * BS;
      const glowK = 1 + pulse * 0.3 + Math.sin(t * 3) * 0.04;

      if (fill > 0) glowAt(ctx, bx, by + 3, (40 + 44 * fill) * glowK, 0.12 + 0.3 * fill, 8 + 6 * fill);
      glowAt(ctx, bx, rim - 4, (34 + 58 * fill) * glowK, 0.05 + 0.5 * fill + pulse * 0.22);

      let mood = 'happy', arms = 'down', hop = 0;
      if (won) {
        const cheer = winT < 2.4 || (winT - 2.4) % 3.4 > 2.9;
        if (cheer) { arms = 'up'; mood = winT < 2.4 ? 'wow' : 'happy'; }
        if (winT < 1.7) hop = -Math.abs(Math.sin(winT * 6.5)) * 10 * (1 - winT / 1.7);
        else if (cheer) hop = -Math.abs(Math.sin(((winT - 2.4) % 3.4 - 2.9) * Math.PI * 2)) * 5;
      } else if (bear.oops > 0) mood = 'oops';
      else if (bear.joy > 0) mood = 'wow';
      art.drawBear(ctx, bear.x, fy + hop, BS, { t, dir: bear.dir, walk: won ? 0 : bear.walk, mood, arms });

      ctx.save();
      ctx.translate(bx, cy);
      ctx.scale(BS, BS);
      if (won) {
        ctx.fillStyle = 'rgba(10,20,55,.22)';
        art.ellipse(ctx, 0, -0.5, 21 * k, 4 * k);
      }
      basketBack(ctx);
      for (const i of SLOT_ORDER) {
        if (i >= n) continue;
        const sl = SLOTS[i];
        const q = slotT[i], e = ease.out(q);
        const sx = lerp(slotFrom[i][0], sl[0], e);
        const sy = lerp(slotFrom[i][1], -RIM + sl[1], e) - Math.sin(q * Math.PI) * 4;
        pileStar(ctx, sx, sy, lerp(STAR_R / BS, IN_R, e), sl[2] * e + Math.sin(t * 1.6 + i) * 0.05, PILE_COLORS[i % 3]);
      }
      basketFront(ctx);
      if (!won) paws(ctx);
      ctx.restore();
      if (fill > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, bx, rim - 3, (20 + 14 * fill) * glowK, 0.05 + 0.1 * fill + pulse * 0.22);
        ctx.restore();
      }

      // ---- то, что падает ----
      for (const it of items) {
        if (it.kind === 'star') {
          glowAt(ctx, it.x, it.y, 38, 0.6);
          starTail(ctx, it.x, it.y, Math.min(58, it.vy * 0.26));
          art.drawStar(ctx, it.x, it.y, STAR_R * (1 + Math.sin(it.ph * 6) * 0.05), { glowA: 0, rot: Math.sin(it.ph * 2.2) * 0.3 });
        } else {
          drawSnowball(ctx, it.x, it.y, 11.5, it.vy);
        }
      }

      parts.draw(ctx);
      snowNear.draw(ctx, w, h);
    },

    pointer(type, x) {
      if (!started || won) return;
      bear.target = clamp(x, MIN_X, MAX_X);
    },

    key(k) {
      if (!started || won) return;
      setKey(k, true);
    },

    exit() {
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },

    // для автотестов: что сейчас падает и где Мишка
    get debug() {
      return { n, time, won, x: bear.x, items: items.map((i) => ({ kind: i.kind, x: i.x, y: i.y })) };
    },
  };
}
