import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { BUTTON_DISABLED, BUTTON_LINK, BUTTONS, CIRCLE_BUTTON, colors, HEART_CHIP } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { Heart, Icon, IconName } from './Icons';
import { useBackHandler } from './useBackHandler';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** `costly` spends a heart and says so; `ad` is a reward for watching one. */
  variant?: keyof typeof BUTTONS | 'link';
  icon?: IconName;
  /** Smaller second line. */
  detail?: string;
  /** Working on it: keeps its colours, shows a spinner and can't be pressed. */
  busy?: boolean;
  disabled?: boolean;
};

/** How far a button's lower edge shows at rest, and pressed or disabled. */
const EDGE = 4;
const PRESSED_SHIFT = 3;
const DISABLED_SHIFT = 2;

export function Button({ label, onPress, variant = 'primary', icon, detail, busy, disabled }: ButtonProps) {
  const role = variant === 'link' ? null : BUTTONS[variant];
  const ink = disabled ? BUTTON_DISABLED.ink : role ? role.ink : BUTTON_LINK.ink;
  const costly = variant === 'costly';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={costly ? `${label}, costs 1 heart` : undefined}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      style={[styles.button, role && styles.raised]}
    >
      {({ pressed }) => {
        const face = (
          <>
            {busy ? <ActivityIndicator size="small" color={ink} /> : icon && <Icon name={icon} size={18} color={ink} />}
            <View style={styles.buttonText}>
              <Text style={[styles.label, !role && styles.linkLabel, { color: ink }]}>{label}</Text>
              {detail ? <Text style={[styles.detail, { color: ink }]}>{detail}</Text> : null}
            </View>
            {costly && (
              <View style={[styles.chip, { backgroundColor: disabled ? HEART_CHIP.disabledFill : HEART_CHIP.fill }]}>
                <Heart size={18} color={disabled ? ink : HEART_CHIP.ink} />
                <Text style={[styles.chipText, { color: disabled ? ink : HEART_CHIP.ink }]}>−1</Text>
              </View>
            )}
          </>
        );
        if (!role) {
          return <View style={[styles.face, styles.link, pressed && { backgroundColor: BUTTON_LINK.pressed }]}>{face}</View>;
        }
        const fill = disabled ? BUTTON_DISABLED.fill : pressed ? role.pressed : role.fill;
        return (
          <>
            {/* The edge stays put; the face moves down over it, so nothing around shifts. */}
            <View style={[styles.edge, { backgroundColor: disabled ? BUTTON_DISABLED.edge : role.edge }]} />
            <View
              style={[
                styles.face,
                role.outlined ? styles.outlinedFace : styles.solidFace,
                { backgroundColor: fill },
                role.outlined && !disabled && { borderWidth: 2, borderColor: role.edge },
                { transform: [{ translateY: disabled ? DISABLED_SHIFT : pressed ? PRESSED_SHIFT : 0 }] },
              ]}
            >
              {face}
            </View>
          </>
        );
      }}
    </Pressable>
  );
}

/** Round raised button holding an icon, with an optional count on its corner. */
export function CircleButton({ icon, iconSize = 24, badge, onPress, label, disabled, style }: {
  icon: IconName;
  iconSize?: number;
  /** A count, or `ad` to show that an ad pays for the next use. */
  badge?: number | 'ad';
  onPress: () => void;
  label: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = CIRCLE_BUTTON;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.circle, style]}
    >
      {({ pressed }) => (
        <>
          {!disabled && <View style={styles.circleEdge} />}
          <View
            style={[
              styles.circleFace,
              disabled
                ? { backgroundColor: BUTTON_DISABLED.fill, borderColor: BUTTON_DISABLED.fill }
                : { backgroundColor: pressed ? c.pressed : c.fill, borderColor: c.rim, transform: [{ translateY: pressed ? 2 : 0 }] },
            ]}
          >
            <Icon name={icon} size={iconSize} color={disabled ? c.disabledInk : c.ink} />
          </View>
          {badge === 'ad' && (
            <View style={[styles.badge, styles.adBadge, { backgroundColor: disabled ? c.disabledBadge : BUTTONS.ad.fill }]}>
              <Icon name="play" size={10} color={disabled ? c.disabledBadgeInk : BUTTONS.ad.ink} />
            </View>
          )}
          {typeof badge === 'number' && (
            <Text
              style={[
                styles.badge,
                { backgroundColor: disabled ? c.disabledBadge : c.badge, color: disabled ? c.disabledBadgeInk : c.badgeInk },
              ]}
            >
              {badge}
            </Text>
          )}
        </>
      )}
    </Pressable>
  );
}

/**
 * Dimmed layer with a card in the middle or a sheet at the bottom. Android back
 * calls `onDismiss`.
 */
export function Overlay({ children, onDismiss, placement = 'center' }: {
  children: React.ReactNode;
  onDismiss: () => void;
  placement?: 'center' | 'bottom';
}) {
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [enter]);
  useBackHandler(() => {
    onDismiss();
    return true;
  });

  return (
    <View style={[styles.overlay, placement === 'bottom' ? styles.atBottom : styles.atCenter]}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onDismiss} accessibilityLabel="Close" />
      <Animated.View
        style={[
          placement === 'bottom' ? styles.sheetWrap : styles.cardWrap,
          { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'stretch' },
  raised: { paddingBottom: EDGE },
  edge: { position: 'absolute', left: 0, right: 0, top: EDGE, bottom: 0, borderRadius: 999 },
  face: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 999, paddingHorizontal: 18 },
  solidFace: { minHeight: 56 },
  outlinedFace: { minHeight: 52 },
  link: { minHeight: 44 },
  buttonText: { alignItems: 'center', flexShrink: 1 },
  label: { fontFamily: fonts.display, fontSize: 20, textAlign: 'center' },
  linkLabel: { fontFamily: fonts.heavy, fontSize: 16 },
  detail: { fontFamily: fonts.bold, fontSize: 13, textAlign: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  chipText: { fontFamily: fonts.heavy, fontSize: 14 },
  circle: { width: 46, height: 49 },
  circleEdge: { position: 'absolute', left: 0, top: 3, width: 46, height: 46, borderRadius: 23, backgroundColor: CIRCLE_BUTTON.edge },
  circleFace: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: -5, right: -5, minWidth: 20, height: 20, borderRadius: 10, overflow: 'hidden',
    fontFamily: fonts.heavy, fontSize: 12, lineHeight: 20, textAlign: 'center',
  },
  adBadge: { alignItems: 'center', justifyContent: 'center' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 },
  atCenter: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  atBottom: { alignItems: 'center', justifyContent: 'flex-end' },
  cardWrap: { width: '100%', maxWidth: 380, maxHeight: '100%' },
  sheetWrap: { width: '100%', maxWidth: 520, maxHeight: '100%' },
});
