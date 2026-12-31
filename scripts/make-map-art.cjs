// Builds the painted map scenery as SVG strings in src/map/art.ts.
// Run: node scripts/make-map-art.cjs
//
// The winding path (7 nodes, 100px apart) and the ground bands both repeat every
// 700px, so the endless map is one repeating 390x700 tile plus a first tile whose
// road starts at level 1. Palette, props and fade table come from the design mockup.
const fs = require('fs');
const path = require('path');

const P = 700;
const xs = [195, 120, 90, 150, 240, 300, 270];
const X = (i) => xs[(((i - 1) % 7) + 7) % 7];

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const R = (a, b) => a + rnd() * (b - a);
const f = (n) => Math.round(n * 10) / 10;

// ---------- palette (designer spec) ----------
const C = {
  hazeB: '#97C2B6', hazeL: '#B4D2BC', hazeS: '#7FA98E',
  mead: ['#97BC4E', '#AECB63', '#729C3D'],
  field: ['#8DB049', '#A6C45A', '#668F39'],
  sand: ['#F5CF89', '#FBDFA4', '#EBB566'],
  path: ['#EBCB93', '#F4DCAE', '#D7B581'],
  curb: ['#D3C0A0', '#E8DBC0', '#9C8468'],
  roof: ['#D4622F', '#EC8544', '#A4421F'],
  wall: ['#F6E4C0', '#FFF3D8', '#D9BC8E'],
  wood: ['#A9672F', '#C98A48', '#6E3F1F'],
  fol: ['#5F9C35', '#8CBC42', '#3C7028'],
  trail: '#D9532F', navy: '#2B3A6B'
};
const lin = (id, a, b, x1 = 0, y1 = 0, x2 = 0, y2 = 1, c) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/>${c ? `<stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/>` : `<stop offset="1" stop-color="${b}"/>`}</linearGradient>`;
const rad = (id, a, b, c, cx = .35, cy = .3, r = .75) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;

let defs = '';
defs += lin('g-wall', C.wall[1], C.wall[0], 0, 0, 1, 1);
defs += lin('g-wallS', '#E6CC9E', C.wall[2], 0, 0, 1, 1);
defs += lin('g-roof', C.roof[1], C.roof[0], 0, 0, 1, 1, C.roof[2]);
defs += lin('g-wood', C.wood[1], C.wood[0], 0, 0, 1, 0, C.wood[2]);
defs += lin('g-trunk', '#B07A42', '#7A4A24', 0, 0, 1, 0, '#5A3418');
defs += lin('g-stone', '#E3DED4', '#B5AEA2', 0, 0, 1, 1, '#8A8378');
defs += lin('g-gold', '#FFE38A', '#F2B93B', 0, 0, 0, 1, '#B87A1E');
defs += lin('g-sand', C.sand[1], C.sand[0], 0, 0, 0, 1, '#F0C377');
defs += lin('g-mead', C.mead[1], C.mead[0], 0, 0, 0, 1);
defs += lin('g-grass', '#A8C95C', '#8DB547', 0, 0, 0, 1);
defs += lin('g-field', C.field[1], C.field[0], 0, 0, 1, 1, C.field[2]);
defs += lin('g-pine', '#4E8A3C', '#2F6332', 0, 0, 1, 0);
defs += rad('g-crown', C.fol[1], C.fol[0], C.fol[2], .32, .28, .8);
defs += rad('g-crownL', '#B5D660', '#8CBC42', '#6FA238', .35, .3, .8);
defs += rad('nf-done', '#5FC79B', '#2F8F6B', '#1F6B50');
defs += rad('nf-cur', '#FF9A86', '#EF5B4C', '#C93B33');
defs += rad('nf-next', '#FFFBEF', '#FBF0D8', '#EEDDB8');
defs += rad('nf-lock', '#C9C4B8', '#BDB8AC', '#A29D93');
defs += rad('nf-boss', '#C3AEF0', '#9B7FDB', '#6B4BB0');
defs += '<radialGradient id="g-sh"><stop offset="0" stop-color="#3E3418" stop-opacity=".32"/><stop offset="1" stop-color="#3E3418" stop-opacity="0"/></radialGradient>';
defs += '<radialGradient id="g-glow"><stop offset="0" stop-color="#FFF1A8" stop-opacity=".9"/><stop offset=".6" stop-color="#FFF1A8" stop-opacity=".35"/><stop offset="1" stop-color="#FFF1A8" stop-opacity="0"/></radialGradient>';
defs += '<radialGradient id="g-blobL"><stop offset="0" stop-color="#C6DD78" stop-opacity=".7"/><stop offset="1" stop-color="#C6DD78" stop-opacity="0"/></radialGradient>';
defs += '<radialGradient id="g-blobD"><stop offset="0" stop-color="#6E9A3A" stop-opacity=".45"/><stop offset="1" stop-color="#6E9A3A" stop-opacity="0"/></radialGradient>';
defs += '<radialGradient id="g-sandD"><stop offset="0" stop-color="#E8AE5E" stop-opacity=".45"/><stop offset="1" stop-color="#E8AE5E" stop-opacity="0"/></radialGradient>';

const sh = (x, y, rx, ry = rx * .32) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#g-sh)"/>`;
const T = (x, y, s, inner, flip) => `<g transform="translate(${f(x)} ${f(y)}) scale(${flip ? -s : s} ${s})">${inner}</g>`;

