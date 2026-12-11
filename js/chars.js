// Новые герои истории: Зайка, Сова, Снеговик, Вьюга и ручной фонарик.
// Рисуются кодом в том же стиле, что art.drawBear: плоские формы, мягкие тени, румянец,
// маленькие блики и спокойная анимация от времени t. Без картинок и без shadowBlur.
import { PAL, ellipse, circle, roundRect, glow, starPath } from './art.js';

const TAU = Math.PI * 2;
const INK = PAL.ink;
const BLUSH = 'rgba(255,120,140,.5)';
const mod = (v, m) => ((v % m) + m) % m;
const smooth = (k) => k * k * (3 - 2 * k);

// ---------- Зайка ----------
// x, y — точка под лапками. s — масштаб (1 = рост около 45 единиц вместе с ушами, ширина около 34).
// o: { t, dir (1 вправо / -1 влево), mood: 'shy' | 'happy', shadow }
// shy — ушки опущены, лапки у мордочки; happy — ушки вверх и подскок от t
// (за 1.5 с: два подскока по полсекунды и передышка; t от 0 до 0.5 даёт ровно один подскок).
const BUN = { fur: '#e8ecf8', shade: '#b3bfdf', rim: '#93a2cf', light: '#ffffff', ear: '#f7b4c6', nose: '#ee8aa5' };

function bunnyEar(ctx, px, py, rot, rim) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(rot);
  if (rim) {
    ellipse(ctx, 0, -6.9, 4.9, 8.8);
  } else {
    ctx.fillStyle = BUN.fur;
    ellipse(ctx, 0, -6.9, 3.8, 7.7);
    ctx.fillStyle = BUN.ear;
    ellipse(ctx, 0.3, -6.4, 1.9, 5.3);
  }
  ctx.restore();
}

