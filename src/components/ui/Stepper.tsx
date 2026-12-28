import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { CONTENT_MAX_WIDTH } from '../Screen';
import { colors, spacing, typography } from '../../theme';

type StepperProps = {
  steps: string[];
  current: number;
};

export function Stepper({ steps, current }: StepperProps) {
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.container, width < 380 ? styles.containerCompact : null]}>
      <Text style={styles.caption}>
        Langkah {Math.min(current + 1, steps.length)} dari {steps.length}
      </Text>
      <View style={styles.track}>
        {steps.map((step, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <View key={step} style={styles.step}>
              <View
                style={[
                  styles.bar,
                  done || active ? styles.barActive : null,
                ]}
              />
              <View style={styles.labelRow}>
                {done ? (
                  <Ionicons name="checkmark-circle" size={13} color={colors.accent} />
                ) : null}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.label,
                    active ? styles.labelActive : null,
                    done ? styles.labelDone : null,
                  ]}
                >
                  {step}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
  },
  containerCompact: {
    paddingHorizontal: spacing.lg,
  },
  caption: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  track: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  step: {
    flex: 1,
    gap: spacing.xs,
  },
  bar: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  barActive: {
    backgroundColor: colors.accent,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  label: {
    flexShrink: 1,
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
  },
  labelActive: {
    color: colors.text,
    fontWeight: '800',
  },
  labelDone: {
    color: colors.accentPressed,
  },
});