const wave = (y0, amp, k, ph) => {
  let d = `M-10 ${f(y0)}`;
  for (let x = -10; x <= 400; x += 10) d += ` L${x} ${f(y0 + amp * Math.sin(x * k + ph) + amp * .5 * Math.sin(x * k * 2.3 + ph * 1.7))}`;
  return d;
};
function fieldHills(y, h, i) {
  let s = '';
  const hills = [
    { d: `M-20 ${y + h + 10} C-10 ${y + 40} 60 ${y + 22} 140 ${y + 52} C170 ${y + 64} 180 ${y + h - 20} 190 ${y + h + 10} Z`, rot: -16, ox: 70 },
    { d: `M250 ${y + h + 10} C255 ${y + 50} 300 ${y + 18} 410 ${y + 30} L410 ${y + h + 10} Z`, rot: 18, ox: 330 }
  ];
  hills.forEach((hl, k) => {
    const id = `fh${i}_${k}`;
    s += `<clipPath id="${id}"><path d="${hl.d}"/></clipPath>`;
    s += `<path d="${hl.d}" fill="url(#g-field)"/>`;
    let rows = '';
    for (let r = -10; r < 16; r++) {
      const yy = y + r * 16;
      rows += `<path d="M${hl.ox - 220} ${yy} Q${hl.ox} ${yy - 26} ${hl.ox + 220} ${yy}" fill="none" stroke="${C.field[2]}" stroke-width="9" opacity=".55"/>`;
      rows += `<path d="M${hl.ox - 220} ${yy - 5} Q${hl.ox} ${yy - 31} ${hl.ox + 220} ${yy - 5}" fill="none" stroke="${C.field[1]}" stroke-width="2" opacity=".8"/>`;
    }
    s += `<g clip-path="url(#${id})"><g transform="rotate(${hl.rot} ${hl.ox} ${y + h / 2})">${rows}</g></g>`;
    s += `<path d="${hl.d}" fill="none" stroke="${C.field[2]}" stroke-width="1.4" opacity=".6"/>`;
  });
  return s;
}
function mounds(y, h, i) {
  const m = (cx, w, hh) => `<path d="M${cx - w} ${y + h + 4} Q${cx - w * .3} ${y + h - hh} ${cx} ${y + h - hh * .95} Q${cx + w * .45} ${y + h - hh * .9} ${cx + w} ${y + h + 4} Z" fill="#9CC452" stroke="#7DA444" stroke-width="1.2"/><path d="M${cx - w * .6} ${y + h - hh * .4} Q${cx - w * .2} ${y + h - hh * .9} ${cx + w * .1} ${y + h - hh * .85}" fill="none" stroke="#C3DD7A" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
  return i % 2 ? m(330, 110, 50) : m(60, 120, 46);
}

function sidePath(x1, y1, x2, y2, bend = 20) {
  const mx = (x1 + x2) / 2 + bend, my = (y1 + y2) / 2;
  const d = `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
  return `<path d="${d}" fill="none" stroke="#D9AE6A" stroke-width="14" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#EFCF92" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#F8E2B4" stroke-width="3" stroke-linecap="round" opacity=".6" transform="translate(-1.5 -1.5)"/>`;
}

const OL = (c) => `stroke="${c}" stroke-width=".8" stroke-linejoin="round"`;
function house(o = {}) {
  const det = o.detail !== false, door = o.door || '#8A5530';
  let s = sh(4, 2, 50, 10);
  // side wall (right, shaded)
  s += `<path d="M10 0 L42 -11 L42 -46 L10 -38 Z" fill="url(#g-wallS)" ${OL('#B89A6A')}/>`;
  // front wall
  s += `<path d="M-36 0 L10 0 L10 -38 L-36 -38 Z" fill="url(#g-wall)" ${OL('#C9AE80')}/>`;
  // front gable
  s += `<path d="M-40 -38 L-13 -66 L14 -38 Z" fill="url(#g-wall)" ${OL('#C9AE80')}/>`;
  // roof right plane
  const roofD = 'M-13 -70 L22 -82 L48 -45 L14 -34 Z';
  s += `<path d="${roofD}" fill="url(#g-roof)" ${OL('#8E3A1B')}/>`;
  if (det) {
    // tile rows: scallops parallel to eave
    let rows = '';
    for (let r = 0; r < 5; r++) {
      const t = (r + .6) / 5.4;
      const ax = 14 + (-13 - 14) * t, ay = -34 + (-70 + 34) * t, bx = 48 + (22 - 48) * t, by = -45 + (-82 + 45) * t;
      let d = `M${f(ax)} ${f(ay)}`;
      const n = 7;
      for (let k = 1; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
        const px = ax + (bx - ax) * (k - .5) / n, py = ay + (by - ay) * (k - .5) / n;
        d += ` Q${f(px + 1.5)} ${f(py + 4.5)} ${f(x)} ${f(y)}`;
      }
      rows += `<path d="${d}" fill="none" stroke="${C.roof[2]}" stroke-width="1.1" opacity=".8"/><path d="${d}" fill="none" stroke="${C.roof[1]}" stroke-width=".9" transform="translate(-.6 -1.6)" opacity=".8"/>`;
    }
    s += rows;
  }
  // gable trim (front edges)
  s += `<path d="M-42 -36 L-13 -70 L16 -36" fill="none" stroke="${C.roof[2]}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M-41 -37 L-13 -70 L15 -37" fill="none" stroke="${C.roof[1]}" stroke-width="1.6" stroke-linejoin="round" transform="translate(0 -1.2)"/>`;
  s += `<path d="M-13 -70 L22 -82" stroke="${C.roof[2]}" stroke-width="4" stroke-linecap="round"/>`;
  // chimney
  s += `<path d="M24 -88 L34 -91 L34 -70 L24 -73 Z" fill="url(#g-stone)" ${OL('#6E6A62')}/><path d="M22 -89 L36 -93 L36 -90 L22 -86 Z" fill="#8F897F"/>`;
  if (det) s += `<path d="M24 -82 L34 -85 M24 -77 L34 -80" stroke="#8A8378" stroke-width=".7"/>`;
  if (det) {
    // corner stones
    for (let k = 0; k < 5; k++) s += `<rect x="${k % 2 ? -36 : -36}" y="${-8 - k * 7.5}" width="${k % 2 ? 5 : 7}" height="6" fill="#E9DDC6" ${OL('#B5A07A')}/><rect x="${k % 2 ? 5 : 3}" y="${-8 - k * 7.5}" width="${k % 2 ? 5 : 7}" height="6" fill="#E3D3B4" ${OL('#B5A07A')}/>`;
    // round gable window
    s += `<circle cx="-13" cy="-50" r="5" fill="#9FC3D8" ${OL('#6E3F1F')} stroke-width="1.6"/><path d="M-13 -55 V-45 M-18 -50 H-8" stroke="#6E3F1F" stroke-width="1"/>`;
    // shuttered window front
    s += `<rect x="-31" y="-28" width="9" height="11" fill="#8FB6CF" ${OL('#6E3F1F')} stroke-width="1.2"/><path d="M-26.5 -28 V-17 M-31 -22.5 H-22" stroke="#6E3F1F" stroke-width=".8"/><rect x="-34.5" y="-28.5" width="3" height="12" fill="#5D7FA6"/><rect x="-22" y="-28.5" width="3" height="12" fill="#5D7FA6"/>`;
    // side window + flower box
    s += `<path d="M20 -27 L31 -30.5 L31 -18.5 L20 -15 Z" fill="#7FA6BF" ${OL('#6E3F1F')} stroke-width="1.2"/><path d="M25.5 -28.7 V-16.7" stroke="#6E3F1F" stroke-width=".8"/>`;
    s += `<path d="M18 -13 L33 -18 L33 -14 L18 -9 Z" fill="url(#g-wood)" ${OL('#5A3418')}/>`;
    for (let k = 0; k < 5; k++) s += `<circle cx="${19.5 + k * 3}" cy="${-14.5 - k}" r="1.8" fill="${['#F28CB1', '#FFE08A', '#F28CB1', '#FFFFFF', '#F28CB1'][k]}"/>`;
    for (let k = 0; k < 4; k++) s += `<circle cx="${21 + k * 3.2}" cy="${-13 - k}" r="1.4" fill="#5F9C35"/>`;
  }
  // arched door + steps
  s += `<path d="M-18 0 L-18 -16 A6 6 0 0 1 -6 -16 L-6 0 Z" fill="${door}" ${OL('#4A2A14')} stroke-width="1.2"/>`;
  if (det) s += `<path d="M-14 -20 V0 M-10 -20 V0" stroke="#5A3418" stroke-width=".6"/><circle cx="-8.5" cy="-8" r=".9" fill="#F2B93B"/>`;
  s += `<path d="M-21 0 L-3 0 L-2 3 L-22 3 Z" fill="#BDB6AA" ${OL('#8A8378')}/>`;
  if (det) s += `<path d="M-23 3 L-1 3 L0 6 L-24 6 Z" fill="#A9A296" ${OL('#7A746A')}/>`;
  return s;
}
const cottage = (x, y, s = 1, flip) => T(x, y, s, house(), flip);
const smallHouse = (x, y, s = .42, flip) => T(x, y, s, house({ detail: false, door: '#4E74B8' }), flip);

