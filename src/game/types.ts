export interface Cell {
  row: number;
  col: number;
}

export interface Placement {
  word: string;
  cells: Cell[];
}

export interface Puzzle {
  size: number;
  grid: string[][];
  placements: Placement[];
}
