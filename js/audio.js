// Звук: всё синтезируется на лету через Web Audio, без файлов.
// Музыка — «музыкальная шкатулка»: своя спокойная мелодия для пути и Jingle Bells (общественное достояние) для финала.

import { hashText } from './script.js';

let ac = null;
let master = null;
let musicGain = null;
let sfxGain = null;
let voiceGain = null;
const MUSIC_VOL = 0.5;
let muted = false;
let unlocked = false;

try { muted = localStorage.getItem('ny_muted') === '1'; } catch (_) {}

function ensure() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = muted ? 0 : 1;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master.connect(comp);
  comp.connect(ac.destination);
  musicGain = ac.createGain();
  musicGain.gain.value = MUSIC_VOL;
  musicGain.connect(master);
  voiceGain = ac.createGain();
  voiceGain.gain.value = 1.15;
  voiceGain.connect(master);
  sfxGain = ac.createGain();
  sfxGain.gain.value = 0.9;
  sfxGain.connect(master);
  return ac;
}

// Вызывать из обработчика касания: браузеры разрешают звук только после жеста.
export function unlock() {
  const a = ensure();
  if (!a) return;
  if (a.state === 'suspended') a.resume().catch(() => {});
  if (!unlocked) {
    unlocked = true;
    // iPhone: чтобы звук шёл даже при выключенном боковом переключателе
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
    const b = a.createBuffer(1, 1, 22050);
    const s = a.createBufferSource();
    s.buffer = b;
    s.connect(a.destination);
    s.start(0);
  }
}

['pointerdown', 'touchend', 'keydown'].forEach((ev) =>
  window.addEventListener(ev, unlock, { passive: true, capture: true }));

document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend().catch(() => {});
  else if (unlocked) ac.resume().catch(() => {});
});

export function isMuted() { return muted; }
export function setMuted(m) {
  muted = m;
  if (m) stopVoice();
  try { localStorage.setItem('ny_muted', m ? '1' : '0'); } catch (_) {}
  if (master && ac) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.03);
}

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function tone(freq, dur, o = {}) {
  const a = ensure();
  if (!a || a.state !== 'running') return;
  const { type = 'sine', vol = 0.2, attack = 0.005, when = 0, slide = 0, dest = sfxGain, harm = 0 } = o;
  const t0 = a.currentTime + when;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
  if (harm) {
    const o2 = a.createOscillator();
    const g2 = a.createGain();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 3.01, t0);
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.exponentialRampToValueAtTime(vol * harm, t0 + attack);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.45);
    o2.connect(g2);
    g2.connect(dest);
    o2.start(t0);
    o2.stop(t0 + dur + 0.05);
  }
}

let noiseBuf = null;
function noise(dur, o = {}) {
  const a = ensure();
  if (!a || a.state !== 'running') return;
  const { vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', when = 0, slide = 0, attack = 0.005 } = o;
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 1.5, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = a.currentTime + when;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t0);
  if (slide) f.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(sfxGain);
  src.start(t0, Math.random() * 0.4);
  src.stop(t0 + dur + 0.05);
}

const bellNote = (n, when = 0, vol = 0.16, dur = 1.1, dest) =>
  tone(midi(n), dur, { type: 'sine', vol, when, harm: 0.35, dest: dest || sfxGain });