function crownBlobs(cx, cy, r, dark, mid, light) {
  let s = '';
  const pts = [[-.55, .2, .55], [.5, .25, .55], [0, .45, .55], [-.3, -.25, .6], [.35, -.2, .58], [0, -.55, .5], [-.7, -.15, .4], [.72, -.05, .4]];
  pts.forEach(([dx, dy, rr]) => s += `<circle cx="${f(cx + dx * r)}" cy="${f(cy + dy * r)}" r="${f(rr * r)}" fill="${dark}"/>`);
  pts.slice(0, 6).forEach(([dx, dy, rr]) => s += `<circle cx="${f(cx + dx * r - r * .08)}" cy="${f(cy + dy * r - r * .1)}" r="${f(rr * r * .82)}" fill="${mid}"/>`);
  [[-.35, -.35, .32], [.15, -.6, .26], [-.62, -.05, .2], [.3, -.25, .22]].forEach(([dx, dy, rr]) => s += `<circle cx="${f(cx + dx * r)}" cy="${f(cy + dy * r)}" r="${f(rr * r)}" fill="${light}" opacity=".85"/>`);
  // leaf arcs
  for (let k = 0; k < 18; k++) {
    const a = R(0, Math.PI * 2), d = R(.2, .85) * r, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .9;
    const lit = x < cx && y < cy;
    s += `<path d="M${f(x - 3)} ${f(y)} Q${f(x)} ${f(y + 3)} ${f(x + 3)} ${f(y)}" fill="none" stroke="${lit ? '#C9E27A' : '#2F5E22'}" stroke-width="1" opacity=".7"/>`;
  }
  return s;
}
function roundTree(x, y, s = 1) {
  let g = sh(4, 0, 34, 9);
  g += `<path d="M-5 0 L-4 -26 L-14 -40 L-11 -42 L-2 -32 L0 -46 L3 -46 L4 -32 L13 -42 L15 -39 L5 -26 L6 0 Z" fill="url(#g-trunk)" ${OL('#4A2A14')}/>`;
  g += `<path d="M-10 0 Q-6 -3 -5 -6 M6 -6 Q7 -3 11 0" stroke="#5A3418" stroke-width="1.6" fill="none"/>`;
  g += crownBlobs(0, -56, 32, C.fol[2], C.fol[0], C.fol[1]);
  return T(x, y, s, g);
}
function fruitTree(x, y, s = 1, fruit = '#F0892E') {
  let g = sh(3, 0, 20, 6);
  g += `<path d="M-3 0 L-2.5 -18 L-8 -26 L-6 -27 L0 -21 L6 -27 L8 -25 L2.5 -18 L3 0 Z" fill="url(#g-trunk)" ${OL('#4A2A14')}/>`;
  g += crownBlobs(0, -34, 19, C.fol[2], C.fol[0], C.fol[1]);
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + .3, d = 6 + (k % 3) * 4, fx = Math.cos(a) * d, fy = -34 + Math.sin(a) * d * .9;
    g += `<circle cx="${f(fx)}" cy="${f(fy)}" r="2.4" fill="${fruit}" stroke="#A0471A" stroke-width=".5"/><circle cx="${f(fx - .8)}" cy="${f(fy - .8)}" r=".8" fill="#fff" opacity=".8"/>`;
  }
  return T(x, y, s, g);
}
function pine(x, y, s = 1) {
  let g = sh(3, 0, 20, 6);
  g += `<rect x="-3" y="-10" width="6" height="11" fill="url(#g-trunk)" ${OL('#4A2A14')}/>`;
  const tiers = [[-8, 23, 22], [-26, 19, 21], [-43, 15, 19], [-58, 10, 17]];
  tiers.forEach(([by, w, h]) => {
    let d = `M0 ${by - h}`;
    d += ` L${w} ${by}`;
    for (let k = 4; k >= -4; k--) d += ` Q${f(k * w / 4 + w / 8)} ${f(by + 4)} ${f((k - 1) * w / 4 + (k === -4 ? w / 4 : 0))} ${by}`;
    d += ' Z';
    g += `<path d="${d}" fill="url(#g-pine)" ${OL('#1F4526')}/>`;
    g += `<path d="M0 ${by - h} L${-w * .9} ${by - 1} Q${-w * .5} ${by + 2} ${-w * .1} ${by} Z" fill="#6FAA4A" opacity=".65"/>`;
    g += `<path d="M${-w * .55} ${by - 5} Q${-w * .3} ${by - 2} ${-w * .1} ${by - 4}" stroke="#A3CF6A" stroke-width="1" fill="none" opacity=".7"/>`;
  });
  return T(x, y, s, g);
}
function bush(x, y, s = 1, flowers = false) {
  let g = sh(2, 0, 22, 5);
  const b = [[-12, -7, 9], [0, -11, 11], [12, -7, 9], [-5, -5, 8], [6, -4, 8]];
  b.forEach(([bx, by, r]) => g += `<circle cx="${bx}" cy="${by}" r="${r}" fill="${C.fol[2]}"/>`);
  b.forEach(([bx, by, r]) => g += `<circle cx="${bx - 1.5}" cy="${by - 1.8}" r="${r * .8}" fill="${C.fol[0]}"/>`);
  [[-13, -11, 3.5], [-2, -16, 4], [10, -11, 3]].forEach(([bx, by, r]) => g += `<circle cx="${bx}" cy="${by}" r="${r}" fill="${C.fol[1]}" opacity=".9"/>`);
  if (flowers) {
    for (let k = 0; k < 7; k++) {
      const fx = R(-16, 16), fy = R(-17, -3), c = ['#FFFFFF', '#F7A6C4', '#FFFFFF', '#F28CB1'][k % 4];
      for (let p = 0; p < 5; p++) { const a = p * 1.2566; g += `<circle cx="${f(fx + Math.cos(a) * 1.6)}" cy="${f(fy + Math.sin(a) * 1.6)}" r="1.3" fill="${c}"/>`; }
      g += `<circle cx="${f(fx)}" cy="${f(fy)}" r=".9" fill="#F5C443"/>`;
    }
  }
  return T(x, y, s, g);
}
function fence(x1, y1, x2, y2) {
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 9));
  let s = `<path d="M${x1} ${y1 - 12} L${x2} ${y2 - 12} M${x1} ${y1 - 5} L${x2} ${y2 - 5}" stroke="${C.wood[2]}" stroke-width="3.2" stroke-linecap="round"/><path d="M${x1} ${y1 - 12.6} L${x2} ${y2 - 12.6} M${x1} ${y1 - 5.6} L${x2} ${y2 - 5.6}" stroke="${C.wood[1]}" stroke-width="1.4" stroke-linecap="round"/>`;
  for (let k = 0; k <= n; k++) {
    const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n;
    s += `<path d="M${f(x - 2.2)} ${f(y + 1)} L${f(x - 2.2)} ${f(y - 15)} Q${f(x)} ${f(y - 19)} ${f(x + 2.2)} ${f(y - 15)} L${f(x + 2.2)} ${f(y + 1)} Z" fill="url(#g-wood)" ${OL('#5A3418')}/>`;
  }
  return s;
}
function bridge(x, y, s = 1, flip) {
  let g = sh(0, 4, 26, 6);
  g += `<path d="M-22 2 Q0 -12 22 2 L22 8 Q0 -6 -22 8 Z" fill="${C.wood[2]}"/>`;
  g += `<path d="M-22 0 Q0 -14 22 0 L22 5 Q0 -9 -22 5 Z" fill="url(#g-wood)" ${OL('#5A3418')}/>`;
  for (let k = -18; k <= 18; k += 4.5) g += `<path d="M${k} ${f(-7 * (1 - (k / 22) ** 2))} v5" stroke="#6E3F1F" stroke-width=".7"/>`;
  g += `<path d="M-20 -10 Q0 -24 20 -10" fill="none" stroke="${C.wood[2]}" stroke-width="2.6"/><path d="M-20 -10.6 Q0 -24.6 20 -10.6" fill="none" stroke="${C.wood[1]}" stroke-width="1"/>`;
  for (const k of [-20, -7, 7, 20]) g += `<rect x="${k - 1.4}" y="${f(-10 - 10 * (1 - (k / 22) ** 2) * .9)}" width="2.8" height="${f(10 + 3 * (1 - (k / 22) ** 2))}" fill="url(#g-wood)" ${OL('#4A2A14')}/>`;
  return T(x, y, s, g, flip);
}
function vegPatch(x, y, s = 1, kind = 'carrot') {
  let g = `<path d="M-34 0 L0 -18 L34 0 L0 18 Z" fill="#8A5A34" ${OL('#5A3418')}/><path d="M-34 0 L0 18 L34 0 L34 4 L0 22 L-34 4 Z" fill="#6E4422"/>`;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const px = -14 + c * 14 - r * 0 + (r - 1) * -8 + 8, py = -8 + r * 8 + c * -0 + (c - 1) * 4;
    if (kind === 'carrot') g += `<path d="M${px - 2} ${py} L${px} ${py + 5} L${px + 2} ${py} Z" fill="#F0892E"/><path d="M${px} ${py} l-4 -7 M${px} ${py} l0 -8 M${px} ${py} l4 -7" stroke="#4E9A3A" stroke-width="2" stroke-linecap="round"/>`;
    else g += `<circle cx="${px}" cy="${py - 2}" r="4.5" fill="#5F9C35"/><circle cx="${px - 1}" cy="${py - 3}" r="2.6" fill="#9BCB5A"/>`;
  }
  return T(x, y, s, g);
}
function tallFlower(x, y, s = 1, c = '#F28CB1') {
  let g = `<path d="M0 0 Q-1 -10 0 -20" stroke="#4E9A3A" stroke-width="1.6" fill="none"/><path d="M0 -6 q-7 -2 -8 -7 q6 0 8 5 M0 -9 q7 -2 8 -7 q-6 0 -8 5" fill="#5F9C35"/>`;
  for (let p = 0; p < 5; p++) { const a = p * 1.2566 - 1.57; g += `<ellipse cx="${f(Math.cos(a) * 4.2)}" cy="${f(-22 + Math.sin(a) * 4.2)}" rx="3.6" ry="2.6" transform="rotate(${f(a * 57.3)} ${f(Math.cos(a) * 4.2)} ${f(-22 + Math.sin(a) * 4.2)})" fill="${c}" stroke="#C2577E" stroke-width=".5"/>`; }
  g += `<circle cx="0" cy="-22" r="2.4" fill="#F5C443"/>`;
  return T(x, y, s, g);
}
function cloud(x, y, s = 1) {
  const g = `<g><ellipse cx="0" cy="4" rx="24" ry="6" fill="#D3E4E2"/><circle cx="-12" cy="0" r="8" fill="#F6FAF2"/><circle cx="0" cy="-5" r="11" fill="#F6FAF2"/><circle cx="12" cy="-1" r="8.5" fill="#F6FAF2"/><ellipse cx="0" cy="3" rx="22" ry="5" fill="#E6F0EC"/><circle cx="-3" cy="-9" r="4" fill="#fff" opacity=".9"/></g>`;
  return T(x, y, s, g);
}
// ---------- our landmarks, in this style ----------
function printingMill(x, y) {
  let g = sh(4, 2, 40, 9);
  g += `<path d="M-20 0 L-15 -70 L15 -70 L20 0 Z" fill="url(#g-wall)" ${OL('#C9AE80')}/><path d="M8 0 L12 -70 L15 -70 L20 0 Z" fill="#E2C899"/>`;
  for (let k = 0; k < 9; k++) s2(k);
  function s2(k) { g += `<rect x="${k % 2 ? -19 : -18}" y="${-8 - k * 7.5}" width="6" height="6" fill="#E9DDC6" ${OL('#B5A07A')}/>`; }
  g += `<path d="M-21 -68 L0 -96 L21 -68 Z" fill="url(#g-roof)" ${OL('#8E3A1B')}/>`;
  for (let r = 1; r < 4; r++) g += `<path d="M${-21 + r * 5} ${-68 - r * 7} Q0 ${-64 - r * 7} ${21 - r * 5} ${-68 - r * 7}" fill="none" stroke="${C.roof[2]}" stroke-width="1"/>`;
  g += `<path d="M-7 0 L-7 -14 A7 7 0 0 1 7 -14 L7 0 Z" fill="#8A5530" ${OL('#4A2A14')} stroke-width="1.2"/><circle cx="0" cy="-44" r="5" fill="#9FC3D8" ${OL('#6E3F1F')} stroke-width="1.4"/>`;
  // quill vane
  g += `<path d="M0 -96 V-108" stroke="#6E3F1F" stroke-width="1.4"/><path d="M0 -108 Q10 -114 16 -108 Q8 -106 0 -106 Z" fill="#FFF8E8" ${OL('#9C8468')}/>`;
  // paper sails
  let sails = '';
  for (let k = 0; k < 4; k++) sails += `<g transform="rotate(${k * 90 + 20})"><rect x="-1.4" y="-46" width="2.8" height="46" fill="url(#g-wood)"/><path d="M2 -44 L14 -42 L14 -10 L2 -10 Z" fill="#FFFDF5" ${OL('#B8A98C')}/><path d="M4 -36 H12 M4 -30 H11 M4 -24 H12 M4 -18 H10" stroke="#C9BFA9" stroke-width="1"/></g>`;
  g += `<g transform="translate(0 -58)"><g class="vf-sails">${sails}</g><circle r="4" fill="url(#g-wood)" ${OL('#4A2A14')}/></g>`;
  // ink barrels + paper stack
  for (const bx of [26, 36]) g += `<g transform="translate(${bx} 0)"><path d="M-6 0 Q-8 -7 -6 -14 L6 -14 Q8 -7 6 0 Z" fill="url(#g-wood)" ${OL('#4A2A14')}/><path d="M-7 -4 H7 M-7 -10 H7" stroke="#5A5048" stroke-width="1.4"/><ellipse cx="0" cy="-14" rx="6" ry="2" fill="#2B3A6B"/></g>`;
  g += `<path d="M-38 0 L-24 0 L-24 -9 L-38 -9 Z" fill="#FFFDF5" ${OL('#B8A98C')}/><path d="M-38 -3 H-24 M-38 -6 H-24" stroke="#D8CDB6" stroke-width=".8"/>`;
  return T(x, y, 1, g);
}
function wordWell(x, y) {
  let g = sh(0, 3, 26, 7);
  g += `<path d="M-18 0 L-18 -16 L18 -16 L18 0 Z" fill="url(#g-stone)" ${OL('#7A746A')}/><ellipse cx="0" cy="-16" rx="18" ry="5" fill="#8F897F"/><ellipse cx="0" cy="-16" rx="13" ry="3.4" fill="#3E5A7A"/>`;
  for (let k = 0; k < 4; k++) g += `<path d="M${-18 + k * 12} -8 v-8 M${-12 + k * 12} 0 v-8" stroke="#9A9286" stroke-width=".8"/>`;
  g += `<path d="M-15 -16 V-38 M15 -16 V-38" stroke="url(#g-wood)" stroke-width="3.5"/><path d="M-24 -36 L0 -52 L24 -36 Z" fill="url(#g-roof)" ${OL('#8E3A1B')}/><path d="M-26 -35 L0 -53 L26 -35" fill="none" stroke="${C.roof[2]}" stroke-width="3" stroke-linejoin="round"/>`;
  g += `<path d="M0 -36 V-24" stroke="#6E3F1F" stroke-width="1"/><rect x="-3" y="-25" width="6" height="6" rx="1" fill="url(#g-wood)"/>`;
  return T(x, y, 1, g);
}
function sparkle(x, y, r) { return `<path d="M${x} ${y - r} Q${x + r * .18} ${y - r * .18} ${x + r} ${y} Q${x + r * .18} ${y + r * .18} ${x} ${y + r} Q${x - r * .18} ${y + r * .18} ${x - r} ${y} Q${x - r * .18} ${y - r * .18} ${x} ${y - r} Z" fill="#FFFBE0"/>`; }
// ---------- template for one 700-tall period (absolute coords for 1410..2110), repeated ----------
// Positions taken from the reference composition, converted to map coordinates.
function periodItems(dy) {
  const it = []; // [y, svg]
  const A = (y, svg, lm) => it.push([y + dy, svg, lm]);
  const sp = [];
  const SP = (...a) => sp.push(a);
  // fields band 1410-1560 (+ grass above it from the previous period)
  A(1448, fruitTree(350, 1448 + dy, 1.05));
  A(1426, bush(160, 1426 + dy, .9));
  A(1534, bush(106, 1534 + dy, 1));
  SP(150, 1505, 260, 1480, -10); A(1490, '');
  A(1497, bridge(150, 1497 + dy, .95, true));
  A(1493, cloud(44, 1493 + dy, .9));
  // meadow 1560-1778
  SP(55, 1612, 140, 1650, 18); SP(306, 1642, 245, 1700, -14); SP(200, 1697, 150, 1690, 0);
  A(1607, cottage(48, 1607 + dy, .78));
  A(1611, fence(4, 1618 + dy, 18, 1626 + dy) + fence(66, 1622 + dy, 96, 1606 + dy));
  A(1660, vegPatch(16, 1660 + dy, .8, 'cabbage'));
  A(1639, cottage(312, 1639 + dy, .72, true));
  A(1584, pine(366, 1586 + dy, .55));
  A(1590, smallHouse(344, 1590 + dy, .4));
  A(1680, smallHouse(344, 1684 + dy, .4));
  A(1694, smallHouse(203, 1694 + dy, .4));
  A(1698, pine(172, 1700 + dy, .6));
  A(1690, bridge(240, 1692 + dy, .9));
  A(1700, fruitTree(287, 1702 + dy, .9, '#E2522F'));
  A(1690, fruitTree(36, 1692 + dy, .9));
  A(1616, tallFlower(252, 1618 + dy, 1));
  A(1742, bush(333, 1742 + dy, 1.5, true));
  // sand 1778-2010
  A(1778, tallFlower(342, 1780 + dy, 1));
  A(1794, bush(246, 1794 + dy, .9));
  A(1898, roundTree(40, 1900 + dy, .95));
  A(1890, smallHouse(96, 1892 + dy, .4));
  SP(300, 1890, 230, 1925, -10);
  A(1886, fence(242, 1876 + dy, 266, 1866 + dy) + fence(262, 1900 + dy, 300, 1916 + dy) + fence(328, 1912 + dy, 390, 1888 + dy));
  A(1886, cottage(318, 1888 + dy, .8, true));
  A(1846, pine(366, 1850 + dy, .85));
  A(1966, vegPatch(340, 1968 + dy, .95, 'carrot'));
  A(1985, pine(88, 1988 + dy, .95));
  A(1978, tallFlower(44, 1980 + dy, 1));
  A(1990, cloud(156, 1990 + dy, 1));
  // grass 2010-2110
  A(2036, fence(160, 2040 + dy, 196, 2030 + dy));
  A(2080, bush(330, 2080 + dy, 1, true));
  A(2096, roundTree(60, 2098 + dy, .7));
  return { it, sp: sp.map(([x1, y1, x2, y2, b]) => sidePath(x1, y1 + dy, x2, y2 + dy, b)) };
}

