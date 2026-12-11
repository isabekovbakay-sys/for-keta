// Общий набор рисунков: небо, горы, ёлки, медвежонок, звёзды, снег, частицы.
// Всё рисуется кодом, без картинок, в одном стиле (ночная зима, тёплые огни).
import { W, rand, pick, seeded, lerp, clamp } from './core.js';

export const PAL = {
  night0: '#070b22',
  night1: '#0e1640',
  night2: '#1c2a66',
  night3: '#34408a',
  dusk: '#5b4a9c',
  snow: '#eef4ff',
  snowShade: '#c3d3f2',
  snowDeep: '#8fa6dc',
  ice: '#bfe6ff',
  iceDeep: '#6fb4e8',
  gold: '#ffd98a',
  goldDeep: '#ffb347',
  red: '#e5484d',
  redDeep: '#b3262f',
  green: '#1f7a5a',
  greenDeep: '#0f4d3d',
  greenLight: '#3aa47a',
  pink: '#ff9ec4',
  teal: '#5ee6c8',
  violet: '#a78bfa',
  fur: '#b97a48',
  furDark: '#8a5630',
  furLight: '#f3d8b4',
  ink: '#1a1330',
  white: '#ffffff',
};

export const LIGHTS = ['#ffd98a', '#ff7b7b', '#7bd5ff', '#8cf0b0', '#ff9ec4', '#c7a6ff'];

// ---------- примитивы ----------
export function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
  ctx.fill();
}