export function drawBunny(ctx, x, y, s = 1, o = {}) {
  const { t = 0, dir = 1, mood = 'shy', shadow = true } = o;
  const happy = mood === 'happy';
  let hop = 0;
  if (happy) {
    const u = mod(t, 1.5);
    if (u < 1) hop = Math.abs(Math.sin(u * TAU));
  }
  const br = Math.sin(t * 2.4) * 0.45;
  const earL = happy ? -0.16 - hop * 0.1 : -0.5 + Math.sin(t * 1.3) * 0.03;
  const earR = happy ? 0.2 + hop * 0.12 : 0.86 + Math.sin(t * 1.3 + 1) * 0.04;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * dir, s);
  if (shadow) {
    ctx.fillStyle = 'rgba(10,20,55,.26)';
    ellipse(ctx, 0, 1, 13 - hop * 3.5, 3.4 - hop);
  }
  ctx.translate(0, -hop * 7);
  ctx.scale(1 - hop * 0.04, 1 + hop * 0.05);
  if (!happy) ctx.rotate(-0.04);

  // Сначала — тёмно-голубая каёмка под всем силуэтом (чтобы белый зайка читался на белом снегу), потом сам зайка.
  for (let pass = 0; pass < 2; pass++) {
    const rim = pass === 0;
    const g = rim ? 1.1 : 0;
    if (rim) ctx.fillStyle = BUN.rim;
    // хвостик
    if (!rim) ctx.fillStyle = BUN.light;
    circle(ctx, -10.5, -6.5, 4.2 + g);
    // лапки
    if (!rim) ctx.fillStyle = BUN.shade;
    ellipse(ctx, -5.6, -2.5, 5.7 + g, 3.3 + g);
    ellipse(ctx, 6.6, -2.5, 5.7 + g, 3.3 + g);
    // тело
    if (!rim) ctx.fillStyle = BUN.fur;
    ellipse(ctx, 0, -10 + br * 0.4, 10.6 + g, 10 + g);
    if (!rim) {
      ctx.fillStyle = BUN.light;
      ellipse(ctx, 1.2, -8.4, 6.3, 6.6);
    }
    // лапки вверх (за головой), когда радуется
    if (happy) {
      if (!rim) ctx.fillStyle = BUN.fur;
      ellipse(ctx, -11.2, -17.5 - hop * 2, 3 + g, 5.4 + g, 0.75 + hop * 0.3);
      ellipse(ctx, 11.8, -17.5 - hop * 2, 3 + g, 5.4 + g, -0.75 - hop * 0.3);
    }
    // ушки
    bunnyEar(ctx, -5.2, -29.6 + br, earL, rim);
    bunnyEar(ctx, 5.8, -29.6 + br, earR, rim);
    // голова и щёчки
    if (!rim) ctx.fillStyle = BUN.fur;
    ellipse(ctx, 0.5, -22.6 + br, 12 + g, 10.4 + g);
    circle(ctx, -6.8, -19.6 + br, 6.2 + g);
    circle(ctx, 7.8, -19.6 + br, 6.2 + g);
  }

  // мордочка
  const hy = -22.6 + br;
  ctx.fillStyle = BUN.light;
  ellipse(ctx, 2, hy + 3.4, 5.3, 3.9);
  ctx.fillStyle = BUN.nose;
  ellipse(ctx, 2, hy + 1.7, 1.6, 1.15);
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.95;
  if (happy) {
    if (hop > 0.25) {
      ctx.fillStyle = '#b3475f';
      ellipse(ctx, 2, hy + 5, 1.7, 1.9);
    } else {
      ctx.beginPath();
      ctx.moveTo(2, hy + 2.8);
      ctx.lineTo(2, hy + 3.9);
      ctx.arc(0.5, hy + 3.8, 1.5, 0, 0.9 * Math.PI);
      ctx.moveTo(2, hy + 3.9);
      ctx.arc(3.5, hy + 3.8, 1.5, Math.PI, 0.1 * Math.PI, true);
      ctx.stroke();
    }
  }
  // глаза
  const blink = Math.sin(t * 0.9 + 2) > 0.985 ? 0.12 : 1;
  if (happy && hop > 0.25) {
    ctx.lineWidth = 1.25;
    for (const ex of [-4.9, 8.3]) {
      ctx.beginPath();
      ctx.arc(ex, hy - 0.6, 2.1, 1.12 * Math.PI, 1.88 * Math.PI);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = INK;
    ellipse(ctx, -4.9, hy - 1.3, 2.15, 2.35 * blink);
    ellipse(ctx, 8.3, hy - 1.3, 2.15, 2.35 * blink);
    if (blink > 0.5) {
      ctx.fillStyle = '#fff';
      circle(ctx, -4.2, hy - 2.1, 0.85);
      circle(ctx, 9, hy - 2.1, 0.85);
    }
    if (!happy) { // бровки домиком: немножко робеет
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = 'rgba(26,19,48,.55)';
      ctx.beginPath();
      ctx.moveTo(-7.6, hy - 4.6); ctx.lineTo(-4.4, hy - 5.6);
      ctx.moveTo(10.8, hy - 4.6); ctx.lineTo(7.8, hy - 5.6);
      ctx.stroke();
    }
  }
  // румянец
  ctx.fillStyle = happy ? BLUSH : 'rgba(255,110,135,.62)';
  ellipse(ctx, -9.3, hy + 2.7, happy ? 2.8 : 3.2, happy ? 1.8 : 2.1);
  ellipse(ctx, 12, hy + 2.7, happy ? 2.6 : 3, happy ? 1.8 : 2.1);
  // лапки у мордочки: стесняется
  if (!happy) {
    ctx.fillStyle = BUN.shade;
    ellipse(ctx, -1.3, -14.9 + br, 3.2, 3.4, 0.35);
    ellipse(ctx, 5.3, -14.9 + br, 3.2, 3.4, -0.35);
    ctx.fillStyle = BUN.fur;
    ellipse(ctx, -1.3, -15.7 + br, 3.1, 3.3, 0.35);
    ellipse(ctx, 5.3, -15.7 + br, 3.1, 3.3, -0.35);
  }
  ctx.restore();
}