const FADE = {
  '#97BC4E':'#DCDEC4','#AECB63':'#E5E6CF','#729C3D':'#BFC3A8','#A8C95C':'#E2E3CB','#8DB547':'#D8DBC0',
  '#9CC452':'#DEE1C6','#7DA444':'#BBC0A4','#C3DD7A':'#ECEDD9','#97B24C':'#BEC1A6','#C6DD78':'#EEEEDA','#6E9A3A':'#C3C7AC',
  '#8DB049':'#D5D8BE','#A6C45A':'#E3E4CC','#668F39':'#B9BEA2',
  '#F5CF89':'#EFE5CC','#FBDFA4':'#F5EDD8','#EBB566':'#E4D7BB','#F0C377':'#E8DCC1','#EFBE70':'#E6D9BD',
  '#E2A956':'#D3C4A4','#E8AE5E':'#DCCDAE','#FFEBC2':'#F9F3E3','#C9B79A':'#CFC8B6','#F2E7D2':'#F6F3E9',
  '#EBCB93':'#EEE6D0','#F4DCAE':'#F7F1E1','#D7B581':'#DDD3BA','#D3C0A0':'#DAD4C3','#E8DBC0':'#EBE7DA',
  '#9C8468':'#B3AA94','#D9AE6A':'#D6CCB2','#EFCF92':'#EBE3CC','#F8E2B4':'#F5F0E0','#D9532F':'#D9B3A0',
  '#D4622F':'#DCBFB0','#EC8544':'#E8D2C3','#A4421F':'#BFA295',
  '#F6E4C0':'#F1ECDD','#FFF3D8':'#F8F5EA','#D9BC8E':'#D8D0BC','#E6CC9E':'#E0D8C4','#E9DDC6':'#EAE6D9',
  '#E3D3B4':'#E3DECF','#E2C899':'#DDD5C0','#C9AE80':'#A89F8A','#B89A6A':'#A89F8A','#B5A07A':'#ADA48F',
  '#A9672F':'#C9B8A2','#C98A48':'#DACDB9','#B07A42':'#CFC0AA','#7A4A24':'#B3A590','#8A5530':'#B9A995',
  '#6E3F1F':'#968B76','#5A3418':'#8F8672','#4A2A14':'#8F8672',
  '#E3DED4':'#ECEAE2','#B5AEA2':'#D2CEC2','#8A8378':'#AFA99A','#BDB6AA':'#D4D0C5','#A9A296':'#C5C0B3',
  '#8F897F':'#B5AFA1','#9A9286':'#B9B3A5','#7A746A':'#99927F','#6E6A62':'#918B7A',
  '#5F9C35':'#C2C8AC','#8CBC42':'#D5D9C0','#3C7028':'#A9B096','#C9E27A':'#EAEBD6','#2F5E22':'#959C83',
  '#4E8A3C':'#BCC3AB','#2F6332':'#A5AD98','#6FAA4A':'#CDD2BD','#A3CF6A':'#DEE1CC','#1F4526':'#858B75',
  '#4E9A3A':'#B4BA9E','#9BCB5A':'#D9DCC3',
  '#F0892E':'#DFC3A6','#E2522F':'#D5B1A4','#A0471A':'#A58F7F','#F28CB1':'#E4CBD0','#F7A6C4':'#EAD6D9',
  '#C2577E':'#AF959B','#FFE08A':'#EDE3C2','#F5C443':'#E0D1A8','#F2B93B':'#DCCBA0','#FFFFFF':'#FAF8F0',
  '#9FC3D8':'#CBD2D0','#8FB6CF':'#C4CCCB','#7FA6BF':'#BBC3C3','#5D7FA6':'#A9B0B0','#4E74B8':'#B3B8C0',
  '#8A5A34':'#C3B59E','#6E4422':'#AC9F89','#3E5A7A':'#9AA5A8',
  '#F6FAF2':'#F9F8F1','#E6F0EC':'#EFEEE6','#D3E4E2':'#DFDED4',
  '#FFFDF5':'#FBF9F1','#FFF8E8':'#F8F5EA','#B8A98C':'#A89F8A','#D8CDB6':'#DDD8C9','#C9BFA9':'#FBF9F1',
  '#503C1E':'#786E5A','#5A5048':'#99927F','#2B3A6B':'#A9ADB8','#3E3418':'#7A705A','#8E3A1B':'#A8948A'
};
const MISS = new Set();
const fade = (s) => s
  .replace(/#[0-9a-fA-F]{6}\b/g, (m) => { const v = FADE[m.toUpperCase()]; if (!v) MISS.add(m.toUpperCase()); return v || m; })
  .replace(/url\(#([\w-]+)\)/g, 'url(#f-$1)').replace(/ id="([\w-]+)"/g, ' id="f-$1"')
  .replace(/stroke-width="\.8"/g, 'stroke-width="1"').replace(/rgba\(80,60,30,\.18\)/g, 'rgba(120,110,90,.12)')
  .replace(/class="vf-sails"/g, 'class=""').replace(/fill="#fff" opacity="\.8"/g, 'fill="#fff" opacity=".3"');
function gate() {
  const pillar = (cx) => `<g transform="translate(${cx} 688)">${sh(2, 2, 14, 4)}<rect x="-9" y="-52" width="18" height="52" fill="url(#g-stone)" ${OL('#7A746A')}/>${[0, 1, 2, 3, 4].map((k) => `<path d="M-9 ${-10 - k * 10} H9" stroke="#9A9286" stroke-width=".8"/><path d="M${k % 2 ? -2 : 3} ${-k * 10} v-10" stroke="#9A9286" stroke-width=".8"/>`).join('')}<path d="M-12 -52 L0 -64 L12 -52 Z" fill="url(#g-roof)" ${OL('#8E3A1B')}/><rect x="-12" y="-54" width="24" height="3" fill="#A4421F"/><circle cx="0" cy="-36" r="3.4" fill="#FFE08A" stroke="#6E3F1F" stroke-width="1"/></g>`;
  const leaf = (x1, w) => `<rect x="${x1}" y="648" width="${w}" height="40" fill="url(#g-wood)" ${OL('#4A2A14')}/>${[1, 2, 3].map((k) => `<path d="M${x1 + k * w / 4} 649 V687" stroke="#6E3F1F" stroke-width=".8"/>`).join('')}<path d="M${x1} 656 H${x1 + w} M${x1} 680 H${x1 + w}" stroke="#5A5048" stroke-width="2.2"/>`;
  return leaf(256, 29) + leaf(285, 29) + pillar(247) + pillar(323);
}

// ---------- tile assembly ----------
// Tile-local y = mockup y - TOP. A repeat tile holds levels 7k+7 .. 7k+13.
const TOP = 1410;
const roadY = (i, first) => (first ? 520 : 1220) - (i - 1) * 100;
const segD = (a, b, first) => {
  let d = `M${X(a)} ${roadY(a, first)}`;
  for (let i = a; i < b; i++) {
    d += ` C${X(i)} ${roadY(i, first) - 50} ${X(i + 1)} ${roadY(i + 1, first) + 50} ${X(i + 1)} ${roadY(i + 1, first)}`;
  }
  return d;
};

/** Points along one period of the road (local y 0..700), for cobbles and prop avoidance. */
const samples = [];
{
  let acc = 0, px = null, py = null;
  for (let i = 4; i < 17; i++) {
    const Q = [[X(i), roadY(i)], [X(i), roadY(i) - 50], [X(i + 1), roadY(i + 1) + 50], [X(i + 1), roadY(i + 1)]];
    for (let k = 0; k < 100; k++) {
      const t = k / 100, u = 1 - t;
      const at = (c) => u * u * u * Q[0][c] + 3 * u * u * t * Q[1][c] + 3 * u * t * t * Q[2][c] + t * t * t * Q[3][c];
      const d = (c) => 3 * u * u * (Q[1][c] - Q[0][c]) + 6 * u * t * (Q[2][c] - Q[1][c]) + 3 * t * t * (Q[3][c] - Q[2][c]);
      const x = at(0), y = at(1), L = Math.hypot(d(0), d(1)) || 1;
      if (px !== null) acc += Math.hypot(x - px, y - py);
      px = x; py = y;
      samples.push({ x, y, nx: -d(1) / L, ny: d(0) / L, s: acc });
    }
  }
}
const pathDist = (x, y) => samples.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.y - y)), 1e9);

