// Карта пути: домик → поляна → лес → озеро → гора → ёлка.
// opts.index — к какой точке сейчас идём (0..4). Мишка стоит на предыдущей.
import { W, lerp, ease, clamp } from '../core.js';
import * as art from '../art.js';
import { drawBigTree } from '../treeart.js';
import { drawBunny, drawOwl, drawSnowman, drawBlizzard } from '../chars.js';

// Точки в долях экрана: [x, y]
const HOME = [0.2, 0.915];
const NODES = [[0.7, 0.815], [0.27, 0.69], [0.71, 0.565], [0.29, 0.44], [0.56, 0.31]];

export default function create(game, done, opts = {}) {
  const T = game.T;
  const { ui, audio } = game;
  const index = clamp(opts.index || 0, 0, 4);
  const snow = new art.Snow(55);
  const parts = new art.Particles();
  let walking = false;
  let walkK = 0;
  let started = false;
  let finished = false;
  let stepAcc = 0;

  const P = (n) => [n[0] * W, n[1] * game.h];
  const from = () => P(index === 0 ? HOME : NODES[index - 1]);
  const to = () => P(NODES[index]);

  // Точка на изогнутой тропинке между a и b
  function pathPoint(a, b, k) {
    const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.22;
    const my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.1;
    const u = 1 - k;
    return [u * u * a[0] + 2 * u * k * mx + k * k * b[0], u * u * a[1] + 2 * u * k * my + k * k * b[1]];
  }

  function drawTrail(ctx, a, b, gold, upto = 1) {
    const n = 13;
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (k > upto) break;
      const [x, y] = pathPoint(a, b, k);
      ctx.fillStyle = gold ? 'rgba(255,217,138,.9)' : 'rgba(255,255,255,.28)';
      art.ellipse(ctx, x, y, gold ? 3 : 2.5, gold ? 2 : 1.7);
    }
  }

  function drawLandmark(ctx, i, x, y, h) {
    if (i === 0) {            // поляна
      art.drawPine(ctx, x + 44, y - 2, 34);
      art.drawPine(ctx, x - 46, y + 6, 28);
      for (let j = 0; j < 3; j++) {
        const a = 0.4 + 0.6 * Math.sin(game.t * 2.5 + j * 2);
        art.drawStar(ctx, x - 26 + j * 24, y - 44 - (j % 2) * 12, 3.6, { glowA: 0.5 * a });
      }
    } else if (i === 1) {     // лес
      art.drawPine(ctx, x - 40, y - 6, 54);
      art.drawPine(ctx, x + 38, y - 10, 62);
      art.drawPine(ctx, x - 62, y + 8, 40);
      art.drawPine(ctx, x + 62, y + 6, 44);
    } else if (i === 2) {     // озеро
      const g = ctx.createLinearGradient(0, y - 14, 0, y + 22);
      g.addColorStop(0, '#d6f0ff');
      g.addColorStop(1, '#7fbdea');
      ctx.fillStyle = g;
      art.ellipse(ctx, x, y + 6, 64, 20);
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 34, y + 2); ctx.lineTo(x - 14, y + 8);
      ctx.moveTo(x + 14, y + 12); ctx.lineTo(x + 38, y + 6);
      ctx.stroke();
      art.drawPine(ctx, x - 70, y + 4, 34);
    } else if (i === 3) {     // гора
      ctx.fillStyle = '#6f84c4';
      ctx.beginPath();
      ctx.moveTo(x - 74, y + 8); ctx.lineTo(x - 26, y - 62); ctx.lineTo(x + 8, y - 26); ctx.lineTo(x + 30, y - 46); ctx.lineTo(x + 72, y + 8);
      ctx.fill();
      ctx.fillStyle = art.PAL.snow;
      ctx.beginPath();
      ctx.moveTo(x - 26, y - 62); ctx.lineTo(x - 42, y - 38); ctx.lineTo(x - 30, y - 42); ctx.lineTo(x - 22, y - 34); ctx.lineTo(x - 12, y - 44); ctx.lineTo(x - 6, y - 40);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 30, y - 46); ctx.lineTo(x + 18, y - 32); ctx.lineTo(x + 28, y - 35); ctx.lineTo(x + 36, y - 29); ctx.lineTo(x + 42, y - 33);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawNode(ctx, i, x, y) {
    const doneNode = i < index;
    const current = i === index;
    ctx.fillStyle = 'rgba(10,20,55,.25)';
    art.ellipse(ctx, x, y + 3, 17, 5.5);
    if (i === 4) return; // у ёлки своя отметка
    if (doneNode) {
      art.drawStar(ctx, x, y - 8, 10, { glowA: 0.5 });
    } else if (current) {
      const p = 0.5 + 0.5 * Math.sin(game.t * 4);
      ctx.strokeStyle = `rgba(255,217,138,${0.75 - p * 0.5})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 20 + p * 12, 7 + p * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      art.glow(ctx, x, y - 12, 44, art.PAL.gold, 0.45 + p * 0.25);
      art.drawStar(ctx, x, y - 12 - p * 4, 12, { glowA: 0.8, rot: Math.sin(game.t * 2) * 0.2 });
    } else {
      ctx.fillStyle = 'rgba(190,205,240,.55)';
      art.circle(ctx, x, y - 4, 6);
    }
  }

  function bearPos() {
    const a = from(), b = to();
    return walking || finished ? pathPoint(a, b, ease.inOut(walkK)) : a;
  }

  function go() {
    if (!started || walking || finished) return;
    walking = true;
    ui.hint('');
    audio.sfx('pop');
    audio.vibrate(12);
  }

  return {
    enter() {},
    start() {
      started = true;
      ui.hint(T.map.hint);
    },
    exit() { ui.hint(''); },
    update(dt) {
      snow.update(dt, 0.6);
      parts.update(dt);
      if (walking) {
        walkK += dt / (game.debug.fast ? 0.4 : 1.7);
        stepAcc += dt;
        if (stepAcc > 0.24) { stepAcc = 0; audio.sfx('step'); }
        if (walkK >= 1) {
          walkK = 1;
          walking = false;
          finished = true;
          const [x, y] = to();
          parts.emit(x, y - 14, { n: 16, speed: [40, 130], life: [0.4, 0.9], shape: 'star', size: [1.5, 3.5], gravity: 60 });
          audio.sfx('star');
          setTimeout(done, 450);
        }
      }
    },
    draw(ctx, w, h) {
      art.drawSky(ctx, w, h, game.t, { moonX: w * 0.16, moonY: h * 0.1, moonR: 18 });
      art.drawMountains(ctx, w, h, h * 0.36, h * 0.2, 31, '#182259', true);
      art.drawMountains(ctx, w, h, h * 0.4, h * 0.12, 47, '#232f72');
      // снежные террасы — чем ближе, тем светлее
      const bands = [[0.345, '#5f74b8'], [0.47, '#7389c9'], [0.595, '#8ea5dc'], [0.72, '#aabfe9'], [0.84, '#c9d8f5'], [0.93, art.PAL.snow]];
      bands.forEach(([yy, col], i) => art.drawHill(ctx, w, h, h * yy, 9, 60 + i * 7, col));

      // ёлка-цель на вершине
      const tp = P(NODES[4]);
      const TH = Math.min(h * 0.2, 150);
      drawBigTree(ctx, tp[0], tp[1] - 2, TH, { t: game.t, lit: 0, star: 0 });
      if (index === 4 && !finished) {
        const p = 0.5 + 0.5 * Math.sin(game.t * 4);
        art.glow(ctx, tp[0], tp[1] - TH * 0.5, TH * 0.9, art.PAL.gold, 0.2 + p * 0.18);
      }
      // достопримечательности
      for (let i = 3; i >= 0; i--) { const [x, y] = P(NODES[i]); drawLandmark(ctx, i, x, y - 4, h); }
      // the friends she meets on the way
      {
        const [mx, my] = P(NODES[3]);
        drawBlizzard(ctx, mx - 44 + Math.sin(game.t * 0.7) * 5, my - 96 + Math.sin(game.t * 1.1) * 3, 0.5, { t: game.t, dir: -1, mood: index > 3 ? 'happy' : 'grumpy' });
        const [lx, ly] = P(NODES[2]);
        drawSnowman(ctx, lx + 52, ly - 6, 0.5, { t: game.t, dir: -1, wave: index > 2 ? 0.5 + 0.5 * Math.sin(game.t * 5) : 0 });
        const [fx, fy] = P(NODES[1]);
        drawOwl(ctx, fx + 38, fy - 62, 0.42, { t: game.t, dir: -1 });
        const [bx2, by2] = P(NODES[0]);
        drawBunny(ctx, bx2 - 34, by2 + 4, 0.6, { t: game.t, dir: 1, mood: index > 0 ? 'happy' : 'shy' });
      }
      const hp = P(HOME);
      art.drawCabin(ctx, hp[0] - 34, hp[1] + 2, 1.05, game.t);

      // тропинки
      const pts = [HOME, ...NODES].map(P);
      for (let i = 0; i < pts.length - 1; i++) {
        const isDone = i < index;
        const isCur = i === index;
        drawTrail(ctx, pts[i], pts[i + 1], false);
        if (isDone) drawTrail(ctx, pts[i], pts[i + 1], true);
        else if (isCur && walkK > 0) drawTrail(ctx, pts[i], pts[i + 1], true, ease.inOut(walkK));
      }
      // точки и подписи
      NODES.forEach((n, i) => {
        const [x, y] = P(n);
        drawNode(ctx, i, x, y);
        const ly = i === 4 ? y + 16 : y + 20;
        art.label(ctx, T.map.places[i], x, ly, 12.5, i <= index ? '#fff' : 'rgba(255,255,255,.6)');
      });

      // Мишка и Искорка
      const [bx, by] = bearPos();
      const tgt = to();
      const dir = tgt[0] >= bx ? 1 : -1;
      art.drawBear(ctx, bx, by, 0.72, { t: game.t, dir, walk: walking ? 1 : 0 });
      art.drawSpark(ctx, bx + dir * 30, by - 62 + Math.sin(game.t * 1.7) * 4, 9, game.t);

      parts.draw(ctx);
      snow.draw(ctx, w, h);
    },
    pointer(type) { if (type === 'down') go(); },
    key(k) { if (k === 'Enter' || k === ' ') go(); },
  };
}
