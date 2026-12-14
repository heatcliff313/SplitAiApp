import { StyleSheet, Text, type TextStyle } from 'react-native';

import { colors, typography } from '../../theme';
import { formatIDR } from '../../lib/format';

type MoneyProps = {
  value: number;
  size?: number;
  weight?: TextStyle['fontWeight'];
  color?: string;
  style?: TextStyle;
};

export function Money({
  value,
  size = typography.body,
  weight = '700',
  color = colors.text,
  style,
}: MoneyProps) {
  return (
    <Text
      style={[
        styles.text,
        { fontSize: size, fontWeight: weight, color },
        style,
      ]}
    >
      {formatIDR(value)}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
});