/** An ellipse as path data, so many small marks can share one native shape. */
const oval = (x, y, rx, ry, deg = 0) => {
  const a = (deg * Math.PI) / 180, dx = Math.cos(a) * rx, dy = Math.sin(a) * rx;
  return `M${f(x - dx)} ${f(y - dy)}A${f(rx)} ${f(ry)} ${f(deg)} 1 0 ${f(x + dx)} ${f(y + dy)}A${f(rx)} ${f(ry)} ${f(deg)} 1 0 ${f(x - dx)} ${f(y - dy)}Z`;
};

/** Collects path data by paint, then emits one <path> per paint. */
function batcher() {
  const by = new Map();
  return {
    add(attrs, d) { by.set(attrs, (by.get(attrs) || '') + d); },
    emit: () => [...by].map(([attrs, d]) => `<path d="${d}" ${attrs}/>`).join('')
  };
}

const BANDS = [['field', 0], ['mead', 150], ['sand', 368], ['grass', 600]];
const BAND_H = { field: 150, mead: 218, sand: 232, grass: 100 };

function ground() {
  const fills = { field: 'url(#g-grass)', mead: 'url(#g-mead)', sand: 'url(#g-sand)', grass: 'url(#g-grass)' };
  const lip = { field: '#6E9A3A', mead: '#729C3D', sand: '#E2A956', grass: '#729C3D' };
  // Random mottling is drawn once per band, then repeated each period.
  const marks = {};
  for (const [t] of BANDS) {
    const h = BAND_H[t];
    let s = '';
    if (t === 'sand') {
      for (let k = 0; k < 9; k++) s += `<ellipse cx="${f(R(0, 390))}" cy="${f(R(20, h - 10))}" rx="${f(R(40, 90))}" ry="${f(R(14, 30))}" fill="url(#g-${k % 3 ? 'sandL' : 'sandD'})"/>`;
    } else {
      for (let k = 0; k < 8; k++) s += `<ellipse cx="${f(R(0, 390))}" cy="${f(R(10, h - 10))}" rx="${f(R(40, 100))}" ry="${f(R(14, 34))}" fill="url(#g-${k % 2 ? 'blobL' : 'blobD'})"/>`;
    }
    marks[t] = s;
  }
  const hills = fieldHills(0, BAND_H.field, 1);
  let s = '';
  for (let k = -1; k <= 1; k++) {
    BANDS.forEach(([t, offset], i) => {
      const y = k * P + offset, h = BAND_H[t];
      if (y > 720 || y + h < -30) return;
      const ph = i * 1.37, amp = t === 'sand' ? 7 : 5;
      const top = wave(y, amp, .021, ph);
      s += `<path d="${top} L400 ${y + h + 30} L-10 ${y + h + 30} Z" fill="${fills[t]}"/>`;
      s += `<path d="${top}" fill="none" stroke="${lip[t]}" stroke-width="2.4" opacity=".55" transform="translate(0 1.5)"/>`;
      s += `<path d="${top}" fill="none" stroke="#FFFFFF" stroke-width="1.2" opacity=".25" transform="translate(0 3.5)"/>`;
      s += `<g transform="translate(0 ${y})">${marks[t]}</g>`;
      if (t === 'sand') s += `<path d="${wave(y + h * .72, 6, .018, ph + 2)} L400 ${f(y + h + 10)} L-10 ${f(y + h + 10)} Z" fill="#EFBE70" opacity=".55"/>`;
      if (t === 'field') {
        // Clip ids must only be defined once per document.
        const copy = s.includes('id="fh1_0"') ? hills.replace(/<clipPath.*?<\/clipPath>/g, '') : hills;
        s += `<g transform="translate(0 ${y})">${copy}</g>`;
      }
      if (t === 'grass') s += mounds(y, h, 1);
    });
  }
  return s;
}

