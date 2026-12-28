import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii, shadows, spacing } from '../../theme';

type BottomNavProps = {
  active: 'history' | 'settings';
  onHistory: () => void;
  onScan: () => void;
  onSettings: () => void;
};

export function BottomNav({ active, onHistory, onScan, onSettings }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const compact = height < 520;

  return (
    <View
      style={[
        styles.wrapper,
        { bottom: Math.max(insets.bottom, compact ? spacing.xs : spacing.sm) },
      ]}
    >
      <View style={[styles.bar, compact ? styles.barCompact : null]}>
        <NavItem
          icon="time-outline"
          label="Riwayat"
          active={active === 'history'}
          compact={compact}
          onPress={onHistory}
        />
        <View style={[styles.scanSlot, compact ? styles.scanSlotCompact : null]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan tagihan baru"
            onPress={onScan}
            style={({ pressed }) => [
              styles.scanButton,
              compact ? styles.scanButtonCompact : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Ionicons name="scan-outline" size={compact ? 22 : 26} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.scanLabel}>Scan Baru</Text>
        </View>
        <NavItem
          icon="settings-outline"
          label="Pengaturan"
          active={active === 'settings'}
          compact={compact}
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
  compact,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  compact: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.item, compact ? styles.itemCompact : null]}
    >
      <Ionicons
        name={icon}
        size={compact ? 20 : 22}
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
    maxWidth: 520,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  barCompact: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.xs,
  },
  itemCompact: {
    paddingVertical: 2,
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
  scanSlotCompact: {
    marginTop: -12,
    gap: 2,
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
  scanButtonCompact: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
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
