// One shape model for both kinds of curve.
// A contour is { x, y, segs }, where a segment is
//   { t: 'L', x, y } | { t: 'Q', cx, cy, x, y } | { t: 'C', x1, y1, x2, y2, x, y }

/** Same shape, drawn the other way round. TrueType and PostScript wind in opposite directions. */
export function reverseContour({ x, y, segs }) {
  const starts = [{ x, y }, ...segs];
  const last = starts[starts.length - 1];
  const reversed = [];
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    const to = { x: starts[i].x, y: starts[i].y };
    if (s.t === 'L') reversed.push({ t: 'L', ...to });
    else if (s.t === 'Q') reversed.push({ t: 'Q', cx: s.cx, cy: s.cy, ...to });
    else reversed.push({ t: 'C', x1: s.x2, y1: s.y2, x2: s.x1, y2: s.y1, ...to });
  }
  return { x: last.x, y: last.y, segs: reversed };
}

/** Quadratic to cubic is exact. */
export function toCubic(contour) {
  let { x, y } = contour;
  const segs = contour.segs.map((s) => {
    const from = { x, y };
    ({ x, y } = s);
    if (s.t !== 'Q') return s;
    return {
      t: 'C',
      x1: from.x + (2 / 3) * (s.cx - from.x),
      y1: from.y + (2 / 3) * (s.cy - from.y),
      x2: x + (2 / 3) * (s.cx - x),
      y2: y + (2 / 3) * (s.cy - y),
      x,
      y,
    };
  });
  return { ...contour, segs };
}

/** Cubic to quadratic can't be exact, so split each curve until the drift is under `tolerance` units. */
export function toQuadratic(contour, tolerance) {
  let { x, y } = contour;
  const segs = [];
  for (const s of contour.segs) {
    const p0 = { x, y };
    ({ x, y } = s);
    if (s.t !== 'C') {
      segs.push(s);
      continue;
    }
    const drift = Math.hypot(x - 3 * s.x2 + 3 * s.x1 - p0.x, y - 3 * s.y2 + 3 * s.y1 - p0.y);
    const pieces = Math.max(1, Math.ceil(Math.cbrt((Math.sqrt(3) / 36) * (drift / tolerance))));
    for (let i = 0; i < pieces; i++) segs.push(quadraticPiece(p0, s, i / pieces, (i + 1) / pieces));
  }
  return { ...contour, segs };
}

function quadraticPiece(p0, s, t0, t1) {
  const axis = (a, b, c, d) => {
    const point = (t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
    const slope = (t) => 3 * ((1 - t) ** 2 * (b - a) + 2 * (1 - t) * t * (c - b) + t * t * (d - c));
    const from = point(t0);
    const to = point(t1);
    const third = (t1 - t0) / 3;
    return [(3 * (from + third * slope(t0) + to - third * slope(t1)) - from - to) / 4, to];
  };
  const [cx, x] = axis(p0.x, s.x1, s.x2, s.x);
  const [cy, y] = axis(p0.y, s.y1, s.y2, s.y);
  return { t: 'Q', cx, cy, x, y };
}
