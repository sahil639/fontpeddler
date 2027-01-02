// Draws a letter with its real curve points. Drag a point and the curve follows, like in a font editor.
import { onPref, tier } from './settings.js';

const GRAB = { mouse: 14, pen: 18, touch: 22 }; // how close you must be to pick up a point, in px

export class Stage {
  #canvas; #ctx; #outline = null; #points = []; #contours = []; #colors = {};
  #bounds = null; // the letter's original edges, in font units
  #view = null; // how font units map to the canvas
  #active = null; // the point under the pointer
  #drag = null;
  #onEdit;

  /** `onEdit(edited)` runs when the letter is first changed, and when it is clean again. */
  constructor(canvas, onEdit = () => {}) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d');
    this.#onEdit = onEdit;
    new ResizeObserver(() => this.#layout()).observe(canvas);

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button || this.#drag) return;
      const at = this.#locate(event);
      const point = this.#nearest(at, GRAB[event.pointerType]);
      if (!point) return;
      canvas.setPointerCapture(event.pointerId);
      // A corner point takes its handles along, so the curve keeps its shape around it.
      const group = [point, ...point.handles].map((p) => ({ p, x: p.x, y: p.y }));
      this.#drag = { id: event.pointerId, at, group };
      this.#setActive(point);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (this.#drag?.id === event.pointerId) this.#move(event);
      else if (!this.#drag && event.pointerType !== 'touch') this.#setActive(this.#nearest(this.#locate(event), GRAB[event.pointerType]));
    });
    for (const type of ['pointerup', 'pointercancel']) {
      canvas.addEventListener(type, (event) => {
        if (this.#drag?.id !== event.pointerId) return;
        this.#drag = null;
        this.#setActive(event.pointerType === 'touch' ? null : this.#active);
      });
    }
    canvas.addEventListener('pointerleave', () => this.#drag || this.#setActive(null));
    // On touch, a finger on a point drags it. Anywhere else, the page scrolls as usual.
    canvas.addEventListener('touchstart', (event) => {
      if (this.#nearest(this.#locate(event.changedTouches[0]), GRAB.touch)) event.preventDefault();
    }, { passive: false });

    this.#readColors();
    onPref(() => {
      this.#readColors();
      this.#draw();
    });
  }

  show(outline) {
    this.#outline = outline;
    this.reset();
  }

  /** Put every point back where the type designer left it. */
  reset() {
    this.#drag = this.#active = null;
    this.#build();
    this.#layout();
    this.#onEdit(false);
  }

  #readColors() {
    const style = getComputedStyle(document.documentElement);
    for (const name of ['accent', 'text', 'line-strong', 'bg']) this.#colors[name] = style.getPropertyValue(`--${name}`).trim();
  }

  /** Copy the outline into points that can be moved, still in font units. */
  #build() {
    this.#points = [];
    const point = (x, y, on) => {
      const p = { x, y, on, handles: [] };
      this.#points.push(p);
      return p;
    };
    this.#contours = this.#outline.contours.map((c) => {
      const start = point(c.x, c.y, true);
      let from = start;
      const segs = c.segs.map((s, i) => {
        const handles = s.t === 'Q' ? [point(s.cx, s.cy)] : s.t === 'C' ? [point(s.x1, s.y1), point(s.x2, s.y2)] : [];
        const closes = i === c.segs.length - 1 && s.x === c.x && s.y === c.y;
        const end = closes ? start : point(s.x, s.y, true);
        if (handles.length) {
          from.handles.push(handles[0]);
          end.handles.push(handles.at(-1));
        }
        from = end;
        return { handles, end };
      });
      return { start, segs };
    });
    const span = (key) => this.#points.reduce(([low, high], p) => [Math.min(low, p[key]), Math.max(high, p[key])], [Infinity, -Infinity]);
    this.#bounds = { x: span('x'), y: span('y') };
  }

  /** Fit and centre the letter. Edits survive, because they live in font units. */
  #layout() {
    const { clientWidth: width, clientHeight: height } = this.#canvas;
    if (!width) return;
    const ratio = Math.min(devicePixelRatio || 1, tier.lite ? 1.5 : 3);
    this.#canvas.width = width * ratio;
    this.#canvas.height = height * ratio;
    this.#ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!this.#bounds) return;
    const { x: [x0, x1], y: [y0, y1] } = this.#bounds;
    const scale = Math.min((width * 0.78) / (x1 - x0 || 1), (height * 0.78) / (y1 - y0 || 1));
    this.#view = { width, height, scale, left: width / 2 - ((x0 + x1) / 2) * scale, top: height / 2 + ((y0 + y1) / 2) * scale };
    this.#draw();
  }

  /** Where an event is, in canvas px. */
  #locate({ clientX, clientY }) {
    const box = this.#canvas.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  }

  #nearest(at, reach = GRAB.mouse) {
    if (!this.#view) return null;
    const { scale, left, top } = this.#view;
    let best = null;
    for (const p of this.#points) {
      const distance = Math.hypot(left + p.x * scale - at.x, top - p.y * scale - at.y);
      if (distance < reach) [best, reach] = [p, distance];
    }
    return best;
  }

  #setActive(point) {
    this.#canvas.style.cursor = this.#drag ? 'grabbing' : point ? 'grab' : '';
    if (point === this.#active) return;
    this.#active = point;
    this.#draw();
  }

  #move(event) {
    const { at, group } = this.#drag;
    const { width, height, scale } = this.#view;
    const now = this.#locate(event);
    // Stay on the canvas, so a point can always be picked up again.
    const dx = (Math.min(Math.max(now.x, 8), width - 8) - at.x) / scale;
    const dy = (at.y - Math.min(Math.max(now.y, 8), height - 8)) / scale;
    for (const { p, x, y } of group) {
      p.x = x + dx;
      p.y = y + dy;
    }
    this.#draw();
    this.#onEdit(true);
  }

  #draw() {
    const { width, height } = this.#canvas;
    const ctx = this.#ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.restore();
    if (!this.#view) return;
    const { scale, left, top } = this.#view;
    const X = (p) => left + p.x * scale;
    const Y = (p) => top - p.y * scale;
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
      const active = p === this.#active;
      const r = active ? 6 : 3.5;
      ctx.beginPath();
      if (p.on) ctx.rect(X(p) - r, Y(p) - r, r * 2, r * 2);
      else ctx.arc(X(p), Y(p), active ? 6 : 3, 0, Math.PI * 2);
      ctx.fillStyle = active ? accent : p.on ? bg : text;
      ctx.fill();
      if (p.on || active) ctx.stroke();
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
