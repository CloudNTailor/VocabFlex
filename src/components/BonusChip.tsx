import React, { forwardRef, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { CIRCLE_BUTTON, colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Gem } from './Gem';
import { Icon } from './Icons';

/** Opens the list of bonus words. Deliberately shows no count. */
export const BonusChip = forwardRef<View, { bump: number; onPress: () => void }>(function BonusChip({ bump, onPress }, ref) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!bump) return;
    const step = (toValue: number) => Animated.timing(scale, { toValue, duration: 100, useNativeDriver: true });
    Animated.sequence([step(1.14), step(1)]).start();
  }, [bump, scale]);

  return (
    <Animated.View ref={ref} collapsable={false} style={{ transform: [{ scale }] }}>
      <Pressable onPress={onPress} hitSlop={{ top: 5, bottom: 5, left: 6, right: 6 }} accessibilityRole="button" accessibilityLabel="Bonus words">
        {({ pressed }) => (
          <View style={styles.box}>
            <View style={styles.edge} />
            <View style={[styles.face, pressed && { backgroundColor: CIRCLE_BUTTON.pressed, transform: [{ translateY: 2 }] }]}>
              <Gem size={16} />
              <Text style={styles.label}>Bonus</Text>
              <Icon name="chevron" size={14} />
            </View>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  box: { paddingBottom: 3 },
  edge: { position: 'absolute', left: 0, right: 0, top: 3, bottom: 0, borderRadius: 999, backgroundColor: CIRCLE_BUTTON.edge },
  face: {
    flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingLeft: 10, paddingRight: 8, borderRadius: 999,
    backgroundColor: colors.cream, borderWidth: 2, borderColor: colors.creamRim,
  },
  label: { fontFamily: fonts.heavy, fontSize: 12, color: colors.navy },
});
