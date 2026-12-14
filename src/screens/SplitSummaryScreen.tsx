import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import { Avatar } from '../components/ui/Avatar';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Stepper } from '../components/ui/Stepper';
import { StickyActionBar } from '../components/ui/StickyActionBar';
import { getItemAssignments } from '../lib/assignments';
import {
  getBillDetail,
  updateBillStatus,
  updateRoundingPreference,
  type BillDetail,
} from '../lib/bills';
import { getErrorMessage } from '../lib/errors';
import { APP_BUILD } from '../lib/env';
import { formatDateID, formatIDR } from '../lib/format';
import { animateNextLayout } from '../lib/layout';
import { getParticipants } from '../lib/participants';
import { applyRounding } from '../lib/rounding';
import { getSettings } from '../lib/settings';
import { copyShareText, shareShareText } from '../lib/shareActions';
import { buildShareText } from '../lib/shareText';
import {
  calculateSplit,
  type SplitParticipantResult,
} from '../lib/split';
import type { Participant, RoundIncrement } from '../lib/types';
import { colors, radii, spacing, typography } from '../theme';

type SplitSummaryScreenProps = {
  route: { params: { billId: string } };
  navigation: {
    navigate: (
      screen: 'AssignItems' | 'Participants',
      params: { billId: string },
    ) => void;
  };
};

