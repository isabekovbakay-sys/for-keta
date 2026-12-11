// Ядро: холст, игровой цикл, ввод, переходы между сценами.
// Логическая ширина всегда W = 390, высота game.h зависит от экрана (примерно 560–900).

export const W = 390;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  back: (t) => {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  },
  bounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

// Детерминированный генератор случайных чисел (для пейзажей, чтобы не «дрожали»)
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  constructor(canvas, stage) {
    this.canvas = canvas;
    this.stage = stage;
    this.ctx = canvas.getContext('2d');
    this.w = W;
    this.h = 700;
    this.t = 0;          // общее время, сек
    this.scene = null;
    this.fade = 0;       // 0..1 затемнение для переходов
    this._fadeTarget = 0;
    this._fadeSpeed = 3;
    this._fadeResolve = null;
    this.shake = 0;      // тряска экрана, пиксели
    this._last = 0;
    this._bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize());
  }

  resize() {
    const r = this.stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = r.width / W;
    this.h = r.height / this.scale;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this._k = this.scale * dpr;
    this.stage.style.setProperty('--k', this.scale);
    if (this.scene && this.scene.resize) this.scene.resize(this.w, this.h);
  }

  _toLogical(e) {
    const r = this.canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / this.scale, (e.clientY - r.top) / this.scale];
  }

  _bindInput() {
    const c = this.canvas;
    const send = (type, e) => {
      if (!this.scene || !this.scene.pointer || this.fade > 0.6) return;
      const [x, y] = this._toLogical(e);
      this.scene.pointer(type, x, y, e);
    };
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch (_) {}
      send('down', e);
    });
    c.addEventListener('pointermove', (e) => { e.preventDefault(); send('move', e); });
    c.addEventListener('pointerup', (e) => { e.preventDefault(); send('up', e); });
    c.addEventListener('pointercancel', (e) => send('up', e));
    // не даём странице тянуться/обновляться жестом
    document.addEventListener('touchmove', (e) => {
      if (!e.target.closest || !e.target.closest('.scrollable')) e.preventDefault();
    }, { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (this.scene && this.scene.key) this.scene.key(e.key);
    });
  }

  setScene(scene) {
    if (this.scene && this.scene.exit) this.scene.exit();
    this.scene = scene;
    if (scene && scene.enter) scene.enter();
  }

  fadeTo(v, speed = 3) {
    this._fadeTarget = v;
    this._fadeSpeed = speed;
    if (this._fadeResolve) this._fadeResolve();
    return new Promise((res) => {
      if (Math.abs(this.fade - v) < 0.01) { this.fade = v; res(); return; }
      this._fadeResolve = res;
    });
  }

  // Плавная смена сцены через затемнение
  async go(scene, speed = 3) {
    await this.fadeTo(1, speed);
    this.setScene(scene);
    await this.fadeTo(0, speed);
  }

  start() {
    const frame = (now) => {
      const dt = Math.min(0.05, (now - this._last) / 1000 || 0);
      this._last = now;
      this.t += dt;
      if (this.fade !== this._fadeTarget) {
        const d = this._fadeSpeed * dt;
        this.fade = this.fade < this._fadeTarget
          ? Math.min(this._fadeTarget, this.fade + d)
          : Math.max(this._fadeTarget, this.fade - d);
        if (this.fade === this._fadeTarget && this._fadeResolve) {
          const r = this._fadeResolve; this._fadeResolve = null; r();
        }
      }
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
      const ctx = this.ctx;
      ctx.setTransform(this._k, 0, 0, this._k, 0, 0);
      if (this.shake > 0) ctx.translate(rand(-1, 1) * this.shake, rand(-1, 1) * this.shake);
      if (this.scene) {
        try {
          if (this.scene.update) this.scene.update(dt);
          if (this.scene.draw) this.scene.draw(ctx, this.w, this.h);
        } catch (err) {
          console.error('scene error', err);
        }
      }
      if (this.fade > 0) {
        ctx.setTransform(this._k, 0, 0, this._k, 0, 0);
        ctx.fillStyle = `rgba(6,9,26,${this.fade})`;
        ctx.fillRect(-20, -20, this.w + 40, this.h + 40);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
