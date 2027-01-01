// Rasterises the loading screen's map layers from src/map/art.ts into assets/loading,
// so the app never parses the large SVG tiles while it copies the database.
// Run: npm run loading-art (after npm run map-art, if the art changed).
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets', 'loading');
/**
 * Pixels per art unit: one set, sharp on phones and only slightly upscaled on a
 * tablet. No @3x file names: react-native-web drops the suffix from a lone scale
 * and then requests a file that isn't there.
 */
const SCALE = 3;

const source = fs.readFileSync(path.join(ROOT, 'src', 'map', 'art.ts'), 'utf8');
const art = {};
for (const [, name, json] of source.matchAll(/^export const (\w+)[^=]*= (".*");\r?$/gm)) art[name] = JSON.parse(json);

/** Tiles only need their bottom `keep` units: the rest is never on screen (see LoadingArt.tsx). */
const LAYERS = [
  { file: 'first-faded', svg: 'firstFaded', width: 390, height: 700, keep: 700, opaque: true },
  { file: 'repeat-faded', svg: 'repeatFaded', width: 390, height: 700, keep: 350, opaque: true },
  { file: 'first-colour', svg: 'firstFull', width: 390, height: 700, keep: 300, opaque: true },
  { file: 'mill-faded', svg: 'millFaded', width: 100, height: 136 },
  { file: 'gate-faded', svg: 'gateFaded', width: 112, height: 80 },
  { file: 'well-faded', svg: 'wellFaded', width: 60, height: 70 },
  { file: 'well-colour', svg: 'wellFull', width: 60, height: 70 },
];

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(zlib.crc32(body), body.length + 4);
  return out;
}

function png(width, height, colourType, rows, extra = []) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = colourType;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    ...extra,
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Median cut to 256 colours, refined twice: a third of the size, with no visible banding. */
function palettePng(rgba, width, height) {
  const counts = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    const key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const colours = [...counts].map(([key, n]) => ({ key, n, c: [key >> 16, (key >> 8) & 255, key & 255] }));

  const measure = (items) => {
    let best = { score: 0, channel: 0 };
    const weight = Math.sqrt(items.reduce((sum, p) => sum + p.n, 0));
    for (let channel = 0; channel < 3; channel++) {
      let low = 255;
      let high = 0;
      for (const p of items) {
        low = Math.min(low, p.c[channel]);
        high = Math.max(high, p.c[channel]);
      }
      if ((high - low) * weight > best.score) best = { score: (high - low) * weight, channel };
    }
    return { items, ...best };
  };
  const boxes = [measure(colours)];
  while (boxes.length < 256) {
    const box = boxes.reduce((a, b) => (b.score > a.score ? b : a));
    if (box.score === 0) break;
    const items = box.items.sort((a, b) => a.c[box.channel] - b.c[box.channel]);
    const half = items.reduce((sum, p) => sum + p.n, 0) / 2;
    let cut = 0;
    for (let seen = 0; cut < items.length - 1 && seen < half; cut++) seen += items[cut].n;
    cut = Math.max(1, cut);
    boxes.splice(boxes.indexOf(box), 1, measure(items.slice(0, cut)), measure(items.slice(cut)));
  }

  const mean = (items) => {
    const sum = [0, 0, 0, 0];
    for (const p of items) {
      for (let k = 0; k < 3; k++) sum[k] += p.c[k] * p.n;
      sum[3] += p.n;
    }
    return [0, 1, 2].map((k) => Math.round(sum[k] / sum[3]));
  };
  let palette = boxes.map((box) => mean(box.items));
  const index = new Map();
  for (let pass = 0; pass < 3; pass++) {
    const members = palette.map(() => []);
    for (const p of colours) {
      let best = 0;
      let distance = Infinity;
      for (let i = 0; i < palette.length; i++) {
        const q = palette[i];
        const d = 2 * (p.c[0] - q[0]) ** 2 + 4 * (p.c[1] - q[1]) ** 2 + 3 * (p.c[2] - q[2]) ** 2;
        if (d < distance) {
          distance = d;
          best = i;
        }
      }
      index.set(p.key, best);
      members[best].push(p);
    }
    if (pass < 2) palette = members.map((items, i) => (items.length ? mean(items) : palette[i]));
  }

  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      rows[y * (width + 1) + x + 1] = index.get((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
    }
  }
  return png(width, height, 3, rows, [chunk('PLTE', Buffer.from(palette.flat()))]);
}

fs.mkdirSync(OUT, { recursive: true });
let total = 0;
for (const layer of LAYERS) {
  if (!art[layer.svg]) throw new Error(`${layer.svg} is missing from src/map/art.ts`);
  const width = layer.width * SCALE;
  const svg = art[layer.svg].replace('<svg ', `<svg width="${width}" height="${layer.height * SCALE}" `);
  const image = new Resvg(svg).render();
  let bytes;
  if (layer.opaque) {
    const height = layer.keep * SCALE;
    bytes = palettePng(image.pixels.subarray((image.height - height) * width * 4), width, height);
  } else {
    bytes = image.asPng(); // the landmarks are small and need their soft alpha
  }
  fs.writeFileSync(path.join(OUT, `${layer.file}.png`), bytes);
  total += bytes.length;
  console.log(`${layer.file}.png  ${(bytes.length / 1024).toFixed(1)} KB`);
}
console.log(`total ${(total / 1024).toFixed(1)} KB`);
