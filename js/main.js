// Main flow: prologue → map → 4 chapters → the tree and the finale.
import { Game, wait } from './core.js';
import * as ui from './ui.js';
import * as audio from './audio.js';
import { getStrings, getScript, getChoices } from './strings.js';
import { deliverWish } from './inbox.js';

const CFG = window.CONFIG || {};
const params = new URLSearchParams(location.search);
const T = getStrings(CFG);
const S = getScript(CFG);
const CH = getChoices(CFG);
const STAGES = ['catch', 'garland', 'ice', 'sled'];
const KEY = 'ny_adventure_v2';

// ---------- saving (falls back to memory if storage is unavailable) ----------
const fresh = () => ({ intro: false, stage: 0, wish: '', finished: false, used: [] });
let state = fresh();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = Object.assign(fresh(), JSON.parse(raw));
  } catch (_) {}
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
}
if (params.has('reset')) { try { localStorage.removeItem(KEY); } catch (_) {} } else load();
if (params.has('stage')) {
  state.intro = true;
  state.stage = Math.max(0, Math.min(4, +params.get('stage') || 0));
  state.finished = false;
}

// ---------- game ----------
const game = new Game(document.getElementById('c'), document.getElementById('stage'));
game.T = T;
game.S = S;
game.cfg = CFG;
game.ui = ui;
game.audio = audio;
game.state = state;
game.save = save;
game.debug = { fast: params.has('fast'), midnight: params.has('midnight') };
window.__game = game; // for debugging and automated checks

// if her wish could not be delivered last time (no connection), try again now
if (state.wish) deliverWish(game, state.wish);

ui.initTopbar({ sound: T.sound });
game.start();

const ids = (...keys) => keys.flatMap((k) => (S[k] || []).map((l) => l.id));
game.preload = (...keys) => audio.preloadVoice(ids(...keys));

const cache = {};
async function loadScene(name) {
  if (!cache[name]) cache[name] = (await import(`./scenes/${name}.js`)).default;
  return cache[name];
}

// Runs a scene and waits until it calls done(result).
// before(scene) runs once the scene is on screen and before scene.start().
async function play(name, opts = {}, before) {
  const create = await loadScene(name);
  let finish;
  const finished = new Promise((r) => { finish = r; });
  let called = false;
  const scene = create(game, (result) => { if (!called) { called = true; finish(result); } }, opts);
  await game.go(scene);
  if (before) await before(scene);
  if (scene.start) scene.start();
  const result = await finished;
  return { scene, result };
}

async function playStage(i) {
  const name = STAGES[i];
  const st = T.stages[name];
  game.preload(`${name}_pre`, `${name}_win`, name === 'sled' ? 'sled_friend' : '');
  const { scene } = await play(name, {}, async () => {
    await ui.say(S[`${name}_pre`]);
    await ui.banner(`${T.stageWord} ${i + 1}`, st.title, st.sub, game.debug.fast ? 500 : 2000);
  });
  ui.hud('');
  ui.hint('');
  audio.sfx('win');
  audio.vibrate(40);
  await wait(900);
  await ui.say(S[`${name}_win`]);
  if (name === 'sled') {
    // the kind choice: invite the Blizzard
    await ui.choice(CH.sled);
    if (scene.befriend) scene.befriend();
    audio.sfx('magic');
    await wait(700);
    await ui.say(S.sled_friend);
  }
  const mem = (CFG.memories || [])[i];
  if (mem) {
    audio.sfx('open');
    await ui.memoryCard(mem, T.memory.title, T.memory.lead, T.memory.button);
  }
}

async function run() {
  // Single-scene check mode: ?scene=catch
  if (params.has('scene')) {
    const name = params.get('scene');
    audio.music('journey');
    for (;;) {
      const { result } = await play(name, { index: +params.get('index') || 0 });
      ui.hud('');
      ui.hint('WIN ✓ ' + (result ? JSON.stringify(result) : ''), 1500);
      window.__won = (window.__won || 0) + 1;
      await wait(1600);
    }
  }

  if (!state.intro) {
    await play('intro');
    state.intro = true;
    save();
  }
  audio.music('journey');
  while (state.stage < STAGES.length) {
    game.preload(`${STAGES[state.stage]}_pre`);
    await play('map', { index: state.stage });
    await playStage(state.stage);
    state.stage++;
    save();
  }
  if (!state.finished) {
    game.preload('tree_pre', 'tree_secret');
    await play('map', { index: 4 });
  }
  const { result } = await play('tree', { resume: state.finished });
  if (result === 'replay') {
    state = Object.assign(state, fresh(), { wish: state.wish, used: state.used });
    save();
    ui.clearOverlays();
    audio.stopVoice();
    audio.music('journey');
    return run();
  }
}

audio.loadVoiceManifest().finally(() => run().catch((e) => {
  console.error(e);
  ui.hint('Something went wrong. Please reload the page 🙏');
}));
