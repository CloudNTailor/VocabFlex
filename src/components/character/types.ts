/** Any walking character must accept these; swap it in `index.ts`. */
export interface CharacterProps {
  pose?: 'idle' | 'win' | 'lose' | 'tip';
  /** Height is 4/3 of this. */
  width: number;
}