const SFX = {
  tap: () => tone(660, 0.07, { type: 'triangle', vol: 0.1 }),
  type: () => tone(1250 + Math.random() * 250, 0.03, { type: 'sine', vol: 0.03 }),
  pop: () => tone(520, 0.12, { type: 'sine', vol: 0.18, slide: 980 }),
  catch: (i = 0) => bellNote(72 + [0, 2, 4, 7, 9, 12, 14, 16][i % 8], 0, 0.16, 0.5),
  star: () => { bellNote(84, 0, 0.14, 0.6); bellNote(88, 0.07, 0.14, 0.6); bellNote(91, 0.14, 0.14, 0.9); },
  miss: () => tone(220, 0.18, { type: 'triangle', vol: 0.14, slide: 130 }),
  thud: () => { noise(0.18, { vol: 0.32, freq: 380, type: 'lowpass' }); tone(110, 0.16, { vol: 0.25, slide: 60 }); },
  puff: () => noise(0.25, { vol: 0.2, freq: 2400, slide: 700, q: 0.5 }),
  whoosh: () => noise(0.35, { vol: 0.16, freq: 500, slide: 2600, q: 1.2, attack: 0.12 }),
  slide: () => noise(0.3, { vol: 0.12, freq: 3200, slide: 1500, q: 2, attack: 0.03 }),
  bump: () => { tone(160, 0.1, { type: 'triangle', vol: 0.2, slide: 90 }); noise(0.08, { vol: 0.12, freq: 900 }); },
  jump: () => tone(380, 0.16, { type: 'sine', vol: 0.14, slide: 760 }),
  rotate: () => tone(880, 0.05, { type: 'square', vol: 0.045 }),
  light: (i = 0) => bellNote(76 + [0, 3, 5, 7, 10, 12][i % 6], 0, 0.12, 0.5),
  step: () => noise(0.07, { vol: 0.07, freq: 1800, q: 0.6 }),
  open: () => { noise(0.3, { vol: 0.1, freq: 1800, slide: 3600, q: 0.7 }); bellNote(79, 0.1, 0.12, 0.8); },
  win: () => [72, 76, 79, 84, 88].forEach((n, i) => bellNote(n, i * 0.09, 0.17, i === 4 ? 1.6 : 0.6)),
  magic: () => { for (let i = 0; i < 10; i++) bellNote(84 + [0, 2, 4, 7, 9][i % 5] + (i > 4 ? 12 : 0), i * 0.055, 0.08, 0.5); },
  bell: () => {
    // удар курантов
    const f = 196;
    [[1, 0.34, 3.2], [2.01, 0.2, 2.4], [2.76, 0.13, 1.8], [4.07, 0.08, 1.2], [5.4, 0.05, 0.8]].forEach(([m, v, d]) =>
      tone(f * m, d, { type: 'sine', vol: v, attack: 0.004 }));
    noise(0.05, { vol: 0.2, freq: 2400, q: 0.6 });
  },
  rocket: () => noise(0.5, { vol: 0.08, freq: 700, slide: 3200, q: 3, attack: 0.2 }),
  firework: () => {
    noise(0.7, { vol: 0.4, freq: 240, type: 'lowpass', slide: 70 });
    for (let i = 0; i < 9; i++) noise(0.04, { vol: 0.09, freq: 3000 + Math.random() * 4000, q: 2, when: 0.12 + Math.random() * 0.8 });
  },
};

export function sfx(name, arg) {
  try { if (SFX[name]) SFX[name](arg); } catch (_) {}
}

// ---------- музыка ----------
// Ноты: [доля, midi, длительность в долях]
function buildJourney() {
  const chords = [
    [48, 60, 64, 67], // C
    [45, 57, 60, 64], // Am
    [41, 57, 60, 65], // F
    [43, 55, 59, 62], // G
    [48, 60, 64, 67],
    [45, 57, 60, 64],
    [41, 53, 57, 60],
    [43, 55, 59, 62],
  ];
  const melody = [
    [76, 79, 84, 79], [76, 81, 84, 81], [77, 81, 84, 81], [74, 79, 83, 79],
    [76, 79, 88, 86], [84, 81, 76, 81], [81, 77, 72, 77], [79, 83, 86, null],
  ];
  const notes = [];
  chords.forEach((ch, bar) => {
    const b = bar * 4;
    notes.push([b, ch[0], 3.6, 0.1]);
    [1, 2, 3, 2, 1, 2, 3, 2].forEach((idx, i) => notes.push([b + i * 0.5, ch[idx], 0.9, 0.045]));
    melody[bar].forEach((n, i) => { if (n) notes.push([b + i, n, 1.6, 0.085]); });
  });
  return { notes, beats: 32, bpm: 84 };
}

function buildJingle() {
  // Jingle Bells (J. Pierpont, 1857), припев, до мажор
  const E = 76, F = 77, G = 79, C = 72, D = 74;
  const seq = [
    [E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4],
    [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5], [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2],
    [E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4],
    [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5], [G, 1], [G, 1], [F, 1], [D, 1], [C, 4],
  ];
  const bass = [48, 48, 48, 48, 53, 48, 50, 43, 48, 48, 48, 48, 53, 48, 43, 48];
  const notes = [];
  let b = 0;
  for (const [n, d] of seq) { notes.push([b, n, d * 1.1 + 0.4, 0.1]); notes.push([b, n + 12, d * 0.6 + 0.2, 0.03]); b += d; }
  bass.forEach((n, i) => {
    notes.push([i * 4, n, 1.8, 0.09]);
    notes.push([i * 4 + 1, n + 12 + 7, 0.6, 0.035]);
    notes.push([i * 4 + 2, n + 7, 1.8, 0.07]);
    notes.push([i * 4 + 3, n + 12 + 7, 0.6, 0.035]);
  });
  return { notes, beats: 64, bpm: 168 };
}

