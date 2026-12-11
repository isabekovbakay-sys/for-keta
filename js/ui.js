// Интерфейс поверх холста: реплики, заставки этапов, кнопки, карточки воспоминаний, письмо.
import { wait } from './core.js';
import * as audio from './audio.js';

const root = () => document.getElementById('ui');

export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function fadeOut(node, ms = 350) {
  node.classList.add('out');
  return wait(ms).then(() => node.remove());
}

// ---------- верхняя панель ----------
let hudEl = null;
let muteBtn = null;

const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6"/><path d="m21 9-5 6"/></svg>';

export function initTopbar(labels) {
  const bar = el('div', 'topbar');
  muteBtn = el('button', 'icon-btn');
  muteBtn.setAttribute('aria-label', labels.sound);
  const paint = () => { muteBtn.innerHTML = audio.isMuted() ? ICON_OFF : ICON_ON; };
  paint();
  muteBtn.addEventListener('click', () => { audio.setMuted(!audio.isMuted()); paint(); });
  hudEl = el('div', 'hud', '<span></span>');
  bar.append(muteBtn, hudEl, el('div', 'spacer'));
  root().append(bar);
}

// Строка состояния вверху (счётчик в мини-игре). hud('') прячет.
export function hud(text) {
  if (!hudEl) return;
  if (!text) { hudEl.classList.remove('on'); return; }
  hudEl.firstChild.textContent = text;
  hudEl.classList.add('on');
}

// ---------- dialogue with typewriter text and voice-over ----------
// lines: a string, or an array of strings / { who, name, text, id }.
// With a voice file the text is typed in step with the speech and the line advances by itself
// when the speech ends; a tap first completes the text, a second tap skips ahead.
export async function say(lines) {
  if (!Array.isArray(lines)) lines = [lines];
  const catcher = el('div', 'tap-catcher');
  const box = el('div', 'dialog');
  box.innerHTML = '<div class="who"></div><div class="text"></div><div class="next">▶</div>';
  root().append(catcher, box);
  const text = box.querySelector('.text');
  const who = box.querySelector('.who');
  for (const raw of lines) {
    const line = typeof raw === 'string' ? { text: raw } : raw;
    box.dataset.who = line.who || '';
    who.textContent = line.name || '';
    box.classList.remove('ready');
    text.textContent = '';
    const voice = line.id ? await audio.playVoice(line.id, line.text) : null;
    await new Promise((resolve) => {
      const chars = Array.from(line.text);
      const per = voice ? Math.max(14, Math.min(80, (voice.duration * 1000 * 0.88) / chars.length)) : 0;
      let i = 0, typed = false, closed = false, timer = null, auto = null;
      const finishTyping = () => { typed = true; clearTimeout(timer); text.textContent = line.text; box.classList.add('ready'); };
      const next = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        clearTimeout(auto);
        box.removeEventListener('pointerdown', onTap);
        catcher.removeEventListener('pointerdown', onTap);
        if (voice) voice.stop();
        resolve();
      };
      const t0 = performance.now();
      const tick = () => {
        if (typed || closed) return;
        i = voice ? Math.min(chars.length, Math.max(i + 1, Math.floor((performance.now() - t0) / per))) : i + 1;
        text.textContent = chars.slice(0, i).join('');
        if (!voice && i % 2 === 0) audio.sfx('type');
        if (i >= chars.length) { finishTyping(); return; }
        const ch = chars[i - 1];
        timer = setTimeout(tick, voice ? Math.min(per, 40) : (ch === '.' || ch === '!' || ch === '?' ? 220 : ch === ',' ? 110 : 26));
      };
      const onTap = (e) => {
        e.preventDefault();
        if (!typed) { finishTyping(); return; }
        audio.sfx('tap');
        next();
      };
      box.addEventListener('pointerdown', onTap);
      catcher.addEventListener('pointerdown', onTap);
      if (voice) voice.ended.then((natural) => {
        if (closed || !natural) return;
        finishTyping();
        auto = setTimeout(next, 650);
      });
      timer = setTimeout(tick, 120);
    });
  }
  box.remove();
  catcher.remove();
}

