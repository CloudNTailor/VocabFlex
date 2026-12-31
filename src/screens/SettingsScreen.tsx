import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { stubAds, useAdReady } from '../ads/adService';
import { Icon } from '../components/Icons';
import { Button, CircleButton, Overlay } from '../components/ui';
import { useBackHandler } from '../components/useBackHandler';
import { LANGUAGES } from '../db/languages';
import { useGameState } from '../state/GameState';
import { colors, PENCIL_COLORS } from '../theme/colors';
import { fonts } from '../theme/fonts';

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, resetProgress, resetTips } = useGameState();
  const [tipsReset, setTipsReset] = useState(false);
  const adReady = useAdReady();
  const [dialog, setDialog] = useState<'language' | 'reset' | null>(null);
  const language = LANGUAGES.find((l) => l.code === settings.language)!.label;

  useBackHandler(() => {
    onBack();
    return true;
  });

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.column}>
        <View style={styles.header}>
          <CircleButton label="Back to map" icon="back" iconSize={20} onPress={onBack} />
          <Text style={styles.title}>Settings</Text>
        </View>

        <ScrollView contentContainerStyle={styles.list}>
          <View style={styles.group}>
            <Row label="Language" value={language} onPress={() => setDialog('language')} />
          </View>
          <Text style={styles.note}>Each language has its own map and progress.</Text>

          <Text style={styles.section}>PLAY</Text>
          <View style={styles.group}>
            <Toggle label="Keep screen awake" value={settings.keepAwake} onChange={(keepAwake) => updateSettings({ keepAwake })} />
            <Toggle label="Rounded pencil" value={settings.roundedPencil} onChange={(roundedPencil) => updateSettings({ roundedPencil })} />
            <View style={styles.pencil}>
              <Text style={styles.label}>Pencil colour</Text>
              <View style={styles.swatches}>
                {PENCIL_COLORS.map((color) => {
                  const on = settings.pencilColor.toUpperCase() === color;
                  return (
                    <Pressable
                      key={color}
                      onPress={() => updateSettings({ pencilColor: color })}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`Pencil colour ${color}`}
                      style={[styles.swatchRing, on && { borderColor: colors.navy }]}
                    >
                      <View style={[styles.swatch, { backgroundColor: color }]} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <Text style={styles.section}>FEEDBACK</Text>
          <View style={styles.group}>
            <Toggle label="Sound" value={settings.sound} onChange={(sound) => updateSettings({ sound })} />
            <Toggle label="Vibration" value={settings.haptics} onChange={(haptics) => updateSettings({ haptics })} />
          </View>

          <View style={[styles.group, { marginTop: 8 }]}>
            <Row
              label="Show tips again"
              value={tipsReset ? 'Done' : undefined}
              onPress={() => {
                resetTips();
                setTipsReset(true);
              }}
            />
            <Row label={`Reset ${language} progress…`} danger onPress={() => setDialog('reset')} />
          </View>

          <Text style={styles.note}>
            Word lists derived from FrequencyWords (OpenSubtitles.org) and Wiktionary via kaikki.org, CC BY-SA 4.0.
          </Text>

          {__DEV__ && (
            <>
              <Text style={styles.section}>DEVELOPER (DEV BUILDS ONLY)</Text>
              <View style={styles.group}>
                <Toggle label="Simulate rewarded ad loaded" value={adReady} onChange={stubAds.setReady} />
              </View>
            </>
          )}
        </ScrollView>
      </View>

      {dialog === 'language' && (
        <Overlay onDismiss={() => setDialog(null)}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Language</Text>
            <ScrollView>
              {LANGUAGES.map((l) => (
                <Pressable
                  key={l.code}
                  accessibilityRole="button"
                  onPress={() => {
                    updateSettings({ language: l.code });
                    setDialog(null);
                  }}
                  style={styles.option}
                >
                  <Text style={[styles.label, l.code === settings.language && { color: colors.ink }]}>{l.label}</Text>
                  {l.code === settings.language && <Icon name="check" size={16} color={colors.accent} />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Overlay>
      )}
      {dialog === 'reset' && (
        <Overlay onDismiss={() => setDialog(null)}>
          <View style={[styles.dialog, styles.confirm]}>
            <Text style={styles.dialogTitle}>Start {language} over?</Text>
            <Text style={styles.body}>Your map and best times for this language will be erased. Other languages and your hearts stay as they are.</Text>
            <Button
              variant="destructive"
              label="Reset progress"
              onPress={() => {
                resetProgress();
                setDialog(null);
              }}
            />
            <Button variant="link" label="Cancel" onPress={() => setDialog(null)} />
          </View>
        </Overlay>
      )}
    </SafeAreaView>
  );
}

function Row({ label, value, danger, onPress }: { label: string; value?: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <Text style={[styles.label, danger && { color: colors.dangerInk }]}>{label}</Text>
      <View style={styles.rowEnd}>
        {value ? <Text style={styles.value}>{value}</Text> : null}
        {!danger && <Icon name="chevron" size={16} color={colors.accent} />}
      </View>
    </Pressable>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.accent, false: '#C9D1D4' }}
        thumbColor={colors.white}
        // react-native-web colours the on-thumb separately.
        {...{ activeThumbColor: colors.white }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  column: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.navy },
  list: { paddingHorizontal: 16, paddingBottom: 30, gap: 8 },
  group: { backgroundColor: colors.white, borderRadius: 20, overflow: 'hidden' },
  row: { minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontFamily: fonts.heavy, fontSize: 16, color: colors.navy, flexShrink: 1 },
  value: { fontFamily: fonts.heavy, fontSize: 15, color: colors.ink },
  note: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted, paddingHorizontal: 8 },
  section: { fontFamily: fonts.heavy, fontSize: 12, letterSpacing: 1, color: colors.muted, paddingHorizontal: 8, paddingTop: 6 },
  pencil: { padding: 16, gap: 10 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  swatchRing: { width: 42, height: 42, borderRadius: 21, borderWidth: 3, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  dialog: { backgroundColor: colors.sheet, borderRadius: 24, paddingVertical: 16, maxHeight: '100%' },
  dialogTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.navy, paddingHorizontal: 20, paddingBottom: 8 },
  option: { minHeight: 46, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  confirm: { gap: 10, paddingHorizontal: 4 },
  body: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.body, paddingHorizontal: 20 },
});
