import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  accessibilityHint,
}: ButtonProps) {
  const inactive = disabled || loading;
  const palette = paletteFor(variant);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: palette.background, borderColor: palette.border },
        pressed && !inactive ? { backgroundColor: palette.pressed } : null,
        inactive ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.label} />
      ) : (
        <Text style={[styles.label, { color: palette.label }]}>{label}</Text>
      )}
    </Pressable>
  );
}

function paletteFor(variant: ButtonVariant) {
  switch (variant) {
    case 'secondary':
      return {
        background: colors.surface,
        pressed: colors.surfaceMuted,
        border: colors.border,
        label: colors.text,
      };
    case 'ghost':
      return {
        background: 'transparent',
        pressed: colors.accentSoft,
        border: 'transparent',
        label: colors.accentPressed,
      };
    case 'danger':
      return {
        background: colors.dangerSoft,
        pressed: '#FEE2E2',
        border: '#FECACA',
        label: colors.danger,
      };
    default:
      return {
        background: colors.primary,
        pressed: colors.primaryPressed,
        border: colors.primary,
        label: '#FFFFFF',
      };
  }
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: typography.body,
    fontWeight: '700',
    letterSpacing: -0.1,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
});
