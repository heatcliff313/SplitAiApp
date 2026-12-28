import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { Avatar } from '../components/ui/Avatar';
import { BottomNav } from '../components/ui/BottomNav';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { EmptyState } from '../components/ui/EmptyState';
import { Money } from '../components/ui/Money';
import { SearchField } from '../components/ui/SearchField';
import { getBillHistorySnapshot, saveBillHistorySnapshot } from '../lib/billHistory';
import {
  deleteBill,
  deleteReceipt,
  getBills,
  type BillSummary,
} from '../lib/bills';
import { APP_BUILD, isSupabaseConfigured } from '../lib/env';
import { getErrorMessage, isNetworkError } from '../lib/errors';
import { formatDateID, formatIDR } from '../lib/format';
import { animateNextLayout } from '../lib/layout';
import { enqueuePendingDeletion } from '../lib/pendingDeletions';
import { getParticipantDirectory } from '../lib/participants';
import { ensureAnonymousSession } from '../lib/supabase';
import { getUnsyncedBillIds } from '../lib/syncStatus';
import type { RootStackParamList } from '../navigation/types';
import { colors, radii, shadows, spacing, typography } from '../theme';

type Status = 'loading' | 'ready' | 'unconfigured' | 'error';
type HistoryStatus = 'loading' | 'ready' | 'error';