export function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Мягкое свечение (радиальный градиент)
export function glow(ctx, x, y, r, color = PAL.gold, alpha = 0.6) {
  if (r <= 0 || alpha <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexA(color, alpha));
  g.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function hexA(hex, a) {
  if (hex[0] !== '#') return hex;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------- небо ----------
const skyStars = (() => {
  const r = seeded(7);
  const arr = [];
  for (let i = 0; i < 90; i++) arr.push({ x: r(), y: r() * 0.75, s: 0.4 + r() * 1.3, p: r() * 6.28, sp: 0.6 + r() * 2 });
  return arr;
})();

export function drawSky(ctx, w, h, t, o = {}) {
  const { aurora = true, moon = true, top = PAL.night0, mid = PAL.night1, bottom = PAL.night3, stars = 1 } = o;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, w + 40, h + 40);

  if (aurora) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const col = [PAL.teal, PAL.violet, '#58a6ff'][i];
      const yy = h * (0.16 + i * 0.07);
      const gr = ctx.createLinearGradient(0, yy - 60, 0, yy + 90);
      gr.addColorStop(0, hexA(col, 0));
      gr.addColorStop(0.45, hexA(col, 0.11));
      gr.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(-10, yy + 90);
      for (let x = -10; x <= w + 10; x += 20) {
        ctx.lineTo(x, yy - 50 + Math.sin(x * 0.012 + t * 0.25 + i * 2) * 26 + Math.sin(x * 0.03 + t * 0.4 + i) * 10);
      }
      ctx.lineTo(w + 10, yy + 90);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  if (stars > 0) {
    for (const s of skyStars) {
      const a = (0.45 + 0.55 * Math.sin(t * s.sp + s.p)) * stars;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + a * 0.7})`;
      circle(ctx, s.x * w, s.y * h, s.s);
    }
  }

  if (moon) {
    const mx = o.moonX ?? w * 0.8, my = o.moonY ?? h * 0.13, mr = o.moonR ?? 22;
    glow(ctx, mx, my, mr * 4.2, '#cfe0ff', 0.28);
    ctx.fillStyle = '#f4f7ff';
    circle(ctx, mx, my, mr);
    ctx.fillStyle = 'rgba(160,180,230,.35)';
    circle(ctx, mx - mr * 0.3, my - mr * 0.2, mr * 0.22);
    circle(ctx, mx + mr * 0.35, my + mr * 0.3, mr * 0.15);
    circle(ctx, mx + mr * 0.1, my - mr * 0.5, mr * 0.1);
  }
}

// ---------- горы и сугробы ----------
// Силуэт гор. baseY — линия подножия, amp — высота пиков.
export function drawMountains(ctx, w, h, baseY, amp, seed, color, snowCaps = false, offset = 0) {
  const r = seeded(seed);
  const pts = [];
  const step = 26;
  let ph1 = r() * 10, ph2 = r() * 10, ph3 = r() * 10;
  for (let x = -step; x <= w + step; x += step) {
    const xx = x + offset;
    const n = Math.sin(xx * 0.011 + ph1) * 0.55 + Math.sin(xx * 0.027 + ph2) * 0.3 + Math.sin(xx * 0.061 + ph3) * 0.15;
    pts.push([x, baseY - amp * (0.55 + n * 0.45)]);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-step, h + 20);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(w + step, h + 20);
  ctx.closePath();
  ctx.fill();
  if (snowCaps) {
    ctx.fillStyle = 'rgba(240,246,255,.55)';
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      if (y < pts[i - 1][1] && y <= pts[i + 1][1]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 13, y + 14);
        ctx.lineTo(x - 5, y + 10);
        ctx.lineTo(x, y + 16);
        ctx.lineTo(x + 6, y + 9);
        ctx.lineTo(x + 13, y + 14);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

// Мягкий снежный холм
export function drawHill(ctx, w, h, y, amp, seed, color, offset = 0) {
  const r = seeded(seed);
  const ph = r() * 10, ph2 = r() * 10;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-10, h + 20);
  for (let x = -10; x <= w + 10; x += 12) {
    const xx = x + offset;
    ctx.lineTo(x, y + Math.sin(xx * 0.012 + ph) * amp + Math.sin(xx * 0.031 + ph2) * amp * 0.35);
  }
  ctx.lineTo(w + 10, h + 20);
  ctx.closePath();
  ctx.fill();
}

// ---------- ёлка ----------
// x, y — основание ствола; size — высота.
export function drawPine(ctx, x, y, size, o = {}) {
  const { snow = true, color = PAL.green, dark = PAL.greenDeep, alpha = 1 } = o;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#5a3a26';
  ctx.fillRect(x - size * 0.04, y - size * 0.12, size * 0.08, size * 0.13);
  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const ty = y - size * 0.1 - (size * 0.9 * i) / tiers * 0.82;
    const tw = size * (0.36 - i * 0.085);
    const th = size * 0.42;
    ctx.fillStyle = i % 2 ? color : dark;
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.quadraticCurveTo(x + tw * 0.5, ty - th * 0.3, x + tw, ty);
    ctx.quadraticCurveTo(x, ty + th * 0.12, x - tw, ty);
    ctx.quadraticCurveTo(x - tw * 0.5, ty - th * 0.3, x, ty - th);
    ctx.fill();
    if (snow) {
      ctx.fillStyle = 'rgba(238,244,255,.92)';
      ctx.beginPath();
      ctx.moveTo(x, ty - th);
      ctx.quadraticCurveTo(x + tw * 0.3, ty - th * 0.55, x + tw * 0.48, ty - th * 0.36);
      ctx.quadraticCurveTo(x + tw * 0.2, ty - th * 0.42, x + tw * 0.08, ty - th * 0.3);
      ctx.quadraticCurveTo(x - tw * 0.1, ty - th * 0.46, x - tw * 0.3, ty - th * 0.34);
      ctx.quadraticCurveTo(x - tw * 0.3, ty - th * 0.6, x, ty - th);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------- звезда ----------
export function starPath(ctx, x, y, r, rot = -Math.PI / 2, points = 5, inner = 0.46) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 ? r * inner : r;
    const a = rot + (i * Math.PI) / points;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}

export function drawStar(ctx, x, y, r, o = {}) {
  const { color = PAL.gold, glowA = 0.55, rot = 0, face = false, t = 0 } = o;
  if (glowA > 0) glow(ctx, x, y, r * 3.2, color, glowA);
  ctx.save();
  ctx.lineJoin = 'round';
  starPath(ctx, x, y, r, -Math.PI / 2 + rot);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = r * 0.28;
  ctx.strokeStyle = color;
  ctx.stroke();
  starPath(ctx, x - r * 0.08, y - r * 0.1, r * 0.5, -Math.PI / 2 + rot);
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.fill();
  if (face) {
    const blink = Math.sin(t * 0.9) > 0.985 ? 0.15 : 1;
    ctx.fillStyle = PAL.ink;
    ellipse(ctx, x - r * 0.26, y + r * 0.02, r * 0.09, r * 0.12 * blink);
    ellipse(ctx, x + r * 0.26, y + r * 0.02, r * 0.09, r * 0.12 * blink);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y + r * 0.14, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,120,140,.55)';
    ellipse(ctx, x - r * 0.45, y + r * 0.2, r * 0.11, r * 0.07);
    ellipse(ctx, x + r * 0.45, y + r * 0.2, r * 0.11, r * 0.07);
  }
  ctx.restore();
}

// Искорка — звёздочка-проводник (маленькая звезда с лицом и шлейфом)
export function drawSpark(ctx, x, y, r, t) {
  const by = y + Math.sin(t * 2.4) * r * 0.25;
  for (let i = 1; i <= 4; i++) {
    ctx.fillStyle = `rgba(255,217,138,${0.22 - i * 0.045})`;
    circle(ctx, x - i * r * 0.55, by + i * r * 0.4 + Math.sin(t * 5 + i) * 1.5, r * (0.45 - i * 0.07));
  }
  drawStar(ctx, x, by, r, { face: true, t, rot: Math.sin(t * 1.5) * 0.12, glowA: 0.6 });
}

// ---------- ёлочный шар ----------
export function drawOrnament(ctx, x, y, r, color, o = {}) {
  const { glowA = 0.35, lit = true } = o;
  if (lit && glowA > 0) glow(ctx, x, y, r * 2.6, color, glowA);
  ctx.fillStyle = '#d9b45a';
  ctx.fillRect(x - r * 0.2, y - r * 1.22, r * 0.4, r * 0.32);
  ctx.strokeStyle = '#d9b45a';
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.beginPath();
  ctx.arc(x, y - r * 1.34, r * 0.16, 0, Math.PI * 2);
  ctx.stroke();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, color);
  g.addColorStop(1, shade(color, -0.35));
  ctx.fillStyle = lit ? g : shade(color, -0.55);
  circle(ctx, x, y, r);
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ellipse(ctx, x - r * 0.38, y - r * 0.42, r * 0.2, r * 0.12, -0.6);
}

export function shade(hex, k) {
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  const f = (v) => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---------- подарок ----------
export function drawGift(ctx, x, y, s, color = PAL.red, ribbon = PAL.gold) {
  ctx.fillStyle = 'rgba(10,20,50,.22)';
  ellipse(ctx, x, y, s * 0.62, s * 0.12);
  ctx.fillStyle = color;
  roundRect(ctx, x - s / 2, y - s * 0.78, s, s * 0.78, s * 0.08);
  ctx.fill();
  ctx.fillStyle = shade(color, -0.18);
  roundRect(ctx, x - s * 0.56, y - s * 0.92, s * 1.12, s * 0.26, s * 0.07);
  ctx.fill();
  ctx.fillStyle = ribbon;
  ctx.fillRect(x - s * 0.08, y - s * 0.92, s * 0.16, s * 0.92);
  ctx.beginPath();
  ctx.ellipse(x - s * 0.16, y - s * 1.02, s * 0.17, s * 0.1, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x + s * 0.16, y - s * 1.02, s * 0.17, s * 0.1, 0.5, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- снежинка ----------
export function drawSnowflake(ctx, x, y, r, rot = 0, color = '#fff', lw = 1.4) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.25, -r * 0.8);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.25, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- медвежонок ----------
// x, y — точка под лапами. s — масштаб (1 = рост около 66 единиц).
// o: { t, dir (1 вправо / -1 влево), walk (0..1), mood: 'happy'|'wow'|'oops'|'sleep', hat, glowA, arms: 'down'|'up' }
export function drawBear(ctx, x, y, s = 1, o = {}) {
  const { t = 0, dir = 1, walk = 0, mood = 'happy', hat = true, glowA = 0, arms = 'down', shadow = true } = o;
  // o.colors: { fur, furDark, furLight, scarf, scarfDeep, hat } — to draw a second, different bear
  const C = Object.assign({ fur: PAL.fur, furDark: PAL.furDark, furLight: PAL.furLight, scarf: PAL.red, scarfDeep: PAL.redDeep, hat: PAL.red }, o.colors || {});
  ctx.save();
  ctx.translate(x, y);
  if (glowA > 0) glow(ctx, 0, -34 * s, 70 * s, PAL.gold, glowA);
  ctx.scale(s * dir, s);
  const step = Math.sin(t * 11) * walk;
  const bob = walk ? Math.abs(Math.sin(t * 11)) * -2.2 * walk : Math.sin(t * 2.2) * 0.7;

  if (shadow) {
    ctx.fillStyle = 'rgba(10,20,55,.28)';
    ellipse(ctx, 0, 1, 19, 4.5);
  }
  // задние лапы
  ctx.fillStyle = C.furDark;
  ellipse(ctx, -8 + step * 3, -3 - Math.max(0, step) * 2.5, 7, 5.5);
  ellipse(ctx, 8 - step * 3, -3 - Math.max(0, -step) * 2.5, 7, 5.5);

  ctx.translate(0, bob);
  // хвостик
  ctx.fillStyle = C.furDark;
  circle(ctx, -14, -12, 4);
  // тело
  ctx.fillStyle = C.fur;
  ellipse(ctx, 0, -17, 15.5, 15);
  ctx.fillStyle = C.furLight;
  ellipse(ctx, 1, -14.5, 9, 10);
  // лапки
  ctx.fillStyle = C.fur;
  if (arms === 'up') {
    ellipse(ctx, -15, -30, 4.6, 8, 0.55);
    ellipse(ctx, 15, -30, 4.6, 8, -0.55);
  } else {
    ellipse(ctx, -14.5, -18 + step * 1.5, 4.6, 8, 0.3 + step * 0.25);
    ellipse(ctx, 14.5, -18 - step * 1.5, 4.6, 8, -0.3 + step * 0.25);
  }
  // шарф
  ctx.fillStyle = C.scarf;
  roundRect(ctx, -13.5, -33.5, 27, 7.5, 3.7);
  ctx.fill();
  ctx.save();
  ctx.translate(-8, -28);
  ctx.rotate(0.25 + Math.sin(t * 3) * 0.08 + walk * 0.25);
  ctx.fillStyle = C.scarfDeep;
  roundRect(ctx, -3.5, 0, 7, 14, 2.5);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.fillRect(-6, -33.5, 2.5, 7.5);
  ctx.fillRect(2, -33.5, 2.5, 7.5);

  // голова
  const hy = -46;
  ctx.fillStyle = C.fur;
  circle(ctx, -13.5, hy - 13, 6.8);
  circle(ctx, 13.5, hy - 13, 6.8);
  ctx.fillStyle = '#e9a5a0';
  circle(ctx, -13.5, hy - 13, 3.6);
  circle(ctx, 13.5, hy - 13, 3.6);
  ctx.fillStyle = C.fur;
  ellipse(ctx, 0, hy, 18.5, 16.5);
  // мордочка
  ctx.fillStyle = C.furLight;
  ellipse(ctx, 1.5, hy + 5.5, 8.6, 6.4);
  ctx.fillStyle = PAL.ink;
  ellipse(ctx, 1.5, hy + 2.6, 3.1, 2.2);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'wow') {
    ctx.fillStyle = PAL.ink;
    ellipse(ctx, 1.5, hy + 8, 2.2, 2.6);
  } else if (mood === 'oops') {
    ctx.arc(1.5, hy + 10.5, 3, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.moveTo(1.5, hy + 4.6);
    ctx.lineTo(1.5, hy + 6.6);
    ctx.arc(-0.9, hy + 6.4, 2.4, 0, 0.9 * Math.PI);
    ctx.moveTo(1.5, hy + 6.6);
    ctx.arc(3.9, hy + 6.4, 2.4, Math.PI, 0.1 * Math.PI, true);
    ctx.stroke();
  }
  // глаза
  const blink = mood === 'sleep' ? 0.1 : (Math.sin(t * 0.8 + 1) > 0.985 ? 0.12 : 1);
  ctx.fillStyle = PAL.ink;
  if (mood === 'oops') {
    ctx.lineWidth = 1.5;
    for (const ex of [-6.5, 9]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2, hy - 3); ctx.lineTo(ex + 2, hy - 1); ctx.lineTo(ex - 2, hy + 1);
      ctx.stroke();
    }
  } else {
    const er = mood === 'wow' ? 3 : 2.5;
    ellipse(ctx, -6.5, hy - 1.5, er, er * blink);
    ellipse(ctx, 9, hy - 1.5, er, er * blink);
    if (blink > 0.5) {
      ctx.fillStyle = '#fff';
      circle(ctx, -5.7, hy - 2.4, 0.9);
      circle(ctx, 9.8, hy - 2.4, 0.9);
    }
  }
  // румянец
  ctx.fillStyle = 'rgba(255,120,140,.5)';
  ellipse(ctx, -11.5, hy + 4.5, 3.4, 2.2);
  ellipse(ctx, 13.5, hy + 4.5, 3.2, 2.2);

  // колпак
  if (hat) {
    ctx.fillStyle = C.hat;
    ctx.beginPath();
    ctx.moveTo(-13, hy - 12);
    ctx.quadraticCurveTo(-4, hy - 36, 13, hy - 30 + Math.sin(t * 3) * 1.2);
    ctx.quadraticCurveTo(6, hy - 26, 13, hy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    roundRect(ctx, -15.5, hy - 15.5, 31, 7, 3.5);
    ctx.fill();
    circle(ctx, 14.5, hy - 30 + Math.sin(t * 3) * 1.2, 4.2);
  }
  ctx.restore();
}

// ---------- домик с тёплым окном ----------
export function drawCabin(ctx, x, y, s, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  glow(ctx, 0, -14, 60, PAL.goldDeep, 0.25 + Math.sin(t * 3) * 0.03);
  ctx.fillStyle = '#5d3b2a';
  ctx.fillRect(-24, -26, 48, 26);
  ctx.fillStyle = '#4a2d20';
  for (let i = 0; i < 4; i++) ctx.fillRect(-24, -26 + i * 7, 48, 1.2);
  ctx.fillStyle = PAL.snow;
  ctx.beginPath();
  ctx.moveTo(-31, -24); ctx.lineTo(0, -50); ctx.lineTo(31, -24);
  ctx.quadraticCurveTo(15, -29, 0, -27);
  ctx.quadraticCurveTo(-15, -29, -31, -24);
  ctx.fill();
  ctx.fillStyle = '#6b4634';
  ctx.fillRect(12, -50, 7, 14);
  ctx.fillStyle = PAL.snow;
  ctx.fillRect(11, -52, 9, 3.5);
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(-16, -19, 12, 12);
  ctx.fillStyle = '#5d3b2a';
  ctx.fillRect(-10.6, -19, 1.2, 12);
  ctx.fillRect(-16, -13.6, 12, 1.2);
  ctx.fillStyle = '#3c2318';
  roundRect(ctx, 4, -19, 11, 19, 2);
  ctx.fill();
  ctx.fillStyle = PAL.gold;
  circle(ctx, 12.5, -9, 1);
  // дымок
  for (let i = 0; i < 3; i++) {
    const k = ((t * 0.35 + i / 3) % 1);
    ctx.fillStyle = `rgba(220,230,255,${0.3 * (1 - k)})`;
    circle(ctx, 15.5 + Math.sin(k * 5 + i) * 4, -54 - k * 30, 3 + k * 5);
  }
  ctx.restore();
}

// ---------- падающий снег ----------
export class Snow {
  constructor(n = 60, far = false) {
    this.p = [];
    for (let i = 0; i < n; i++) this.p.push(this._make(true, far));
    this.far = far;
  }
  _make(any, far) {
    const z = far ? rand(0.3, 0.7) : rand(0.4, 1.2);
    return { x: rand(-0.1, 1.1), y: any ? rand(-0.1, 1.1) : -0.05, z, ph: rand(6.28), sw: rand(0.6, 1.6) };
  }
  update(dt, wind = 0) {
    for (const f of this.p) {
      f.y += dt * 0.07 * f.z;
      f.x += dt * (wind * 0.1 * f.z + Math.sin(f.ph += dt * f.sw) * 0.012);
      if (f.y > 1.05) Object.assign(f, this._make(false, this.far));
      if (f.x > 1.12) f.x = -0.1;
      if (f.x < -0.12) f.x = 1.1;
    }
  }
  draw(ctx, w, h) {
    ctx.fillStyle = '#fff';
    for (const f of this.p) {
      ctx.globalAlpha = clamp(0.35 + f.z * 0.5, 0, 1);
      circle(ctx, f.x * w, f.y * h, f.z * 1.8);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- частицы (искры, конфетти, снежные брызги) ----------
export class Particles {
  constructor() { this.p = []; }
  // o: { n, colors, speed:[min,max], life:[min,max], size:[min,max], gravity, shape:'dot'|'star'|'confetti'|'snow', angle, spread, drag }
  emit(x, y, o = {}) {
    const {
      n = 12, colors = [PAL.gold, '#fff'], speed = [40, 140], life = [0.4, 0.9], size = [1.5, 3.5],
      gravity = 120, shape = 'dot', angle = -Math.PI / 2, spread = Math.PI * 2, drag = 1.5,
    } = o;
    for (let i = 0; i < n; i++) {
      const a = angle + rand(-spread / 2, spread / 2);
      const v = rand(speed[0], speed[1]);
      const l = rand(life[0], life[1]);
      this.p.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, max: l,
        size: rand(size[0], size[1]), color: pick(colors), gravity, shape, rot: rand(6.28), vr: rand(-8, 8), drag,
      });
    }
    if (this.p.length > 900) this.p.splice(0, this.p.length - 900);
  }
  update(dt) {
    for (let i = this.p.length - 1; i >= 0; i--) {
      const q = this.p[i];
      q.life -= dt;
      if (q.life <= 0) { this.p.splice(i, 1); continue; }
      const d = Math.max(0, 1 - q.drag * dt);
      q.vx *= d; q.vy *= d;
      q.vy += q.gravity * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.rot += q.vr * dt;
    }
  }
  draw(ctx) {
    for (const q of this.p) {
      const k = q.life / q.max;
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.fillStyle = q.color;
      if (q.shape === 'star') {
        starPath(ctx, q.x, q.y, q.size * (0.6 + k * 0.6), q.rot, 4, 0.4);
        ctx.fill();
      } else if (q.shape === 'confetti') {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.rot);
        ctx.fillRect(-q.size, -q.size * 0.45 * Math.cos(q.rot * 2), q.size * 2, q.size * 0.9 * Math.cos(q.rot * 2));
        ctx.restore();
      } else {
        circle(ctx, q.x, q.y, q.size * (q.shape === 'snow' ? 1 : 0.5 + k * 0.5));
      }
    }
    ctx.globalAlpha = 1;
  }
  get count() { return this.p.length; }
}

// ---------- салют ----------
export class Fireworks {
  constructor() { this.rockets = []; this.parts = new Particles(); this.flash = 0; }
  launch(x, y0, yTop, color, onBurst) {
    this.rockets.push({ x, y: y0, yTop, color: color || pick(LIGHTS), v: rand(380, 480), onBurst, sway: rand(-18, 18) });
  }
  burst(x, y, color) {
    const colors = [color, '#fff', shade(color, 0.4)];
    this.parts.emit(x, y, { n: 46, colors, speed: [60, 210], life: [0.8, 1.6], size: [1.6, 3.2], gravity: 55, drag: 1.7 });
    this.parts.emit(x, y, { n: 14, colors: ['#fff'], speed: [20, 90], life: [0.5, 1.1], size: [1, 2], gravity: 40, shape: 'star' });
    this.flash = 0.35;
  }
  update(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.y -= r.v * dt;
      r.x += r.sway * dt;
      if (Math.random() < 0.6) this.parts.emit(r.x, r.y, { n: 1, colors: [PAL.gold], speed: [5, 25], life: [0.2, 0.45], size: [1, 2], gravity: 60 });
      if (r.y <= r.yTop) {
        this.burst(r.x, r.y, r.color);
        if (r.onBurst) r.onBurst(r);
        this.rockets.splice(i, 1);
      }
    }
    this.parts.update(dt);
    this.flash = Math.max(0, this.flash - dt * 1.4);
  }
  draw(ctx, w, h) {
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,240,210,${this.flash * 0.12})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rockets) {
      ctx.fillStyle = '#fff';
      circle(ctx, r.x, r.y, 2);
    }
    this.parts.draw(ctx);
    ctx.restore();
  }
}

// Текст на холсте с обводкой (для редких надписей прямо в сцене)
export function label(ctx, text, x, y, size = 16, color = '#fff', align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px Comfortaa, "Trebuchet MS", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, size * 0.22);
  ctx.strokeStyle = 'rgba(8,12,40,.7)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export { W, lerp };
