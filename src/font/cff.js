// PostScript outlines: the 'CFF ' table and its Type 2 charstrings.
import { viewOf } from './sfnt.js';

/* ---------- Reading ---------- */

function readIndex(bytes, at) {
  const view = viewOf(bytes);
  const count = view.getUint16(at);
  if (!count) return { items: [], end: at + 2 };
  const size = bytes[at + 2];
  const offset = (i) => {
    let value = 0;
    for (let b = 0; b < size; b++) value = value * 256 + bytes[at + 3 + i * size + b];
    return value;
  };
  const base = at + 2 + (count + 1) * size;
  const items = Array.from({ length: count }, (_, i) => bytes.subarray(base + offset(i), base + offset(i + 1)));
  return { items, end: base + offset(count) };
}

function readDict(bytes) {
  const dict = {};
  let args = [];
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    if (b <= 21) {
      dict[b === 12 ? `12.${bytes[i++]}` : b] = args;
      args = [];
    } else if (b === 28) {
      args.push(((bytes[i] << 24) >> 16) | bytes[i + 1]);
      i += 2;
    } else if (b === 29) {
      args.push((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]);
      i += 4;
    } else if (b === 30) {
      let text = '';
      for (let done = false; !done; i++) {
        for (const nibble of [bytes[i] >> 4, bytes[i] & 15]) {
          if (nibble === 15) {
            done = true;
            break;
          }
          text += ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', 'E', 'E-', '', '-'][nibble];
        }
      }
      args.push(Number(text));
    } else if (b <= 246) args.push(b - 139);
    else if (b <= 250) args.push((b - 247) * 256 + bytes[i++] + 108);
    else args.push(-(b - 251) * 256 - bytes[i++] - 108);
  }
  return dict;
}

function readCharset(bytes, at, count) {
  const sids = [0];
  if (at <= 2) return Array.from({ length: count }, (_, i) => i); // built-in charset
  const view = viewOf(bytes);
  const format = bytes[at++];
  while (sids.length < count) {
    let sid = view.getUint16(at);
    at += 2;
    let left = 0;
    if (format === 1) left = bytes[at++];
    if (format === 2) {
      left = view.getUint16(at);
      at += 2;
    }
    for (; left >= 0; left--) sids.push(sid++);
  }
  return sids;
}

function readFdSelect(bytes, at, count) {
  if (bytes[at] === 0) return (gid) => bytes[at + 1 + gid];
  const view = viewOf(bytes);
  const map = new Uint8Array(count);
  const ranges = view.getUint16(at + 1);
  for (let i = 0; i < ranges; i++) {
    const entry = at + 3 + i * 3;
    map.fill(bytes[entry + 2], view.getUint16(entry), view.getUint16(entry + 3));
  }
  return (gid) => map[gid];
}

export function readCff(font) {
  const bytes = font.tables.get('CFF ');
  const names = readIndex(bytes, bytes[2]);
  const tops = readIndex(bytes, names.end);
  const strings = readIndex(bytes, tops.end);
  const globals = readIndex(bytes, strings.end).items;
  const top = readDict(tops.items[0]);
  const chars = readIndex(bytes, top[17][0]).items;

  const localSubrs = (dict) => {
    if (!dict[18]) return [];
    const [size, at] = dict[18];
    const priv = readDict(bytes.subarray(at, at + size));
    return priv[19] ? readIndex(bytes, at + priv[19][0]).items : [];
  };
  let localsFor;
  if (top['12.36']) {
    const sets = readIndex(bytes, top['12.36'][0]).items.map((item) => localSubrs(readDict(item)));
    const select = readFdSelect(bytes, top['12.37'][0], chars.length);
    localsFor = (gid) => sets[select(gid)] ?? [];
  } else {
    const locals = localSubrs(top);
    localsFor = () => locals;
  }

  let charset;
  const bySid = (sid) => {
    charset ??= readCharset(bytes, top[15]?.[0] ?? 0, chars.length);
    return charset.indexOf(sid);
  };
  const contours = (gid) =>
    chars[gid] ? runCharstring(chars[gid], globals, localsFor(gid), (sid) => contours(bySid(sid))) : [];
  return { count: chars.length, contours };
}

