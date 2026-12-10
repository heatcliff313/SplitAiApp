import { StyleSheet, Text } from 'react-native';

import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { colors, spacing, typography } from '../theme';

export function ComingSoonScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Alur tagihan sedang disiapkan</Text>
      <Card title="Fondasi sudah berjalan">
        <Text style={styles.body}>
          Proyek Expo, sesi anonim Supabase, komponen tampilan, dan konfigurasi pengujian sudah
          tersedia. Layar unggah struk akan dibangun pada task T-01.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: typography.heading,
    fontWeight: '800',
    color: colors.text,
  },
  body: {
    fontSize: typography.small,
    lineHeight: 21,
    color: colors.textMuted,
    paddingBottom: spacing.sm,
  },
});
