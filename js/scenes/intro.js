// Вступление: конверт → история о пропавших огоньках → знакомство с Искоркой.
import { W, lerp, rand, ease, wait, clamp } from '../core.js';
import * as art from '../art.js';
import { drawBigTree, BULBS, treePoint } from '../treeart.js';

export default function create(game, done) {
  const T = game.T;
  const { ui, audio } = game;
  const snow = new art.Snow(70);
  const parts = new art.Particles();
  let phase = 'envelope';   // envelope → opening → story → out
  let tPhase = 0;
  let open = 0;             // 0..1 раскрытие конверта
  let world = 0;            // 0..1 проявление пейзажа
  let treeLit = 16;
  let flying = [];          // улетающие огоньки
  let wind = 0;
  let spark = { on: 0, x: W * 0.5, y: -40 };
  let bear = { on: 0, x: -30, walk: 0 };
  let hintEl = null;

  const env = () => ({ x: W / 2, y: game.h * 0.46, w: 230, h: 150 });
  const treeGeom = () => ({ x: W * 0.6, y: game.h * 0.63, H: Math.min(game.h * 0.36, 280) });

  function drawEnvelope(ctx) {
    const e = env();
    const bob = Math.sin(game.t * 1.8) * 5 * (1 - open);
    const sc = 1 + Math.sin(game.t * 3) * 0.012;
    ctx.save();
    ctx.translate(e.x, e.y + bob);
    ctx.rotate(Math.sin(game.t * 1.3) * 0.025 * (1 - open));
    ctx.scale(sc, sc);
    ctx.globalAlpha = clamp(1 - (open - 0.75) * 4, 0, 1);
    art.glow(ctx, 0, 0, 210, art.PAL.gold, 0.22 + open * 0.5);
    // тень
    ctx.fillStyle = 'rgba(5,10,40,.35)';
    art.ellipse(ctx, 0, e.h * 0.68, e.w * 0.46, 10);
    // корпус
    ctx.fillStyle = '#fff6e4';
    art.roundRect(ctx, -e.w / 2, -e.h / 2, e.w, e.h, 12);
    ctx.fill();
    // свет изнутри
    if (open > 0.2) {
      const g = ctx.createLinearGradient(0, -e.h / 2 - 160 * open, 0, -e.h / 2 + 20);
      g.addColorStop(0, 'rgba(255,217,138,0)');
      g.addColorStop(1, `rgba(255,236,180,${0.85 * open})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-e.w / 2 + 8, -e.h / 2 + 4);
      ctx.lineTo(-e.w * 0.75, -e.h / 2 - 190 * open);
      ctx.lineTo(e.w * 0.75, -e.h / 2 - 190 * open);
      ctx.lineTo(e.w / 2 - 8, -e.h / 2 + 4);
      ctx.fill();
    }
    // нижние складки
    ctx.fillStyle = '#f3e3c6';
    ctx.beginPath();
    ctx.moveTo(-e.w / 2 + 2, e.h / 2 - 6);
    ctx.lineTo(0, -4);
    ctx.lineTo(e.w / 2 - 2, e.h / 2 - 6);
    ctx.quadraticCurveTo(e.w / 2 - 2, e.h / 2, e.w / 2 - 12, e.h / 2);
    ctx.lineTo(-e.w / 2 + 12, e.h / 2);
    ctx.quadraticCurveTo(-e.w / 2 + 2, e.h / 2, -e.w / 2 + 2, e.h / 2 - 6);
    ctx.fill();
    // клапан (переворачивается вверх)
    const flap = 1 - ease.inOut(clamp(open * 1.6, 0, 1)) * 2; // 1 → -1
    ctx.fillStyle = flap > 0 ? '#ffeccc' : '#f1dcb8';
    ctx.beginPath();
    ctx.moveTo(-e.w / 2 + 3, -e.h / 2 + 3);
    ctx.lineTo(0, -e.h / 2 + 3 + (e.h * 0.56) * flap);
    ctx.lineTo(e.w / 2 - 3, -e.h / 2 + 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,120,70,.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // печать-сердце
    if (flap > 0.2) {
      const py = -e.h / 2 + (e.h * 0.56) * flap - 6;
      ctx.fillStyle = art.PAL.red;
      art.circle(ctx, 0, py, 19);
      ctx.fillStyle = '#ffd7d9';
      ctx.beginPath();
      const s = 8 + Math.sin(game.t * 4) * 0.7;
      ctx.moveTo(0, py + s * 0.85);
      ctx.bezierCurveTo(-s * 1.5, py - s * 0.2, -s * 0.7, py - s * 1.1, 0, py - s * 0.35);
      ctx.bezierCurveTo(s * 0.7, py - s * 1.1, s * 1.5, py - s * 0.2, 0, py + s * 0.85);
      ctx.fill();
    }
    ctx.restore();
    // надписи
    if (open < 0.05) {
      ctx.save();
      ctx.globalAlpha = 0.95;
      ctx.font = '700 44px Caveat, cursive';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3d6';
      ctx.fillText(T.intro.forYou, e.x, e.y - e.h / 2 - 46 + bob * 0.5);
      ctx.restore();
    }
  }

  function drawWorld(ctx, w, h) {
    const tg = treeGeom();
    ctx.save();
    ctx.globalAlpha = world;
    art.drawMountains(ctx, w, h, h * 0.58, h * 0.24, 11, '#1a2560', true);
    art.drawMountains(ctx, w, h, h * 0.63, h * 0.15, 23, '#27347a');
    art.drawHill(ctx, w, h, h * 0.64, 12, 3, '#8ea5dc');
    art.drawPine(ctx, w * 0.12, h * 0.66, 70, { alpha: 0.9 });
    art.drawPine(ctx, w * 0.9, h * 0.655, 56, { alpha: 0.9 });
    art.drawPine(ctx, w * 0.27, h * 0.645, 44, { alpha: 0.8 });
    drawBigTree(ctx, tg.x, tg.y, tg.H, { t: game.t, lit: treeLit, star: treeLit >= 16 ? 1 : 0, aura: treeLit / 16 });
    art.drawHill(ctx, w, h, h * 0.74, 10, 5, '#c3d3f2');
    art.drawCabin(ctx, w * 0.2, h * 0.78, 1.25, game.t);
    art.drawHill(ctx, w, h, h * 0.86, 8, 9, art.PAL.snow);
    // улетающие огоньки
    for (const f of flying) {
      art.glow(ctx, f.x, f.y, 12, f.c, 0.6);
      ctx.fillStyle = f.c;
      art.circle(ctx, f.x, f.y, 2.6);
    }
    if (bear.on > 0) {
      ctx.globalAlpha = world * bear.on;
      art.drawBear(ctx, bear.x, h * 0.795, 1, { t: game.t, walk: bear.walk, mood: spark.on > 0.5 ? 'wow' : 'happy' });
    }
    ctx.restore();
    if (spark.on > 0) art.drawSpark(ctx, spark.x, spark.y, 15, game.t);
  }

  async function story() {
    phase = 'story';
    audio.music('journey');
    await wait(900);
    await ui.say(game.S.intro_a);
    // ветер уносит огоньки
    const tg = treeGeom();
    wind = 1;
    audio.sfx('whoosh');
    flying = BULBS.map((b, i) => {
      const [x, y] = treePoint(tg.x, tg.y, tg.H, b[0], b[1]);
      return { x, y, vx: rand(90, 220), vy: rand(-130, -30), c: art.LIGHTS[i % art.LIGHTS.length], d: i * 0.05 };
    });
    treeLit = 0;
    setTimeout(() => audio.sfx('whoosh'), 500);
    await wait(1700);
    wind = 0.25;
    await ui.say(game.S.intro_b);
    // Мишка выходит из домика, прилетает Искорка
    bear.on = 1;
    bear.walk = 1;
    const bx0 = W * 0.26, bx1 = W * 0.44;
    for (let k = 0; k <= 1; k += 0.02) { bear.x = lerp(bx0, bx1, k); if (Math.round(k * 50) % 12 === 0) audio.sfx('step'); await wait(22); }
    bear.walk = 0;
    audio.sfx('magic');
    const sx0 = W * 0.9, sy0 = -30, sx1 = W * 0.62, sy1 = game.h * 0.645;
    for (let k = 0; k <= 1; k += 0.025) {
      const e = ease.out(k);
      spark.on = 1;
      spark.x = lerp(sx0, sx1, e) + Math.sin(k * 9) * 26 * (1 - k);
      spark.y = lerp(sy0, sy1, e);
      parts.emit(spark.x, spark.y, { n: 1, speed: [5, 30], life: [0.3, 0.7], size: [1, 2.4], gravity: 20, shape: 'star' });
      await wait(20);
    }
    await ui.say(game.S.intro_c);
    done();
  }

  return {
    enter() {
      hintEl = ui.el('div', 'hint');
      hintEl.innerHTML = `${T.intro.tap}<br><span style="opacity:.7;font-weight:500">${T.intro.sound}</span>`;
      hintEl.style.borderRadius = '1.2em';
      document.getElementById('ui').append(hintEl);
    },
    exit() { if (hintEl) hintEl.remove(); },
    update(dt) {
      tPhase += dt;
      snow.update(dt, wind * 3);
      parts.update(dt);
      if (phase === 'opening') {
        open = Math.min(1, open + dt * 0.9);
        if (open > 0.3 && Math.random() < 0.6) {
          const e = env();
          parts.emit(e.x + rand(-60, 60), e.y - 60, { n: 1, speed: [60, 190], life: [0.6, 1.3], size: [1.5, 3.5], gravity: -30, spread: 1.2, shape: 'star' });
        }
        if (open >= 1) story();
      }
      if (phase === 'story') world = Math.min(1, world + dt * 0.8);
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        if ((f.d -= dt) > 0) continue;
        f.vx += 260 * dt;
        f.x += f.vx * dt;
        f.y += (f.vy + Math.sin(game.t * 6 + i) * 60) * dt;
        if (f.x > W + 40 || f.y < -40) flying.splice(i, 1);
      }
    },
    draw(ctx, w, h) {
      art.drawSky(ctx, w, h, game.t, { moonX: w * 0.2, moonY: h * 0.12 });
      if (world > 0) drawWorld(ctx, w, h);
      if (open < 1) drawEnvelope(ctx);
      parts.draw(ctx);
      snow.draw(ctx, w, h);
    },
    pointer(type, x, y) {
      if (type !== 'down' || phase !== 'envelope') return;
      phase = 'opening';
      tPhase = 0;
      audio.unlock();
      game.preload('intro_a', 'intro_b', 'intro_c');
      audio.sfx('open');
      audio.vibrate(20);
      if (hintEl) { hintEl.remove(); hintEl = null; }
    },
  };
}
