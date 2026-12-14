import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii, shadows, spacing, typography } from '../../theme';

type BottomNavProps = {
  active: 'history' | 'settings';
  onHistory: () => void;
  onScan: () => void;
  onSettings: () => void;
};

export function BottomNav({ active, onHistory, onScan, onSettings }: BottomNavProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.wrapper,
        { bottom: Math.max(insets.bottom, spacing.sm) },
      ]}
    >
      <View style={styles.bar}>
        <NavItem
          icon="time-outline"
          label="Riwayat"
          active={active === 'history'}
          onPress={onHistory}
        />
        <View style={styles.scanSlot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan tagihan baru"
            onPress={onScan}
            style={({ pressed }) => [styles.scanButton, pressed ? styles.pressed : null]}
          >
            <Ionicons name="scan-outline" size={26} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.scanLabel}>Scan Baru</Text>
        </View>
        <NavItem
          icon="settings-outline"
          label="Pengaturan"
          active={active === 'settings'}
          onPress={onSettings}
        />
      </View>
    </View>
  );
}

function NavItem({
  icon,
  label,
  active,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={styles.item}
    >
      <Ionicons
        name={icon}
        size={22}
        color={active ? colors.primary : colors.textMuted}
      />
      <Text style={[styles.label, active ? styles.activeLabel : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  bar: {
    ...shadows.nav,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.xs,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
  },
  activeLabel: {
    color: colors.primary,
    fontWeight: '800',
  },
  scanSlot: {
    alignItems: 'center',
    width: 82,
    marginTop: -26,
    gap: 4,
  },
  scanButton: {
    ...shadows.action,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.surface,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
  scanLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.accentPressed,
  },
});
