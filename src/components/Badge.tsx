import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';

type BadgeProps = {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const palette =
    tone === 'success'
      ? { background: colors.successSoft, text: colors.success }
      : tone === 'warning'
        ? { background: colors.warningSoft, text: colors.warning }
        : tone === 'danger'
          ? { background: colors.dangerSoft, text: colors.danger }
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
    paddingVertical: 5,
  },
  label: {
    fontSize: typography.tiny,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
