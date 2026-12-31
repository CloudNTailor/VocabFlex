// Builds the app icons from assets/images/logo.png. Run with `npm run icons`.
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const assets = path.join(__dirname, '..', 'assets');
const logo = PNG.sync.read(fs.readFileSync(path.join(assets, 'images', 'logo.png')));

/** Warm cream from the painted palette; keep in step with adaptiveIcon.backgroundColor in app.json. */
const BACKGROUND = [0xff, 0xf6, 0xe2];

/** Area-averaged resize to a square, weighting colour by alpha so edges don't darken. */
function resize(src, size) {
  if (size === src.width) return src;
  const out = new PNG({ width: size, height: size });
  const scale = src.width / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let sy = Math.floor(y * scale); sy < Math.min(src.height, (y + 1) * scale); sy++) {
        const h = Math.min(sy + 1, (y + 1) * scale) - Math.max(sy, y * scale);
        for (let sx = Math.floor(x * scale); sx < Math.min(src.width, (x + 1) * scale); sx++) {
          const w = h * (Math.min(sx + 1, (x + 1) * scale) - Math.max(sx, x * scale));
          const i = (sy * src.width + sx) * 4;
          const a = src.data[i + 3] * w;
          for (let c = 0; c < 3; c++) sum[c] += src.data[i + c] * a;
          sum[3] += a;
        }
      }
      const o = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) out.data[o + c] = sum[3] ? Math.round(sum[c] / sum[3]) : 0;
      out.data[o + 3] = Math.round(sum[3] / (scale * scale));
    }
  }
  return out;
}

/** Centres the logo on a square canvas; without a background the canvas stays transparent. */
function write(name, size, logoSize, background) {
  const art = resize(logo, logoSize);
  const out = new PNG({ width: size, height: size });
  const offset = Math.floor((size - logoSize) / 2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      const lx = x - offset;
      const ly = y - offset;
      const inside = lx >= 0 && ly >= 0 && lx < logoSize && ly < logoSize;
      const i = inside ? (ly * logoSize + lx) * 4 : -1;
      const a = inside ? art.data[i + 3] / 255 : 0;
      for (let c = 0; c < 3; c++) {
        const fg = inside ? art.data[i + c] : 0;
        out.data[o + c] = background ? Math.round(fg * a + background[c] * (1 - a)) : fg;
      }
      out.data[o + 3] = background ? 255 : Math.round(a * 255);
    }
  }
  // iOS rejects icons with an alpha channel, so opaque images are written as RGB.
  fs.writeFileSync(path.join(assets, name), PNG.sync.write(out, { colorType: background ? 2 : 6 }));
  console.log(`assets/${name} ${size}x${size}, logo ${logoSize}px`);
}

// iOS and default icon: the logo at its own resolution (no upscaling), on a solid background.
write('app-icon.png', 1024, Math.min(1024, logo.width), BACKGROUND);
// Android adaptive foreground: the logo's farthest corners (0.62 of its width from
// the centre) stay inside the 66dp safe circle of the 108dp canvas.
write('adaptive-foreground.png', 1024, 502);
write('web-favicon.png', 48, 48);