const TRACKS = { journey: buildJourney(), jingle: buildJingle() };
let cur = null;   // { name, track, startTime, nextIdx, loop }
let timer = null;

function schedule() {
  if (!cur || !ac || ac.state !== 'running') return;
  const spb = 60 / cur.track.bpm;
  const horizon = ac.currentTime + 0.35;
  for (;;) {
    const n = cur.track.notes[cur.idx];
    const tNote = cur.loopStart + n[0] * spb;
    if (tNote > horizon) break;
    const when = Math.max(0, tNote - ac.currentTime);
    tone(midi(n[1]), Math.max(0.25, n[2] * spb), { type: 'sine', vol: n[3], when, harm: 0.3, dest: musicGain });
    cur.idx++;
    if (cur.idx >= cur.track.notes.length) {
      cur.idx = 0;
      cur.loopStart += cur.track.beats * spb;
    }
  }
}

export function music(name) {
  const a = ensure();
  if (!a) return;
  if (cur && cur.name === name) return;
  if (!name || !TRACKS[name]) { cur = null; return; }
  const track = TRACKS[name];
  track.notes.sort((x, y) => x[0] - y[0]);
  cur = { name, track, idx: 0, loopStart: a.currentTime + 0.25 };
  if (!timer) timer = setInterval(() => {
    if (cur && ac && ac.state === 'running' && cur.loopStart + cur.track.beats * 60 / cur.track.bpm < ac.currentTime) {
      // вкладка спала — начинаем цикл заново с текущего момента
      cur.idx = 0;
      cur.loopStart = ac.currentTime + 0.1;
    }
    schedule();
  }, 90);
}


export function vibrate(ms = 15) {
  // до первого касания браузер запрещает вибрацию и пишет ошибку в консоль
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {}
}

// ---------- voice-over ----------
// voice/manifest.json: { "<id>": { f: "file.mp3", h: "<hash of the text>", d: seconds, own: true? } }
let manifest = null;
const buffers = new Map();   // id -> Promise<AudioBuffer|null>
let speaking = null;         // { src, stop }

export async function loadVoiceManifest() {
  try {
    const r = await fetch('voice/manifest.json', { cache: 'no-cache' });
    manifest = r.ok ? await r.json() : {};
  } catch (_) { manifest = {}; }
  return manifest;
}

// Is there a voice file for this line, and does it still match the text on screen?
function entryFor(id, text) {
  if (!manifest || !manifest[id]) return null;
  const e = manifest[id];
  if (!e.own && text !== undefined && e.h !== hashText(text)) return null;
  return e;
}

function loadBuffer(id) {
  if (buffers.has(id)) return buffers.get(id);
  const a = ensure();
  const e = manifest && manifest[id];
  if (!a || !e) return Promise.resolve(null);
  const p = fetch('voice/' + e.f)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no file'))))
    .then((buf) => new Promise((res, rej) => a.decodeAudioData(buf, res, rej)))
    .catch(() => null);
  buffers.set(id, p);
  return p;
}

// Start downloading lines ahead of time so they play without a pause.
export function preloadVoice(ids) {
  if (!manifest) return;
  for (const id of ids) if (manifest[id]) loadBuffer(id);
}

export function stopVoice() {
  if (speaking) { const s = speaking; speaking = null; s.stop(); }
}

// Plays a line. Resolves to { duration, ended: Promise, stop() } or null when there is no voice
// (sound is off, the file is missing, or the text was changed after the voice was generated).
export async function playVoice(id, text) {
  stopVoice();
  if (muted || !entryFor(id, text)) return null;
  const a = ensure();
  if (!a || a.state !== 'running') return null;
  const buf = await Promise.race([loadBuffer(id), new Promise((r) => setTimeout(() => r(null), 2500))]);
  if (!buf || muted || a.state !== 'running') return null;
  stopVoice();
  const src = a.createBufferSource();
  src.buffer = buf;
  src.connect(voiceGain);
  let finish;
  const ended = new Promise((r) => { finish = r; });
  let over = false;
  const done = (natural) => {
    if (over) return;
    over = true;
    if (speaking && speaking.src === src) speaking = null;
    if (!speaking && musicGain) musicGain.gain.setTargetAtTime(MUSIC_VOL, a.currentTime, 0.5);
    finish(natural);
  };
  src.onended = () => done(true);
  const handle = {
    src,
    duration: buf.duration,
    ended,
    stop() { try { src.onended = null; src.stop(); } catch (_) {} done(false); },
  };
  speaking = handle;
  musicGain.gain.setTargetAtTime(MUSIC_VOL * 0.3, a.currentTime, 0.15);
  src.start();
  return handle;
}