const copies = (body) => [-1, 0, 1].map((k) => `<g transform="translate(0 ${k * P})">${body}</g>`).join('');

/** Grass tufts, flowers, pebbles, plus a speckle that stands in for the mockup's noise filter. */
function scatter() {
  const b = batcher();
  for (let k = 0; k < 90; k++) {
    const x = R(0, 390), y = R(0, P);
    if (pathDist(x, y) < 28) continue;
    const o = ((y % P) + P) % P;
    if (o >= 368 && o < 600) {
      if (k % 3) {
        b.add('fill="#C9B79A"', oval(x, y, R(2, 4), R(1.3, 2.4)));
        b.add('fill="#F2E7D2"', oval(x - .6, y - .7, 1.2, .7));
      } else b.add('fill="none" stroke="#97B24C" stroke-width="1.3" stroke-linecap="round"', `M${f(x - 3)} ${f(y)}l1 -5M${f(x)} ${f(y)}l0 -7M${f(x + 3)} ${f(y)}l-1 -5`);
    } else if (k % 4 === 0) {
      const c = ['#FFFFFF', '#FFE08A', '#F7A6C4'][k % 3];
      for (let p = 0; p < 5; p++) b.add(`fill="${c}"`, oval(x + R(-4, 4), y + R(-2.5, 2.5), 1.3, 1.3));
    } else b.add(`fill="none" stroke="${C.fol[2]}" stroke-width="1.3" stroke-linecap="round" opacity=".75"`, `M${f(x - 3)} ${f(y)}q0 -4 -1 -6M${f(x)} ${f(y)}q0 -5 0 -8M${f(x + 3)} ${f(y)}q0 -4 1 -6`);
  }
  for (let k = 0; k < 700; k++) {
    const x = R(0, 390), y = R(0, P);
    b.add(k % 3 ? 'fill="#3E3418" opacity=".11"' : 'fill="#FFFFFF" opacity=".22"', `M${f(x)} ${f(y)}h${f(R(.8, 1.8))}v${f(R(.8, 1.6))}h-1.2z`);
  }
  return b.emit();
}