// ---------- a choice between kind answers ----------
export function choice(options) {
  return new Promise((resolve) => {
    const wrap = el('div', 'choice');
    options.forEach((label, i) => {
      const b = el('button', 'btn');
      b.textContent = label;
      b.style.animationDelay = `${i * 0.12}s`;
      b.addEventListener('click', () => { audio.sfx('pop'); wrap.remove(); resolve(i); }, { once: true });
      wrap.append(b);
    });
    root().append(wrap);
  });
}

// ---------- заставка этапа ----------
export async function banner(num, title, sub = '', ms = 2100) {
  const b = el('div', 'banner');
  b.innerHTML = `<div class="num">${esc(num)}</div><div class="title">${esc(title)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`;
  root().append(b);
  await wait(ms);
  await fadeOut(b, 400);
}

// ---------- подсказка внизу ----------
let hintEl = null;
export function hint(text, ms = 0) {
  if (hintEl) { hintEl.remove(); hintEl = null; }
  if (!text) return;
  const h = el('div', 'hint');
  h.textContent = text;
  root().append(h);
  hintEl = h;
  if (ms) setTimeout(() => { if (hintEl === h) { fadeOut(h, 400); hintEl = null; } }, ms);
}

// ---------- большая кнопка по центру снизу ----------
export function button(label, cls = '') {
  return new Promise((resolve) => {
    const b = el('button', `btn center-btn ${cls}`);
    b.textContent = label;
    b.addEventListener('click', () => { audio.sfx('tap'); b.remove(); resolve(); }, { once: true });
    root().append(b);
  });
}

// ---------- крупная надпись ----------
export function bigTitle(html) {
  const t = el('div', 'big-title', html);
  root().append(t);
  return { el: t, remove: () => fadeOut(t, 500) };
}

export function chimeNumber(n) {
  const c = el('div', 'chime-num');
  c.textContent = n;
  root().append(c);
  setTimeout(() => c.remove(), 720);
}

// ---------- карточка воспоминания (полароид) ----------
export function memoryCard(mem, title, lead, btnLabel) {
  return new Promise((resolve) => {
    const v = el('div', 'veil');
    const ph = mem.photo
      ? `<img src="${esc(mem.photo)}" alt="" draggable="false">`
      : esc(mem.emoji || '✨');
    v.innerHTML = `
      ${title ? `<h2>${esc(title)}</h2>` : ''}
      <div class="polaroid"><div class="ph">${ph}</div><div class="cap">${esc(mem.caption || '')}</div></div>
      ${lead ? `<p class="lead">${esc(lead)}</p>` : ''}
      <button class="btn">${esc(btnLabel)}</button>`;
    const img = v.querySelector('img');
    if (img) img.addEventListener('error', () => { img.parentNode.textContent = mem.emoji || '✨'; });
    v.querySelector('.btn').addEventListener('click', () => {
      audio.sfx('tap');
      fadeOut(v, 300).then(resolve);
    }, { once: true });
    root().append(v);
  });
}

