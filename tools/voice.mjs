// Generates the voice-over for every story line and for the letters.
//   node tools/voice.mjs            — make what is missing or changed
//   node tools/voice.mjs --force    — remake everything
//
// Speech is synthesized locally with Kokoro (nothing is sent to the internet), then shaped per
// character with ffmpeg (pitch, a little echo for the Blizzard) and saved as voice/<id>.mp3.
// One-time setup:  python3 -m venv tools/.venv && tools/.venv/bin/pip install kokoro-onnx soundfile
// and the two model files in tools/kokoro/ (kokoro-v1.0.onnx, voices-v1.0.bin) from
// https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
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
const PY = join(ROOT, 'tools', '.venv', 'bin', 'python');
const TTS = join(ROOT, 'tools', 'tts_kokoro.py');
const FORCE = process.argv.includes('--force');

// Who sounds like what. voice is a Kokoro voice, speed < 1 is slower, gap is the pause between
// paragraphs in seconds, fx is an ffmpeg audio filter chain (pitch above 1 is higher).
const VOICES = {
  narrator: { voice: 'bm_george', lang: 'en-gb', speed: 0.92, fx: 'highpass=f=60' },
  sparkle: { voice: 'af_heart', lang: 'en-us', speed: 1.04, fx: 'rubberband=pitch=1.1:formant=preserved' },
  bunny: { voice: 'af_nicole', lang: 'en-us', speed: 1.08, fx: 'rubberband=pitch=1.24' },
  owl: { voice: 'bf_emma', lang: 'en-gb', speed: 0.84, fx: 'rubberband=pitch=0.88:formant=preserved' },
  snowman: { voice: 'am_puck', lang: 'en-us', speed: 1.03, fx: 'rubberband=pitch=1.04' },
  blizzard: { voice: 'bf_isabella', lang: 'en-gb', speed: 0.88, fx: 'rubberband=pitch=0.94:formant=preserved,aecho=0.8:0.5:90|150:0.2|0.1' },
  him: { voice: 'am_michael', lang: 'en-us', speed: 0.9, gap: 0.7, fx: 'highpass=f=60' },
};

// ---------- read the gift settings ----------
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(join(ROOT, 'js', 'config.js'), 'utf8'), sandbox);
const CFG = sandbox.window.CONFIG || {};
const NAME = CFG.name || 'my love';
const SPOKEN = CFG.nameSpoken || NAME;


// Exact sounds (IPA) for words the engine misreads; the text on screen is not affected.
// Keta is said the Georgian way: KEH-tah, with a clear t.
const PRON = { [SPOKEN]: 'kˈɛtɑ', Tbilisi: 'təbɪlˈiːsi' };

const shown = (t) => t.replace(/\{name\}/g, NAME).replace(/\{from\}/g, CFG.from || 'him');
// what the engine should read: the spoken spelling of the name, no emoji, calmer punctuation
const spoken = (t) => t
  .replace(/\{name\}/g, SPOKEN)
  .split(NAME).join(SPOKEN)
  .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}♥]/gu, '')
  .replace(/…/g, '...')
  .replace(/[ \t]+/g, ' ')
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
const TMP = join(OUT, '.tmp');
mkdirSync(TMP, { recursive: true });

const duration = (file) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim();

const ownFiles = Object.fromEntries(readdirSync(OWN).filter((f) => /\.(mp3|m4a|ogg|wav)$/i.test(f)).map((f) => [f.replace(/\.[^.]+$/, ''), f]));
const manifest = {};
const todo = [];
let kept = 0;

for (const job of jobs) {
  if (ownFiles[job.id]) continue;
  const v = VOICES[job.who] || VOICES.narrator;
  job.v = v;
  job.file = join(OUT, `${job.id}.mp3`);
  job.sig = hashText(JSON.stringify([job.say, v, PRON]));
  if (cache[job.id] !== job.sig || !existsSync(job.file)) todo.push(job); else kept++;
}

if (todo.length) {
  const list = join(TMP, 'jobs.json');
  writeFileSync(list, JSON.stringify(todo.map((j) => ({ text: j.say, voice: j.v.voice, speed: j.v.speed, lang: j.v.lang, gap: j.v.gap || 0.45, pron: PRON, out: join(TMP, `${j.id}.wav`) }))));
  const r = spawnSync(PY, [TTS, list], { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`speech synthesis failed:\n${r.stderr}`);
  for (const j of todo) {
    const fx = [j.v.fx, 'loudnorm=I=-17:TP=-1.5:LRA=11', 'afade=t=in:d=0.02', 'apad=pad_dur=0.12'].filter(Boolean).join(',');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(TMP, `${j.id}.wav`), '-af', fx, '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '80k', j.file]);
    cache[j.id] = j.sig;
    console.log(`made  ${j.id}  [${j.who}: ${j.v.voice}]  ${j.say.replace(/\s+/g, ' ').slice(0, 56)}…`);
  }
}
rmSync(TMP, { recursive: true, force: true });

for (const job of jobs) {
  if (ownFiles[job.id]) {
    const f = `own/${ownFiles[job.id]}`;
    manifest[job.id] = { f, own: true, d: +duration(join(OUT, f)).toFixed(2) };
    console.log(`own   ${job.id}  (${f})`);
  } else {
    manifest[job.id] = { f: `${job.id}.mp3`, h: hashText(job.display), d: +duration(job.file).toFixed(2) };
  }
}
const made = todo.length;

// remove voice files of lines that no longer exist
for (const f of readdirSync(OUT)) {
  if (f.endsWith('.mp3') && !manifest[f.replace(/\.mp3$/, '')]) { rmSync(join(OUT, f)); delete cache[f.replace(/\.mp3$/, '')]; console.log(`gone  ${f}`); }
}
writeFileSync(cachePath, JSON.stringify(cache));
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
// the same lines as plain text, for checking the recordings (tools/check_voice.py)
writeFileSync(join(OUT, '.lines.json'), JSON.stringify(Object.fromEntries(jobs.map((j) => [j.id, j.say.replace(/\s+/g, ' ')])), null, 1));

const total = Object.values(manifest).reduce((a, e) => a + e.d, 0);
console.log(`\n${jobs.length} lines: ${made} made, ${kept} unchanged, ${Object.values(manifest).filter((e) => e.own).length} own recordings. Total speech: ${Math.round(total)} s`);