/** One period of cobbles as [y, attrs, d] so the first tile can drop the ones below level 1. */
function cobbleMarks() {
  const out = [];
  let last = -99;
  for (const p of samples) {
    if (p.y < 0 || p.y >= P || p.s - last < 40) continue;
    last = p.s;
    const n = 3 + Math.floor(rnd() * 2);
    for (let k = 0; k < n; k++) {
      const o = R(-10, 10), a = R(-12, 12), w = R(7, 15) / 2, hh = R(3, 5);
      const x = p.x + p.nx * o + R(-6, 6), y = p.y + p.ny * o + R(-8, 8);
      out.push([y, `fill="${C.path[2]}"`, oval(x, y, w, hh, a)]);
      out.push([y, `fill="none" stroke="${C.path[1]}" stroke-width="1"`, `M${f(x - w * .8)} ${f(y - hh * .3)}Q${f(x)} ${f(y - hh * 1.3)} ${f(x + w * .8)} ${f(y - hh * .3)}`]);
    }
  }
  return out;
}

function road(first, cobbles) {
  const d = segD(first ? 1 : 4, first ? 9 : 17, first);
  let s = `<path d="${d}" fill="none" stroke="#503C1E" stroke-opacity=".18" stroke-width="50" stroke-linecap="round" transform="translate(2 3)"/>`;
  s += `<path d="${d}" fill="none" stroke="${C.curb[2]}" stroke-width="46" stroke-linecap="round"/>`;
  s += `<path d="${d}" fill="none" stroke="${C.curb[0]}" stroke-width="44" stroke-linecap="butt" stroke-dasharray="16 1.5"/>`;
  s += `<path d="${d}" fill="none" stroke="${C.curb[2]}" stroke-width="33" stroke-linecap="round"/>`;
  s += `<path d="${d}" fill="none" stroke="${C.path[0]}" stroke-width="31" stroke-linecap="round"/>`;
  s += `<path d="${d}" fill="none" stroke="${C.path[1]}" stroke-width="12" stroke-linecap="round" opacity=".45" transform="translate(-4 -3)"/>`;
  const b = batcher();
  // The first tile has no road below level 1 (local y 520).
  for (const k of [-1, 0, 1]) {
    for (const [y, attrs, cd] of cobbles) {
      const yy = y + k * P;
      if (yy < -20 || yy > 720 || (first && yy > 505)) continue;
      b.add(`${attrs}${k ? ` transform="translate(0 ${k * P})"` : ''}`, cd);
    }
  }
  return s + b.emit();
}