const ACCENT_SID = {
  193: 124, 194: 125, 195: 126, 196: 127, 197: 128, 198: 129, 199: 130, 200: 131,
  202: 132, 203: 133, 205: 134, 206: 135, 207: 136, 245: 145,
};
const standardSid = (code) => (code >= 32 && code <= 126 ? code - 31 : ACCENT_SID[code]);

/** Draw one glyph by running its Type 2 program. */
function runCharstring(code, globals, locals, glyphBySid) {
  const out = [];
  const stack = [];
  let contour = null;
  let [x, y] = [0, 0];
  let hints = 0;
  let sawWidth = false;

  const bias = (subrs) => (subrs.length < 1240 ? 107 : subrs.length < 33900 ? 1131 : 32768);
  const dropWidth = (hasExtra) => {
    if (!sawWidth && hasExtra) stack.shift();
    sawWidth = true;
  };
  const move = (dx, dy) => {
    x += dx;
    y += dy;
    contour = { x, y, segs: [] };
    out.push(contour);
  };
  const line = (dx, dy) => {
    x += dx;
    y += dy;
    contour.segs.push({ t: 'L', x, y });
  };
  const curve = (a, b, c, d, e, f) => {
    const x1 = x + a;
    const y1 = y + b;
    const x2 = x1 + c;
    const y2 = y1 + d;
    x = x2 + e;
    y = y2 + f;
    contour.segs.push({ t: 'C', x1, y1, x2, y2, x, y });
  };
  const stems = () => {
    dropWidth(stack.length % 2 === 1);
    hints += stack.length >> 1;
    stack.length = 0;
  };
  // hvcurveto and vhcurveto alternate between starting horizontal and vertical.
  const alternating = (horizontal) => {
    let i = 0;
    while (stack.length - i >= 4) {
      const [a, b, c, d] = stack.slice(i, i + 4);
      i += 4;
      const extra = stack.length - i === 1 ? stack[i] : 0;
      if (horizontal) curve(a, 0, b, c, extra, d);
      else curve(0, a, b, c, d, extra);
      horizontal = !horizontal;
    }
  };

  /** Returns true once the glyph has ended. */
  function run(bytes, depth) {
    if (depth > 10) throw new Error('This font has a broken letter shape.');
    for (let i = 0; i < bytes.length; ) {
      const op = bytes[i++];
      if (op === 28) {
        stack.push(((bytes[i] << 24) >> 16) | bytes[i + 1]);
        i += 2;
        continue;
      }
      if (op >= 32) {
        if (op <= 246) stack.push(op - 139);
        else if (op <= 250) stack.push((op - 247) * 256 + bytes[i++] + 108);
        else if (op <= 254) stack.push(-(op - 251) * 256 - bytes[i++] - 108);
        else {
          stack.push(((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) / 65536);
          i += 4;
        }
        continue;
      }
      switch (op) {
        case 1: case 3: case 18: case 23:
          stems();
          break;
        case 19: case 20:
          stems();
          i += (hints + 7) >> 3;
          break;
        case 21:
          dropWidth(stack.length > 2);
          move(stack[0], stack[1]);
          break;
        case 22:
          dropWidth(stack.length > 1);
          move(stack[0], 0);
          break;
        case 4:
          dropWidth(stack.length > 1);
          move(0, stack[0]);
          break;
        case 5:
          for (let k = 0; k + 1 < stack.length; k += 2) line(stack[k], stack[k + 1]);
          break;
        case 6: case 7:
          stack.forEach((d, k) => ((k % 2 === 0) === (op === 6) ? line(d, 0) : line(0, d)));
          break;
        case 8:
          for (let k = 0; k + 5 < stack.length; k += 6) curve(...stack.slice(k, k + 6));
          break;
        case 24: {
          let k = 0;
          for (; k + 7 < stack.length; k += 6) curve(...stack.slice(k, k + 6));
          line(stack[k], stack[k + 1]);
          break;
        }
        case 25: {
          let k = 0;
          for (; k + 7 < stack.length; k += 2) line(stack[k], stack[k + 1]);
          curve(...stack.slice(k, k + 6));
          break;
        }
        case 26: {
          let k = stack.length % 4;
          let dx = k ? stack[0] : 0;
          for (; k + 3 < stack.length; k += 4, dx = 0) curve(dx, stack[k], stack[k + 1], stack[k + 2], 0, stack[k + 3]);
          break;
        }
        case 27: {
          let k = stack.length % 4;
          let dy = k ? stack[0] : 0;
          for (; k + 3 < stack.length; k += 4, dy = 0) curve(stack[k], dy, stack[k + 1], stack[k + 2], stack[k + 3], 0);
          break;
        }
        case 30:
          alternating(false);
          break;
        case 31:
          alternating(true);
          break;
        case 10: case 29: {
          const subrs = op === 10 ? locals : globals;
          const subr = subrs[stack.pop() + bias(subrs)];
          if (!subr) throw new Error('This font has a broken letter shape.');
          if (run(subr, depth + 1)) return true;
          continue; // keep the stack
        }
        case 11:
          return false;
        case 14:
          dropWidth(stack.length === 1 || stack.length === 5);
          if (stack.length === 4) {
            // Old style accents: a base letter plus a shifted accent.
            const [dx, dy, base, accent] = stack;
            out.push(...glyphBySid(standardSid(base)));
            out.push(...glyphBySid(standardSid(accent)).map((c) => shift(c, dx, dy)));
          }
          return true;
        case 12:
          flex(bytes[i++]);
          break;
        default:
          throw new Error('This font uses a drawing command we do not support.');
      }
      stack.length = 0;
    }
    return false;
  }

  function flex(op) {
    const s = stack;
    if (op === 35) {
      curve(s[0], s[1], s[2], s[3], s[4], s[5]);
      curve(s[6], s[7], s[8], s[9], s[10], s[11]);
    } else if (op === 34) {
      curve(s[0], 0, s[1], s[2], s[3], 0);
      curve(s[4], 0, s[5], -s[2], s[6], 0);
    } else if (op === 36) {
      curve(s[0], s[1], s[2], s[3], s[4], 0);
      curve(s[5], 0, s[6], s[7], s[8], -(s[1] + s[3] + s[7]));
    } else if (op === 37) {
      const dx = s[0] + s[2] + s[4] + s[6] + s[8];
      const dy = s[1] + s[3] + s[5] + s[7] + s[9];
      const wide = Math.abs(dx) > Math.abs(dy);
      curve(s[0], s[1], s[2], s[3], s[4], s[5]);
      curve(s[6], s[7], s[8], s[9], wide ? s[10] : -dx, wide ? -dy : s[10]);
    } else throw new Error('This font uses a drawing command we do not support.');
  }

  run(code, 0);
  return out.filter((c) => c.segs.length);
}

const shift = (contour, dx, dy) => ({
  x: contour.x + dx,
  y: contour.y + dy,
  segs: contour.segs.map((s) => {
    const moved = { ...s, x: s.x + dx, y: s.y + dy };
    if (s.t === 'C') Object.assign(moved, { x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy });
    return moved;
  }),
});

/* ---------- Writing ---------- */

const ascii = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0));

