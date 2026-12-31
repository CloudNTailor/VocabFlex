import { BOSS_NODE } from '../theme/colors';
import type { NodeState } from './geometry';

/** Node art from the painted mockup. Numbers are drawn over it as native text. */
export const NODE_SIZE: Record<NodeState, number> = { done: 56, cur: 72, next: 50, lock: 48, boss: 64 };
/** Side of the square art box, centred on the node (leaves room for crown and glow). */
export const NODE_BOX = 116;

const RING_WIDTH: Record<NodeState, number> = { done: 5.5, cur: 8, next: 4, lock: 6, boss: 6 };
const FACE: Record<NodeState, [string, string, string]> = {
  done: ['#5FC79B', '#2F8F6B', '#1F6B50'],
  cur: ['#FF9A86', '#EF5B4C', '#C93B33'],
  next: ['#FFFBEF', '#FBF0D8', '#EEDDB8'],
  lock: ['#C9C4B8', '#BDB8AC', '#A29D93'],
  boss: [BOSS_NODE.light, BOSS_NODE.mid, BOSS_NODE.dark],
};
const EDGE: Record<NodeState, string> = { done: '#9A6418', cur: '#9A6418', next: '#A88A58', lock: '#85807A', boss: '#9A6418' };

const sparkle = (x: number, y: number, r: number) =>
  `<path d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z" fill="#FFFBE0"/>`;

const cache = new Map<NodeState, string>();

export function nodeXml(state: NodeState): string {
  const cached = cache.get(state);
  if (cached) return cached;

  const r = NODE_SIZE[state] / 2;
  const inner = r - RING_WIDTH[state];
  const edge = EDGE[state];
  const gold = state === 'done' || state === 'cur' || state === 'boss';
  const id = (name: string) => `n${state}-${name}`;
  const ring = gold ? `url(#${id('gold')})` : state === 'next' ? '#F3E2BC' : '#D9D5CA';
  const stops = (list: [number, string, number?][]) =>
    list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');

  let s = `<defs><linearGradient id="${id('gold')}" x1="0" y1="0" x2="0" y2="1">${stops([[0, '#FFE38A'], [0.55, '#F2B93B'], [1, '#B87A1E']])}</linearGradient>`;
  s += `<radialGradient id="${id('face')}" cx=".35" cy=".3" r=".75">${stops([[0, FACE[state][0]], [0.55, FACE[state][1]], [1, FACE[state][2]]])}</radialGradient>`;
  s += `<radialGradient id="${id('shade')}">${stops([[0, '#3E3418', 0.32], [1, '#3E3418', 0]])}</radialGradient>`;
  s += `<radialGradient id="${id('glow')}">${stops([[0, '#FFF1A8', 0.9], [0.6, '#FFF1A8', 0.35], [1, '#FFF1A8', 0]])}</radialGradient></defs>`;

  if (state === 'cur') s += `<circle r="50" fill="url(#${id('glow')})"/>`;
  s += `<ellipse cx="3" cy="${r + 3}" rx="${r * 0.95}" ry="${r * 0.32}" fill="url(#${id('shade')})"/>`;
  s += `<circle cy="4" r="${r}" fill="${edge}"/>`;
  s += `<circle r="${r}" fill="${ring}" stroke="${edge}" stroke-width="1"/>`;
  if (gold) s += `<path d="M${-r * 0.78} ${-r * 0.55} A${r} ${r} 0 0 1 ${r * 0.55} ${-r * 0.78}" fill="none" stroke="#FFF6C8" stroke-width="1.6" opacity=".8"/>`;
  s += `<circle r="${inner}" fill="url(#${id('face')})" stroke="${edge}" stroke-width=".8"/>`;
  s += `<path d="M${-inner * 0.72} ${-inner * 0.1} A${inner * 0.78} ${inner * 0.78} 0 0 1 ${inner * 0.1} ${-inner * 0.74} A${inner * 0.9} ${inner * 0.9} 0 0 0 ${-inner * 0.72} ${-inner * 0.1} Z" fill="#FFFFFF" opacity=".7"/>`;
  s += `<circle cx="${inner * 0.45}" cy="${inner * 0.5}" r="1.6" fill="#FFFFFF" opacity=".7"/>`;

  if (state === 'lock' || state === 'boss') {
    s += '<path d="M-6 -3 V-8 A6 6 0 0 1 6 -8 V-3" fill="none" stroke="#E8E6E0" stroke-width="3.2"/>';
    s += `<rect x="-9.5" y="-4" width="19" height="16" rx="3.5" fill="url(#${id('gold')})" stroke="#9A6418" stroke-width="1"/>`;
    s += '<circle cy="3" r="2.2" fill="#6E4A12"/><path d="M0 4 V8" stroke="#6E4A12" stroke-width="1.8" stroke-linecap="round"/>';
  }
  if (state === 'done') {
    // The ticket stub.
    s += `<g transform="translate(18 18) rotate(-8)"><path d="M-11 -7 H11 V-2.5 A2.5 2.5 0 0 0 11 2.5 V7 H-11 V2.5 A2.5 2.5 0 0 0 -11 -2.5 Z" fill="url(#${id('gold')})" stroke="#9A6418" stroke-width="1"/><path d="M-5 -6 V6" stroke="#9A6418" stroke-width=".9" stroke-dasharray="1.6 1.4"/></g>`;
  }
  if (state === 'cur') {
    s += `<g transform="translate(0 ${-r - 3})"><path d="M-12 7 L-12 -4 L-6 2 L0 -9 L6 2 L12 -4 L12 7 Z" fill="url(#${id('gold')})" stroke="#9A6418" stroke-width="1.2" stroke-linejoin="round"/><path d="M-12 7 H12 V10 H-12 Z" fill="#E09A2A" stroke="#9A6418" stroke-width="1"/><circle cy="-9" r="2" fill="#FFF1A8"/><circle cx="-12" cy="-4" r="1.6" fill="#FFF1A8"/><circle cx="12" cy="-4" r="1.6" fill="#FFF1A8"/><circle cy="3" r="2" fill="#EF5B4C" stroke="#A02E28" stroke-width=".6"/></g>`;
    s += sparkle(-r - 6, -r * 0.55, 6) + sparkle(r + 4, -r * 0.7, 8) + sparkle(r * 0.8, r * 0.55, 5) + sparkle(-r * 0.9, r * 0.35, 4);
  }

  const half = NODE_BOX / 2;
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-half} ${-half} ${NODE_BOX} ${NODE_BOX}">${s}</svg>`;
  cache.set(state, xml);
  return xml;
}
