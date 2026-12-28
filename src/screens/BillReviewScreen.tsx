import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '../components/Badge';
import { BillShareCard } from '../components/BillShareCard';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { Stepper } from '../components/ui/Stepper';
import { StickyActionBar } from '../components/ui/StickyActionBar';
import {
  deleteBill,
  deleteReceipt,
  getBillDetail,
  type BillDetail,
} from '../lib/bills';
import { describeError, getErrorMessage, isNetworkError } from '../lib/errors';
import { enqueuePendingDeletion } from '../lib/pendingDeletions';
import { formatDateID, formatIDR } from '../lib/format';
import type { BillItem } from '../lib/types';
import { colors, radii, shadows, spacing, typography } from '../theme';

type BillReviewScreenProps = {
  route: { params: { billId: string } };
  navigation: {
    navigate: (
      screen:
        | 'EditItems'
        | 'EditCharges'
        | 'Reprocess'
        | 'Participants'
        | 'AssignItems'
        | 'SplitSummary'
        | 'Home',
      params?: { billId: string },
    ) => void;
  };
};

type ViewState =
  | { status: 'loading' }
  | { status: 'ready'; detail: BillDetail }
  | { status: 'error'; message: string };

export function BillReviewScreen({ route, navigation }: BillReviewScreenProps) {
  const { billId } = route.params;
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<ViewState>({ status: 'loading' });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moreVisible, setMoreVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteDetail, setDeleteDetail] = useState('');
  const [deleteQueued, setDeleteQueued] = useState(false);
  const [photoRetryPath, setPhotoRetryPath] = useState<string | null>(null);
  const flowHeader = <Stepper steps={['Struk', 'Peserta', 'Bagi']} current={0} />;

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const detail = await getBillDetail(billId);
      setState({ status: 'ready', detail });
    } catch (error) {
      setState({ status: 'error', message: getErrorMessage(error) });
    }
  }, [billId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const handleDelete = async () => {
    if (deleting) return;

    setDeleting(true);
    setDeleteError('');
    setDeleteDetail('');
    setDeleteQueued(false);

    try {
      const result = await deleteBill(billId);
      setDeleting(false);
      if (result.photoDeleted) {
        navigation.navigate('Home');
        return;
      }
      setConfirmDelete(false);
      setPhotoRetryPath(result.receiptPath);
    } catch (error) {
      setDeleting(false);
      setDeleteError(getErrorMessage(error));
      setDeleteDetail(describeError(error));

      if (isNetworkError(error)) {
        try {
          await enqueuePendingDeletion(billId);
          setDeleteQueued(true);
          setDeleteError(
            'Koneksi terputus. Penghapusan disimpan dan akan dicoba lagi saat online.',
          );
        } catch {
          setDeleteQueued(false);
        }
      }
    }
  };

  const retryPhotoDelete = async () => {
    if (!photoRetryPath || deleting) return;

    setDeleting(true);
    setDeleteError('');
    try {
      await deleteReceipt(photoRetryPath);
      setPhotoRetryPath(null);
      setDeleting(false);
      navigation.navigate('Home');
    } catch (error) {
      setDeleting(false);
      setDeleteError(getErrorMessage(error));
      setDeleteDetail(describeError(error));
    }
  };

  if (state.status === 'loading') {
    return (
      <Screen safeTop={false} header={flowHeader}>
        <SectionTitle title="Hasil struk" subtitle="Memuat item dan biaya yang tersimpan." />
        <Card>
          <View style={styles.loading} accessibilityLabel="Memuat hasil struk">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Memuat hasil struk...</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (state.status === 'error') {
    return (
      <Screen safeTop={false} header={flowHeader}>
        <SectionTitle title="Hasil struk" />
        <Card title="Tidak dapat dimuat">
          <Notice tone="error" title="Hasil struk gagal dimuat" message={state.message} />
          <Button label="Coba lagi" variant="secondary" onPress={() => void load()} />
        </Card>
      </Screen>
    );
  }

  const { bill, items } = state.detail;
  const itemsSum = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const expectedTotal = Math.max(
    0,
    itemsSum - bill.discount + bill.serviceCharge + bill.tax,
  );
  const mismatch = items.length > 0 && expectedTotal !== bill.total;
  const statusLabel =
    bill.status === 'draft' ? 'Draf' : bill.status === 'ready' ? 'Siap' : 'Dibagikan';

  return (
    <Screen
      safeTop={false}
      header={flowHeader}
      contentStyle={styles.screenContent}
      footer={
        <StickyActionBar>
          <View style={styles.footerActions}>
            <Button
              label="Ringkasan"
              variant="secondary"
              accessibilityHint="Membuka ringkasan pembagian tagihan."
              onPress={() => navigation.navigate('SplitSummary', { billId })}
              style={styles.footerButton}
            />
            <Button
              label="Bagikan item"
              accessibilityHint="Membuka layar pembagian item ke peserta."
              onPress={() => navigation.navigate('AssignItems', { billId })}
              style={styles.footerButton}
            />
          </View>
        </StickyActionBar>
      }
    >
      <SectionTitle
        title="Hasil struk"
        subtitle="Periksa item dan biaya sebelum menentukan siapa memesan apa."
      />

      <Card title={bill.title ?? 'Tagihan tanpa nama'}>
        <View style={styles.metaRow}>
          <Text style={styles.date}>{formatDateID(bill.billDate)}</Text>
          <Badge label={statusLabel} tone={bill.status === 'draft' ? 'warning' : 'success'} />
        </View>
        <Text style={styles.total} testID="bill-total">
          {formatIDR(bill.total)}
        </Text>
        <Text style={styles.totalLabel}>Total tagihan</Text>

        <View style={styles.quickActions}>
          <QuickActionTile
            icon="create-outline"
            label="Edit"
            accessibilityLabel="Edit item"
            onPress={() => navigation.navigate('EditItems', { billId })}
          />
          <QuickActionTile
            icon="calculator-outline"
            label="Biaya"
            accessibilityLabel="Koreksi biaya"
            onPress={() => navigation.navigate('EditCharges', { billId })}
          />
          <QuickActionTile
            icon="people-outline"
            label="Peserta"
            accessibilityLabel="Peserta"
            onPress={() => navigation.navigate('Participants', { billId })}
          />
          <QuickActionTile
            icon="ellipsis-horizontal"
            label="Lainnya"
            accessibilityLabel="Opsi lainnya"
            onPress={() => setMoreVisible(true)}
          />
        </View>
      </Card>

      <Card title="Ringkasan biaya">
        <SummaryRow label="Subtotal item" value={formatIDR(itemsSum)} />
        <SummaryRow
          label="Diskon"
          value={bill.discount > 0 ? `- ${formatIDR(bill.discount)}` : formatIDR(0)}
        />
        <SummaryRow label="Biaya layanan" value={formatIDR(bill.serviceCharge)} />
        <SummaryRow label="Pajak" value={formatIDR(bill.tax)} />
        <View style={styles.divider} />
        <SummaryRow label="Total tagihan" value={formatIDR(bill.total)} emphasis />
        {mismatch ? (
          <Notice
            tone="warning"
            title="Total tidak cocok"
            message={`Jumlah item dan biaya menghasilkan ${formatIDR(
              expectedTotal,
            )}, sedangkan total struk ${formatIDR(bill.total)}.`}
          />
        ) : null}
      </Card>

      <BillShareCard
        billId={billId}
        billTitle={bill.title}
        onShareEnabled={() =>
          setState((current) =>
            current.status === 'ready'
              ? {
                  ...current,
                  detail: {
                    ...current.detail,
                    bill: { ...current.detail.bill, status: 'shared' },
                  },
                }
              : current,
          )
        }
      />

      <SectionTitle title="Item" subtitle={`${items.length} item terbaca dari struk.`} />

      {items.length === 0 ? (
        <Notice
          tone="warning"
          title="Belum ada item"
          message="Hasil bacaan tidak memuat item. Kembali dan coba foto struk lain."
        />
      ) : (
        <Card>
          {items.map((item, index) => (
            <View key={item.id}>
              {index > 0 ? <View style={styles.itemDivider} /> : null}
              <ItemRow item={item} />
            </View>
          ))}
        </Card>
      )}

      {photoRetryPath ? (
        <Card title="Tagihan dihapus">
          <Notice
            tone="warning"
            title="Foto belum terhapus"
            message="Tagihan sudah dihapus, tetapi foto struk gagal dibersihkan dari penyimpanan."
          />
          <Button
            label="Coba bersihkan foto"
            variant="secondary"
            loading={deleting}
            onPress={() => void retryPhotoDelete()}
          />
          <Button
            label="Kembali ke beranda"
            variant="ghost"
            onPress={() => navigation.navigate('Home')}
          />
        </Card>
      ) : null}

      {deleteError ? (
        <Card title="Penghapusan gagal">
          <Notice
            tone={deleteQueued ? 'warning' : 'error'}
            title={deleteQueued ? 'Menunggu koneksi' : 'Tagihan gagal dihapus'}
            message={deleteError}
          />
          {deleteDetail ? (
            <Text selectable style={styles.errorDetail}>
              Kode: {deleteDetail}
            </Text>
          ) : null}
          <Button
            label="Coba lagi"
            variant="secondary"
            onPress={() => void handleDelete()}
          />
        </Card>
      ) : null}

      <Text style={styles.footer}>
        Angka bertanda Periksa berasal dari bacaan AI. Setelah item diedit, penanda keraguan
        dibersihkan.
      </Text>

      <Modal
        visible={moreVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreVisible(false)}
      >
        <View
          style={[
            styles.sheetRoot,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
        >
          <Pressable
            style={styles.sheetBackdrop}
            accessibilityLabel="Tutup opsi lainnya"
            onPress={() => setMoreVisible(false)}
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Opsi lainnya</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                onPress={() => setMoreVisible(false)}
                style={styles.sheetClose}
              >
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Proses ulang foto"
              onPress={() => {
                setMoreVisible(false);
                navigation.navigate('Reprocess', { billId });
              }}
              style={({ pressed }) => [styles.sheetItem, pressed ? styles.sheetItemPressed : null]}
            >
              <Ionicons name="refresh-outline" size={20} color={colors.text} />
              <Text style={styles.sheetItemLabel}>Proses ulang foto</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hapus tagihan"
              onPress={() => {
                setMoreVisible(false);
                setConfirmDelete(true);
              }}
              style={({ pressed }) => [styles.sheetItem, pressed ? styles.sheetItemPressed : null]}
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
              <Text style={[styles.sheetItemLabel, styles.sheetItemDanger]}>Hapus tagihan</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={confirmDelete}
        title="Hapus tagihan?"
        message={`Tagihan ${bill.title ?? 'ini'} (${formatIDR(
          bill.total,
        )}) beserta item, peserta, penugasan, dan foto struk akan dihapus.`}
        confirmLabel="Ya, hapus tagihan"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

function QuickActionTile({
  icon,
  label,
  accessibilityLabel,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.quickTile, pressed ? styles.quickTilePressed : null]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
      <Text numberOfLines={1} style={styles.quickTileLabel}>
        {label}
      </Text>
    </Pressable>
  );
}

function SummaryRow({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={styles.summaryRow}
    >
      <Text style={[styles.summaryLabel, emphasis ? styles.emphasis : null]}>{label}</Text>
      <Text style={[styles.summaryValue, emphasis ? styles.emphasis : null]}>{value}</Text>
    </View>
  );
}

function ItemRow({ item }: { item: BillItem }) {
  const label = `${item.name}, ${item.qty} kali ${formatIDR(item.unitPrice)}, total ${formatIDR(
    item.lineTotal,
  )}${item.uncertain ? ', perlu diperiksa' : ''}`;

  return (
    <View
      accessible
      accessibilityLabel={label}
      testID={`item-${item.id}`}
      style={styles.itemRow}
    >
      <View style={styles.itemMain}>
        <View style={styles.itemTitleRow}>
          <Text style={styles.itemName}>{item.name}</Text>
          {item.uncertain ? <Badge label="Periksa" tone="warning" /> : null}
          {item.addedByGuest ? (
            <Badge
              label={item.addedByName ? `Tambahan · ${item.addedByName}` : 'Item tambahan'}
              tone="success"
            />
          ) : null}
        </View>
        <Text style={styles.itemMeta}>
          {item.qty} x {formatIDR(item.unitPrice)}
        </Text>
      </View>
      <Text style={styles.itemTotal}>{formatIDR(item.lineTotal)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  loadingText: {
    fontSize: typography.small,
    color: colors.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  date: {
    flex: 1,
    fontSize: typography.small,
    color: colors.textMuted,
  },
  total: {
    fontSize: typography.title,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  totalLabel: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 28,
  },
  summaryLabel: {
    flex: 1,
    fontSize: typography.small,
    color: colors.textMuted,
  },
  summaryValue: {
    fontSize: typography.small,
    color: colors.text,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  emphasis: {
    color: colors.text,
    fontWeight: '800',
    fontSize: typography.body,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 56,
  },
  itemMain: {
    flex: 1,
    gap: spacing.xs,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  itemName: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.text,
    flexShrink: 1,
  },
  itemMeta: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  itemTotal: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  itemDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  errorDetail: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  footer: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    lineHeight: 18,
  },
  screenContent: {
    paddingBottom: spacing.lg,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.md,
    marginTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  quickTile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickTilePressed: {
    opacity: 0.72,
  },
  quickTileLabel: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.text,
  },
  footerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  footerButton: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing.sm,
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
  },
  sheetBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheet: {
    ...shadows.nav,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
  },
  sheetClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  sheetItemPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  sheetItemLabel: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  sheetItemDanger: {
    color: colors.danger,
  },
});
