import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, shadows, spacing, typography } from '../../theme';

type Option = {
  label: string;
  value: string;
};

type SegmentedControlProps = {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function SegmentedControl({
  options,
  value,
  onChange,
  disabled = false,
}: SegmentedControlProps) {
  const select = (next: string) => {
    if (next === value || disabled) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onChange(next);
  };

  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled }}
            disabled={disabled}
            onPress={() => select(option.value)}
            style={[styles.option, active ? styles.activeOption : null]}
          >
            <Text
              numberOfLines={1}
              style={[styles.label, active ? styles.activeLabel : null]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
    gap: 2,
  },
  option: {
    flex: 1,
    minWidth: 0,
    minHeight: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  activeOption: {
    ...shadows.card,
    backgroundColor: colors.surface,
  },
  label: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    fontWeight: '600',
    textAlign: 'center',
  },
  activeLabel: {
    color: colors.text,
    fontWeight: '800',
  },
});
