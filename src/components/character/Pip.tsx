import React from 'react';
import { SvgXml } from 'react-native-svg';
import type { CharacterProps } from './types';

const INK = '#28376B';
const eye = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="1.5" fill="${INK}"/>`;
const line = (d: string, width = 1.4) => `<path d="${d}" stroke="${INK}" stroke-width="${width}" fill="none"/>`;

const FACES = {
  idle: eye(20, 21) + eye(28, 21) + line('M21 25 Q24 27.5 27 25'),
  win: line('M18 21 Q20 18.5 22 21', 1.6) + line('M26 21 Q28 18.5 30 21', 1.6) + `<path d="M20.5 24.5 Q24 30 27.5 24.5 Z" fill="${INK}"/>`,
  lose: eye(20, 22) + eye(28, 22) + line('M17 18 L22 19.5 M31 18 L26 19.5', 1.3) + line('M21 27 Q24 24.5 27 27'),
  // Holding a magnifying glass, for explanations.
  tip:
    eye(20, 21) + eye(28, 21) + line('M22 25 Q24 26.5 26 25') +
    `<circle cx="33" cy="24" r="5" fill="none" stroke="${INK}" stroke-width="1.6"/>` + line('M36.5 27.5 L40 31', 2),
};

function pipXml(pose: NonNullable<CharacterProps['pose']>): string {
  const body =
    `<rect x="17" y="47" width="6" height="13" rx="3" fill="${INK}"/><rect x="25" y="47" width="6" height="13" rx="3" fill="${INK}"/>` +
    '<path d="M13 51 L18 30 H30 L35 51 Z" fill="#4059AD"/><path d="M20 30 H28 L24 36 Z" fill="#FBF3DF"/>' +
    '<path d="M18 31 L33 47" stroke="#F4B942" stroke-width="3"/>' +
    '<rect x="29" y="40" width="12" height="10" rx="3" fill="#B07A3E"/><rect x="29" y="40" width="12" height="4" rx="2" fill="#94642F"/>';
  const arms = pose === 'win' ? '<path d="M15 34 L8 22 M33 34 L40 22" stroke="#4059AD" stroke-width="4" stroke-linecap="round"/>' : '';
  const head =
    `<circle cx="24" cy="20" r="11" fill="#F2C9A0"/>${FACES[pose]}` +
    '<ellipse cx="33" cy="9" rx="2" ry="7" transform="rotate(30 33 9)" fill="#FF7A7A"/>' +
    '<path d="M12 17 Q24 2 36 17 Z" fill="#009FB7"/><rect x="10" y="15" width="28" height="4" rx="2" fill="#00788A"/>';
  const lift = pose === 'win' ? -6 : pose === 'lose' ? 2 : 0;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 64">' +
    '<ellipse cx="24" cy="61" rx="13" ry="3" fill="#28376B" opacity=".18"/>' +
    `<g transform="translate(0 ${lift})">${arms}${body}${head}</g></svg>`
  );
}

/** Pip the wandering scribe, on a 48x64 base. */
export function Pip({ pose = 'idle', width }: CharacterProps) {
  return <SvgXml xml={pipXml(pose)} width={width} height={(width * 64) / 48} />;
}
