// TrueType outlines: the 'glyf' and 'loca' tables.
import { glyphCount, viewOf } from './sfnt.js';

const COMPONENT = { WORDS: 0x1, XY: 0x2, SCALE: 0x8, MORE: 0x20, XY_SCALE: 0x40, MATRIX: 0x80, SCALED_OFFSET: 0x800 };

export function readGlyf(font) {
  const glyf = font.tables.get('glyf');
  const view = viewOf(glyf);
  const loca = viewOf(font.tables.get('loca'));
  const long = viewOf(font.tables.get('head')).getInt16(50) === 1;
  const count = glyphCount(font);
  const offset = (gid) => (long ? loca.getUint32(gid * 4) : loca.getUint16(gid * 2) * 2);
  const sideBearing = readSideBearings(font);

  /** Contours as lists of { x, y, on }. */
  function points(gid, depth = 0) {
    if (gid >= count || depth > 8 || offset(gid) === offset(gid + 1)) return [];
    const at = offset(gid);
    const contours = view.getInt16(at);
    return contours >= 0 ? simple(at + 10, contours) : composite(at + 10, depth);
  }

  function simple(at, contours) {
    const ends = Array.from({ length: contours }, (_, i) => view.getUint16(at + i * 2));
    const total = contours ? ends[contours - 1] + 1 : 0;
    at += contours * 2;
    at += 2 + view.getUint16(at); // skip hinting instructions
    const flags = [];
    while (flags.length < total) {
      const flag = glyf[at++];
      flags.push(flag);
      if (flag & 8) for (let n = glyf[at++]; n > 0; n--) flags.push(flag);
    }
    const axis = (short, same) => {
      let value = 0;
      return flags.map((flag) => {
        if (flag & short) value += flag & same ? glyf[at++] : -glyf[at++];
        else if (!(flag & same)) {
          value += view.getInt16(at);
          at += 2;
        }
        return value;
      });
    };
    const xs = axis(2, 16);
    const ys = axis(4, 32);
    const all = flags.map((flag, i) => ({ x: xs[i], y: ys[i], on: Boolean(flag & 1) }));
    return ends.map((end, i) => all.slice(i ? ends[i - 1] + 1 : 0, end + 1));
  }

  function composite(at, depth) {
    const out = [];
    for (let flags = COMPONENT.MORE; flags & COMPONENT.MORE; ) {
      flags = view.getUint16(at);
      const gid = view.getUint16(at + 2);
      const words = flags & COMPONENT.WORDS;
      const signed = flags & COMPONENT.XY;
      const read = (i) =>
        words
          ? signed ? view.getInt16(at + 4 + i * 2) : view.getUint16(at + 4 + i * 2)
          : signed ? view.getInt8(at + 4 + i) : view.getUint8(at + 4 + i);
      const [arg1, arg2] = [read(0), read(1)];
      at += words ? 8 : 6;
      const fixed = () => {
        at += 2;
        return view.getInt16(at - 2) / 16384;
      };
      let [a, b, c, d] = [1, 0, 0, 1];
      if (flags & COMPONENT.SCALE) a = d = fixed();
      else if (flags & COMPONENT.XY_SCALE) [a, d] = [fixed(), fixed()];
      else if (flags & COMPONENT.MATRIX) [a, b, c, d] = [fixed(), fixed(), fixed(), fixed()];

      const part = points(gid, depth + 1).map((contour) =>
        contour.map((p) => ({ x: a * p.x + c * p.y, y: b * p.x + d * p.y, on: p.on })),
      );
      let [dx, dy] = [arg1, arg2];
      if (!signed) {
        const anchor = out.flat()[arg1] ?? { x: 0, y: 0 };
        const own = part.flat()[arg2] ?? { x: 0, y: 0 };
        [dx, dy] = [anchor.x - own.x, anchor.y - own.y];
      } else if (flags & COMPONENT.SCALED_OFFSET) {
        dx *= Math.hypot(a, b);
        dy *= Math.hypot(c, d);
      }
      out.push(...part.map((contour) => contour.map((p) => ({ x: p.x + dx, y: p.y + dy, on: p.on }))));
    }
    return out;
  }

  /** Contours in the shared outline model, placed where a renderer would draw them. */
  function contours(gid) {
    if (gid >= count || offset(gid) === offset(gid + 1)) return [];
    const shift = sideBearing(gid) - view.getInt16(offset(gid) + 2);
    return points(gid).filter((c) => c.length > 1).map((c) => pointsToContour(c, shift));
  }

  return { count, contours };
}