function index(items) {
  if (!items.length) return Uint8Array.of(0, 0);
  const size = items.reduce((n, item) => n + item.length, 0);
  const head = 3 + (items.length + 1) * 4;
  const out = new Uint8Array(head + size);
  const view = viewOf(out);
  view.setUint16(0, items.length);
  out[2] = 4;
  let at = 1;
  items.forEach((item, i) => {
    view.setUint32(3 + i * 4, at);
    out.set(item, head + at - 1);
    at += item.length;
  });
  view.setUint32(3 + items.length * 4, at);
  return out;
}

function charNumber(out, n) {
  if (n >= -107 && n <= 107) out.push(n + 139);
  else if (n >= 108 && n <= 1131) out.push(247 + ((n - 108) >> 8), (n - 108) & 255);
  else if (n <= -108 && n >= -1131) out.push(251 + ((-n - 108) >> 8), (-n - 108) & 255);
  else out.push(28, (n >> 8) & 255, n & 255);
}

function charstring(contours, width) {
  const out = [];
  let [x, y] = [0, 0];
  const delta = (toX, toY) => {
    const [nx, ny] = [Math.round(toX), Math.round(toY)];
    charNumber(out, nx - x);
    charNumber(out, ny - y);
    [x, y] = [nx, ny];
  };
  charNumber(out, width);
  for (const contour of contours) {
    delta(contour.x, contour.y);
    out.push(21);
    for (const s of contour.segs) {
      if (s.t === 'C') {
        delta(s.x1, s.y1);
        delta(s.x2, s.y2);
      }
      delta(s.x, s.y);
      out.push(s.t === 'C' ? 8 : 5);
    }
  }
  out.push(14);
  return Uint8Array.from(out);
}