// ---------- письмо (печатается от руки) ----------
export function letter(text, sign, btnLabel, voiceId) {
  return new Promise(async (resolve) => {
    const v = el('div', 'veil');
    const paper = el('div', 'letter scrollable');
    const body = el('span');
    const caret = el('span', 'caret');
    paper.append(body, caret);
    const btn = el('button', 'btn');
    btn.textContent = btnLabel;
    btn.style.opacity = '0';
    btn.style.pointerEvents = 'none';
    v.append(paper, btn);
    root().append(v);
    const chars = Array.from(text);
    const voice = voiceId ? await audio.playVoice(voiceId, text) : null;
    const per = voice ? Math.max(20, Math.min(90, (voice.duration * 1000 * 0.94) / chars.length)) : 0;
    let i = 0, done = false, timer = null;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      body.textContent = text;
      caret.remove();
      if (sign) { const s = el('span', 'sign'); s.textContent = sign; paper.append(s); }
      paper.scrollTop = paper.scrollHeight;
      btn.style.opacity = '1';
      btn.style.pointerEvents = 'auto';
    };
    const t0 = performance.now();
    const tick = () => {
      if (done) return;
      // with a voice the text follows the clock, so it never drifts away from the speech
      i = voice ? Math.min(chars.length, Math.max(i + 1, Math.floor((performance.now() - t0) / per))) : i + 1;
      body.textContent = chars.slice(0, i).join('');
      paper.scrollTop = paper.scrollHeight;
      if (!voice && i % 3 === 0) audio.sfx('type');
      if (i >= chars.length) { finish(); return; }
      const ch = chars[i - 1];
      timer = setTimeout(tick, voice ? Math.min(per, 40) : ch === '\n' ? 320 : '.!?'.includes(ch) ? 260 : ch === ',' ? 130 : 34);
    };
    let moved = false, sy = 0;
    paper.addEventListener('pointerdown', (e) => { moved = false; sy = e.clientY; });
    paper.addEventListener('pointermove', (e) => { if (Math.abs(e.clientY - sy) > 8) moved = true; });
    paper.addEventListener('pointerup', () => { if (!moved) finish(); });
    btn.addEventListener('click', () => { audio.sfx('tap'); if (voice) voice.stop(); fadeOut(v, 300).then(resolve); }, { once: true });
    timer = setTimeout(tick, voice ? 150 : 700);
  });
}

// ---------- поле для желания ----------
export function wishInput(o) {
  return new Promise((resolve) => {
    const v = el('div', 'veil');
    v.innerHTML = `
      <h2>${esc(o.title)}</h2>
      <div class="wish-box">
        <textarea maxlength="200" placeholder="${esc(o.placeholder)}"></textarea>
        <div class="note">${esc(o.note)}</div>
        <button class="btn">${esc(o.button)}</button>
      </div>`;
    const ta = v.querySelector('textarea');
    if (o.value) ta.value = o.value;
    v.querySelector('.btn').addEventListener('click', () => {
      audio.sfx('tap');
      ta.blur();
      const val = ta.value.trim();
      fadeOut(v, 300).then(() => resolve(val));
    }, { once: true });
    root().append(v);
  });
}

