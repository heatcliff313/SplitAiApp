import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import { getBillHistorySnapshot, saveBillHistorySnapshot } from '../lib/billHistory';
import { getBills, type BillSummary } from '../lib/bills';
import { APP_BUILD, isSupabaseConfigured } from '../lib/env';
import { getErrorMessage } from '../lib/errors';
import { formatDateID, formatIDR } from '../lib/format';
import { ensureAnonymousSession } from '../lib/supabase';
import { getUnsyncedBillIds } from '../lib/syncStatus';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

type Status = 'loading' | 'ready' | 'unconfigured' | 'error';
type HistoryStatus = 'loading' | 'ready' | 'error';

function statusLabel(status: BillSummary['status']): string {
  if (status === 'ready') return 'Siap';
  if (status === 'shared') return 'Dibagikan';
  return 'Draf';
}

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState<BillSummary[]>([]);
  const [historyStatus, setHistoryStatus] = useState<HistoryStatus>('loading');
  const [fromCache, setFromCache] = useState(false);
  const [unsyncedIds, setUnsyncedIds] = useState<Set<string>>(new Set());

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

  const loadHistory = useCallback(async () => {
    if (history.length === 0) setHistoryStatus('loading');
    try {
      const [bills, unsynced] = await Promise.all([getBills(), getUnsyncedBillIds()]);
      setHistory(bills);
      setUnsyncedIds(unsynced);
      setFromCache(false);
      setHistoryStatus('ready');
      await saveBillHistorySnapshot(bills);
    } catch {
      const cached = await getBillHistorySnapshot();
      setUnsyncedIds(await getUnsyncedBillIds());
      if (cached.length > 0) {
        setHistory(cached);
        setFromCache(true);
        setHistoryStatus('ready');
      } else {
        setHistoryStatus('error');
      }
    }
  }, [history.length]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory]),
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

      <Button
        label="Mulai tagihan"
        onPress={() => navigation.navigate('NewBill')}
        disabled={!canStart}
        accessibilityHint="Membuka alur pembuatan tagihan baru."
      />
      {!canStart ? (
        <Text style={styles.hint}>Sesi perlu siap sebelum tagihan baru dibuat.</Text>
      ) : null}

      <SectionTitle
        title="Tagihan terbaru"
        subtitle="Buka kembali tagihan yang pernah dibuat."
      />

      {fromCache ? (
        <Notice
          tone="warning"
          title="Salinan offline"
          message="Menampilkan daftar terakhir yang tersimpan di perangkat."
        />
      ) : null}

      {historyStatus === 'loading' ? (
        <Card>
          <Text style={styles.statusText}>Memuat riwayat...</Text>
        </Card>
      ) : null}

      {historyStatus === 'error' ? (
        <Card title="Riwayat gagal dimuat">
          <Notice
            tone="error"
            title="Tidak dapat memuat riwayat"
            message="Periksa koneksi lalu coba lagi."
          />
          <Button label="Coba lagi" variant="secondary" onPress={() => void loadHistory()} />
        </Card>
      ) : null}

      {historyStatus === 'ready' && history.length === 0 ? (
        <Notice
          tone="info"
          title="Belum ada tagihan"
          message="Tagihan yang Anda buat akan muncul di sini."
        />
      ) : null}

      {historyStatus === 'ready' && history.length > 0 ? (
        <Card title={`Riwayat (${history.length})`}>
          {history.map((bill, index) => (
            <View key={bill.id}>
              {index > 0 ? <View style={styles.historyDivider} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${bill.title ?? 'Tagihan tanpa nama'}, ${formatIDR(
                  bill.total,
                )}, ${statusLabel(bill.status)}`}
                onPress={() => navigation.navigate('BillReview', { billId: bill.id })}
                style={({ pressed }) => [
                  styles.historyRow,
                  pressed ? styles.historyRowPressed : null,
                ]}
              >
                <View style={styles.historyMain}>
                  <Text style={styles.historyTitle}>{bill.title ?? 'Tagihan tanpa nama'}</Text>
                  <Text style={styles.historyMeta}>{formatDateID(bill.billDate)}</Text>
                </View>
                <View style={styles.historyRight}>
                  <Text style={styles.historyTotal}>{formatIDR(bill.total)}</Text>
                  <View style={styles.historyBadges}>
                    <Badge
                      label={statusLabel(bill.status)}
                      tone={bill.status === 'draft' ? 'warning' : 'success'}
                    />
                    {unsyncedIds.has(bill.id) ? (
                      <Badge label="Belum tersinkron" tone="warning" />
                    ) : null}
                  </View>
                </View>
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      <Button
        label="Muat ulang riwayat"
        variant="secondary"
        onPress={() => void loadHistory()}
      />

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
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.sm,
  },
  historyRowPressed: {
    opacity: 0.7,
  },
  historyMain: {
    flex: 1,
    gap: spacing.xs,
  },
  historyTitle: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  historyMeta: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  historyRight: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  historyTotal: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  historyBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  historyDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  footer: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
