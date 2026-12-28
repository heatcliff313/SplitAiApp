import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CONTENT_MAX_WIDTH } from '../Screen';
import { colors, shadows, spacing } from '../../theme';

type StickyActionBarProps = {
  children: ReactNode;
  style?: ViewStyle;
};

export function StickyActionBar({ children, style }: StickyActionBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View
      style={[
        styles.bar,
        { paddingBottom: Math.max(insets.bottom, spacing.md) },
        style,
      ]}
    >
      <View style={[styles.inner, width < 380 ? styles.innerCompact : null]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    ...shadows.nav,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  inner: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  innerCompact: {
    paddingHorizontal: spacing.lg,
  },
});