export function SplitSummaryScreen({ route, navigation }: SplitSummaryScreenProps) {
  const { billId } = route.params;
  const [view, setView] = useState<'loading' | 'ready' | 'error'>('loading');
  const [detail, setDetail] = useState<BillDetail | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [roundIncrement, setRoundIncrement] = useState<RoundIncrement>(0);
  const [savingMode, setSavingMode] = useState(false);
  const [modeError, setModeError] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [actionMessage, setActionMessage] = useState<{
    tone: 'success' | 'warning' | 'error' | 'info';
    title: string;
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    setView('loading');
    try {
      const [billDetail, participantList, assignmentMap, settings] = await Promise.all([
        getBillDetail(billId),
        getParticipants(billId),
        getItemAssignments(billId),
        getSettings(),
      ]);
      setDetail(billDetail);
      setParticipants(participantList);
      setAssignments(assignmentMap);
      setRoundIncrement(
        billDetail.bill.roundIncrement ?? settings.defaultRoundIncrement,
      );
      setPaymentNote(settings.paymentNote);
      setView('ready');
    } catch (error) {
      setLoadError(getErrorMessage(error));
      setView('error');
    }
  }, [billId]);

  useEffect(() => {
    void load();
  }, [load]);

  const unassignedItems = useMemo(
    () =>
      detail
        ? detail.items.filter((item) => (assignments[item.id]?.length ?? 0) === 0)
        : [],
    [assignments, detail],
  );

  const rawSplit = useMemo(() => {
    if (!detail || participants.length === 0 || unassignedItems.length > 0) return null;
    return calculateSplit({
      participants,
      items: detail.items.map((item) => ({
        id: item.id,
        name: item.name,
        lineTotal: item.lineTotal,
      })),
      assignments,
      discount: detail.bill.discount,
      serviceCharge: detail.bill.serviceCharge,
      tax: detail.bill.tax,
      billTotal: detail.bill.total,
      roundingMode: 'raw',
    });
  }, [assignments, detail, participants, unassignedItems.length]);

  const split = rawSplit
    ? roundIncrement > 0
      ? applyRounding(rawSplit, roundIncrement)
      : rawSplit
    : null;

  const changeRoundIncrement = async (next: RoundIncrement) => {
    if (next === roundIncrement || savingMode) return;

    const previous = roundIncrement;
    setRoundIncrement(next);
    setSavingMode(true);
    setModeError('');

    try {
      await updateRoundingPreference(billId, next);
    } catch (error) {
      setRoundIncrement(previous);
      setModeError(getErrorMessage(error));
    } finally {
      setSavingMode(false);
    }
  };

  if (view === 'loading') {
    return (
      <Screen safeTop={false}>
        <SectionTitle title="Pembagian" subtitle="Menghitung total tiap peserta." />
        <Card>
          <View style={styles.loading} accessibilityLabel="Memuat pembagian">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.helper}>Menghitung pembagian...</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (view === 'error' || !detail) {
    return (
      <Screen safeTop={false}>
        <SectionTitle title="Pembagian" />
        <Card title="Tidak dapat dimuat">
          <Notice tone="error" title="Pembagian gagal dimuat" message={loadError} />
          <Button label="Coba lagi" variant="secondary" onPress={() => void load()} />
        </Card>
      </Screen>
    );
  }

  if (participants.length === 0) {
    return (
      <Screen safeTop={false}>
        <SectionTitle title="Pembagian" />
        <Notice
          tone="warning"
          title="Belum ada peserta"
          message="Tambahkan peserta sebelum menghitung pembagian."
        />
        <Button
          label="Tambah peserta"
          variant="secondary"
          onPress={() => navigation.navigate('Participants', { billId })}
        />
      </Screen>
    );
  }

  if (unassignedItems.length > 0) {
    return (
      <Screen safeTop={false}>
        <SectionTitle title="Pembagian" />
        <Notice
          tone="warning"
          title={`${unassignedItems.length} item belum ditugaskan`}
          message="Lengkapi penugasan item terlebih dahulu agar total setiap peserta akurat."
        />
        <Button
          label="Lengkapi item"
          variant="secondary"
          onPress={() => navigation.navigate('AssignItems', { billId })}
        />
      </Screen>
    );
  }

  if (!split) return null;

  const reconciliation = split.participants.reduce(
    (sum, participant) => sum + participant.reconciliation,
    0,
  );
  const handleCopy = async (text: string) => {
    const copied = await copyShareText(text);
    if (copied) Vibration.vibrate(10);
    setActionMessage(
      copied
        ? {
            tone: 'success',
            title: 'Tersalin',
            message: 'Teks rekap ada di papan klip dan siap ditempel ke WhatsApp.',
          }
        : {
            tone: 'error',
            title: 'Gagal menyalin',
            message: 'Tekan lama pada pratinjau teks untuk menyalin manual.',
          },
    );
  };

  const handleShare = async (text: string) => {
    const outcome = await shareShareText(text);
    if (outcome.status === 'shared') {
      Vibration.vibrate(12);
      void updateBillStatus(billId, 'shared').catch(() => undefined);
      setDetail((current) =>
        current
          ? { ...current, bill: { ...current.bill, status: 'shared' } }
          : current,
      );
      setActionMessage({
        tone: 'success',
        title: 'Siap dibagikan',
        message: 'Teks sudah dikirim ke aplikasi yang Anda pilih.',
      });
      return;
    }
    if (outcome.status === 'dismissed') {
      setActionMessage({
        tone: 'info',
        title: 'Dibatalkan',
        message: 'Tidak ada teks yang dibagikan.',
      });
      return;
    }

    const copied = await copyShareText(text);
    setActionMessage({
      tone: 'warning',
      title: 'Berbagi gagal',
      message: copied
        ? 'Teks sudah disalin; tempel manual di WhatsApp.'
        : 'Salin manual dari pratinjau teks di atas.',
    });
  };

  const totalMismatch =
    split.mode === 'raw' && split.computedTotal !== split.billTotal;
  const shareText = buildShareText({
    title: detail.bill.title,
    billDate: detail.bill.billDate,
    billTotal: detail.bill.total,
    participants: split.participants.map((participant) => ({
      name: participant.name,
      total: participant.total,
    })),
    mode: split.mode,
    roundingDifference: split.roundingDifference,
    roundIncrement,
    paymentNote,
  });

  return (
    <Screen safeTop={false}
      header={<Stepper steps={['Struk', 'Peserta', 'Bagi']} current={2} />}
      contentStyle={styles.content}
      footer={
        <StickyActionBar>
          <Button
            label="Salin Ringkasan untuk WhatsApp"
            onPress={() => void handleCopy(shareText)}
          />
          <Button
            label="Bagikan"
            variant="secondary"
            onPress={() => void handleShare(shareText)}
          />
        </StickyActionBar>
      }
    >
      <SectionTitle
        title="Ringkasan Tagihan"
        subtitle="Total tiap peserta sudah termasuk diskon, layanan, dan pajak."
      />

      <Card title={detail.bill.title ?? 'Tagihan tanpa nama'}>
        <View style={styles.metaRow}>
          <Text style={styles.date}>{formatDateID(detail.bill.billDate)}</Text>
          <Badge
            label={
              detail.bill.status === 'draft'
                ? 'Draf'
                : detail.bill.status === 'ready'
                  ? 'Siap'
                  : 'Dibagikan'
            }
            tone={detail.bill.status === 'draft' ? 'warning' : 'success'}
          />
        </View>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total tagihan</Text>
          <Text style={styles.totalValue} testID="summary-bill-total">
            {formatIDR(detail.bill.total)}
          </Text>
        </View>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Jumlah bagian peserta</Text>
          <Text style={styles.totalValue}>{formatIDR(split.computedTotal)}</Text>
        </View>
      </Card>

      <Card title="Tampilan nominal">
        <SegmentedControl
          options={[
            { label: 'Eksak', value: '0' },
            { label: 'Rp 100', value: '100' },
            { label: 'Rp 500', value: '500' },
            { label: 'Rp 1.000', value: '1000' },
          ]}
          value={String(roundIncrement)}
          onChange={(value) =>
            void changeRoundIncrement(Number(value) as RoundIncrement)
          }
          disabled={savingMode}
        />
        <Text style={styles.helper}>
          Mode bulat membulatkan total tiap peserta ke atas ke kelipatan yang dipilih.
        </Text>
        {savingMode ? <Text style={styles.helper}>Menyimpan pilihan...</Text> : null}
        {modeError ? (
          <Notice tone="error" title="Mode gagal disimpan" message={modeError} />
        ) : null}
      </Card>

      {split.mode === 'round' ? (
        <View style={styles.roundingBanner}>
          <Ionicons name="information-circle-outline" size={16} color={colors.accentPressed} />
          <Text style={styles.roundingText}>
            Total terkumpul {formatIDR(split.computedTotal)} · Selisih pembulatan{' '}
            {split.roundingDifference >= 0 ? '+' : ''}
            {formatIDR(split.roundingDifference)}
          </Text>
        </View>
      ) : null}

      {reconciliation !== 0 ? (
        <Notice
          tone="info"
          title="Total manual disesuaikan"
          message={`Selisih ${formatIDR(
            Math.abs(reconciliation),
          )} dibebankan ke peserta dengan pesanan terbesar agar jumlah sama dengan total tagihan.`}
        />
      ) : null}

      {totalMismatch ? (
        <Notice
          tone="warning"
          title="Total tidak cocok"
          message={`Jumlah bagian ${formatIDR(
            split.computedTotal,
          )} berbeda dari total tagihan ${formatIDR(split.billTotal)}.`}
        />
      ) : null}

      {split.participants.map((participant) => (
        <ParticipantCard
          key={participant.participantId}
          participant={participant}
          expanded={expandedId === participant.participantId}
          onToggle={() => {
            animateNextLayout();
            setExpandedId((current) =>
              current === participant.participantId
                ? null
                : participant.participantId,
            );
          }}
        />
      ))}

      <Card title="Pratinjau WhatsApp">
        <Text selectable style={styles.shareText} testID="share-text">
          {shareText}
        </Text>
        {actionMessage ? (
          <Notice
            tone={actionMessage.tone}
            title={actionMessage.title}
            message={actionMessage.message}
          />
        ) : null}
      </Card>

      <Text style={styles.footer}>
        Subtotal item {formatIDR(split.subtotal)} · diskon {formatIDR(split.discount)} · layanan{' '}
        {formatIDR(split.serviceCharge)} · pajak {formatIDR(split.tax)}.
      </Text>
      <Text style={styles.buildTag}>Build {APP_BUILD}</Text>
    </Screen>
  );
}

