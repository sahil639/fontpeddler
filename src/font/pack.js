// Compact form of an outline, small enough to ship as JSON.
// [unitsPerEm, advance, ...contours], where a contour is [x, y, segment...] and a
// segment holds 2 numbers (line), 4 (quadratic curve) or 6 (cubic curve).

export function packOutline({ upem, advance, contours }) {
  const r = Math.round;
  const pack = (s) => {
    if (s.t === 'L') return [r(s.x), r(s.y)];
    if (s.t === 'Q') return [r(s.cx), r(s.cy), r(s.x), r(s.y)];
    return [r(s.x1), r(s.y1), r(s.x2), r(s.y2), r(s.x), r(s.y)];
  };
  return [upem, advance, ...contours.map((c) => [r(c.x), r(c.y), ...c.segs.map(pack)])];
}

export function unpackOutline([upem, advance, ...contours]) {
  const unpack = (s) => {
    if (s.length === 2) return { t: 'L', x: s[0], y: s[1] };
    if (s.length === 4) return { t: 'Q', cx: s[0], cy: s[1], x: s[2], y: s[3] };
    return { t: 'C', x1: s[0], y1: s[1], x2: s[2], y2: s[3], x: s[4], y: s[5] };
  };
  return { upem, advance, contours: contours.map(([x, y, ...segs]) => ({ x, y, segs: segs.map(unpack) })) };
}