// ---------- Сова ----------
// x, y — под лапками (сидит на ветке). s — масштаб (1 = рост около 46 единиц с «ушками», ширина около 40).
// o: { t, dir (куда поглядывает), shadow }
const OWL = {
  body: '#a06a3c', dark: '#74482a', cream: '#f8e7c9', creamDeep: '#e3c597', eye: '#fffdf4',
  beak: '#ffb347', foot: '#f2a33c', specs: '#f0cd78',
};

export function drawOwl(ctx, x, y, s = 1, o = {}) {
  const { t = 0, dir = 1, shadow = false } = o;
  const br = Math.sin(t * 1.8) * 0.5;
  const tilt = Math.sin(t * 0.6) * 0.045;
  // медленно моргает раз в четыре с половиной секунды
  const u = mod(t + 1.3, 4.6);
  const lid = smooth(u < 0.3 ? u / 0.3 : u < 0.5 ? 1 : u < 0.95 ? 1 - (u - 0.5) / 0.45 : 0);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * dir, s);
  if (shadow) {
    ctx.fillStyle = 'rgba(10,20,55,.26)';
    ellipse(ctx, 0, 1, 17, 4);
  }
  // хвост
  ctx.fillStyle = OWL.dark;
  ellipse(ctx, -9, -3.5, 7, 3.6, 0.5);
  // тело
  ctx.fillStyle = OWL.body;
  ellipse(ctx, 0, -17, 16.2, 16.6 + br * 0.3);
  // крылья
  ctx.fillStyle = OWL.dark;
  ellipse(ctx, -14.6, -15.5, 5.4, 11.5, 0.2);
  ellipse(ctx, 14.6, -15.5, 5.4, 11.5, -0.2);
  // грудка с пёрышками
  ctx.fillStyle = OWL.cream;
  ellipse(ctx, 0, -12.8, 10.4, 11.6);
  ctx.strokeStyle = OWL.creamDeep;
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [fx, fy] of OWL_FEATHERS) {
    ctx.moveTo(fx - 2, fy);
    ctx.quadraticCurveTo(fx, fy + 2.4, fx + 2, fy);
  }
  ctx.stroke();
  // лапки
  ctx.fillStyle = OWL.foot;
  for (const fx of [-5.6, 5.6]) {
    ellipse(ctx, fx - 2.5, -1, 1.5, 2.3);
    ellipse(ctx, fx, -0.6, 1.6, 2.6);
    ellipse(ctx, fx + 2.5, -1, 1.5, 2.3);
  }

  // голова
  ctx.translate(0, -27 + br);
  ctx.rotate(tilt);
  ctx.fillStyle = OWL.dark;
  for (const sx of [-1, 1]) { // «ушки»-кисточки
    ctx.beginPath();
    ctx.moveTo(sx * 16.6, -8);
    ctx.quadraticCurveTo(sx * 18.6, -14, sx * 16.4, -18.2);
    ctx.quadraticCurveTo(sx * 12, -17.6, sx * 8.5, -15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = OWL.body;
  ellipse(ctx, 0, -4, 17.2, 13.6);
  // лицо «сердечком»
  ctx.fillStyle = OWL.cream;
  circle(ctx, -7.3, -3, 8.8);
  circle(ctx, 7.3, -3, 8.8);
  ellipse(ctx, 0, 1.2, 6, 4.6);
  // румянец
  ctx.fillStyle = 'rgba(255,120,140,.42)';
  ellipse(ctx, -12.4, 3, 2.7, 1.7);
  ellipse(ctx, 12.4, 3, 2.7, 1.7);
  // глаза
  const er = 6.1;
  const k = Math.min(0.999, 0.1 + 0.9 * lid);
  const a = Math.asin(k * 2 - 1);
  for (const ex of [-7.3, 7.3]) {
    ctx.fillStyle = OWL.eye;
    circle(ctx, ex, -3, er);
    ctx.fillStyle = INK;
    circle(ctx, ex + 0.7, -2.7, 4.3);
    ctx.fillStyle = '#fff';
    circle(ctx, ex - 0.7, -4.3, 1.45);
    circle(ctx, ex + 2.2, -1.3, 0.7);
    // веко
    ctx.fillStyle = OWL.creamDeep;
    ctx.beginPath();
    ctx.arc(ex, -3, er + 0.15, Math.PI - a, TAU + a);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(116,72,42,.55)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(ex - Math.cos(a) * er, -3 + Math.sin(a) * er);
    ctx.lineTo(ex + Math.cos(a) * er, -3 + Math.sin(a) * er);
    ctx.stroke();
  }
  // седые бровки-пёрышки
  ctx.fillStyle = '#fff4dc';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 2.8, -12.4);
    ctx.quadraticCurveTo(sx * 9.5, -17.4, sx * 17.2, -10.6);
    ctx.quadraticCurveTo(sx * 9.5, -13.8, sx * 2.8, -12.4);
    ctx.fill();
  }
  // клюв
  ctx.fillStyle = OWL.beak;
  ctx.beginPath();
  ctx.moveTo(-2.5, 1.4);
  ctx.quadraticCurveTo(0, -0.4, 2.5, 1.4);
  ctx.quadraticCurveTo(1.9, 5.2, 0, 6.6);
  ctx.quadraticCurveTo(-1.9, 5.2, -2.5, 1.4);
  ctx.fill();
  // круглые очки
  ctx.strokeStyle = OWL.specs;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(-7.3, -3, 7.1, 0, TAU);
  ctx.moveTo(14.4, -3);
  ctx.arc(7.3, -3, 7.1, 0, TAU);
  ctx.moveTo(-14.3, -3.6); ctx.lineTo(-16.6, -5);
  ctx.moveTo(14.3, -3.6); ctx.lineTo(16.6, -5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-7.3, -3, 5.1, 1.12 * Math.PI, 1.38 * Math.PI);
  ctx.moveTo(7.3 + 5.1 * Math.cos(1.12 * Math.PI), -3 + 5.1 * Math.sin(1.12 * Math.PI));
  ctx.arc(7.3, -3, 5.1, 1.12 * Math.PI, 1.38 * Math.PI);
  ctx.stroke();
  ctx.restore();
}
const OWL_FEATHERS = [[-4.2, -17.5], [4.2, -17.5], [0, -13], [-5, -9], [5, -9], [0, -5]];

