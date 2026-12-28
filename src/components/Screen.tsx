import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '../theme';

export const CONTENT_MAX_WIDTH = 720;

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: ViewStyle;
  header?: ReactNode;
  footer?: ReactNode;
  safeTop?: boolean;
};

export function Screen({
  children,
  scroll = true,
  contentStyle,
  header,
  footer,
  safeTop = true,
}: ScreenProps) {
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const bodyStyle = [
    styles.content,
    compact ? styles.contentCompact : null,
    footer ? styles.contentWithFooter : null,
    contentStyle,
  ];

  const body = scroll ? (
    <ScrollView
      contentContainerStyle={bodyStyle}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[bodyStyle, styles.fill]}>{children}</View>
  );

  return (
    <SafeAreaView
      style={styles.safe}
      edges={safeTop ? ['top', 'left', 'right'] : ['left', 'right']}
    >
      {header ? <View style={styles.header}>{header}</View> : null}
      {body}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  contentCompact: {
    paddingHorizontal: spacing.lg,
  },
  contentWithFooter: {
    paddingBottom: spacing.lg,
  },
  header: {
    paddingTop: spacing.sm,
  },
  footer: {
    paddingTop: spacing.sm,
  },
  fill: {
    flex: 1,
  },
});
