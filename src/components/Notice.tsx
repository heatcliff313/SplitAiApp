import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';

type NoticeTone = 'info' | 'warning' | 'error' | 'success';

type NoticeProps = {
  tone?: NoticeTone;
  title?: string;
  message: string;
};

export function Notice({ tone = 'info', title, message }: NoticeProps) {
  const palette = tonePalette(tone);
  return (
    <View style={[styles.container, { backgroundColor: palette.background, borderColor: palette.border }]}>
      {title ? <Text style={[styles.title, { color: palette.title }]}>{title}</Text> : null}
      <Text style={[styles.message, { color: palette.text }]}>{message}</Text>
    </View>
  );
}

function tonePalette(tone: NoticeTone) {
  switch (tone) {
    case 'warning':
      return {
        background: '#FFFBEB',
        border: '#FDE68A',
        title: '#92400E',
        text: '#78350F',
      };
    case 'error':
      return {
        background: colors.dangerSoft,
        border: '#FCA5A5',
        title: colors.danger,
        text: '#7F1D1D',
      };
    case 'success':
      return {
        background: colors.successSoft,
        border: '#86EFAC',
        title: colors.success,
        text: '#14532D',
      };
    default:
      return {
        background: colors.primarySoft,
        border: '#99F6E4',
        title: colors.primaryPressed,
        text: '#134E4A',
      };
  }
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  title: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  message: {
    fontSize: typography.small,
    lineHeight: 20,
  },
});
