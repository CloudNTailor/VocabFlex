import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { lineCells } from '../game/selection';
import { Cell, Puzzle } from '../game/types';
import { colors, FOUND_PALETTE } from '../theme/colors';
import { fonts } from '../theme/fonts';

export interface FoundWord {
  /** Index into puzzle.placements. */
  index: number;
}

interface Props {
  puzzle: Puzzle;
  found: FoundWord[];
  /** First letters to light up. */
  hints?: Cell[];
  selectionColor: string;
  rounded: boolean;
  /** Side of the card holding the grid. */
  size: number;
  disabled?: boolean;
  onSelectionComplete: (cells: Cell[]) => void;
  /** A finger went down on the board. */
  onSelectionStart?: () => void;
}

/** A pill from the first to the last letter of a word. */
function Capsule({ cells, cellSize, rounded, style }: { cells: Cell[]; cellSize: number; rounded: boolean; style: object }) {
  const start = cells[0];
  const end = cells[cells.length - 1];
  const thickness = cellSize * 0.84;
  const dx = (end.col - start.col) * cellSize;
  const dy = (end.row - start.row) * cellSize;
  const length = Math.hypot(dx, dy) + thickness;

  return (
    <View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: ((start.col + end.col + 1) / 2) * cellSize - length / 2,
          top: ((start.row + end.row + 1) / 2) * cellSize - thickness / 2,
          width: length,
          height: thickness,
          borderRadius: rounded ? thickness / 2 : 4,
          transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
        },
        style,
      ]}
    />
  );
}

/** A pulsing gold ring around a hinted word's first letter. */
function HintRing({ cell, cellSize }: { cell: Cell; cellSize: number }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const step = (toValue: number) => Animated.timing(pulse, { toValue, duration: 600, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      pointerEvents="none"
      testID="hint-ring"
      style={[
        styles.hintRing,
        {
          left: cell.col * cellSize,
          top: cell.row * cellSize,
          width: cellSize,
          height: cellSize,
          borderRadius: cellSize / 2,
          borderWidth: Math.max(3, cellSize * 0.1),
          transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.18] }) }],
        },
      ]}
    />
  );
}

export function WordGrid({ puzzle, found, hints, selectionColor, rounded, size, disabled, onSelectionComplete, onSelectionStart }: Props) {
  const { size: count, grid, placements } = puzzle;
  const padding = size < 340 ? 6 : 10;
  const board = size - padding * 2;
  const cellSize = board / count;
  const gap = cellSize * 0.1;
  const radius = rounded ? cellSize * 0.24 : 3;
  const [selection, setSelection] = useState<Cell[]>([]);

  // PanResponder is created once, so it reads the latest props through a ref.
  const latest = useRef({ count, cellSize, disabled, onSelectionComplete, onSelectionStart });
  latest.current = { count, cellSize, disabled, onSelectionComplete, onSelectionStart };
  const start = useRef<Cell | null>(null);
  const current = useRef<Cell[]>([]);

  const panResponder = useMemo(() => {
    const cellAt = (x: number, y: number): Cell => {
      const { count, cellSize } = latest.current;
      const clamp = (v: number) => Math.max(0, Math.min(count - 1, Math.floor(v / cellSize)));
      return { row: clamp(y), col: clamp(x) };
    };
    const update = (cells: Cell[]) => {
      current.current = cells;
      setSelection(cells);
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => !latest.current.disabled,
      onMoveShouldSetPanResponder: () => !latest.current.disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        start.current = cellAt(e.nativeEvent.locationX, e.nativeEvent.locationY);
        update([start.current]);
        latest.current.onSelectionStart?.();
      },
      onPanResponderMove: (e) => {
        if (!start.current) return;
        const end = cellAt(e.nativeEvent.locationX, e.nativeEvent.locationY);
        update(lineCells(start.current, end, latest.current.count));
      },
      onPanResponderRelease: () => {
        const cells = current.current;
        start.current = null;
        update([]);
        if (cells.length > 1) latest.current.onSelectionComplete(cells);
      },
      onPanResponderTerminate: () => {
        start.current = null;
        update([]);
      },
    });
  }, []);

  const selected = new Set(selection.map((c) => c.row * count + c.col));
  const inFound = new Set(found.flatMap(({ index }) => placements[index].cells.map((c) => c.row * count + c.col)));

  return (
    <View style={[styles.card, { width: size, height: size, padding: padding - 1 }]}>
      {/* The bubble spelling out the drag, above the grid. */}
      {selection.length > 1 && (
        <View pointerEvents="none" style={styles.bubbleRow}>
          <Text style={[styles.bubble, { borderColor: selectionColor }]} numberOfLines={1}>
            {selection.map((c) => grid[c.row][c.col]).join('')}
          </Text>
        </View>
      )}
      <View style={{ width: board, height: board }} {...panResponder.panHandlers}>
        {/* Children ignore touches so locationX/Y stay relative to the board. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {grid.map((row, r) =>
            row.map((_, c) => {
              const isSelected = selected.has(r * count + c);
              return (
                <View
                  key={`${r}-${c}`}
                  style={{
                    position: 'absolute',
                    left: c * cellSize + gap / 2,
                    top: r * cellSize + gap / 2,
                    width: cellSize - gap,
                    height: cellSize - gap,
                    borderRadius: radius,
                    backgroundColor: isSelected ? selectionColor : colors.tile,
                    borderBottomWidth: 2,
                    borderBottomColor: isSelected ? selectionColor : colors.tileShadow,
                  }}
                />
              );
            }),
          )}
          {found.map(({ index }, i) => {
            const { fill, edge } = FOUND_PALETTE[i % FOUND_PALETTE.length];
            return (
              <Capsule
                key={index}
                cells={placements[index].cells}
                cellSize={cellSize}
                rounded={rounded}
                style={{ backgroundColor: fill, borderWidth: 2, borderColor: edge, opacity: 0.92 }}
              />
            );
          })}
          {grid.map((row, r) =>
            row.map((letter, c) => {
              const key = r * count + c;
              return (
                <View key={key} style={[styles.cell, { left: c * cellSize, top: r * cellSize, width: cellSize, height: cellSize }]}>
                  <Text allowFontScaling={false} style={[styles.letter, { fontSize: cellSize * 0.52 }, selected.has(key) && styles.letterOn, inFound.has(key) && !selected.has(key) && styles.letterFound]}>
                    {letter}
                  </Text>
                </View>
              );
            }),
          )}
          {hints?.map((cell, i) => <HintRing key={`${cell.row}-${cell.col}-${i}`} cell={cell} cellSize={cellSize} />)}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // userSelect: on web a drag would otherwise select the letters and break the next drag.
  card: { backgroundColor: colors.white, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(40,55,107,0.08)', userSelect: 'none' },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.heavy, color: colors.navy, textAlign: 'center' },
  letterOn: { color: colors.white },
  hintRing: { position: 'absolute', borderColor: colors.goldDark, backgroundColor: 'rgba(244,185,66,0.38)' },
  letterFound: { color: '#14204A' },
  bubbleRow: { position: 'absolute', top: -18, left: 0, right: 0, alignItems: 'center', zIndex: 5 },
  bubble: {
    fontFamily: fonts.display, fontSize: 19, letterSpacing: 1.5, color: colors.navy,
    backgroundColor: colors.white, borderWidth: 2, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 2, overflow: 'hidden',
  },
});
