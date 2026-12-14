import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { APP_BUILD, isSupabaseConfigured } from '../lib/env';
import { getErrorMessage } from '../lib/errors';
import { getLastBillId } from '../lib/lastBill';
import { ensureAnonymousSession } from '../lib/supabase';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

type Status = 'loading' | 'ready' | 'unconfigured' | 'error';

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState('');
  const [lastBillId, setLastBillId] = useState<string | null>(null);

  const bootstrap = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setStatus('unconfigured');
      return;
    }

    setStatus('loading');
    setMessage('');
    try {
      const session = await ensureAnonymousSession();
      setStatus(session.ready ? 'ready' : 'unconfigured');
    } catch (error) {
      setStatus('error');
      setMessage(getErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getLastBillId().then((billId) => {
        if (active) setLastBillId(billId);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const canStart = status === 'ready';

  return (
    <Screen>
      <View style={styles.brandRow}>
        <View style={styles.mark}>
          <Text style={styles.markText}>S</Text>
        </View>
        <Text style={styles.brand}>SplitApp</Text>
        <Badge label="MVP" tone="warning" />
      </View>

      <View style={styles.hero}>
        <Text style={styles.title}>Bagi tagihan tanpa ribet.</Text>
        <Text style={styles.subtitle}>
          Foto struk, tentukan siapa memesan apa, lalu bagikan rekapnya ke grup. Tanpa registrasi,
          tanpa hitung manual.
        </Text>
      </View>

      <Card title="Cara kerjanya">
        <View style={styles.stepRow}>
          <Text style={styles.stepNumber}>1</Text>
          <Text style={styles.stepText}>Unggah foto struk restoran atau kafe.</Text>
        </View>
        <View style={styles.stepRow}>
          <Text style={styles.stepNumber}>2</Text>
          <Text style={styles.stepText}>Ketuk item untuk menandai pemesannya.</Text>
        </View>
        <View style={styles.stepRow}>
          <Text style={styles.stepNumber}>3</Text>
          <Text style={styles.stepText}>Salin atau bagikan rekap ke WhatsApp.</Text>
        </View>
      </Card>

      <Card title="Status aplikasi">
        {status === 'loading' ? <Text style={styles.statusText}>Menyiapkan sesi anonim...</Text> : null}
        {status === 'ready' ? (
          <Notice
            tone="success"
            title="Sesi siap"
            message="Supabase terhubung dan sesi anonim perangkat sudah aktif."
          />
        ) : null}
        {status === 'unconfigured' ? (
          <Notice
            tone="warning"
            title="Supabase belum dikonfigurasi"
            message="Isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY di berkas .env, lalu jalankan ulang aplikasi."
          />
        ) : null}
        {status === 'error' ? (
          <Notice tone="error" title="Gagal menyiapkan sesi" message={message} />
        ) : null}
        {status === 'error' || status === 'unconfigured' ? (
          <Button label="Coba lagi" variant="secondary" onPress={() => void bootstrap()} />
        ) : null}
      </Card>

      {canStart && lastBillId ? (
        <Card title="Tagihan terakhir">
          <Text style={styles.statusText}>Lanjutkan memeriksa hasil bacaan terakhir.</Text>
          <Button
            label="Lihat hasil"
            variant="secondary"
            onPress={() => navigation.navigate('BillReview', { billId: lastBillId })}
          />
        </Card>
      ) : null}

      <Button
        label="Mulai tagihan"
        onPress={() => navigation.navigate('NewBill')}
        disabled={!canStart}
        accessibilityHint="Membuka alur pembuatan tagihan baru."
      />
      {!canStart ? (
        <Text style={styles.hint}>Sesi perlu siap sebelum tagihan baru dibuat.</Text>
      ) : null}

      <Text style={styles.footer}>
        Data terpisah per perangkat. Tanpa layar registrasi. Build {APP_BUILD}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: {
    color: '#FFFFFF',
    fontSize: typography.subheading,
    fontWeight: '800',
  },
  brand: {
    flex: 1,
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
  },
  hero: {
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  title: {
    fontSize: typography.title,
    lineHeight: 38,
    fontWeight: '800',
    color: colors.text,
  },
  subtitle: {
    fontSize: typography.body,
    lineHeight: 24,
    color: colors.textMuted,
  },
  stepRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    color: colors.primaryPressed,
    textAlign: 'center',
    lineHeight: 26,
    fontWeight: '800',
  },
  stepText: {
    flex: 1,
    fontSize: typography.small,
    lineHeight: 20,
    color: colors.text,
  },
  statusText: {
    fontSize: typography.small,
    color: colors.textMuted,
  },
  hint: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
  footer: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
