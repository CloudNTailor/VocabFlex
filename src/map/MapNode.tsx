import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { fonts } from '../theme/fonts';
import type { NodeState } from './geometry';
import { NODE_BOX, NODE_SIZE, nodeXml } from './nodeArt';

/** A level node, filling a NODE_BOX-sized parent. Only finished and current levels can be opened. */
export const MapNode = memo(function MapNode({ level, state, scale, onPress }: {
  level: number;
  state: NodeState;
  scale: number;
  onPress?: (level: number) => void;
}) {
  const hit = (NODE_SIZE[state] + 8) * scale;
  const numbered = state === 'done' || state === 'cur' || state === 'next';
  const playable = onPress && (state === 'done' || state === 'cur');
  const label = state === 'done' ? `Level ${level}, completed` : state === 'cur' ? `Level ${level}, play` : `Level ${level}, locked`;

  return (
    <View pointerEvents="box-none" style={styles.fill}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <SvgXml xml={nodeXml(state)} width={NODE_BOX * scale} height={NODE_BOX * scale} />
      </View>
      <Pressable
        onPress={playable ? () => onPress(level) : undefined}
        disabled={!playable}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.hit, { width: hit, height: hit, borderRadius: hit / 2 }, pressed && styles.pressed]}
      >
        {numbered && (
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              styles.number,
              state === 'next' ? styles.numberNext : { textShadowColor: state === 'cur' ? '#A02E28' : '#1A5A42' },
              { fontSize: (state === 'cur' ? 30 : 22) * scale * (level > 999 ? 0.75 : 1), textShadowRadius: 3 * scale },
            ]}
          >
            {level}
          </Text>
        )}
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hit: { alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: 'rgba(255,255,255,0.25)' },
  number: { fontFamily: fonts.display, color: '#FFFFFF', textShadowOffset: { width: 0, height: 1 } },
  numberNext: { color: '#9A7448' },
});
