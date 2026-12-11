// All on-screen texts that are not story dialogue (the dialogue lives in script.js).
// {name}, {from} are filled in from config.js.
import { SCRIPT, SPEAKERS, CHOICE } from './script.js';

const en = {
  sound: 'Sound',
  spark: 'Sparkle',
  intro: {
    forYou: 'For you',
    tap: 'Tap the envelope',
    sound: 'Turn the sound on 🎧',
  },
  map: {
    hint: 'Tap the light to walk there',
    places: ['Meadow', 'Forest', 'Lake', 'Mountain', 'Great Tree'],
  },
  stageWord: 'Chapter',
  stages: {
    catch: { title: 'Starfall', sub: 'Catch 12 little stars', hud: 'Stars: {n} / {max}', hint: 'Slide left and right' },
    garland: { title: 'The Garland', sub: 'Connect the wire to light the bulbs', hud: 'Bulbs: {n} / {max}', hint: 'Tap a piece to turn it', help: 'Hint' },
    ice: { title: 'The Frozen Lake', sub: 'Slide to the light', hud: 'Lake {n} / {max}', hint: 'Swipe or tap a direction', reset: 'Restart' },
    sled: { title: 'The Mountain', sub: 'Tap to jump', hud: 'Sparks: {n} / {max}', hint: 'Tap to jump' },
  },
  memory: {
    title: 'A light with a memory',
    lead: 'Every light hides a memory inside. We will need it again at the tree.',
    button: 'Next',
    again: 'Close',
  },
  tree: {
    title: 'The Great Tree',
    hintPlace: 'Tap the lights',
    hintStar: 'Tap {name}',
    wish: {
      title: 'Make a wish',
      placeholder: 'I wish…',
      note: 'Nobody will see it. It stays only on this phone.',
      button: 'Send it to the sky',
    },
    hintClock: 'Tap the clock: 12 strikes',
    happy: 'Happy New Year,<br>{name}!',
    happySub: 'May it be your happiest one',
    openLetter: 'Open the letter 💌',
    letterNext: 'Next',
    coupons: {
      title: 'Your gifts',
      lead: 'Show a coupon to {from} and he will make it happen. Press and hold a coupon to mark it as used.',
      button: 'Done',
    },
    end: {
      fireworks: 'Tap the sky to launch fireworks',
      letter: 'Letter',
      coupons: 'Gifts',
      memories: 'Tap an ornament to open a memory',
      replay: 'Play again',
      countdown: 'Until the New Year',
      comeBack: 'Come back after midnight on January 1st.<br>Something else will be waiting ✨',
      secret: 'A letter from the new year 💌',
      units: ['d', 'h', 'min', 's'],
    },
  },
};

function fill(node, vars) {
  if (typeof node === 'string') return node.replace(/\{(name|from)\}/g, (_, k) => vars[k]);
  if (Array.isArray(node)) return node.map((n) => fill(n, vars));
  if (node && typeof node === 'object') {
    const out = {};
    for (const k in node) out[k] = fill(node[k], vars);
    return out;
  }
  return node;
}

const varsOf = (cfg) => ({ name: cfg.name || 'my love', from: cfg.from || 'him' });

export function getStrings(cfg) {
  return fill(en, varsOf(cfg));
}

// Story lines ready for the dialogue box: [{ who, name, text, id }]
export function getScript(cfg) {
  const vars = varsOf(cfg);
  const out = {};
  for (const key in SCRIPT) {
    out[key] = SCRIPT[key].map(([who, text], i) => ({
      who,
      name: (SPEAKERS[who] || {}).name || '',
      text: fill(text, vars),
      id: `${key}_${i}`,
    }));
  }
  return out;
}

export function getChoices(cfg) {
  return fill(CHOICE, varsOf(cfg));
}

// Numbers into counters: fmt('Stars: {n} / {max}', {n: 3, max: 12})
export function fmt(s, vars) {
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}