/** The browser keeps the first of two duplicate attributes; make that explicit. */
const dedupe = (s) => s.replace(/<(\w+)((?:\s+[\w-]+="[^"]*")+)\s*(\/?)>/g, (m, tag, attrs, close) => {
  const seen = new Map();
  for (const [, k, v] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) if (!seen.has(k)) seen.set(k, v);
  return `<${tag}${[...seen].map(([k, v]) => ` ${k}="${v}"`).join('')}${close}>`;
});

/** Keeps only referenced defs and prefixes ids, which are document-global on web. */
function svg(viewBox, allDefs, body, prefix) {
  const used = new Set([...body.matchAll(/url\(#([\w-]+)\)/g)].map((m) => m[1]));
  const kept = [...allDefs.matchAll(/<(linearGradient|radialGradient) id="([\w-]+)"[\s\S]*?<\/\1>/g)]
    .filter((m) => used.has(m[2]))
    .map((m) => m[0])
    .join('');
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><defs>${kept}</defs>${body}</svg>`;
  return dedupe(out.replace(/ class="[^"]*"/g, '').replace(/url\(#([\w-]+)\)/g, `url(#${prefix}$1)`).replace(/ id="([\w-]+)"/g, ` id="${prefix}$1"`));
}

// Generation order fixes the random sequence, so output is stable between runs.
const groundSvg = ground();
const scatterSvg = copies(scatter());
const cobbles = cobbleMarks();
const { it, sp } = periodItems(0);
const sideSvg = copies(`<g transform="translate(0 ${-TOP})">${sp.join('')}</g>`);
const placed = [];
for (const k of [-1, 0, 1]) {
  for (const [y, s] of it) {
    const local = y - TOP + k * P;
    if (s && local > -25 && local < 850) placed.push([local, `<g transform="translate(0 ${k * P - TOP})">${s}</g>`]);
  }
}
const itemsSvg = placed.sort((a, b) => a[0] - b[0]).map((p) => p[1]).join('');

const unfade = (s) => s.replace(/url\(#f-/g, 'url(#').replace(/ id="f-/g, ' id="');
const fadedDefs = unfade(fade(defs)).replace(/stop-opacity="\.32"/, 'stop-opacity=".18"');
/** The faded variant: same drawing, colours looked up in the FADE table. */
const faded = (s) => unfade(fade(s));

const out = {};
for (const [name, first] of [['repeat', false], ['first', true]]) {
  const body = groundSvg + sideSvg + scatterSvg + road(first, cobbles) + itemsSvg;
  const p = first ? 's' : 'r';
  out[`${name}Full`] = svg('0 0 390 700', defs, body, `${p}-`);
  out[`${name}Faded`] = svg('0 0 390 700', fadedDefs, faded(body), `${p}f-`);
}

const landmarks = {
  well: ['-30 -58 60 70', wordWell(0, 0)],
  mill: ['-50 -122 100 136', printingMill(0, 0)],
  gate: ['-56 -70 112 80', `<g transform="translate(-285 -688)">${gate()}</g>`]
};
for (const [name, [box, body]] of Object.entries(landmarks)) {
  out[`${name}Full`] = svg(box, defs, body, `${name}-`);
  out[`${name}Faded`] = svg(box, fadedDefs, faded(body), `${name}f-`);
}

let ts = '// Generated by scripts/make-map-art.cjs. Do not edit by hand.\n';
for (const [k, v] of Object.entries(out)) ts += `export const ${k} = ${JSON.stringify(v)};\n`;
fs.writeFileSync(path.join(__dirname, '../src/map/art.ts'), ts);
// Node colours are listed here but never drawn in the scenery.
if (MISS.size) console.log('colours without a faded entry:', [...MISS].join(' '));
for (const [k, v] of Object.entries(out)) console.log(k, (v.length / 1024).toFixed(0) + 'KB', (v.match(/<(path|circle|ellipse|rect)\b/g) || []).length, 'shapes');
