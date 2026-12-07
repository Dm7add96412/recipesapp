// Draws the PWA icons (parchment page, red double rule, ink fleuron-like dot motif) as PNGs without extra deps.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const PARCH = [0xf3, 0xe9, 0xd2], RULE = [0x8b, 0x3a, 0x2b], INK = [0x3b, 0x2a, 0x1a];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function icon(size) {
  const px = (x, y) => {
    const u = x / size, v = y / size;
    const edge = Math.min(u, v, 1 - u, 1 - v);
    if ((edge > 0.07 && edge < 0.085) || (edge > 0.1 && edge < 0.108)) return RULE;
    const dx = u - 0.5, dy = v - 0.5, r = Math.hypot(dx, dy);
    // a simple bowl: lower half-disc with a rim, plus a steam dot above
    if (dy > -0.02 && r < 0.24 && r > 0.2) return INK;
    if (Math.abs(dy + 0.02) < 0.012 && Math.abs(dx) < 0.27) return INK;
    if (Math.hypot(dx, dy + 0.17) < 0.035) return RULE;
    return PARCH;
  };
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) raw.set(px(x, y), y * (size * 3 + 1) + 1 + x * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

for (const s of [192, 512]) writeFileSync(new URL(`../public/icons/icon-${s}.png`, import.meta.url), icon(s));
console.log('icons written');
