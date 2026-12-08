import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// 1. Ensure dist-electron/package.json marks CommonJS
const distElectronDir = path.join(root, 'dist-electron');
if (!fs.existsSync(distElectronDir)) {
  fs.mkdirSync(distElectronDir, { recursive: true });
}
fs.writeFileSync(
  path.join(distElectronDir, 'package.json'),
  JSON.stringify({ type: 'commonjs' }, null, 2)
);

// 2. Generate 256x256 PNG icon in build-resources/icon.png
const buildResDir = path.join(root, 'build-resources');
if (!fs.existsSync(buildResDir)) {
  fs.mkdirSync(buildResDir, { recursive: true });
}

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function generateSynapsePng(size = 256) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Rounded square mask
      const margin = size * 0.06;
      const radius = size * 0.22;
      const innerHalf = size / 2 - margin - radius;
      const ax = Math.max(Math.abs(dx) - innerHalf, 0);
      const ay = Math.max(Math.abs(dy) - innerHalf, 0);
      const cornerDist = Math.sqrt(ax * ax + ay * ay);

      if (cornerDist > radius) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      // Base dark background #090d16
      let r = 9, g = 13, b = 22, a = 255;

      // Subtle border glow
      if (cornerDist > radius - 4) {
        r = 6; g = 182; b = 212;
      } else {
        // Outer neural ring
        if (Math.abs(dist - size * 0.30) < 6) {
          const t = (x / size + y / size) / 2;
          r = Math.round(6 + t * 133);   // cyan -> violet
          g = Math.round(182 - t * 90);
          b = Math.round(212 + t * 34);
        }
        // Center glowing node
        if (dist < size * 0.11) {
          r = 34; g = 211; b = 238;
        }
        // Three satellite nodes
        const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
        for (const ang of angles) {
          const nx = cx + Math.cos(ang) * size * 0.30;
          const ny = cy + Math.sin(ang) * size * 0.30;
          const nd = Math.hypot(x - nx, y - ny);
          if (nd < size * 0.065) {
            r = 167; g = 139; b = 250;
          }
        }
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.join(buildResDir, 'icon.png'), generateSynapsePng(256));
console.log('Prepared dist-electron/package.json and build-resources/icon.png');