function statusLabel(status: BillSummary['status']): string {
  if (status === 'ready') return 'Siap';
  if (status === 'shared') return 'Dibagikan';
  return 'Draf';
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const shortViewport = height < 760;
  const compactNav = height < 520;
  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState<BillSummary[]>([]);
  const [historyStatus, setHistoryStatus] = useState<HistoryStatus>('loading');
  const [fromCache, setFromCache] = useState(false);
  const [unsyncedIds, setUnsyncedIds] = useState<Set<string>>(new Set());
  const [directory, setDirectory] = useState<Record<string, string[]>>({});
  const [query, setQuery] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletionNotice, setDeletionNotice] = useState<{
    tone: 'success' | 'warning' | 'error';
    title: string;
    message: string;
  } | null>(null);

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
      await ensureAnonymousSession();
      const [bills, unsynced, participantDirectory] = await Promise.all([
        getBills(),
        getUnsyncedBillIds(),
        getParticipantDirectory().catch(() => ({})),
      ]);
      setHistory(bills);
      setUnsyncedIds(unsynced);
      setDirectory(participantDirectory);
      setFromCache(false);
      setHistoryStatus('ready');
      await saveBillHistorySnapshot(bills);
    } catch {
      const cached = await getBillHistorySnapshot();
      setUnsyncedIds(await getUnsyncedBillIds());
      setDirectory(await getParticipantDirectory().catch(() => ({})));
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

  const filteredHistory = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return history;
    return history.filter((bill) => {
      const title = (bill.title ?? 'tagihan tanpa nama').toLowerCase();
      return title.includes(search) || bill.billDate.includes(search);
    });
  }, [history, query]);

  const monthKey = currentMonthKey();
  const monthBills = history.filter((bill) => bill.billDate.startsWith(monthKey));
  const monthTotal = monthBills.reduce((sum, bill) => sum + bill.total, 0);
  const selectedBills = history.filter((bill) => selectedIds.has(bill.id));
  const selectedTotal = selectedBills.reduce((sum, bill) => sum + bill.total, 0);
  const allVisibleSelected =
    filteredHistory.length > 0 &&
    filteredHistory.every((bill) => selectedIds.has(bill.id));

  const toggleSelectMode = () => {
    animateNextLayout();
    setSelectMode((current) => !current);
    setSelectedIds(new Set());
    setDeletionNotice(null);
  };

  const enterSelectMode = (billId: string) => {
    animateNextLayout();
    setSelectMode(true);
    setSelectedIds(new Set([billId]));
  };

  const toggleSelected = (billId: string) => {
    animateNextLayout();
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(billId)) next.delete(billId);
      else next.add(billId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    animateNextLayout();
    if (allVisibleSelected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(filteredHistory.map((bill) => bill.id)));
  };

  const openBill = (billId: string) => {
    if (selectMode) {
      toggleSelected(billId);
      return;
    }
    navigation.navigate('BillReview', { billId });
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0 || deleting) return;
    setDeleting(true);

    let deleted = 0;
    let queued = 0;
    let failed = 0;

    for (const billId of selectedIds) {
      try {
        const result = await deleteBill(billId);
        if (!result.photoDeleted && result.receiptPath) {
          try {
            await deleteReceipt(result.receiptPath);
          } catch {
            // Foto yatim tidak menggagalkan penghapusan tagihan.
          }
        }
        deleted += 1;
      } catch (error) {
        if (isNetworkError(error)) {
          try {
            await enqueuePendingDeletion(billId);
            queued += 1;
          } catch {
            failed += 1;
          }
        } else {
          failed += 1;
        }
      }
    }

    setDeleting(false);
    setConfirmDelete(false);
    setSelectMode(false);
    setSelectedIds(new Set());
    await loadHistory();

    if (failed > 0) {
      setDeletionNotice({
        tone: 'error',
        title: 'Sebagian gagal dihapus',
        message: `${deleted} terhapus, ${queued} menunggu koneksi, ${failed} gagal. Coba lagi bila perlu.`,
      });
    } else if (queued > 0) {
      setDeletionNotice({
        tone: 'warning',
        title: 'Menunggu koneksi',
        message: `${deleted} terhapus, ${queued} tagihan akan dihapus saat online.`,
      });
    } else {
      setDeletionNotice({
        tone: 'success',
        title: 'Tagihan dihapus',
        message: `${deleted} tagihan beserta foto struknya sudah dihapus.`,
      });
    }
  };

  return (
    <View style={styles.root}>
      <Screen
        contentStyle={
          shortViewport
            ? { ...styles.content, ...styles.contentShort }
            : styles.content
        }
      >
        <View style={styles.brandRow}>
          <View style={styles.mark}>
            <Ionicons name="receipt-outline" size={18} color="#FFFFFF" />
          </View>
          <Text style={styles.brand}>PatunganAI</Text>
          <View style={styles.brandSpacer} />
          <View style={styles.securePill}>
            <Ionicons name="lock-closed" size={11} color={colors.accentPressed} />
            <Text style={styles.secureText}>Anonim</Text>
          </View>
        </View>

        <View style={styles.greetingBlock}>
          <Text style={styles.greeting}>Halo,</Text>
          <Text style={styles.title}>Siap bagi tagihan?</Text>
        </View>

        <Card style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <Text style={styles.summaryLabel}>Total patungan bulan ini</Text>
            <View style={styles.trendPill}>
              <Ionicons name="trending-up" size={14} color={colors.accentPressed} />
            </View>
          </View>
          <Money value={monthTotal} size={30} weight="800" color={colors.text} />
          <Text style={styles.summaryMeta}>{monthBills.length} tagihan bulan ini</Text>
        </Card>

        <SearchField value={query} onChangeText={setQuery} />

        {status === 'unconfigured' ? (
          <Notice
            tone="warning"
            title="Supabase belum dikonfigurasi"
            message="Isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY di .env."
          />
        ) : null}
        {status === 'error' ? (
          <Notice tone="error" title="Gagal menyiapkan sesi" message={message} />
        ) : null}
        {status === 'error' || status === 'unconfigured' ? (
          <Button label="Coba lagi" variant="secondary" onPress={() => void bootstrap()} />
        ) : null}

        {fromCache ? (
          <Notice
            tone="warning"
            title="Salinan offline"
            message="Menampilkan daftar terakhir yang tersimpan di perangkat."
          />
        ) : null}

        {deletionNotice ? (
          <Notice
            tone={deletionNotice.tone}
            title={deletionNotice.title}
            message={deletionNotice.message}
          />
        ) : null}

        <View style={styles.historyHeader}>
          <View style={styles.historyHeaderText}>
            <Text style={styles.historyTitle}>Riwayat Tagihan</Text>
            <Text style={styles.historySub}>
              {filteredHistory.length} tagihan{fromCache ? ' · offline' : ''}
            </Text>
          </View>
          {history.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selectMode ? 'Batal pilih' : 'Pilih tagihan'}
              onPress={toggleSelectMode}
              style={styles.selectButton}
            >
              <Text style={styles.selectText}>{selectMode ? 'Batal' : 'Pilih'}</Text>
            </Pressable>
          ) : null}
        </View>

        {selectMode && filteredHistory.length > 0 ? (
          <View style={styles.selectAllRow}>
            <Pressable
              accessibilityRole="button"
              onPress={toggleSelectAll}
              style={styles.selectAllButton}
            >
              <Ionicons
                name={allVisibleSelected ? 'checkbox' : 'square-outline'}
                size={18}
                color={colors.accentPressed}
              />
              <Text style={styles.selectAllText}>
                {allVisibleSelected ? 'Batal Pilih' : 'Pilih Semua'}
              </Text>
            </Pressable>
            <Text style={styles.selectedCount}>{selectedIds.size} dipilih</Text>
          </View>
        ) : null}

        {historyStatus === 'loading' ? (
          <Card>
            <View style={styles.loadingRow}>
              <Ionicons name="sync-outline" size={18} color={colors.textMuted} />
              <Text style={styles.loadingText}>Memuat riwayat...</Text>
            </View>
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
          <EmptyState
            icon="receipt-outline"
            title="Belum ada tagihan"
            message="Scan struk pertamamu dan biarkan AI membagi pesanannya."
            actionLabel="Mulai Scan Struk Pertama"
            onAction={() => navigation.navigate('NewBill')}
          />
        ) : null}

        {historyStatus === 'ready' && history.length > 0 && filteredHistory.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="Tidak ada hasil"
            message={`Tidak ada tagihan yang cocok dengan "${query}".`}
            actionLabel="Bersihkan pencarian"
            onAction={() => setQuery('')}
          />
        ) : null}

        {historyStatus === 'ready'
          ? filteredHistory.map((bill) => {
              const selected = selectedIds.has(bill.id);
              const names = directory[bill.id] ?? [];
              const shownNames = names.slice(0, 4);
              return (
                <Pressable
                  key={bill.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${bill.title ?? 'Tagihan tanpa nama'}, ${formatIDR(
                    bill.total,
                  )}, ${statusLabel(bill.status)}`}
                  onPress={() => openBill(bill.id)}
                  onLongPress={() => enterSelectMode(bill.id)}
                  delayLongPress={350}
                  style={({ pressed }) => [
                    styles.billCard,
                    selected ? styles.billCardSelected : null,
                    pressed ? styles.billCardPressed : null,
                  ]}
                >
                  {selectMode ? (
                    <View
                      style={[
                        styles.checkbox,
                        selected ? styles.checkboxSelected : null,
                      ]}
                    >
                      {selected ? (
                        <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                      ) : null}
                    </View>
                  ) : null}

                  <View style={styles.billMain}>
                    <View style={styles.billTitleRow}>
                      <Text numberOfLines={1} style={styles.billTitle}>
                        {bill.title ?? 'Tagihan tanpa nama'}
                      </Text>
                      <Money value={bill.total} size={15} weight="800" />
                    </View>
                    <View style={styles.billMetaRow}>
                      <View style={styles.avatarStack}>
                        {shownNames.map((name, index) => (
                          <View
                            key={`${bill.id}-${name}-${index}`}
                            style={[styles.avatarWrap, index > 0 ? styles.avatarOverlap : null]}
                          >
                            <Avatar name={name} size={22} />
                          </View>
                        ))}
                        {names.length > 4 ? (
                          <View style={[styles.avatarWrap, styles.avatarOverlap, styles.moreAvatar]}>
                            <Text style={styles.moreAvatarText}>+{names.length - 4}</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.billMeta}>
                        {names.length > 0 ? `${names.length} orang` : 'Belum ada peserta'}
                        {'  ·  '}
                        {formatDateID(bill.billDate)}
                      </Text>
                    </View>
                    <View style={styles.billBadges}>
                      <Badge
                        label={statusLabel(bill.status)}
                        tone={bill.status === 'draft' ? 'warning' : 'success'}
                      />
                      {unsyncedIds.has(bill.id) ? (
                        <Badge label="Belum tersinkron" tone="warning" />
                      ) : null}
                    </View>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.textMuted}
                  />
                </Pressable>
              );
            })
          : null}

        <Text style={styles.footer}>
          Data terpisah per perangkat. Versi {APP_BUILD}
        </Text>
      </Screen>

      {selectMode ? (
        <View
          style={[
            styles.deleteBarWrap,
            {
              bottom:
                Math.max(insets.bottom, compactNav ? spacing.xs : spacing.sm) +
                (compactNav ? 74 : 96),
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Hapus ${selectedIds.size} tagihan terpilih`}
            disabled={selectedIds.size === 0 || deleting}
            onPress={() => setConfirmDelete(true)}
            style={({ pressed }) => [
              styles.deleteBar,
              selectedIds.size === 0 ? styles.deleteBarDisabled : null,
              pressed ? styles.deleteBarPressed : null,
            ]}
          >
            <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
            <Text style={styles.deleteBarText}>
              Hapus ({selectedIds.size}) Tagihan Terpilih
            </Text>
          </Pressable>
        </View>
      ) : null}

      <BottomNav
        active="history"
        onHistory={() => undefined}
        onScan={() => navigation.navigate('NewBill')}
        onSettings={() => navigation.navigate('Settings')}
      />

      <ConfirmModal
        visible={confirmDelete}
        title={`Hapus ${selectedIds.size} tagihan?`}
        message={`Total ${formatIDR(
          selectedTotal,
        )} akan dihapus permanen, termasuk item, peserta, penugasan, dan foto struk terkait.`}
        confirmLabel="Hapus Tagihan"
        destructive
        loading={deleting}
        onConfirm={() => void handleDeleteSelected()}
        onCancel={() => setConfirmDelete(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: 160,
    gap: spacing.lg,
  },
  contentShort: {
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
  },
  brandSpacer: {
    flex: 1,
  },
  securePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  secureText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.accentPressed,
  },
  greetingBlock: {
    gap: 2,
    paddingTop: spacing.xs,
  },
  greeting: {
    fontSize: typography.small,
    color: colors.textMuted,
    fontWeight: '600',
  },
  title: {
    fontSize: typography.title,
    lineHeight: 36,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.8,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: typography.small,
    color: colors.textMuted,
    fontWeight: '600',
  },
  trendPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryMeta: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  historyHeaderText: {
    gap: 2,
  },
  historyTitle: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
  },
  historySub: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  selectButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selectText: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  selectAllText: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.accentPressed,
  },
  selectedCount: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  loadingText: {
    fontSize: typography.small,
    color: colors.textMuted,
  },
  billCard: {
    ...shadows.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  billCardSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  billCardPressed: {
    opacity: 0.82,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkboxSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  billMain: {
    flex: 1,
    gap: spacing.xs,
  },
  billTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  billTitle: {
    flex: 1,
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  billMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    borderWidth: 2,
    borderColor: colors.surface,
    borderRadius: 99,
  },
  avatarOverlap: {
    marginLeft: -6,
  },
  moreAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreAvatarText: {
    fontSize: 8,
    fontWeight: '800',
    color: colors.textMuted,
  },
  billMeta: {
    flex: 1,
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  billBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  deleteBarWrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  deleteBar: {
    ...shadows.action,
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 52,
    borderRadius: radii.md,
    backgroundColor: colors.danger,
    paddingHorizontal: spacing.lg,
  },
  deleteBarDisabled: {
    opacity: 0.45,
  },
  deleteBarPressed: {
    opacity: 0.85,
  },
  deleteBarText: {
    color: '#FFFFFF',
    fontSize: typography.small,
    fontWeight: '800',
  },
  footer: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
