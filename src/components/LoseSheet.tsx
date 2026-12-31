import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Character } from './character';
import { Heart } from './Icons';
import { Button } from './ui';

interface Props {
  found: number;
  total: number;
  /** Hearts after the one this failed try cost. */
  heartsLeft: number;
  /** An ad is loaded and the revive hasn't been used this attempt. */
  canRevive: boolean;
  watching: boolean;
  onRevive: () => void;
  onRetry: () => void;
  onMap: () => void;
}

export function LoseSheet({ found, total, heartsLeft, canRevive, watching, onRevive, onRetry, onMap }: Props) {
  return (
    <View style={styles.sheet}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.portrait}>
            <Character pose="lose" width={46} />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.title}>Time's up!</Text>
            <Text style={styles.found}>You found {found} of {total} words.</Text>
            <Text style={styles.hint}>The rest stay hidden for your next try.</Text>
          </View>
        </View>
        <View style={styles.lost} accessibilityRole="alert">
          <Heart size={18} />
          <Text style={styles.lostText}>
            You lost 1 heart. {canRevive ? 'Revive to get it back.' : `${heartsLeft} left.`}
          </Text>
        </View>
        {canRevive && (
          <Button
            variant="ad"
            label={watching ? 'Playing ad…' : 'Revive +20 sec'}
            detail="Watch a short ad · once per try"
            icon="play"
            onPress={onRevive}
            busy={watching}
          />
        )}
        {/* Starting again is free; only failing it costs another. */}
        <Button variant={canRevive ? 'secondary' : 'primary'} label="Retry" onPress={onRetry} disabled={watching} />
        <Button variant="link" label="Back to map" onPress={onMap} disabled={watching} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.sheet, borderTopLeftRadius: 28, borderTopRightRadius: 28, alignSelf: 'stretch', flexShrink: 1 },
  content: { gap: 10, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  portrait: { width: 66, height: 66, borderRadius: 33, backgroundColor: '#E6ECEE', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  headerText: { flex: 1 },
  lost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  lostText: { fontFamily: fonts.heavy, fontSize: 14, color: colors.dangerInk, flexShrink: 1 },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.navy },
  found: { fontFamily: fonts.bold, fontSize: 15, color: colors.body },
  hint: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
});