function ParticipantCard({
  participant,
  expanded,
  onToggle,
}: {
  participant: SplitParticipantResult;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${participant.name}, total ${formatIDR(
          participant.total,
        )}. ${expanded ? 'Tutup rincian' : 'Buka rincian'}`}
        onPress={onToggle}
        style={styles.participantHeader}
      >
        <View style={styles.participantNameBox}>
          <View style={styles.participantIdentity}>
            <Avatar name={participant.name} size={38} />
            <View style={styles.participantText}>
              <Text style={styles.participantName}>{participant.name}</Text>
              <Text style={styles.participantHint}>
                {expanded ? 'Tutup rincian' : 'Lihat rincian'}
              </Text>
            </View>
          </View>
        </View>
        <Text style={styles.participantTotal}>{formatIDR(participant.total)}</Text>
      </Pressable>

      {expanded ? (
        <View style={styles.breakdown}>
          <BreakdownRow label="Dasar pesanan" value={formatIDR(participant.base)} />
          <BreakdownRow
            label="Diskon"
            value={participant.discount > 0 ? `- ${formatIDR(participant.discount)}` : formatIDR(0)}
          />
          <BreakdownRow label="Biaya layanan" value={formatIDR(participant.serviceCharge)} />
          <BreakdownRow label="Pajak" value={formatIDR(participant.tax)} />
          {participant.reconciliation !== 0 ? (
            <BreakdownRow
              label="Penyesuaian total"
              value={formatIDR(participant.reconciliation)}
            />
          ) : null}
          {participant.rounding !== 0 ? (
            <BreakdownRow label="Pembulatan" value={formatIDR(participant.rounding)} />
          ) : null}
          <View style={styles.breakdownDivider} />
          <BreakdownRow label="Total" value={formatIDR(participant.total)} emphasis />
          {participant.itemShares.length > 0 ? (
            <View style={styles.itemShares}>
              <Text style={styles.itemSharesTitle}>Pesanan</Text>
              {participant.itemShares.map((share) => (
                <Text key={`${participant.participantId}-${share.itemId}`} style={styles.itemShare}>
                  {share.itemName}: {formatIDR(share.amount)}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

function BreakdownRow({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.breakdownRow}>
      <Text style={[styles.breakdownLabel, emphasis ? styles.emphasis : null]}>{label}</Text>
      <Text style={[styles.breakdownValue, emphasis ? styles.emphasis : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.md,
  },
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  helper: {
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
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  totalLabel: {
    fontSize: typography.small,
    color: colors.textMuted,
  },
  totalValue: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  roundingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  roundingText: {
    flex: 1,
    fontSize: typography.tiny,
    color: colors.accentPressed,
    fontWeight: '600',
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeButton: {
    flex: 1,
  },
  participantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 48,
  },
  participantNameBox: {
    flex: 1,
    gap: spacing.xs,
  },
  participantIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  participantText: {
    flex: 1,
    gap: 2,
  },
  participantName: {
    fontSize: typography.subheading,
    fontWeight: '700',
    color: colors.text,
  },
  participantHint: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  participantTotal: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  breakdown: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 26,
  },
  breakdownLabel: {
    fontSize: typography.small,
    color: colors.textMuted,
  },
  breakdownValue: {
    fontSize: typography.small,
    color: colors.text,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  emphasis: {
    fontSize: typography.body,
    color: colors.text,
    fontWeight: '800',
  },
  breakdownDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  itemShares: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  itemSharesTitle: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.textMuted,
  },
  itemShare: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  shareActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  shareButton: {
    flex: 1,
  },
  shareText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: typography.small,
    lineHeight: 21,
    color: colors.text,
  },
  footer: {
    fontSize: typography.tiny,
    lineHeight: 18,
    color: colors.textMuted,
  },
  buildTag: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
