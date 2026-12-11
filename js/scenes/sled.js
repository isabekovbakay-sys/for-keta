// Этап 4 «Снежная гора»: медвежонок едет на санках, одно касание = прыжок, собираем 15 искр.
// Проиграть нельзя: сугроб, бревно или снеговичок только смешно притормаживают.
import { W, clamp, seeded } from '../core.js';
import * as art from '../art.js';
import { drawBlizzard } from '../chars.js';
import { fmt } from '../strings.js';

const PAL = art.PAL;
const GOAL = 15;
const SX = Math.round(W * 0.28);          // экранная позиция санок
const STEP = 26;                          // шаг вершин в art.drawMountains
// Порядок событий на трассе: искры на снегу (g), в воздухе (air, arc) и препятствия (ob).
// Только «земных» искр хватает, чтобы финишировать совсем без прыжков.
const CYCLE = ['g1', 'air1ob', 'g2', 'ob', 'arc', 'g1', 'air1ob', 'g1'];
const OB_TYPES = ['drift', 'log', 'snowman'];
const OB = {
  drift: { hw: 22, oh: 18 },
  log: { hw: 19, oh: 14 },
  snowman: { hw: 11, oh: 30 },
};
const hash = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export default function create(game, done, opts) {
  const S = game.T.stages.sled;

  let base = 500, k = 1, viewH = 700;   // раскладка, пересчитывается от h
  let started = false, won = false, winT = 0, doneCalled = false, elapsed = 0;
  let scroll = 0, speed = 0, yr = 0, vy = 0, onGround = true, hop = false, angle = 0, buffer = 0;
  let n = 0, hits = 0, jumps = 0, oopsT = 0, sprayAcc = 0, idleAcc = 0, squash = 0, pulse = 0;
  let sparks = [], obs = [], genX = 0, ci = 0, obCount = 0, rng = seeded(2027);
  let parts = new art.Particles(), snow = new art.Snow(42), snowFar = new art.Snow(24, true);
  let friend = false, friendT = 0, skyParts = new art.Particles();   // Вьюга в небе: надутая, пока с ней не подружатся

  // ----- рельеф: плавная сумма синусов (относительно базовой линии) -----
  const gr = (x) => k * (20 * Math.sin(x * 0.0062 + 1.3) + 9 * Math.sin(x * 0.0137 + 4.1) + 3 * Math.sin(x * 0.027 + 0.5));
  const gs = (x) => k * (0.124 * Math.cos(x * 0.0062 + 1.3) + 0.1233 * Math.cos(x * 0.0137 + 4.1) + 0.081 * Math.cos(x * 0.027 + 0.5));
  const ridge = (x) => -30 * k + Math.sin(x * 0.009 + 1) * 13 + Math.sin(x * 0.023 + 3) * 6;

  function layout(h) {
    viewH = h;
    base = Math.round(h * 0.72);
    k = clamp(h / 760, 0.8, 1.1);
  }

  // ----- генерация трассы -----
  function addSpark(x, hgt) { sparks.push({ x, hgt, ph: rng() * 6.28, fade: 1 }); }
  function addOb(x) {
    const type = OB_TYPES[obCount++ % OB_TYPES.length];
    obs.push({ x, type, hit: false, a: 0, fx: 0, fy: 0, fvx: 0, fvy: 0, rot: 0, vr: 0, rest: false });
  }
  function gen() {
    while (!won && genX < scroll + W + 240) {
      const kind = CYCLE[ci++ % CYCLE.length];
      const gap = 246 + rng() * 40;
      if (kind === 'g1') {
        addSpark(genX, 26);
        genX += gap;
      } else if (kind === 'g2') {
        addSpark(genX, 26); addSpark(genX + 46, 31);
        genX += 46 + gap;
      } else if (kind === 'ob') {
        addOb(genX);
        genX += gap;
      } else if (kind === 'air1ob') {
        addOb(genX); addSpark(genX, 100);
        genX += gap;
      } else { // дуга из трёх искр над препятствием
        addSpark(genX, 96); addSpark(genX + 44, 108); addSpark(genX + 88, 96);
        addOb(genX + 44);
        genX += 88 + gap;
      }
    }
  }

  // ----- действия -----
  // Вибрация до первого касания страницы запрещена браузером (и пишет предупреждение в консоль) — не дёргаем её зря.
  function buzz(ms) {
    const ua = navigator.userActivation;
    if (!ua || ua.hasBeenActive) game.audio.vibrate(ms);
  }

  function puff(x, y, count = 12, up = 1) {
    parts.emit(x, y, {
      n: count, colors: ['#fff', PAL.snow, PAL.snowShade], speed: [30, 120 * up], life: [0.35, 0.75], size: [1.6, 3.6],
      gravity: 240, shape: 'snow', angle: -Math.PI / 2, spread: Math.PI * 1.1, drag: 1.2,
    });
  }

  function jump() {
    vy = -420;
    onGround = false;
    hop = false;
    buffer = 0;
    jumps++;
    game.audio.sfx('jump');
    puff(SX - 8, base + yr, 6, 0.6);
  }

  function press() {
    if (!started || won) return;
    if (onGround || hop) jump();
    else buffer = 0.17;                 // нажали чуть раньше приземления — прыгнем сразу после него
  }

  function hitObstacle(o) {
    o.hit = true;
    hits++;
    oopsT = 0.9;
    speed *= 0.3;
    game.shake = 4;
    game.audio.sfx('thud');
    buzz(30);
    const ox = o.x - scroll;
    puff(ox, base + gr(o.x) - 6, 16, 1.2);
    if (o.type === 'log') { o.fvx = 40; o.fvy = -300; o.vr = 8; }
    else if (o.type === 'snowman') { o.fvx = 55; o.fvy = -290; o.vr = 9; }
    else o.rest = true;
    if (onGround) { onGround = false; hop = true; vy = -125; }
  }

  function collect(s, sx, sy) {
    n++;
    pulse = 1;
    game.audio.sfx('catch', n - 1);
    parts.emit(sx, sy, {
      n: 7, colors: [PAL.gold, '#fff', PAL.goldDeep], speed: [40, 130], life: [0.35, 0.75], size: [2, 4.2],
      gravity: 50, shape: 'star',
    });
    game.ui.hud(fmt(S.hud, { n, max: GOAL }));
    if (n >= GOAL) win();
  }

  function win() {
    won = true;
    winT = 0;
    buffer = 0;
    game.audio.sfx('star');
    buzz(40);
    const X = scroll + SX;
    // препятствия впереди тихо рассыпаются в снежок, чтобы ничто не мешало финишу
    for (let i = obs.length - 1; i >= 0; i--) {
      const o = obs[i];
      if (!o.hit && o.x > X - 30) {
        const ox = o.x - scroll;
        if (ox < W + 30) puff(ox, base + gr(o.x) - 8, 8, 0.8);
        obs.splice(i, 1);
      }
    }
    const by = base + yr - 40;
    parts.emit(SX, by, {
      n: 40, colors: art.LIGHTS, speed: [90, 260], life: [0.9, 1.7], size: [2.2, 4], gravity: 190, shape: 'confetti',
      angle: -Math.PI / 2, spread: Math.PI * 1.3, drag: 1.1,
    });
    parts.emit(SX, by, {
      n: 18, colors: [PAL.gold, '#fff'], speed: [50, 190], life: [0.7, 1.3], size: [2.5, 5], gravity: 40, shape: 'star',
    });
  }

  // ----- рисование деталей -----
  function mountains(ctx, w, h, baseY, amp, seed, color, caps, off) {
    // art.drawMountains пересчитывает вершины на фиксированной экранной сетке; чтобы горы (и снежные шапки)
    // ехали плавно, сдвигаем смещение целыми шагами сетки, а остаток — переносом холста.
    const q = Math.floor(off / STEP) * STEP;
    ctx.save();
    ctx.translate(-(off - q), 0);
    art.drawMountains(ctx, w, h, baseY, amp, seed, color, caps, q);
    ctx.restore();
  }

  function runnerPath(ctx, ox, oy) {
    ctx.beginPath();
    ctx.moveTo(-27 + ox, -4 + oy);
    ctx.quadraticCurveTo(-27 + ox, oy, -22 + ox, oy);
    ctx.lineTo(15 + ox, oy);
    ctx.bezierCurveTo(27 + ox, oy, 32 + ox, -8 + oy, 25.5 + ox, -14.5 + oy);
    ctx.quadraticCurveTo(22 + ox, -17.5 + oy, 20 + ox, -14 + oy);
  }

  function drawSled(ctx, x, y, t) {
    const air = !onGround && !hop;
    const mood = won ? (winT < 4 ? 'wow' : 'happy') : oopsT > 0 ? 'oops' : 'happy';
    const arms = won || air ? 'up' : 'down';
    const wob = oopsT > 0 ? Math.sin(oopsT * 28) * 0.13 * oopsT : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + wob);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // дальний полоз
    ctx.strokeStyle = PAL.redDeep;
    ctx.lineWidth = 2.8;
    runnerPath(ctx, 3.5, -2.5);
    ctx.stroke();
    // медвежонок (слегка пружинит при приземлении)
    ctx.save();
    ctx.translate(-3, -13);
    ctx.scale(1 + squash * 0.1, 1 - squash * 0.13);
    if (won) ctx.translate(0, -Math.abs(Math.sin(winT * 7)) * 3 * Math.max(0, 1 - winT / 2.5));
    art.drawBear(ctx, 0, 0, 0.8, { t, mood, arms, shadow: false });
    ctx.restore();
    // верёвочка от лапки к загнутому полозу
    const pawY = arms === 'up' ? -39 : -27;
    ctx.strokeStyle = PAL.furLight;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(8.5, pawY);
    ctx.quadraticCurveTo(21, pawY * 0.45 - 6, 24.5, -14.5);
    ctx.stroke();
    // стойки
    ctx.strokeStyle = '#6e4326';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-15, -1.5); ctx.lineTo(-14, -9);
    ctx.moveTo(10, -1.5); ctx.lineTo(9, -9);
    ctx.moveTo(17, -10.5); ctx.lineTo(24, -13.5);
    ctx.stroke();
    // настил из дощечек
    ctx.fillStyle = '#c98b4e';
    art.roundRect(ctx, -24, -13.5, 43, 5.5, 2.2);
    ctx.fill();
    ctx.fillStyle = '#e6b57c';
    ctx.fillRect(-22, -13.2, 39, 1.3);
    ctx.fillStyle = '#8a5630';
    for (let i = -16; i <= 12; i += 7) ctx.fillRect(i, -13.5, 1.1, 5.5);
    // ближний полоз
    ctx.strokeStyle = PAL.red;
    ctx.lineWidth = 3.2;
    runnerPath(ctx, 0, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-20, -0.8); ctx.lineTo(13, -0.8);
    ctx.stroke();
    ctx.restore();
  }

  function drawDrift(ctx, o) {
    const q = o.hit ? Math.min(1, o.a / 0.22) : 0;
    ctx.scale(1 + q * 0.3, 1 - q * 0.58);
    ctx.fillStyle = '#f7faff';
    ctx.beginPath();
    ctx.moveTo(-27, 4);
    ctx.quadraticCurveTo(-17, -2, -9, -14);
    ctx.quadraticCurveTo(-3, -23, 5, -15);
    ctx.quadraticCurveTo(14, -5, 27, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.snowShade;
    ctx.beginPath();
    ctx.moveTo(-1, -19.5);
    ctx.quadraticCurveTo(7, -13, 14, -5);
    ctx.quadraticCurveTo(20, 0, 27, 4);
    ctx.lineTo(8, 4);
    ctx.quadraticCurveTo(8, -8, -1, -19.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    art.circle(ctx, -10, -6, 1.1);
    art.circle(ctx, -15, 0, 0.9);
  }

  function drawLog(ctx, o) {
    ctx.translate(o.fx, -7 + o.fy);
    ctx.rotate(o.rot);
    ctx.fillStyle = '#7a4b2a';
    art.roundRect(ctx, -20, -7, 40, 14, 7);
    ctx.fill();
    ctx.strokeStyle = '#5a3620';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 2.5); ctx.lineTo(8, 2.5);
    ctx.moveTo(-9, -0.5); ctx.lineTo(-1, -0.5);
    ctx.moveTo(6, -1); ctx.lineTo(15, -1);
    ctx.stroke();
    ctx.fillStyle = '#e0ad72';
    art.ellipse(ctx, -15.5, 0, 4.6, 6.6);
    ctx.strokeStyle = '#b97a48';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-15.5, 0, 2.3, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f7faff';
    art.roundRect(ctx, -12, -10, 30, 5.5, 2.7);
    ctx.fill();
  }

  function drawSnowman(ctx, o) {
    const q = o.hit ? Math.min(1, o.a / 0.2) : 0;
    // веточки-ручки
    ctx.strokeStyle = '#5a3620';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -12); ctx.lineTo(-16, -18 - q * 5);
    ctx.moveTo(8, -12); ctx.lineTo(16, -19 - q * 5);
    ctx.stroke();
    // туловище
    ctx.fillStyle = '#f7faff';
    art.ellipse(ctx, 0, -9 + q * 1.5, 10.5 + q * 1.5, 10.5 - q * 1.5);
    ctx.fillStyle = PAL.snowShade;
    ctx.beginPath();
    ctx.arc(0, -9 + q * 1.5, 10.2, -0.3, 1.5);
    ctx.quadraticCurveTo(5, -4, 9.6, -12);
    ctx.fill();
    ctx.fillStyle = PAL.ink;
    art.circle(ctx, -4.5, -11, 1.1);
    art.circle(ctx, -5, -6, 1.1);
    // голова (при столкновении смешно подлетает и падает рядом)
    ctx.translate(o.fx, -23.5 + o.fy);
    ctx.rotate(o.rot);
    ctx.fillStyle = '#f7faff';
    art.circle(ctx, 0, 0, 7.2);
    ctx.fillStyle = PAL.iceDeep;
    art.roundRect(ctx, -5, -12.5, 10, 6.5, 1.5);
    ctx.fill();
    ctx.fillRect(-7, -7, 14, 1.8);
    ctx.fillStyle = PAL.ink;
    art.circle(ctx, -4, -1.6, 1.05);
    art.circle(ctx, 0.4, -1.8, 1.05);
    ctx.fillStyle = PAL.goldDeep;
    ctx.beginPath();
    ctx.moveTo(-3.2, 0.2); ctx.lineTo(-12, 1.6); ctx.lineTo(-3, 2.8);
    ctx.closePath();
    ctx.fill();
  }

  // Полоса снега: верхняя кромка по функции f(мировой x), ниже заливка до низа экрана
  function snowBand(ctx, w, h, f, off, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-10, h + 20);
    for (let x = -10; x <= w + 10; x += 10) ctx.lineTo(x, f(x + off));
    ctx.lineTo(w + 10, h + 20);
    ctx.closePath();
    ctx.fill();
  }

  // Вьюга парит справа вверху, под луной (ниже верхней панели), и слегка покачивается
  const blizX = (t) => W * 0.74 + Math.sin(t * 0.45) * 9;
  const blizY = (t) => clamp(viewH * 0.16, 104, 140) + 26 + 48 * k + Math.sin(t * 0.7 + 1) * 5;

  const scene = {
    enter() {
      layout(game.h);
      friend = false; friendT = 0; skyParts = new art.Particles();
      started = false; won = false; winT = 0; doneCalled = false; elapsed = 0;
      scroll = 0; speed = 0; vy = 0; onGround = true; hop = false; buffer = 0;
      n = 0; hits = 0; jumps = 0; oopsT = 0; sprayAcc = 0; idleAcc = 0; squash = 0; pulse = 0;
      sparks = []; obs = []; ci = 0; obCount = 0; rng = seeded(2027);
      parts = new art.Particles();
      genX = SX + 300;
      yr = gr(SX);
      angle = Math.atan(gs(SX));
      gen();
    },

    start() {
      started = true;
      game.ui.hud(fmt(S.hud, { n: 0, max: GOAL }));
      game.ui.hint(S.hint, 3000);
    },

    update(dt) {
      layout(game.h);
      const wind = -0.5 - speed / 130;
      snow.update(dt, wind);
      snowFar.update(dt, wind * 0.6);
      if (oopsT > 0) oopsT -= dt;
      if (squash > 0) squash = Math.max(0, squash - dt * 5);
      if (pulse > 0) pulse = Math.max(0, pulse - dt * 3);
      if (friend) friendT += dt;
      skyParts.update(dt);

      // скорость: сначала легко, потом чуть быстрее; после победы санки плавно докатываются
      let target = 0;
      if (started && !won) {
        elapsed += dt;
        target = 150 + 50 * (1 - Math.exp(-elapsed / 15));
      }
      speed += (target - speed) * Math.min(1, dt * (won ? 2.6 : 2.2));
      if (won && speed < 3) speed = 0;
      const dx = speed * dt;
      scroll += dx;
      const X = scroll + SX;

      // прыжок и приземление
      if (buffer > 0) buffer -= dt;
      if (onGround) {
        yr = gr(X);
        if (buffer > 0 && started && !won) jump();
      } else {
        vy += (Math.abs(vy) < 100 ? 800 : 1250) * dt;   // у вершины дуги санки чуть «зависают»
        yr += vy * dt;
        const g = gr(X);
        if (yr >= g) {
          yr = g;
          const soft = hop;
          onGround = true;
          hop = false;
          vy = 0;
          if (!soft) {
            squash = 1;
            puff(SX - 4, base + g, 8, 0.7);
            game.audio.sfx('step');
          }
          if (buffer > 0 && started && !won) jump();
        }
      }
      const tilt = onGround ? Math.atan(gs(X)) : clamp(vy / 1300, -0.3, 0.26);
      angle += (tilt - angle) * Math.min(1, dt * 12);

      // частицы живут в мире: уезжают назад вместе со склоном
      parts.update(dt);
      if (dx) for (const q of parts.p) q.x -= dx;

      // снежная пыль из-под полозьев
      if (onGround && speed > 40 && parts.count < 130) {
        sprayAcc += dt * speed / 6;
        while (sprayAcc >= 1) {
          sprayAcc -= 1;
          parts.emit(SX - 24, base + gr(X - 24) - 1, {
            n: 1, colors: ['#fff', PAL.snow, PAL.snowShade], speed: [25, 85], life: [0.25, 0.55], size: [1.1, 2.5],
            gravity: 230, shape: 'snow', angle: -Math.PI * 0.82, spread: 0.7, drag: 1,
          });
        }
      }

      if (started && !won) {
        gen();
        const H = gr(X) - yr;
        // препятствия
        for (const o of obs) {
          if (o.hit) continue;
          const d = OB[o.type];
          if (Math.abs(o.x - (X + 4)) < d.hw + 12 && H < d.oh * 0.75) hitObstacle(o);
        }
        // искры
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          if (Math.abs(s.x - X) < 25 && Math.abs((gr(s.x) - s.hgt) - (yr - 34)) < 40) {
            sparks.splice(i, 1);
            collect(s, s.x - scroll, base + gr(s.x) - s.hgt);
            if (won) break;
          }
        }
      }

      // полёт бревна / головы снеговичка после столкновения
      for (const o of obs) {
        if (!o.hit) continue;
        o.a += dt;
        if (o.rest) continue;
        o.fvy += 800 * dt;
        o.fx += o.fvx * dt;
        o.fy += o.fvy * dt;
        o.rot += o.vr * dt;
        const landY = o.type === 'snowman' ? 17 : 0;
        if (o.fy >= landY && o.fvy > 0) {
          o.fy = landY;
          o.rest = true;
          if (o.type === 'log') o.rot = Math.round(o.rot / Math.PI) * Math.PI;
          puff(o.x + o.fx - scroll, base + gr(o.x + o.fx) - 2, 6, 0.6);
        }
      }

      // уборка того, что уехало за левый край
      while (obs.length && obs[0].x < scroll - 90) obs.shift();
      while (sparks.length && sparks[0].x < scroll - 40) sparks.shift();

      if (won) {
        winT += dt;
        for (const s of sparks) s.fade = Math.max(0, s.fade - dt * 2);
        idleAcc += dt;
        if (idleAcc > 0.3 && parts.count < 120) {
          idleAcc = 0;
          parts.emit(SX + (Math.random() - 0.5) * 70, base + yr - 20 - Math.random() * 60, {
            n: 1, colors: [PAL.gold, '#fff'], speed: [8, 30], life: [0.6, 1.1], size: [2, 3.6], gravity: -18, shape: 'star',
          });
        }
        if (winT > 1.1 && !doneCalled) {
          doneCalled = true;
          done();
        }
      }
    },

    draw(ctx, w, h) {
      if (h !== viewH) layout(h);
      const t = game.t;
      const X = scroll + SX;

      art.drawSky(ctx, w, h, t, { moonX: w * 0.8, moonY: clamp(h * 0.16, 104, 140), moonR: 20 });
      mountains(ctx, w, h, base - 14, h * 0.34, 11, '#34438c', true, scroll * 0.05);
      mountains(ctx, w, h, base - 4, h * 0.19, 23, '#4c5ca6', false, 400 + scroll * 0.12);
      snowFar.draw(ctx, w, h);

      // Вьюга
      const pop = friend ? Math.sin(Math.PI * Math.min(1, friendT / 0.45)) * 0.14 : 0;
      drawBlizzard(ctx, blizX(t), blizY(t), 0.95 * k * (1 + pop), { t, dir: -1, mood: friend ? 'happy' : 'grumpy' });
      skyParts.draw(ctx);

      // дальний гребень с ёлками (едет медленнее склона)
      const ro = scroll * 0.38;
      snowBand(ctx, w, h, (x) => base + ridge(x), ro, '#8fa3d8');
      const sp = 58;
      for (let i = Math.floor((ro - 40) / sp); i <= Math.ceil((ro + w + 40) / sp); i++) {
        const r1 = hash(i);
        if (r1 < 0.3) continue;
        const wx = i * sp + hash(i + 0.37) * 36;
        const size = (28 + hash(i * 1.7 + 3) * 26) * k;
        art.drawPine(ctx, wx - ro, base + ridge(wx) + 4, size, { color: '#2e7f78', dark: '#1d5a66' });
      }

      // склон
      const sg = ctx.createLinearGradient(0, base - 40, 0, h);
      sg.addColorStop(0, '#fbfdff');
      sg.addColorStop(0.3, PAL.snow);
      sg.addColorStop(1, '#d5e0f6');
      snowBand(ctx, w, h, (x) => base + gr(x), scroll, sg);
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = -10; x <= w + 10; x += 10) {
        const y = base + gr(x + scroll) + 1;
        x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // слои снега потемнее ниже — глубина
      const below = h - base;
      const d1 = Math.max(46, below * 0.32), d2 = below * 0.64;
      snowBand(ctx, w, h, (x) => base + d1 + Math.sin(x * 0.008 + 2) * 9 + Math.sin(x * 0.021) * 4, scroll * 1.25, '#d3dff6');
      snowBand(ctx, w, h, (x) => base + d2 + Math.sin(x * 0.006 + 5) * 11 + Math.sin(x * 0.017 + 1) * 5, scroll * 1.6, PAL.snowShade);

      // блёстки на снегу
      ctx.fillStyle = '#fff';
      for (let i = Math.floor(scroll / 34); i <= Math.floor((scroll + w) / 34) + 1; i++) {
        const wx = i * 34 + hash(i + 0.11) * 30;
        const a = 0.35 + 0.65 * Math.sin(t * (1.5 + hash(i + 0.7) * 2.5) + i);
        if (a <= 0) continue;
        ctx.globalAlpha = a * 0.9;
        art.circle(ctx, wx - scroll, base + gr(wx) + 7 + hash(i + 0.53) * (d1 - 16), 1.1);
      }
      ctx.globalAlpha = 1;

      // тень санок
      const H = Math.max(0, gr(X) - yr);
      ctx.fillStyle = `rgba(40,60,125,${0.24 * Math.max(0.25, 1 - H / 130)})`;
      art.ellipse(ctx, SX + 1, base + gr(X) + 2.5, 26 * Math.max(0.45, 1 - H / 190), 4.2, Math.atan(gs(X)));

      // препятствия
      for (const o of obs) {
        const ox = o.x - scroll;
        if (ox < -90 || ox > w + 50) continue;
        ctx.save();
        ctx.translate(ox, base + gr(o.x) + 1);
        ctx.rotate(Math.atan(gs(o.x)) * 0.8);
        if (o.type === 'drift') drawDrift(ctx, o);
        else if (o.type === 'log') drawLog(ctx, o);
        else drawSnowman(ctx, o);
        ctx.restore();
      }

      // искры
      for (const s of sparks) {
        const sx = s.x - scroll;
        if (sx < -30 || sx > w + 30 || s.fade <= 0) continue;
        const sy = base + gr(s.x) - s.hgt + Math.sin(t * 3 + s.ph) * 3;
        if (s.fade < 1) ctx.globalAlpha = s.fade;
        art.drawStar(ctx, sx, sy, 7.5, { glowA: 0.5, rot: Math.sin(t * 2 + s.ph) * 0.3 });
        ctx.globalAlpha = 1;
      }

      // санки с медвежонком
      if (pulse > 0) art.glow(ctx, SX, base + yr - 34, 46 + pulse * 22, PAL.gold, 0.4 * pulse);
      if (won) art.glow(ctx, SX, base + yr - 34, 84, PAL.gold, 0.2 + Math.sin(t * 3) * 0.05);
      drawSled(ctx, SX, base + yr, t);

      parts.draw(ctx);
      snow.draw(ctx, w, h);
    },

    pointer(type) {
      if (type === 'down') press();
    },

    key(key) {
      if (key === ' ' || key === 'Spacebar' || key === 'ArrowUp') press();
    },

    exit() {
      parts.p.length = 0;
      skyParts.p.length = 0;
    },

    // С Вьюгой подружились (main.js зовёт после победы): она добреет и рассыпает искорки
    befriend() {
      if (friend) return;
      friend = true;
      friendT = 0;
      const bx = blizX(game.t), by = blizY(game.t);
      skyParts.emit(bx, by, {
        n: 18, colors: [PAL.gold, '#fff', PAL.pink], speed: [40, 150], life: [0.7, 1.4], size: [2, 4.4], gravity: 30, shape: 'star', drag: 1.4,
      });
      skyParts.emit(bx, by, {
        n: 10, colors: ['#fff', PAL.snow], speed: [20, 90], life: [0.6, 1.1], size: [1.4, 2.8], gravity: 40, shape: 'snow',
      });
    },

    // для автопроверки (eval): состояние заезда
    state() {
      const X = scroll + SX;
      return {
        n, hits, jumps, won, friend, onGround, elapsed: +elapsed.toFixed(2), speed: Math.round(speed),
        obs: obs.filter((o) => !o.hit && o.x > X - 40).map((o) => Math.round(o.x - X)),
        air: sparks.filter((s) => s.hgt > 60 && s.x > X - 40).map((s) => Math.round(s.x - X)),
      };
    },
  };
  return scene;
}