// ---------- Снеговик ----------
// x, y — основание. s — масштаб (1 = рост около 64 единиц с цилиндром, ширина с руками около 58).
// o: { t, dir, wave (0..1 — насколько сильно машет рукой-веточкой), shadow }
const SNM = { rim: '#93a7dc', coal: '#2b2540', twig: '#6b4634', carrot: '#ff8a3c', carrotDeep: '#e0661f', scarfDeep: '#2fb79c', hat: '#343b7c', hatDeep: '#242a5c' };

function twig(ctx, px, py, ang, len) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(len, 0);
  ctx.moveTo(len * 0.58, 0); ctx.lineTo(len * 0.58 + 4, -4);
  ctx.moveTo(len * 0.76, 0); ctx.lineTo(len * 0.76 + 3.6, 3.4);
  ctx.stroke();
  ctx.restore();
}

export function drawSnowman(ctx, x, y, s = 1, o = {}) {
  const { t = 0, dir = 1, wave = 0, shadow = true } = o;
  const bob = Math.sin(t * 2.2) * 0.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * dir, s);
  if (shadow) {
    ctx.fillStyle = 'rgba(10,20,55,.24)';
    ellipse(ctx, 0, 1, 21, 4.6);
  }
  ctx.rotate(Math.sin(t * 1.7) * 0.018 + Math.sin(t * 10) * 0.012 * wave);

  // руки-веточки
  ctx.strokeStyle = SNM.twig;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  twig(ctx, -13.5, -23, Math.PI + 0.5 + Math.sin(t * 1.7) * 0.05, 15);
  twig(ctx, 13.5, -23, -0.5 - 0.6 * wave + Math.sin(t * 10) * 0.45 * wave + Math.sin(t * 1.7 + 1) * 0.05, 15);

  // каёмка, затем сами снежные шары
  ctx.fillStyle = SNM.rim;
  ellipse(ctx, 0, -15, 18.6, 16.6);
  circle(ctx, 0, -38 + bob, 13.5);
  ctx.fillStyle = PAL.snowShade;
  ellipse(ctx, 0, -15, 17.5, 15.5);
  ctx.fillStyle = '#fff';
  ellipse(ctx, -1.3, -16.3, 15.5, 13.6);
  // пуговки-угольки
  ctx.fillStyle = SNM.coal;
  circle(ctx, 1.5, -17.5, 1.6);
  circle(ctx, 1.5, -10.5, 1.6);
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  circle(ctx, 1, -18, 0.5);
  circle(ctx, 1, -11, 0.5);

  // голова
  ctx.translate(0, bob);
  ctx.fillStyle = PAL.snowShade;
  circle(ctx, 0, -38, 12.5);
  ctx.fillStyle = '#fff';
  circle(ctx, -1, -39, 11);
  // шарф
  ctx.save();
  ctx.translate(7.5, -27);
  ctx.rotate(-0.22 + Math.sin(t * 3) * 0.07 + wave * 0.1);
  ctx.fillStyle = SNM.scarfDeep;
  roundRect(ctx, -3.4, 0, 6.8, 13, 2.4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  ctx.fillRect(-3.4, 8.2, 6.8, 1.6);
  ctx.restore();
  ctx.fillStyle = PAL.teal;
  roundRect(ctx, -12.5, -31, 25, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  ctx.fillRect(-6.5, -31, 2.4, 7);
  ctx.fillRect(0.5, -31, 2.4, 7);
  // улыбка из угольков
  ctx.fillStyle = SNM.coal;
  for (let i = 0; i < 5; i++) {
    const an = Math.PI * (0.16 + i * 0.17);
    circle(ctx, 1.5 + Math.cos(an) * 6.4, -39.4 + Math.sin(an) * 5.6, 1.05);
  }
  // глаза
  const blink = Math.sin(t * 0.7 + 3) > 0.985 ? 0.15 : 1;
  ellipse(ctx, -3.6, -42, 1.9, 2.1 * blink);
  ellipse(ctx, 6.6, -42, 1.9, 2.1 * blink);
  if (blink > 0.5) {
    ctx.fillStyle = '#fff';
    circle(ctx, -3, -42.7, 0.7);
    circle(ctx, 7.2, -42.7, 0.7);
  }
  // румянец
  ctx.fillStyle = BLUSH;
  ellipse(ctx, -8, -37.6, 2.7, 1.8);
  ellipse(ctx, 10, -37.6, 2.5, 1.8);
  // нос-морковка
  ctx.fillStyle = SNM.carrot;
  ctx.beginPath();
  ctx.moveTo(1, -40.4);
  ctx.quadraticCurveTo(8, -40.2, 14, -37.4);
  ctx.quadraticCurveTo(7, -36.2, 1, -36.6);
  ctx.quadraticCurveTo(-0.4, -38.5, 1, -40.4);
  ctx.fill();
  ctx.strokeStyle = SNM.carrotDeep;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(4.5, -39.9); ctx.lineTo(4.9, -38.6);
  ctx.moveTo(8, -39.3); ctx.lineTo(8.3, -38.2);
  ctx.stroke();
  // цилиндр чуть набекрень
  ctx.translate(-1, -48.2);
  ctx.rotate(-0.13);
  ctx.fillStyle = SNM.hatDeep;
  roundRect(ctx, -11, -2.6, 22, 3.8, 1.9);
  ctx.fill();
  ctx.fillStyle = SNM.hat;
  roundRect(ctx, -7.2, -13.8, 14.4, 12, 2.2);
  ctx.fill();
  ctx.fillStyle = PAL.red;
  ctx.fillRect(-7.2, -6.4, 14.4, 3.4);
  ctx.fillStyle = PAL.gold;
  roundRect(ctx, -1.8, -6.9, 3.6, 4.4, 0.8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  roundRect(ctx, -5.4, -12.3, 2.2, 5.2, 1.1);
  ctx.fill();
  ctx.fillStyle = '#fff'; // снежок на цилиндре
  ellipse(ctx, 0.5, -13.7, 6.2, 1.9);
  ctx.restore();
}

// ---------- Вьюга ----------
// x, y — ЦЕНТР. s — масштаб (1 = около 112 в ширину и 70 в высоту).
// Дух из клубящегося снежного облака: слои светлых клубов, завитки ветра тянутся за спиной, спереди лицо.
// o: { t, dir (куда смотрит; хвост тянется в другую сторону), mood: 'grumpy' | 'happy' }
// grumpy — одинокая и надутая (не злая): холодный серо-голубой цвет, насупленные брови, острые пряди ветра.
// happy — тёплый белый цвет, улыбка, румянец, мягкие завитки и искорки.
const BLZ = {
  grumpy: { main: '#bfcdec', mid: '#9db0dc', shade: '#7186c0', haze: '#8fa6dc', hazeA: 0.2, brow: '#3d4a85' },
  happy: { main: '#fffbf2', mid: '#e7e8f6', shade: '#bcc6ea', haze: '#ffe6b8', hazeA: 0.26, brow: '#9aa3cc' },
};
// [x, y, r] — дальний ряд клубов и ближний ряд (лицо — на большом ближнем)
const BLZ_BACK = [[-13, -5, 16], [6, -16, 17], [30, -14, 15], [46, 1, 9.5]];
const BLZ_FRONT = [[-5, 8, 15.5], [36, 9, 14], [9, 15, 14], [19, 2, 22]];
const BLZ_SPARKS = [[-35, -21, 3.4], [47, -25, 3], [-47, 5, 2.6], [51, 22, 2.4], [1, -33, 2.6], [-23, 29, 2.2]];

function blzPuffs(ctx, list, t, dx, dy, grow, ph) {
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    circle(ctx, p[0] + dx, p[1] + dy, p[2] + grow + Math.sin(t * 1.6 + i * 1.7 + ph) * 0.7);
  }
}

// Мягкий завиток ветра (для доброй Вьюги)
function blzCurl(ctx, x0, y0, len, rise, cr, wav) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(x0 - len * 0.5, y0 + rise * 1.3 + wav, x0 - len, y0 + rise);
  ctx.arc(x0 - len, y0 + rise - cr, cr, 0.5 * Math.PI, 1.95 * Math.PI);
  ctx.stroke();
}

