import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';

type BadgeProps = {
  label: string;
  tone?: 'neutral' | 'success' | 'warning';
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const palette =
    tone === 'success'
      ? { background: colors.successSoft, text: colors.success }
      : tone === 'warning'
        ? { background: '#FEF3C7', text: '#92400E' }
        : { background: colors.surfaceMuted, text: colors.textMuted };

  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  label: {
    fontSize: typography.tiny,
    fontWeight: '700',
  },
});
