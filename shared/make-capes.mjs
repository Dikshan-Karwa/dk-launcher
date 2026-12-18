// Draws our own capes and writes them into capes.ts:  node shared/make-capes.mjs [preview.png]
// A cape texture is 64x32: the cape itself on the left, the matching elytra wings from x=22.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const shade = (colour, factor) => colour.map((v) => Math.round(v * factor));

/** A colour fade from top to bottom through every stop; `t` runs from 0 to 1. */
const fade = (stops) => (t) => {
  const at = t * (stops.length - 1);
  const i = Math.min(Math.floor(at), stops.length - 2);
  return mix(rgb(stops[i]), rgb(stops[i + 1]), at - i);
};

// '#' is the bolt, 'o' its glow. Ten wide, sixteen tall: the outside of the cape.
const BOLT = [
  '..........', '..........', '.....o##o.', '....o##o..', '....##o...', '...o##....', '...##o....', '..o####o..',
  '..o####o..', '....##o...', '...o##....', '...##o....', '..o#o.....', '..#o......', '..........', '..........',
];

const CAPES = {
  lightning: {
    base: fade(['#1b1f2b', '#0d0f16']),
    front: (x, y) => (BOLT[y][x] === '#' ? rgb('#eafff3') : BOLT[y][x] === 'o' ? rgb('#3ee08f') : y === 15 ? rgb('#3ee08f') : null),
  },
  sunset: {
    base: fade(['#ffc46b', '#ff7a59', '#e0457b', '#6b2f8f', '#2b1b52']),
    front: () => null,
  },
  night: {
    base: fade(['#0b1030', '#1c2a6b', '#1f6f8b', '#3ee08f']),
    front: (x, y) => ([[2, 2], [7, 3], [4, 6], [8, 8], [1, 9]].some(([sx, sy]) => sx === x && sy === y) ? rgb('#eaf6ff') : null),
  },
};

function draw({ base, front }) {
  const pixels = Buffer.alloc(64 * 32 * 4);
  const put = (x, y, colour) => pixels.set([...colour, 255], (y * 64 + x) * 4);
  const block = (x0, y0, width, height, colourAt) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const colour = colourAt(x, y);
        if (colour) put(x0 + x, y0 + y, colour);
      }
    }
  };
  const down = (height, factor = 1) => (x, y) => shade(base(y / (height - 1)), factor);

  block(1, 0, 10, 1, () => base(0));
  block(11, 0, 10, 1, () => base(1));
  block(0, 1, 1, 16, down(16, 0.8));
  block(1, 1, 10, 16, (x, y) => front(x, y) ?? down(16)(x, y));
  block(11, 1, 1, 16, down(16, 0.8));
  block(12, 1, 10, 16, down(16, 0.65));

  // Elytra: each wing narrows towards its tip. The back face is the mirror of the front one.
  const wide = (y) => (y < 8 ? 10 : Math.max(3, 10 - Math.ceil((y - 7) / 2)));
  block(24, 0, 10, 2, () => base(0));
  block(34, 0, 10, 2, () => base(1));
  block(22, 2, 2, 20, down(20, 0.8));
  block(34, 2, 2, 20, down(20, 0.8));
  block(24, 2, 10, 20, (x, y) => (x < wide(y) ? down(20, 0.75)(x, y) : null));
  block(36, 2, 10, 20, (x, y) => (10 - x <= wide(y) ? down(20)(x, y) : null));
  return pixels;
}

function png(width, height, rgba) {
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4);
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6], 8);
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

const drawn = Object.fromEntries(Object.entries(CAPES).map(([name, cape]) => [name, draw(cape)]));
const lines = Object.entries(drawn).map(([name, rgba]) => `  ${name}: '${png(64, 32, rgba).toString('base64')}',`);
writeFileSync(new URL('./capes.ts', import.meta.url), `/** Made by make-capes.mjs; change the drawing there, not here. Base64 PNG cape textures. */
import type { Cape } from './cosmetics';

export const CAPE_PNG: Record<Exclude<Cape, 'none'>, string> = {
${lines.join('\n')}
};
`);

if (process.argv[2]) {
  const scale = 20, names = Object.keys(drawn), width = names.length * 12 * scale, height = 18 * scale;
  const sheet = Buffer.alloc(width * height * 4);
  names.forEach((name, i) => {
    for (let y = 0; y < 16 * scale; y++) {
      for (let x = 0; x < 10 * scale; x++) {
        const from = ((1 + Math.floor(y / scale)) * 64 + 1 + Math.floor(x / scale)) * 4;
        drawn[name].copy(sheet, ((y + scale) * width + i * 12 * scale + scale + x) * 4, from, from + 4);
      }
    }
  });
  writeFileSync(process.argv[2], png(width, height, sheet));
}
