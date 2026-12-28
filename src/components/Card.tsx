import type { ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { colors, radii, shadows, spacing, typography } from '../theme';

type CardProps = {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  style?: ViewStyle;
};

export function Card({ children, title, subtitle, style }: CardProps) {
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.card, width < 380 ? styles.cardCompact : null, style]}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...shadows.card,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  cardCompact: {
    padding: spacing.lg,
  },
  title: {
    fontSize: typography.subheading,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: typography.small,
    color: colors.textMuted,
    lineHeight: 20,
  },
});