// Острая прядь ветра (для надутой Вьюги)
function blzSpike(ctx, x0, y0, len, w, droop) {
  ctx.beginPath();
  ctx.moveTo(x0, y0 - w);
  ctx.quadraticCurveTo(x0 - len * 0.5, y0 - w * 0.9 + droop * 0.2, x0 - len, y0 + droop);
  ctx.quadraticCurveTo(x0 - len * 0.45, y0 + w * 0.7 + droop * 0.5, x0, y0 + w);
  ctx.closePath();
  ctx.fill();
}

export function drawBlizzard(ctx, x, y, s = 1, o = {}) {
  const { t = 0, dir = 1, mood = 'grumpy' } = o;
  const happy = mood === 'happy';
  const C = happy ? BLZ.happy : BLZ.grumpy;
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.3) * 1.5 * s);
  glow(ctx, 6 * s * dir, 0, 66 * s, C.haze, C.hazeA);
  ctx.scale(s * dir, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // хвост из ветра (тянется назад)
  if (happy) {
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? C.main : C.shade;
      ctx.lineWidth = pass ? 4.2 : 5.2;
      const d = pass ? 0 : 1.5;
      blzCurl(ctx, -12, -8 + d, 27, -4, 4.6, Math.sin(t * 2.2) * 2.5);
      blzCurl(ctx, -14, 6 + d, 34, 2, 5.4, Math.sin(t * 2.2 + 1.4) * 3);
      blzCurl(ctx, -6, 19 + d, 23, 5, 4, Math.sin(t * 2.2 + 2.8) * 2.5);
    }
  } else {
    const f = (i) => 1 + Math.sin(t * 5.5 + i * 2.1) * 0.07;
    ctx.fillStyle = C.shade;
    blzSpike(ctx, -12, -11, 30 * f(0), 6, -5 + Math.sin(t * 3) * 1.5);
    blzSpike(ctx, -4, 21, 27 * f(1), 5.5, 7 + Math.sin(t * 3 + 2) * 1.5);
    ctx.fillStyle = C.mid;
    blzSpike(ctx, -14, 0, 40 * f(2), 7, -1 + Math.sin(t * 3 + 1) * 2);
    ctx.fillStyle = C.main;
    blzSpike(ctx, -12, 11, 34 * f(3), 6, 4 + Math.sin(t * 3 + 3) * 1.5);
  }

  // облако: тень, дальние клубы, ближние клубы
  ctx.fillStyle = C.shade;
  blzPuffs(ctx, BLZ_BACK, t, -1, 2.5, 0.8, 0);
  ctx.fillStyle = C.mid;
  blzPuffs(ctx, BLZ_BACK, t, 0, 0, 0, 0);
  ctx.fillStyle = C.shade;
  blzPuffs(ctx, BLZ_FRONT, t, -1, 3, 0.6, 2);
  ctx.fillStyle = C.main;
  blzPuffs(ctx, BLZ_FRONT, t, 0, 0, 0, 2);

  // снежный завиток на боку
  ctx.strokeStyle = C.mid;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const an = 0.4 + i * 0.52 - t * (happy ? 0.5 : 0.9);
    const rr = 7.5 * (1 - i / 17);
    const px = -6 + Math.cos(an) * rr, py = 9 + Math.sin(an) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.stroke();

  // лицо
  const fx = 19.5, fy = 2;
  const blink = Math.sin(t * 0.75 + 0.5) > 0.985 ? 0.12 : 1;
  ctx.fillStyle = happy ? BLUSH : 'rgba(96,116,205,.42)';
  ellipse(ctx, fx - 13.5, fy + 5.5, 3.6, 2.3);
  ellipse(ctx, fx + 13, fy + 5.5, 3.4, 2.3);
  ctx.fillStyle = INK;
  if (happy) {
    ellipse(ctx, fx - 8, fy - 1.5, 3, 3.7 * blink);
    ellipse(ctx, fx + 8, fy - 1.5, 3, 3.7 * blink);
    if (blink > 0.5) {
      ctx.fillStyle = '#fff';
      circle(ctx, fx - 7, fy - 2.8, 1.25);
      circle(ctx, fx + 9, fy - 2.8, 1.25);
      circle(ctx, fx - 9, fy - 0.2, 0.6);
      circle(ctx, fx + 7, fy - 0.2, 0.6);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(fx, fy + 3.2, 4.8, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.stroke();
  } else {
    ellipse(ctx, fx - 8, fy, 3.2, 3.9 * blink);
    ellipse(ctx, fx + 8, fy, 3.2, 3.9 * blink);
    if (blink > 0.5) {
      ctx.fillStyle = '#fff';
      circle(ctx, fx - 7, fy + 0.2, 1.2);
      circle(ctx, fx + 9, fy + 0.2, 1.2);
      circle(ctx, fx - 9.2, fy + 2, 0.6);
      circle(ctx, fx + 6.8, fy + 2, 0.6);
    }
    // тяжёлые веки: смотрит исподлобья
    ctx.fillStyle = C.main;
    ctx.beginPath();
    ctx.moveTo(fx - 12.5, fy - 5.5); ctx.lineTo(fx - 3.5, fy - 5.5); ctx.lineTo(fx - 3.5, fy - 1.3); ctx.lineTo(fx - 12.5, fy - 2.9);
    ctx.moveTo(fx + 12.5, fy - 5.5); ctx.lineTo(fx + 3.5, fy - 5.5); ctx.lineTo(fx + 3.5, fy - 1.3); ctx.lineTo(fx + 12.5, fy - 2.9);
    ctx.fill();
    // насупленные брови и маленький надутый ротик
    ctx.strokeStyle = C.brow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx - 12.4, fy - 4.2); ctx.lineTo(fx - 4.2, fy - 2.6);
    ctx.moveTo(fx + 12.4, fy - 4.2); ctx.lineTo(fx + 4.2, fy - 2.6);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(fx + 1.5, fy + 11.2, 2.8, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  }

  // летящие снежинки-крупинки и (у доброй) искорки вокруг
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 5; i++) {
    const k = mod(t * (happy ? 0.45 : 0.9) + i * 0.21, 1);
    ctx.globalAlpha = Math.sin(k * Math.PI) * 0.85;
    circle(ctx, -16 - k * 38, -13 + i * 8 + Math.sin(k * 6 + i * 2) * 2.5, 1.3);
  }
  if (happy) {
    for (let i = 0; i < BLZ_SPARKS.length; i++) {
      const p = BLZ_SPARKS[i];
      const k = Math.sin(t * 2.3 + i * 1.9);
      if (k <= 0) continue;
      ctx.globalAlpha = Math.min(1, k * 1.4);
      ctx.fillStyle = i % 2 ? '#fff' : PAL.gold;
      starPath(ctx, p[0], p[1], p[2] * (0.5 + k * 0.6), t * 0.6 + i, 4, 0.38);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---------- ручной фонарик ----------
// x, y — верх ручки-кольца. s — масштаб (1 = высота 22 единицы, ширина 13; свечение шире).
// o: { t, lit (0..1 — насколько ярко горит) }
export function drawLantern(ctx, x, y, s = 1, o = {}) {
  const { t = 0, lit = 1 } = o;
  const L = Math.max(0, Math.min(1, lit));
  const fl = Math.sin(t * 9) * 0.5 + Math.sin(t * 14.3) * 0.3;
  ctx.save();
  ctx.translate(x, y);
  if (L > 0) glow(ctx, 0, 14 * s, (30 + fl * 1.5) * s, PAL.goldDeep, 0.55 * L);
  ctx.scale(s, s);
  // ручка
  ctx.strokeStyle = '#e0bb62';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 3.1, 2.6, 0, TAU);
  ctx.stroke();
  // стекло
  ctx.fillStyle = '#3b4878';
  roundRect(ctx, -5.2, 8, 10.4, 11.6, 2.2);
  ctx.fill();
  if (L > 0) {
    ctx.globalAlpha = L;
    ctx.fillStyle = '#ffeebd';
    ctx.fill();
    // пламя
    ctx.fillStyle = PAL.goldDeep;
    ctx.beginPath();
    ctx.moveTo(0, 9.6 - fl * 0.6);
    ctx.quadraticCurveTo(3.3, 14, 2.2, 16.2);
    ctx.quadraticCurveTo(0, 18.8, -2.2, 16.2);
    ctx.quadraticCurveTo(-3.3, 14, 0, 9.6 - fl * 0.6);
    ctx.fill();
    ctx.fillStyle = '#fff8dc';
    ellipse(ctx, 0, 15.7, 1.1, 1.7);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  roundRect(ctx, -3.8, 9.4, 1.4, 6, 0.7);
  ctx.fill();
  // крышка и донышко
  ctx.fillStyle = '#c9963a';
  ctx.beginPath();
  ctx.moveTo(-2.4, 5.4); ctx.lineTo(2.4, 5.4); ctx.lineTo(6.8, 8.6); ctx.lineTo(-6.8, 8.6);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, -6.6, 19, 13.2, 3, 1.3);
  ctx.fill();
  ctx.fillStyle = '#f1d488';
  ctx.fillRect(-5.6, 7.6, 11.2, 1.1);
  ctx.fillRect(-5.8, 19, 11.6, 0.9);
  // стойки
  ctx.strokeStyle = '#c9963a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-5.2, 8.6); ctx.lineTo(-5.2, 19);
  ctx.moveTo(5.2, 8.6); ctx.lineTo(5.2, 19);
  ctx.stroke();
  ctx.restore();
}
