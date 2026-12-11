# Contract for a mini-game scene (js/scenes/<name>.js)

Project: a short New Year gift adventure, opened by one person on a phone (portrait, touch) from a link.
Plain static site, ES modules, no build step, no external libraries or asset files. Everything is drawn in code
on one 2D canvas in a shared style: deep-blue winter night, soft snow, warm golden lights, a cute bear cub in a red scarf.

Read these first (they are short): js/core.js, js/art.js, js/audio.js (the SFX table), js/ui.js (hud, hint), js/strings.js (your stage's strings), js/main.js.

## Shape of a scene file

```js
import { W, clamp, lerp, rand, pick, dist, ease, seeded } from '../core.js';
import * as art from '../art.js';
import { fmt } from '../strings.js';

export default function create(game, done, opts) {
  const S = game.T.stages.NAME;          // texts: S.hud, S.hint, ...
  return {
    enter() {},              // build state. The scene is visible but FROZEN (no gameplay, input ignored) until start()
    start() {},              // gameplay begins (main.js calls it after the intro dialog and title card)
    update(dt) {},           // dt in seconds, already clamped to <= 0.05
    draw(ctx, w, h) {},      // full redraw each frame. w is always 390. h varies with the phone: design for 560..900
    pointer(type, x, y) {},  // type: 'down' | 'move' | 'up'; x, y in the same logical units
    key(k) {},               // optional, e.key (arrows) for desktop
    exit() {},               // clean up anything you added
  };
}
```

- `game.t` time in seconds, `game.w`, `game.h` logical size (read h every frame, it can change), `game.shake = 6` for a small screen shake.
- `game.ui.hud(text)` sets the counter pill at the top (pass '' to hide). `game.ui.hint(text, ms)` shows a small tip pill at the bottom.
- `game.audio.sfx(name, arg)`: see the SFX table in js/audio.js. `game.audio.vibrate(ms)`.
- Call `done()` exactly once when the player has won, about 1 second after the winning moment so your own celebration
  (particles, glow) is seen. After `done()` the scene STAYS on screen behind a dialog for several seconds: keep drawing a
  pleasant idle state and ignore input.
- Layout: the top 64 units are covered by the HUD bar, so keep gameplay below y = 64. Before start() a dialog box covers
  roughly the bottom 140 units. Lay everything out relative to `h`, never assume a fixed height.

## Rules of feel

- It is a gift, not a challenge: it must be IMPOSSIBLE to lose, there is no game over and no timer pressure.
  Mistakes are funny (bear mood 'oops', a snow puff), never punishing. A non-gamer must finish in 25–45 seconds.
- Touch first: big targets (at least 44 units), works with one thumb. Prefer taps and horizontal drags; do not depend on
  vertical swipes alone (in-app browsers may steal them). Desktop mouse must work too.
- Use the helpers and palette from js/art.js (art.PAL, drawSky, drawMountains, drawHill, drawPine, drawBear, drawStar,
  drawOrnament, glow, Snow, Particles, label...) so it matches the other scenes. Draw anything else yourself in the same palette.
- Performance: no ctx.shadowBlur, at most ~150 particles alive, no per-frame allocations of big arrays or gradients in loops.
- Put as little text on the canvas as possible (art.label if needed); all texts come from game.T so both languages work.
- Edit ONLY your own scene file. Do not change shared files; if you need something from them, work around it in your file
  and mention it in your report.

## How to test

From the project root /home/Bakai/Projects/new-year-adventure :

1. Start a static server on YOUR port in the background: `python3 -m http.server <port> --bind 127.0.0.1`
   (stop it by its own process id when you finish; do not stop other servers).
2. `node test/shot.mjs <port> "?scene=NAME&reset" /abs/path/out.png wait:800 tap:195,400 drag:100,600,300,600 shot:/abs/path/mid.png eval:"window.__won"`
   In `?scene=NAME` mode main.js shows your scene and calls start() right away; when you call done() it shows "WIN ✓",
   increments `window.__won`, and restarts the scene. `window.__game.scene` is your live scene object (handy with eval:).
   Set env VH=600 or VH=880 to test short and tall phones (default 760).
3. Open the PNGs with the Read tool and look at them critically: is it pretty, readable, nothing under the top bar?
   The script prints console errors; there must be none.
4. Prove the game can be won through real input (taps/drags via the script), not by calling internals.

Save temporary screenshots in the scratch folder you are given, not in the project.
