// Финал: украшаем ёлку воспоминаниями → главная звезда → желание → куранты → салют → письмо → купоны.
import { W, lerp, rand, pick, ease, wait, clamp, dist } from '../core.js';
import * as art from '../art.js';
import { drawBigTree, ORNAMENT_SPOTS, ORNAMENT_COLORS, treePoint } from '../treeart.js';
import { drawBunny, drawOwl, drawSnowman, drawBlizzard, drawLantern } from '../chars.js';
import { deliverWish } from '../inbox.js';

// The second bear: the one who walks home by the light of the tree
const HIM = { fur: '#8f5c36', furDark: '#6b4226', furLight: '#ecd0a8', scarf: '#3f7fe0', scarfDeep: '#2a5cb0', hat: '#3f7fe0' };

export default function create(game, done, opts = {}) {
  const T = game.T.tree;
  const S = game.S;
  const { ui, audio, cfg, state } = game;
  const mems = (cfg.memories || []).slice(0, 4);
  while (mems.length < 4) mems.push({ emoji: '✨', caption: '' });
  const fast = game.debug.fast;
  const pause = (ms) => wait(fast ? ms * 0.2 : ms);

  const snow = new art.Snow(60);
  const parts = new art.Particles();
  const fw = new art.Fireworks();

  let phase = 'idle';   // idle → place → starwait → starfly → lit → clock → happy → end
  let lit = 0, litTarget = 0, star = 0, starTarget = 0, aura = 0, auraTarget = 0;
  const orn = [0, 1, 2, 3].map(() => ({ st: 'tray', k: 0 }));
  let waiter = null;
  let flyStar = null;      // { k }
  let lantern = null;      // { k }
  let wishStar = 0;
  let strikes = 0, lastStrike = -1, ring = 0, clockGlow = 0, clockAlpha = 1;
  let gifts = 0;
  let autoFw = 0;
  let panel = null, cdTimer = null;
  let bearMood = 'happy', bearArms = 'down';
  let fwHintShown = false;
  let alive = true;
  const he = { on: 0, x: W + 50, walk: 0 };   // the one she was waiting for
  let guests = 0;                              // 0..1: friends gathering at the tree
  let together = 0;                            // 0..1: the two bears side by side
  let heartAcc = 0;

  // ---------- геометрия ----------
  const G = () => {
    const h = game.h;
    const H = Math.min(h * 0.42, 320);
    return {
      h, H,
      tx: W / 2, ty: h * 0.7,
      bx: W * 0.15, by: h * 0.79,
      sx: W * 0.27, sy: h * 0.655,
      hx: W * 0.315, hy: h * 0.795,
      trayY: h * 0.865,
      cx: W * 0.19, cy: Math.max(74, h * 0.115), cr: 31,
      wx: W * 0.74, wy: h * 0.085,
    };
  };
  const trayPos = (i, g) => [W * (0.29 + i * 0.185), g.trayY];
  const spotPos = (i, g) => treePoint(g.tx, g.ty, g.H, ORNAMENT_SPOTS[i][0], ORNAMENT_SPOTS[i][1]);
  const topPos = (g) => [g.tx, g.ty - g.H * 1.035];
  const waitInput = () => new Promise((r) => { waiter = r; });
  const fire = (v) => { if (waiter) { const r = waiter; waiter = null; r(v); } };

  // ---------- салют ----------
  function launch(x, yTop) {
    const g = G();
    audio.sfx('rocket');
    fw.launch(x, g.h * 0.72, yTop, pick(art.LIGHTS), () => audio.sfx('firework'));
  }
  function volley(n = 5) {
    for (let i = 0; i < n; i++) setTimeout(() => { if (alive) launch(rand(40, W - 40), rand(game.h * 0.1, game.h * 0.36)); }, i * 260 + rand(0, 120));
  }
  function confetti() {
    for (let i = 0; i < 5; i++) {
      parts.emit(rand(20, W - 20), -10, { n: 14, colors: art.LIGHTS, speed: [20, 120], life: [2.2, 3.6], size: [2.5, 4.5], gravity: 70, shape: 'confetti', angle: Math.PI / 2, spread: 2, drag: 0.6 });
    }
  }

  // ---------- финальная панель ----------
  function newYearInfo() {
    const now = new Date();
    const target = now.getMonth() >= 6 ? new Date(now.getFullYear() + 1, 0, 1) : new Date(now.getFullYear(), 0, 1);
    return { target, after: game.debug.midnight || now >= target };
  }

  function showEnd() {
    phase = 'end';
    state.finished = true;
    game.save();
    if (panel) panel.remove();
    panel = ui.endPanel();
    const top = ui.el('div');
    const row = ui.el('div', 'row');
    panel.append(top, row);

    const paintTop = () => {
      const info = newYearInfo();
      top.innerHTML = '';
      if (info.after) {
        clearInterval(cdTimer);
        const b = ui.el('button', 'btn');
        b.textContent = T.end.secret;
        b.addEventListener('click', async () => {
          audio.sfx('open');
          panel.style.display = 'none';
          await ui.letter(cfg.midnightLetter || '', cfg.sign || '', game.T.memory.again, cfg.letterVoice !== false ? 'midnight' : null);
          panel.style.display = '';
          volley(6);
        });
        top.append(b);
        return true;
      }
      const ms = info.target - new Date();
      const d = Math.floor(ms / 864e5), hh = Math.floor(ms / 36e5) % 24, mm = Math.floor(ms / 6e4) % 60, ss = Math.floor(ms / 1e3) % 60;
      const u = T.end.units;
      const cd = ui.el('div', 'countdown');
      cd.innerHTML = `${T.end.countdown}<b>${d}${u[0]} ${String(hh).padStart(2, '0')}${u[1]} ${String(mm).padStart(2, '0')}${u[2]} ${String(ss).padStart(2, '0')}${u[3]}</b><small>${T.end.comeBack}</small>`;
      top.append(cd);
      return false;
    };
    const wasAfter = paintTop();
    if (!wasAfter) {
      cdTimer = setInterval(() => {
        if (!alive) { clearInterval(cdTimer); return; }
        if (panel.style.display === 'none') return;
        if (paintTop()) { volley(10); confetti(); audio.sfx('bell'); }
      }, 1000);
    }

    const mk = (label, fn) => {
      const b = ui.el('button', 'btn ghost small');
      b.textContent = label;
      b.addEventListener('click', () => { audio.sfx('tap'); fn(); });
      row.append(b);
    };
    mk(T.end.letter, async () => {
      panel.style.display = 'none';
      await ui.letter(cfg.letter || '', cfg.sign || '', game.T.memory.again, cfg.letterVoice !== false ? 'letter' : null);
      panel.style.display = '';
    });
    if ((cfg.coupons || []).length) mk(T.end.coupons, async () => {
      panel.style.display = 'none';
      await showCoupons();
      panel.style.display = '';
    });
    mk(T.end.wish, async () => {
      panel.style.display = 'none';
      await showSend();
      panel.style.display = '';
    });
    mk(T.end.replay, () => { done('replay'); });
    if (!fwHintShown) {
      fwHintShown = true;
      const tip = ui.el('div', 'countdown');
      tip.style.fontSize = '.74em';
      tip.innerHTML = `${T.end.fireworks}<br>${T.end.memories}`;
      panel.prepend(tip);
      setTimeout(() => tip.remove(), 9000);
    }
  }

  function showCoupons() {
    const used = new Set(state.used || []);
    return ui.coupons(cfg.coupons || [], T.coupons, used, (i, on) => {
      on ? used.add(i) : used.delete(i);
      state.used = [...used];
      game.save();
    });
  }

  // ---------- сценарий ----------
  async function walkIn() {
    const g = G();
    he.on = 1;
    he.walk = 1;
    he.x = W + 50;
    const dur = fast ? 500 : 3000;
    const t0 = performance.now();
    let lastStep = 0;
    while (alive) {
      const k = Math.min(1, (performance.now() - t0) / dur);
      he.x = lerp(W + 50, g.hx, ease.out(k));
      if (performance.now() - lastStep > 260) { lastStep = performance.now(); audio.sfx('step'); }
      if (k >= 1) break;
      await wait(16);
    }
    he.walk = 0;
    together = 0.001;
    guests = 0.001;
    bearMood = 'wow';
    audio.sfx('star');
    audio.vibrate(40);
    parts.emit((g.bx + g.hx) / 2, g.by - 70, { n: 18, colors: ['#ff8fa3', '#ffd0d8', '#fff'], speed: [30, 110], life: [0.8, 1.6], size: [2, 4], gravity: -25, shape: 'star' });
  }

  async function flow() {
    game.preload('tree_pre', 'tree_secret', 'tree_lit');
    await ui.say(S.tree_pre);
    phase = 'place';
    ui.hint(T.hintPlace);
    await waitInput();
    ui.hint('');
    await pause(900);
    await ui.say(S.tree_secret);

    phase = 'starwait';
    ui.hint(T.hintStar);
    await waitInput();
    ui.hint('');
    phase = 'starfly';
    bearArms = 'up';
    bearMood = 'wow';
    audio.sfx('magic');
    flyStar = { k: 0 };
    await waitInput();           // the star has reached the top
    flyStar = null;
    starTarget = 1;
    auraTarget = 1;
    litTarget = 16;
    gifts = 0.001;
    game.shake = 5;
    audio.sfx('win');
    audio.vibrate(60);
    const g = G();
    const [px, py] = topPos(g);
    parts.emit(px, py, { n: 50, speed: [60, 260], life: [0.7, 1.6], size: [2, 4.5], gravity: 50, shape: 'star' });
    phase = 'lit';
    await pause(2200);
    bearArms = 'down';
    bearMood = 'happy';
    game.preload('tree_fly', 'tree_home', 'tree_happy', 'tree_letter');
    await ui.say(S.tree_lit);

    // her wish, carried east in the lantern
    const wish = await ui.wishInput({ ...T.wish, value: state.wish || '' });
    if (wish) { state.wish = wish; game.save(); deliverWish(game, wish); }
    audio.sfx('whoosh');
    lantern = { k: 0 };
    await waitInput();           // the wish lantern has flown away
    lantern = null;
    audio.sfx('star');
    await pause(700);
    await ui.say(S.tree_fly);

    // he comes home by the light
    await walkIn();
    await pause(900);
    await ui.say(S.tree_home);
    bearMood = 'happy';

    phase = 'clock';
    ui.hint(T.hintClock);
    await waitInput();           // twelve strikes
    ui.hint('');
    phase = 'happy';
    bearArms = 'up';
    bearMood = 'wow';
    audio.music('jingle');
    volley(7);
    confetti();
    autoFw = 1.6;
    const title = ui.bigTitle(`${T.happy}<small>${ui.esc(T.happySub)}</small>`);
    if (cfg.letterVoice !== false) audio.preloadVoice(['letter']);
    game.preload('tree_gifts', 'tree_real');
    await pause(900);
    const cheer = S.tree_happy[0];
    audio.playVoice(cheer.id, cheer.text);
    await pause(4200);
    title.remove();
    bearArms = 'down';
    bearMood = 'happy';
    await ui.say(S.tree_letter);
    await ui.button(T.openLetter);
    await ui.letter(cfg.letter || '', cfg.sign || '', T.letterNext, cfg.letterVoice !== false ? 'letter' : null);
    if ((cfg.coupons || []).length) {
      await ui.say(S.tree_gifts);
      await showCoupons();
    }
    await ui.say(S.tree_real);
    await showSend();
    volley(5);
    showEnd();
  }

  async function showSend() {
    // by now the wish has usually been delivered; this also retries if she was offline
    const delivered = await Promise.race([deliverWish(game, state.wish), wait(2500).then(() => false)]);
    return ui.sendWish({
      T: T.send,
      wish: state.wish || '',
      telegram: cfg.telegram,
      whatsapp: cfg.whatsapp,
      delivered,
      onChange: (t) => { state.wish = t; game.save(); deliverWish(game, t); },
      onSent: () => { state.wishSent = true; game.save(); },
    });
  }

  function strike() {
    if (game.t - lastStrike < 0.3 || strikes >= 12) return;
    lastStrike = game.t;
    strikes++;
    ring = 1;
    audio.sfx('bell');
    audio.vibrate(25);
    game.shake = 2.5;
    ui.chimeNumber(strikes);
    const g = G();
    parts.emit(g.cx, g.cy, { n: 8, speed: [40, 120], life: [0.4, 0.8], size: [1.5, 3], gravity: 30, shape: 'star' });
    if (strikes === 12) setTimeout(() => fire(), 700);
  }

  function drawClock(ctx, g) {
    const { cx, cy, cr } = g;
    const active = phase === 'clock';
    ctx.save();
    ctx.globalAlpha = clockAlpha;
    art.glow(ctx, cx, cy, cr * (3.2 + clockGlow * 1.2), '#cfe0ff', 0.28 + clockGlow * 0.3);
    if (ring > 0) {
      ctx.strokeStyle = `rgba(255,217,138,${ring * 0.8})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, cr + (1 - ring) * 60, 0, Math.PI * 2);
      ctx.stroke();
    }
    const pulse = active ? 1 + Math.sin(game.t * 5) * 0.035 : 1;
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = art.PAL.gold;
    art.circle(ctx, 0, 0, cr + 3.5);
    ctx.fillStyle = '#fbf7ea';
    art.circle(ctx, 0, 0, cr);
    ctx.fillStyle = '#3a2f5c';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const big = i % 3 === 0;
      art.circle(ctx, Math.sin(a) * cr * 0.8, -Math.cos(a) * cr * 0.8, big ? 2.2 : 1.2);
    }
    const minutes = 48 + strikes;
    const ma = (minutes / 60) * Math.PI * 2;
    const ha = ((11 + minutes / 60) / 12) * Math.PI * 2;
    ctx.strokeStyle = '#3a2f5c';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(ha) * cr * 0.48, -Math.cos(ha) * cr * 0.48); ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(ma) * cr * 0.72, -Math.cos(ma) * cr * 0.72); ctx.stroke();
    ctx.fillStyle = art.PAL.red;
    art.circle(ctx, 0, 0, 3);
    ctx.restore();
  }

  function drawWishLantern(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(game.t * 2) * 0.08);
    art.glow(ctx, 0, 0, 60 * s, art.PAL.goldDeep, 0.55);
    ctx.scale(s, s);
    const g = ctx.createLinearGradient(0, -18, 0, 18);
    g.addColorStop(0, '#ffe9b8');
    g.addColorStop(1, '#ff9d4d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.quadraticCurveTo(-17, 0, -10, 16);
    ctx.lineTo(10, 16);
    ctx.quadraticCurveTo(17, 0, 11, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    art.ellipse(ctx, 0, 8, 5, 7);
    ctx.fillStyle = '#b5652a';
    ctx.fillRect(-10, 15, 20, 3);
    ctx.restore();
  }

  return {
    enter() {
      if (opts.resume) {
        orn.forEach((o) => { o.st = 'tree'; o.k = 1; });
        lit = litTarget = 16;
        star = starTarget = 1;
        aura = auraTarget = 1;
        gifts = 1;
        strikes = 12;
        clockAlpha = 0.1;
        he.on = 1;
        he.x = G().hx;
        together = 1;
        guests = 1;
      }
    },
    start() {
      if (opts.resume) {
        audio.music('jingle');
        autoFw = 2;
        showEnd();
        volley(4);
      } else {
        flow().catch((e) => console.error(e));
      }
    },
    exit() {
      alive = false;
      clearInterval(cdTimer);
      if (panel) panel.remove();
      ui.hint('');
    },
    update(dt) {
      const g = G();
      snow.update(dt, 0.4);
      parts.update(dt);
      fw.update(dt);
      lit += clamp(litTarget - lit, -dt * 9, dt * 9);
      star += clamp(starTarget - star, -dt * 1.4, dt * 1.4);
      aura += clamp(auraTarget - aura, -dt * 0.9, dt * 0.9);
      ring = Math.max(0, ring - dt * 1.6);
      clockGlow = lerp(clockGlow, phase === 'clock' ? 1 : 0, dt * 3);
      if (phase === 'happy' || phase === 'end') clockAlpha = Math.max(0.1, clockAlpha - dt * 0.6);
      if (gifts > 0 && gifts < 1) gifts = Math.min(1, gifts + dt * 1.2);
      if (wishStar > 0 && wishStar < 1) wishStar = Math.min(1, wishStar + dt);
      if (guests > 0 && guests < 1) guests = Math.min(1, guests + dt * 0.9);
      if (together > 0 && together < 1) together = Math.min(1, together + dt * 1.2);
      if (together > 0) {
        heartAcc += dt;
        if (heartAcc > 0.9) {
          heartAcc = 0;
          parts.emit((g.bx + g.hx) / 2 + rand(-10, 10), g.by - 78, { n: 1, colors: ['#ff8fa3', '#ffc2cc'], speed: [14, 30], life: [1.1, 1.8], size: [2.5, 4], gravity: -18, spread: 0.8, shape: 'star' });
        }
      }

      orn.forEach((o, i) => {
        if (o.st !== 'fly') return;
        o.k += dt / 0.75;
        if (o.k >= 1) {
          o.k = 1;
          o.st = 'tree';
          const [x, y] = spotPos(i, g);
          parts.emit(x, y, { n: 14, colors: [ORNAMENT_COLORS[i], '#fff'], speed: [30, 120], life: [0.4, 0.9], shape: 'star', size: [1.5, 3.5], gravity: 40 });
          audio.sfx('light', i);
          audio.vibrate(15);
          litTarget = orn.filter((q) => q.st === 'tree').length * 4;
          auraTarget = litTarget / 16 * 0.45;
          if (orn.every((q) => q.st === 'tree') && phase === 'place') fire();
        }
      });

      if (flyStar) {
        flyStar.k += dt / (fast ? 0.5 : 2);
        const [x, y] = this._flyPos(g);
        parts.emit(x, y, { n: 2, speed: [10, 50], life: [0.4, 0.9], size: [1.2, 3], gravity: 30, shape: 'star' });
        if (flyStar.k >= 1) { flyStar.k = 1; fire(); }
      }
      if (lantern) {
        lantern.k += dt / (fast ? 0.6 : 3.4);
        if (lantern.k >= 1) { lantern.k = 1; fire(); }
      }
      if ((phase === 'happy' || phase === 'end') && autoFw > 0) {
        autoFw -= dt;
        if (autoFw <= 0) {
          launch(rand(40, W - 40), rand(g.h * 0.1, g.h * 0.34));
          autoFw = phase === 'happy' ? rand(0.5, 1.1) : rand(2.2, 4.5);
        }
      }
    },
    _flyPos(g) {
      const k = ease.inOut(clamp(flyStar.k, 0, 1));
      const [tx, ty] = topPos(g);
      const x0 = g.bx, y0 = g.by - 60;
      const sw = Math.sin(k * Math.PI * 3) * 46 * (1 - k);
      return [lerp(x0, tx, k) + sw, lerp(y0, ty, k) - Math.sin(k * Math.PI) * 40];
    },
    draw(ctx, w, h) {
      const g = G();
      art.drawSky(ctx, w, h, game.t, { moon: false });
      // звезда-желание
      if (wishStar > 0) {
        const tw = 0.75 + 0.25 * Math.sin(game.t * 3);
        art.drawStar(ctx, g.wx, g.wy, 5.5 * wishStar, { color: '#ffe9b8', glowA: 0.7 * tw * wishStar });
      }
      drawClock(ctx, g);
      art.drawMountains(ctx, w, h, h * 0.66, h * 0.26, 71, '#182259', true);
      art.drawMountains(ctx, w, h, h * 0.69, h * 0.15, 83, '#232f72');
      fw.draw(ctx, w, h);
      art.drawHill(ctx, w, h, h * 0.685, 7, 13, '#8ea5dc');
      art.drawPine(ctx, w * 0.07, h * 0.705, 74, { alpha: 0.95 });
      art.drawPine(ctx, w * 0.93, h * 0.7, 64, { alpha: 0.95 });
      art.drawPine(ctx, w * 0.83, h * 0.715, 46, { alpha: 0.9 });
      art.drawHill(ctx, w, h, h * 0.725, 6, 17, '#c3d3f2');
      if (aura > 0) {
        ctx.save();
        ctx.translate(g.tx, g.ty + 8);
        ctx.scale(1, 0.22);
        art.glow(ctx, 0, 0, g.H * 0.9, art.PAL.gold, 0.5 * aura);
        ctx.restore();
      }
      const ornAlpha = orn.map((o) => (o.st === 'tree' ? 1 : 0));
      drawBigTree(ctx, g.tx, g.ty, g.H, { t: game.t, lit, star, aura, ornaments: ornAlpha });
      // подарки под ёлкой
      if (gifts > 0) {
        const s = ease.back(clamp(gifts, 0, 1));
        art.drawGift(ctx, g.tx - g.H * 0.13, g.ty + 13, 26 * s, art.PAL.red, art.PAL.gold);
        art.drawGift(ctx, g.tx + g.H * 0.17, g.ty + 14, 22 * s, '#5c7cff', '#fff');
        art.drawGift(ctx, g.tx + g.H * 0.05, g.ty + 21, 18 * s, '#3aa47a', art.PAL.gold);
      }
      art.drawHill(ctx, w, h, h * 0.83, 7, 29, art.PAL.snow);

      // friends who came to the celebration
      if (guests > 0) {
        const pop = (d) => ease.back(clamp((guests - d) / 0.4, 0, 1));
        const party = phase === 'happy' || phase === 'end';
        let k = pop(0.45);
        if (k > 0) drawBlizzard(ctx, w * 0.8 + Math.sin(game.t * 0.6) * 8, h * 0.3 + Math.sin(game.t * 0.9) * 5, 0.62 * k, { t: game.t, dir: -1, mood: 'happy' });
        k = pop(0.3);
        if (k > 0) drawOwl(ctx, w * 0.07, h * 0.705 - 70, 0.6 * k, { t: game.t, dir: 1 });
        k = pop(0);
        if (k > 0) drawSnowman(ctx, w * 0.88, h * 0.8, 0.82 * k, { t: game.t, dir: -1, wave: party ? 0.5 + 0.5 * Math.sin(game.t * 6) : 0 });
        k = pop(0.15);
        if (k > 0) drawBunny(ctx, w * 0.7, h * 0.815, 0.95 * k, { t: game.t, dir: -1, mood: 'happy' });
      }

      // Keta, the one she waited for, and Sparkle
      const glowA = phase === 'starwait' ? 0.45 + 0.3 * Math.sin(game.t * 5) : 0;
      const kx = g.bx + together * 6;
      art.drawBear(ctx, kx, g.by, 0.95, { t: game.t, dir: 1, mood: bearMood, arms: bearArms, glowA });
      if (he.on > 0) {
        const hx = he.x - (he.walk ? 0 : together * 4);
        art.drawBear(ctx, hx, g.hy, 1.06, { t: game.t + 1.3, dir: -1, walk: he.walk, mood: 'happy', arms: phase === 'happy' ? 'up' : 'down', colors: HIM });
        if (phase !== 'happy') drawLantern(ctx, hx - 23, g.hy - 31 + (he.walk ? Math.sin(game.t * 11) * 1.5 : 0), 1, { t: game.t, lit: 1 });
      }
      const sk = he.on ? clamp(together, 0, 1) : 0;
      art.drawSpark(ctx, lerp(g.sx, (g.bx + g.hx) / 2 + 2, sk), lerp(g.sy, g.by - 108, sk), 11, game.t);

      // шары в лотке и в полёте
      orn.forEach((o, i) => {
        if (o.st === 'tree') return;
        const [x0, y0] = trayPos(i, g);
        if (o.st === 'tray') {
          const active = phase === 'place';
          const bob = active ? Math.sin(game.t * 3 + i * 1.3) * 4 : 0;
          if (active) art.glow(ctx, x0, y0 + bob, 40, ORNAMENT_COLORS[i], 0.35 + 0.2 * Math.sin(game.t * 4 + i));
          art.drawOrnament(ctx, x0, y0 + bob, 19, ORNAMENT_COLORS[i]);
        } else {
          const [x1, y1] = spotPos(i, g);
          const k = ease.inOut(o.k);
          const r = lerp(19, g.H * 0.042, k);
          art.drawOrnament(ctx, lerp(x0, x1, k), lerp(y0, y1, k) - Math.sin(k * Math.PI) * 70, r, ORNAMENT_COLORS[i]);
        }
      });

      if (flyStar) {
        const [x, y] = this._flyPos(g);
        art.drawStar(ctx, x, y, 13 + flyStar.k * 6, { glowA: 0.9, rot: game.t * 3 });
      }
      if (lantern) {
        const k = ease.inOut(lantern.k);
        const x = lerp(g.bx + 30, W + 40, k * k) + Math.sin(k * 7) * 14 * (1 - k);
        const y = lerp(g.by - 70, g.h * 0.16, ease.out(k));
        drawWishLantern(ctx, x, y, lerp(1.25, 0.5, k));
      }
      parts.draw(ctx);
      snow.draw(ctx, w, h);
    },
    pointer(type, x, y) {
      if (type !== 'down') return;
      const g = G();
      if (phase === 'place') {
        let best = -1, bd = 46;
        orn.forEach((o, i) => {
          if (o.st !== 'tray') return;
          const [tx, ty] = trayPos(i, g);
          const d = dist(x, y, tx, ty);
          if (d < bd) { bd = d; best = i; }
        });
        if (best >= 0) {
          orn[best].st = 'fly';
          orn[best].k = 0;
          audio.sfx('pop');
        }
      } else if (phase === 'starwait') {
        fire();
      } else if (phase === 'clock') {
        strike();
      } else if (phase === 'end' || phase === 'happy') {
        if (phase === 'end') {
          for (let i = 0; i < 4; i++) {
            const [ox, oy] = spotPos(i, g);
            if (dist(x, y, ox, oy) < 26) {
              audio.sfx('open');
              if (panel) panel.style.display = 'none';
              ui.memoryCard(mems[i], '', '', game.T.memory.again).then(() => { if (panel) panel.style.display = ''; });
              return;
            }
          }
        }
        if (y < g.h * 0.66) launch(x, Math.max(50, y));
      }
    },
  };
}
