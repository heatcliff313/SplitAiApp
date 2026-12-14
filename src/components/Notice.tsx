import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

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
    <View
      style={[
        styles.container,
        { backgroundColor: palette.background, borderColor: palette.border },
      ]}
    >
      <Ionicons name={palette.icon} size={18} color={palette.title} />
      <View style={styles.body}>
        {title ? <Text style={[styles.title, { color: palette.title }]}>{title}</Text> : null}
        <Text style={[styles.message, { color: palette.text }]}>{message}</Text>
      </View>
    </View>
  );
}

function tonePalette(tone: NoticeTone) {
  switch (tone) {
    case 'warning':
      return {
        background: colors.warningSoft,
        border: '#FDE68A',
        title: colors.warning,
        text: '#78350F',
        icon: 'alert-circle-outline' as const,
      };
    case 'error':
      return {
        background: colors.dangerSoft,
        border: '#FECACA',
        title: colors.danger,
        text: '#7F1D1D',
        icon: 'close-circle-outline' as const,
      };
    case 'success':
      return {
        background: colors.successSoft,
        border: '#A7F3D0',
        title: colors.success,
        text: '#065F46',
        icon: 'checkmark-circle-outline' as const,
      };
    default:
      return {
        background: colors.infoSoft,
        border: '#BFDBFE',
        title: '#1D4ED8',
        text: '#1E3A8A',
        icon: 'information-circle-outline' as const,
      };
  }
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  body: {
    flex: 1,
    gap: 2,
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