// ---------- send the wish to him for real ----------
// o: { T (strings), wish, telegram, whatsapp, delivered, onChange(text), onSent() }
// The buttons use her own messenger. o.delivered = the wish has already been delivered automatically.
export function sendWish(o) {
  return new Promise((resolve) => {
    const T = o.T;
    const v = el('div', 'veil');
    v.innerHTML = `
      <h2>${esc(o.delivered ? T.delivered : T.title)}</h2>
      <p class="lead">${esc(o.delivered ? T.deliveredLead : T.lead)}</p>
      <div class="wish-box">
        <textarea maxlength="300" placeholder="${esc(T.placeholder)}"></textarea>
        <div class="send-row${o.delivered ? ' quiet' : ''}"></div>
        <button class="btn ${o.delivered ? '' : 'ghost small '}later">${esc(o.delivered ? T.done : T.later)}</button>
      </div>`;
    const ta = v.querySelector('textarea');
    const row = v.querySelector('.send-row');
    ta.value = o.wish || '';
    const text = () => ta.value.trim();
    const message = () => T.message.replace('{wish}', text());
    const enc = () => encodeURIComponent(message());
    const here = location.origin + location.pathname;
    const guard = (e) => {
      if (text()) { if (o.onChange) o.onChange(text()); return true; }
      if (e) e.preventDefault();
      ta.focus();
      ta.classList.remove('nudge'); void ta.offsetWidth; ta.classList.add('nudge');
      return false;
    };
    const sent = () => { audio.sfx('star'); if (o.onSent) o.onSent(); };
    const link = (label, href, primary) => {
      const a = el('a', primary && !o.delivered ? 'btn' : 'btn ghost small');
      a.textContent = label;
      a.target = '_blank';
      a.rel = 'noopener';
      a.addEventListener('click', (e) => { if (!guard(e)) return; a.href = href(); sent(); });
      row.append(a);
    };
    const tg = (o.telegram || '').replace(/^@/, '');
    const wa = (o.whatsapp || '').replace(/\D/g, '');
    const direct = !!(tg || wa);
    if (tg) link(T.telegram, () => `https://t.me/${tg}?text=${enc()}`, true);
    if (wa) link(T.whatsapp, () => `https://wa.me/${wa}?text=${enc()}`, !tg);
    if (navigator.share) {
      const b = el('button', direct || o.delivered ? 'btn ghost small' : 'btn');
      b.textContent = T.share;
      b.addEventListener('click', async () => {
        if (!guard()) return;
        try { await navigator.share({ text: message() }); sent(); } catch (_) {}
      });
      row.append(b);
    }
    if (!tg) link(T.telegram, () => `https://t.me/share/url?url=${encodeURIComponent(here)}&text=${enc()}`, !direct && !navigator.share);
    if (!wa) link(T.whatsapp, () => `https://wa.me/?text=${enc()}`, false);
    const copy = el('button', 'btn ghost small');
    copy.textContent = T.copy;
    copy.addEventListener('click', async () => {
      if (!guard()) return;
      try {
        await navigator.clipboard.writeText(message());
      } catch (_) {
        const t = el('textarea'); t.value = message(); document.body.append(t); t.select();
        try { document.execCommand('copy'); } catch (__) {}
        t.remove();
      }
      copy.textContent = T.copied;
      sent();
    });
    row.append(copy);
    v.querySelector('.later').addEventListener('click', () => {
      audio.sfx('tap');
      if (text() && o.onChange) o.onChange(text());
      fadeOut(v, 300).then(resolve);
    });
    root().append(v);
  });
}

// ---------- купоны ----------
export function coupons(list, o, usedSet, onToggle) {
  return new Promise((resolve) => {
    const v = el('div', 'veil');
    v.innerHTML = `<h2>${esc(o.title)}</h2><p class="lead">${esc(o.lead)}</p><div class="coupons scrollable"></div><button class="btn">${esc(o.button)}</button>`;
    const box = v.querySelector('.coupons');
    list.forEach((c, i) => {
      const card = el('div', 'coupon' + (usedSet.has(i) ? ' used' : ''));
      card.style.animationDelay = `${0.15 + i * 0.12}s`;
      card.innerHTML = `<div class="emoji">${esc(c.emoji || '🎁')}</div><div><div class="t">${esc(c.title)}</div>${c.note ? `<div class="d">${esc(c.note)}</div>` : ''}</div>`;
      let downAt = 0;
      card.addEventListener('pointerdown', () => { downAt = Date.now(); });
      card.addEventListener('pointerup', () => {
        if (Date.now() - downAt < 600) return; // короткое касание ничего не гасит — только долгое удержание
        const used = card.classList.toggle('used');
        audio.sfx(used ? 'pop' : 'tap');
        onToggle(i, used);
      });
      box.append(card);
    });
    v.querySelector('.btn').addEventListener('click', () => { audio.sfx('tap'); fadeOut(v, 300).then(resolve); }, { once: true });
    root().append(v);
  });
}

// ---------- финальная панель ----------
export function endPanel() {
  const p = el('div', 'end-panel');
  root().append(p);
  return p;
}

export function clearOverlays() {
  root().querySelectorAll('.veil,.dialog,.tap-catcher,.banner,.hint,.center-btn,.big-title,.end-panel,.chime-num,.choice').forEach((n) => n.remove());
  hintEl = null;
}
