// Generates the voice-over for every story line and for the letters.
//   node tools/voice.mjs            — make what is missing or changed
//   node tools/voice.mjs --force    — remake everything
//
// Speech is synthesized locally with Piper (nothing is sent to the internet), then shaped per
// character with ffmpeg (pitch, tempo, a little echo for the Blizzard) and saved as voice/<id>.mp3.
// voice/manifest.json tells the game which files exist and which text each one was made from.
//
// Your own recordings win: put voice/own/<id>.mp3 (or .m4a / .ogg / .wav), for example
// voice/own/letter.mp3, and that file is used instead of the synthetic one.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { SCRIPT, hashText } from '../js/script.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'voice');
const OWN = join(OUT, 'own');
const MODELS = join(ROOT, 'tools', 'voices');
const PIPER = process.env.PIPER || '/home/Bakai/Projects/BAKAI-RUS-ad/.venv/bin/piper';
const FORCE = process.argv.includes('--force');

// Who sounds like what. length > 1 is slower. fx is an ffmpeg audio filter chain.
const VOICES = {
  narrator: { model: 'en_GB-alan-medium', length: 1.1, silence: 0.4, fx: 'highpass=f=70' },
  sparkle: { model: 'en_US-amy-medium', length: 0.96, silence: 0.3, fx: 'rubberband=pitch=1.19:formant=preserved' },
  bunny: { model: 'en_US-amy-medium', length: 0.93, silence: 0.3, fx: 'rubberband=pitch=1.36' },
  owl: { model: 'en_GB-alan-medium', length: 1.24, silence: 0.45, fx: 'rubberband=pitch=0.84:formant=preserved' },
  snowman: { model: 'en_US-ryan-medium', length: 1.0, silence: 0.3, fx: 'rubberband=pitch=1.08' },
  blizzard: { model: 'en_US-lessac-medium', length: 1.16, silence: 0.45, fx: 'rubberband=pitch=0.9:formant=preserved,aecho=0.8:0.55:80|140:0.22|0.12' },
  him: { model: 'en_US-ryan-medium', length: 1.14, silence: 0.6, fx: 'highpass=f=70' },
};

// ---------- read the gift settings ----------
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(join(ROOT, 'js', 'config.js'), 'utf8'), sandbox);
const CFG = sandbox.window.CONFIG || {};
const NAME = CFG.name || 'my love';
const SPOKEN = CFG.nameSpoken || NAME;

const shown = (t) => t.replace(/\{name\}/g, NAME).replace(/\{from\}/g, CFG.from || 'him');
// what the engine should read: the spoken spelling of the name, no emoji, calmer punctuation
const spoken = (t) => t
  .replace(/\{name\}/g, SPOKEN)
  .split(NAME).join(SPOKEN)
  .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}♥]/gu, '')
  .replace(/\s*\n\s*\n\s*/g, ' ')
  .replace(/\s*\n\s*/g, ' ')
  .replace(/…/g, '...')
  .replace(/\s+/g, ' ')
  .trim();

const jobs = [];
for (const key in SCRIPT) {
  SCRIPT[key].forEach(([who, text], i) => jobs.push({ id: `${key}_${i}`, who, display: shown(text), say: spoken(text) }));
}
if (CFG.letter) jobs.push({ id: 'letter', who: 'him', display: CFG.letter, say: spoken(CFG.letter) });
if (CFG.midnightLetter) jobs.push({ id: 'midnight', who: 'him', display: CFG.midnightLetter, say: spoken(CFG.midnightLetter) });

// ---------- make the files ----------
mkdirSync(OUT, { recursive: true });
mkdirSync(OWN, { recursive: true });
const cachePath = join(OUT, '.cache.json');
const cache = existsSync(cachePath) && !FORCE ? JSON.parse(readFileSync(cachePath, 'utf8')) : {};
const tmp = join(OUT, '.tmp.wav');

const duration = (file) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim();

const ownFiles = Object.fromEntries(readdirSync(OWN).filter((f) => /\.(mp3|m4a|ogg|wav)$/i.test(f)).map((f) => [f.replace(/\.[^.]+$/, ''), f]));
const manifest = {};
let made = 0, kept = 0;

for (const job of jobs) {
  if (ownFiles[job.id]) {
    const f = `own/${ownFiles[job.id]}`;
    manifest[job.id] = { f, own: true, d: +duration(join(OUT, f)).toFixed(2) };
    console.log(`own   ${job.id}  (${f})`);
    continue;
  }
  const v = VOICES[job.who] || VOICES.narrator;
  const file = join(OUT, `${job.id}.mp3`);
  const sig = hashText(JSON.stringify([job.say, v]));
  if (cache[job.id] !== sig || !existsSync(file)) {
    const model = join(MODELS, `${v.model}.onnx`);
    if (!existsSync(model)) throw new Error(`Voice model is missing: ${model}`);
    const r = spawnSync(PIPER, ['-m', model, '-f', tmp, '--length-scale', String(v.length), '--sentence-silence', String(v.silence)], { input: job.say, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`piper failed for ${job.id}: ${r.stderr}`);
    const fx = [v.fx, 'loudnorm=I=-17:TP=-1.5:LRA=11', 'afade=t=in:d=0.02', 'apad=pad_dur=0.12'].filter(Boolean).join(',');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', tmp, '-af', fx, '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', file]);
    cache[job.id] = sig;
    made++;
    console.log(`made  ${job.id}  [${job.who}]  ${job.say.slice(0, 60)}${job.say.length > 60 ? '…' : ''}`);
  } else kept++;
  manifest[job.id] = { f: `${job.id}.mp3`, h: hashText(job.display), d: +duration(file).toFixed(2) };
}
if (existsSync(tmp)) rmSync(tmp);

// remove voice files of lines that no longer exist
for (const f of readdirSync(OUT)) {
  if (f.endsWith('.mp3') && !manifest[f.replace(/\.mp3$/, '')]) { rmSync(join(OUT, f)); delete cache[f.replace(/\.mp3$/, '')]; console.log(`gone  ${f}`); }
}
writeFileSync(cachePath, JSON.stringify(cache));
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
// the same lines as plain text, for checking the recordings (tools/check_voice.py)
writeFileSync(join(OUT, '.lines.json'), JSON.stringify(Object.fromEntries(jobs.map((j) => [j.id, j.say])), null, 1));

const total = Object.values(manifest).reduce((a, e) => a + e.d, 0);
console.log(`\n${jobs.length} lines: ${made} made, ${kept} unchanged, ${Object.values(manifest).filter((e) => e.own).length} own recordings. Total speech: ${Math.round(total)} s`);