function pointsToContour(points, shift) {
  const pts = points.map((p) => ({ ...p, x: p.x + shift }));
  const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
  // Start on a real point. If there is none, invent the midpoint TrueType implies.
  const first = pts.findIndex((p) => p.on);
  if (first > 0) pts.push(...pts.splice(0, first));
  else if (first < 0) pts.unshift(middle(pts[pts.length - 1], pts[0]));
  const start = pts[0];
  const segs = [];
  for (let i = 1; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    if (p.on) {
      if (i < pts.length) segs.push({ t: 'L', x: p.x, y: p.y });
      continue;
    }
    const next = pts[(i + 1) % pts.length];
    const end = next.on ? next : middle(p, next);
    segs.push({ t: 'Q', cx: p.x, cy: p.y, x: end.x, y: end.y });
    if (next.on) i++;
  }
  return { x: start.x, y: start.y, segs };
}

export function readSideBearings(font) {
  const hmtx = viewOf(font.tables.get('hmtx'));
  const metrics = viewOf(font.tables.get('hhea')).getUint16(34);
  return (gid) => {
    const at = gid < metrics ? gid * 4 + 2 : metrics * 4 + (gid - metrics) * 2;
    return at + 2 <= hmtx.byteLength ? hmtx.getInt16(at) : 0;
  };
}

export function readAdvances(font) {
  const hmtx = viewOf(font.tables.get('hmtx'));
  const metrics = viewOf(font.tables.get('hhea')).getUint16(34);
  return (gid) => hmtx.getUint16(Math.min(gid, metrics - 1) * 4);
}

/** Write quadratic contours. Returns the new tables plus the counts 'maxp' needs. */
export function writeGlyf(glyphs) {
  const chunks = [];
  const loca = new Uint8Array((glyphs.length + 1) * 4);
  const locaView = viewOf(loca);
  const xMins = [];
  let size = 0;
  let maxPoints = 0;
  let maxContours = 0;

  glyphs.forEach((contours, gid) => {
    locaView.setUint32(gid * 4, size);
    const rings = contours.map(contourToPoints).filter((ring) => ring.length > 1);
    if (!rings.length) {
      xMins.push(0);
      return;
    }
    const pts = rings.flat();
    maxPoints = Math.max(maxPoints, pts.length);
    maxContours = Math.max(maxContours, rings.length);
    const box = bounds(pts);
    xMins.push(box[0]);

    const bytes = [];
    const u16 = (n) => bytes.push((n >> 8) & 255, n & 255);
    u16(rings.length);
    box.forEach(u16);
    let end = -1;
    for (const ring of rings) u16((end += ring.length));
    u16(0); // no hinting instructions

    const xs = [];
    const ys = [];
    let last = { x: 0, y: 0 };
    for (const p of pts) {
      let flag = p.on ? 1 : 0;
      flag |= packDelta(p.x - last.x, xs, 2, 16);
      flag |= packDelta(p.y - last.y, ys, 4, 32);
      bytes.push(flag);
      last = p;
    }
    const data = Uint8Array.from([...bytes, ...xs, ...ys]);
    chunks.push([size, data]);
    size += (data.length + 3) & ~3;
  });

  locaView.setUint32(glyphs.length * 4, size);
  const glyf = new Uint8Array(size);
  for (const [at, data] of chunks) glyf.set(data, at);
  return { glyf, loca, xMins, maxPoints, maxContours };
}

function packDelta(delta, out, short, same) {
  if (delta === 0) return same;
  if (Math.abs(delta) < 256) {
    out.push(Math.abs(delta));
    return delta > 0 ? short | same : short;
  }
  out.push((delta >> 8) & 255, delta & 255);
  return 0;
}

function contourToPoints({ x, y, segs }) {
  const pts = [{ x: Math.round(x), y: Math.round(y), on: true }];
  for (const s of segs) {
    if (s.t === 'Q') pts.push({ x: Math.round(s.cx), y: Math.round(s.cy), on: false });
    const end = { x: Math.round(s.x), y: Math.round(s.y), on: true };
    const last = pts[pts.length - 1];
    if (last.on && last.x === end.x && last.y === end.y) continue;
    pts.push(end);
  }
  const last = pts[pts.length - 1];
  if (pts.length > 1 && last.on && last.x === pts[0].x && last.y === pts[0].y) pts.pop();
  return pts;
}

function bounds(pts) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pts) {
    box[0] = Math.min(box[0], p.x);
    box[1] = Math.min(box[1], p.y);
    box[2] = Math.max(box[2], p.x);
    box[3] = Math.max(box[3], p.y);
  }
  return box;
}
