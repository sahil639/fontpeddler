// Draws a letter with its real curve points, on springs that react to the pointer.
import { onPref, tier } from './settings.js';

const REACH = 110; // how close the pointer must be to push a point, in px
const PUSH = 34;

export class Stage {
  #canvas; #ctx; #points = []; #contours = []; #outline = null;
  #pointer = null; #frame = 0; #visible = false; #colors = {}; #size = 0;

  constructor(canvas) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d');
    new ResizeObserver(() => this.#layout()).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.#visible = entry.isIntersecting;
      this.#wake();
    }).observe(canvas);
    canvas.addEventListener('pointermove', (event) => {
      const box = canvas.getBoundingClientRect();
      this.#pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      this.#wake();
    });
    for (const type of ['pointerleave', 'pointercancel']) {
      canvas.addEventListener(type, () => {
        this.#pointer = null;
        this.#wake();
      });
    }
    this.#readColors();
    onPref(() => {
      this.#readColors();
      this.#draw();
    });
  }

  /** Show a letter. Its points spring out from the middle unless effects are light. */
  show(outline) {
    this.#outline = outline;
    this.#layout();
    if (!tier.lite) {
      const middle = this.#size / 2;
      for (const p of this.#points) {
        p.dx = (middle - p.x) * 0.55;
        p.dy = (middle - p.y) * 0.55;
      }
    }
    this.#wake();
  }

  #readColors() {
    const style = getComputedStyle(document.documentElement);
    for (const name of ['accent', 'text', 'line-strong', 'bg']) this.#colors[name] = style.getPropertyValue(`--${name}`).trim();
  }

  #layout() {
    const size = this.#canvas.clientWidth;
    if (!size) return;
    const height = this.#canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, tier.lite ? 1.5 : 3);
    this.#canvas.width = size * ratio;
    this.#canvas.height = height * ratio;
    this.#ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.#size = size;
    if (this.#outline) this.#place(size, height);
    this.#draw();
  }

  /** Turn font units into canvas points, fitted and centred. */
  #place(width, height) {
    const nodes = this.#outline.contours.flatMap((c) => [c, ...c.segs]);
    const span = (key) => {
      const values = nodes.map((n) => n[key]);
      return [Math.min(...values), Math.max(...values)];
    };
    const [left, right] = span('x');
    const [bottom, top] = span('y');
    const scale = Math.min((width * 0.78) / (right - left), (height * 0.78) / (top - bottom));
    const point = (x, y, on) => {
      const p = {
        x: width / 2 + (x - (left + right) / 2) * scale,
        y: height / 2 - (y - (top + bottom) / 2) * scale,
        dx: 0, dy: 0, vx: 0, vy: 0, on,
      };
      this.#points.push(p);
      return p;
    };
    this.#points = [];
    this.#contours = this.#outline.contours.map((c) => {
      const start = point(c.x, c.y, true);
      const segs = c.segs.map((s, i) => {
        const handles = s.t === 'Q' ? [point(s.cx, s.cy)] : s.t === 'C' ? [point(s.x1, s.y1), point(s.x2, s.y2)] : [];
        const closes = i === c.segs.length - 1 && s.x === c.x && s.y === c.y;
        return { handles, end: closes ? start : point(s.x, s.y, true) };
      });
      return { start, segs };
    });
  }

  #wake() {
    if (tier.lite) this.#draw();
    else if (!this.#frame && this.#visible) this.#frame = requestAnimationFrame(() => this.#tick());
  }

  #tick() {
    this.#frame = 0;
    let moving = false;
    for (const p of this.#points) {
      let [goalX, goalY] = [0, 0];
      if (this.#pointer) {
        const [awayX, awayY] = [p.x - this.#pointer.x, p.y - this.#pointer.y];
        const distance = Math.hypot(awayX, awayY) || 1;
        if (distance < REACH) {
          const force = (1 - distance / REACH) * PUSH;
          goalX = (awayX / distance) * force;
          goalY = (awayY / distance) * force;
        }
      }
      p.vx = (p.vx + (goalX - p.dx) * 0.12) * 0.78;
      p.vy = (p.vy + (goalY - p.dy) * 0.12) * 0.78;
      p.dx += p.vx;
      p.dy += p.vy;
      moving ||= Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(goalX - p.dx) + Math.abs(goalY - p.dy) > 0.05;
    }
    this.#draw();
    if (moving) this.#wake();
  }

  #draw() {
    const { width, height } = this.#canvas;
    const ctx = this.#ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.restore();
    if (!this.#contours.length) return;
    const X = (p) => p.x + p.dx;
    const Y = (p) => p.y + p.dy;
    const { accent, text, bg } = this.#colors;

    ctx.beginPath();
    for (const { start, segs } of this.#contours) {
      ctx.moveTo(X(start), Y(start));
      for (const { handles: [a, b], end } of segs) {
        if (b) ctx.bezierCurveTo(X(a), Y(a), X(b), Y(b), X(end), Y(end));
        else if (a) ctx.quadraticCurveTo(X(a), Y(a), X(end), Y(end));
        else ctx.lineTo(X(end), Y(end));
      }
      ctx.closePath();
    }
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = accent;
    ctx.stroke();

    // Handles: a quadratic point pulls both ends, a cubic handle belongs to one.
    ctx.beginPath();
    for (const { start, segs } of this.#contours) {
      let from = start;
      for (const { handles: [a, b], end } of segs) {
        if (a) {
          ctx.moveTo(X(from), Y(from));
          ctx.lineTo(X(a), Y(a));
          if (b) ctx.moveTo(X(b), Y(b));
          ctx.lineTo(X(end), Y(end));
        }
        from = end;
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = this.#colors['line-strong'];
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = text;
    for (const p of this.#points) {
      ctx.beginPath();
      if (p.on) ctx.rect(X(p) - 3.5, Y(p) - 3.5, 7, 7);
      else ctx.arc(X(p), Y(p), 3, 0, Math.PI * 2);
      ctx.fillStyle = p.on ? bg : text;
      ctx.fill();
      if (p.on) ctx.stroke();
    }
  }
}

const cache = new Map();
/** Letter outlines for one of the site's own fonts. */
export function loadGlyphs(id) {
  if (!cache.has(id)) {
    const request = fetch(`/glyphs/${id}.json`).then((r) => {
      if (!r.ok) throw new Error('Could not load the letters.');
      return r.json();
    });
    request.catch(() => cache.delete(id));
    cache.set(id, request);
  }
  return cache.get(id);
}