const dictInt = (n) => [29, (n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];

function dictReal(n) {
  const text = n.toPrecision(8).replace(/e-/, 'c').replace(/0+$/, '');
  const nibbles = [...text].map((c) => (c === '.' ? 10 : c === 'c' ? 12 : c === '-' ? 14 : Number(c)));
  nibbles.push(15);
  if (nibbles.length % 2) nibbles.push(15);
  const out = [30];
  for (let i = 0; i < nibbles.length; i += 2) out.push((nibbles[i] << 4) | nibbles[i + 1]);
  return out;
}

/** Build a 'CFF ' table from cubic contours. */
export function writeCff({ psName, fullName, family, upem, bbox, glyphs, advances, glyphNames }) {
  const FIRST_CUSTOM_SID = 391;
  const strings = [fullName, family, ...glyphNames.slice(1)].map(ascii);
  const header = Uint8Array.of(1, 0, 4, 4);
  const nameIndex = index([ascii(psName)]);
  const stringIndex = index(strings);
  const globalSubrs = index([]);
  const charset = new Uint8Array(1 + (glyphs.length - 1) * 2);
  const charsetView = viewOf(charset);
  for (let i = 1; i < glyphs.length; i++) charsetView.setUint16(1 + (i - 1) * 2, FIRST_CUSTOM_SID + 1 + i);
  const charstrings = index(glyphs.map((contours, gid) => charstring(contours, advances[gid])));
  const priv = Uint8Array.from([...dictInt(0), 20, ...dictInt(0), 21]); // default and nominal width: 0

  const matrix = upem === 1000 ? [] : [...dictReal(1 / upem), 139, 139, ...dictReal(1 / upem), 139, 139, 12, 7];
  const top = (charsetAt, charsAt, privAt) =>
    Uint8Array.from([
      ...dictInt(FIRST_CUSTOM_SID), 2,
      ...dictInt(FIRST_CUSTOM_SID + 1), 3,
      ...matrix,
      ...bbox.flatMap(dictInt), 5,
      ...dictInt(charsetAt), 15,
      ...dictInt(charsAt), 17,
      ...dictInt(priv.length), ...dictInt(privAt), 18,
    ]);
  const before = header.length + nameIndex.length + index([top(0, 0, 0)]).length + stringIndex.length + globalSubrs.length;
  const charsetAt = before;
  const charsAt = charsetAt + charset.length;
  const privAt = charsAt + charstrings.length;
  const parts = [header, nameIndex, index([top(charsetAt, charsAt, privAt)]), stringIndex, globalSubrs, charset, charstrings, priv];

  const out = new Uint8Array(privAt + priv.length);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
