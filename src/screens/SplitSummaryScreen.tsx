import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  Vibration,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
import { exportShareCardPng, isShareCardSupported } from '../lib/shareCard';
import { buildSharedBillUrl, getBillShareConfig } from '../lib/sharedBills';
import { buildShareText, type ShareDetailMode } from '../lib/shareText';
import {
  calculateSplit,
  type SplitParticipantResult,
} from '../lib/split';
import type { Participant, RoundIncrement } from '../lib/types';
import { colors, radii, shadows, spacing, typography } from '../theme';

type SplitSummaryScreenProps = {
  route: { params: { billId: string } };
  navigation: {
    navigate: (
      screen: 'AssignItems' | 'Participants',
      params: { billId: string },
    ) => void;
  };
};

type ActionFeedback = {
  tone: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message: string;
};

export function SplitSummaryScreen({ route, navigation }: SplitSummaryScreenProps) {
  const { billId } = route.params;
  const insets = useSafeAreaInsets();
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
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [includeLink, setIncludeLink] = useState(true);
  const [detailMode, setDetailMode] = useState<ShareDetailMode>('ringkas');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [exportingImage, setExportingImage] = useState(false);
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [actionMessage, setActionMessage] = useState<ActionFeedback | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const showFeedback = (feedback: ActionFeedback, copied = false) => {
    setActionMessage(feedback);
    setCopiedRecently(copied);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setCopiedRecently(false);
    }, 2200);
  };

  const load = useCallback(async () => {
    setView('loading');
    try {
      const [billDetail, participantList, assignmentMap, settings, shareConfig] =
        await Promise.all([
          getBillDetail(billId),
          getParticipants(billId),
          getItemAssignments(billId),
          getSettings(),
          getBillShareConfig(billId).catch(() => null),
        ]);
      setDetail(billDetail);
      setParticipants(participantList);
      setAssignments(assignmentMap);
      setRoundIncrement(
        billDetail.bill.roundIncrement ?? settings.defaultRoundIncrement,
      );
      setPaymentNote(settings.paymentNote);
      setShareUrl(
        shareConfig?.shareEnabled && shareConfig.shareToken
          ? buildSharedBillUrl(shareConfig.shareToken)
          : null,
      );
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
  const totalMismatch =
    split.mode === 'raw' && split.computedTotal !== split.billTotal;
  const activeShareUrl = shareUrl && includeLink ? shareUrl : null;

  const shareText = buildShareText({
    title: detail.bill.title,
    billDate: detail.bill.billDate,
    billTotal: detail.bill.total,
    participants: split.participants.map((participant) => ({
      name: participant.name,
      total: participant.total,
      items: participant.itemShares.map((share) => ({
        name: share.itemName,
        amount: share.amount,
      })),
      extraCharges:
        participant.serviceCharge +
        participant.tax -
        participant.discount +
        participant.reconciliation,
      rounding: participant.rounding,
    })),
    mode: split.mode,
    roundingDifference: split.roundingDifference,
    roundIncrement,
    paymentNote,
    detailMode,
    shareUrl: activeShareUrl,
  });

  const handleCopy = async (text: string, title = 'Tersalin', message = 'Teks rekap siap ditempel ke WhatsApp.') => {
    const copied = await copyShareText(text);
    if (copied) Vibration.vibrate(10);
    showFeedback(
      copied
        ? { tone: 'success', title, message }
        : {
            tone: 'error',
            title: 'Gagal menyalin',
            message: 'Buka pratinjau pesan lalu salin manual.',
          },
      copied,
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
      showFeedback({
        tone: 'success',
        title: 'Siap dibagikan',
        message: 'Teks sudah dikirim ke aplikasi yang Anda pilih.',
      });
      return;
    }
    if (outcome.status === 'dismissed') {
      showFeedback({
        tone: 'info',
        title: 'Dibatalkan',
        message: 'Tidak ada teks yang dibagikan.',
      });
      return;
    }

    const copied = await copyShareText(text);
    showFeedback({
      tone: 'warning',
      title: 'Berbagi gagal',
      message: copied
        ? 'Teks sudah disalin; tempel manual di WhatsApp.'
        : 'Salin manual dari pratinjau pesan di atas.',
    });
  };

  const handleExportImage = async () => {
    if (exportingImage) return;
    setExportingImage(true);
    try {
      const outcome = await exportShareCardPng({
        title: detail.bill.title,
        billDate: detail.bill.billDate,
        computedTotal: split.computedTotal,
        roundingIncrement: split.mode === 'round' ? roundIncrement : 0,
        roundingDifference: split.roundingDifference,
        participants: split.participants.map((p) => ({
          name: p.name,
          total: p.total,
          items: p.itemShares.map((share) => ({
            name: share.itemName,
            amount: share.amount,
          })),
          extraCharges:
            p.serviceCharge + p.tax - p.discount + p.reconciliation,
          rounding: p.rounding,
        })),
        detailMode,
        paymentNote,
        shareUrl: activeShareUrl,
        billBreakdown: {
          subtotal: split.subtotal,
          discount: split.discount,
          serviceCharge: split.serviceCharge,
          tax: split.tax,
        },
      });

      if (outcome.status === 'shared') {
        void updateBillStatus(billId, 'shared').catch(() => undefined);
        showFeedback({
          tone: 'success',
          title: 'Gambar dibagikan',
          message: 'Kartu rekap PNG siap dikirim.',
        });
      } else if (outcome.status === 'downloaded') {
        showFeedback({
          tone: 'success',
          title: 'Gambar diunduh',
          message: 'Kartu rekap PNG tersimpan dan siap dikirim ke WA.',
        });
      } else {
        showFeedback({
          tone: 'warning',
          title: 'Ekspor gambar',
          message: outcome.message ?? 'Kartu PNG belum dapat dibuat.',
        });
      }
    } finally {
      setExportingImage(false);
    }
  };

  return (
    <Screen
      safeTop={false}
      header={<Stepper steps={['Struk', 'Peserta', 'Bagi']} current={2} />}
      contentStyle={styles.content}
      footer={
        <StickyActionBar>
          {actionMessage ? (
            <Notice
              tone={actionMessage.tone}
              title={actionMessage.title}
              message={actionMessage.message}
            />
          ) : null}
          <View style={styles.footerRow}>
            <Button
              label="Bagikan"
              variant="secondary"
              onPress={() => setShareSheetOpen(true)}
              style={styles.footerSecondary}
            />
            <Button
              label={copiedRecently ? 'Tersalin ✓' : 'Salin WA'}
              onPress={() => void handleCopy(shareText)}
              style={styles.footerPrimary}
            />
          </View>
        </StickyActionBar>
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerTitleBox}>
          <SectionTitle
            title="Ringkasan Tagihan"
            subtitle="Sudah termasuk diskon, layanan, dan pajak."
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit bagi pesanan"
          onPress={() => navigation.navigate('AssignItems', { billId })}
          style={styles.editPill}
        >
          <Text style={styles.editPillText}>Edit bagi</Text>
        </Pressable>
      </View>

      {/* Combined Hero Card + Pembulatan */}
      <Card style={styles.heroCard}>
        <View style={styles.metaRow}>
          <View style={styles.billTitleBox}>
            <Text numberOfLines={1} style={styles.billTitle}>
              {detail.bill.title ?? 'Tagihan tanpa nama'}
            </Text>
            <Text style={styles.date}>
              {formatDateID(detail.bill.billDate)} · {split.participants.length} peserta
            </Text>
          </View>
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

        <View style={styles.heroTotalRow}>
          <Text style={styles.heroTotal} testID="summary-bill-total">
            {formatIDR(detail.bill.total)}
          </Text>
          {split.mode === 'round' ? (
            <Text style={styles.heroSubTotal}>
              Terkumpul {formatIDR(split.computedTotal)}
            </Text>
          ) : null}
        </View>

        <View style={styles.roundingSection}>
          <View style={styles.roundingHeader}>
            <Text style={styles.roundingLabel}>Pembulatan</Text>
            {split.mode === 'round' ? (
              <Text style={styles.roundingDiff}>
                Total terkumpul {formatIDR(split.computedTotal)} · Selisih pembulatan{' '}
                {split.roundingDifference >= 0 ? '+' : ''}
                {formatIDR(split.roundingDifference)}
              </Text>
            ) : (
              <Text style={styles.roundingHint}>Nominal eksak</Text>
            )}
          </View>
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
          {savingMode ? <Text style={styles.helper}>Menyimpan pilihan...</Text> : null}
          {modeError ? (
            <Notice tone="error" title="Mode gagal disimpan" message={modeError} />
          ) : null}
        </View>
      </Card>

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

      {/* Grouped Participant Card with Accordion */}
      <Card style={styles.peopleCard}>
        {split.participants.map((participant, index) => (
          <View key={participant.participantId}>
            {index > 0 ? <View style={styles.personDivider} /> : null}
            <ParticipantRow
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
          </View>
        ))}
      </Card>

      {/* Compact Format Bagikan Card */}
      <Card style={styles.formatCard}>
        <View style={styles.formatRow}>
          <Text style={styles.formatLabel}>Format pesan</Text>
          <View style={styles.formatToggle}>
            <SegmentedControl
              options={[
                { label: 'Ringkas', value: 'ringkas' },
                { label: 'Lengkap', value: 'lengkap' },
              ]}
              value={detailMode}
              onChange={(value) => setDetailMode(value as ShareDetailMode)}
            />
          </View>
        </View>

        {shareUrl ? (
          <View style={styles.linkToggleRow}>
            <Text style={styles.linkToggleLabel}>Sertakan link sharing interaktif</Text>
            <Switch
              accessibilityLabel="Sertakan link sharing interaktif"
              value={includeLink}
              onValueChange={setIncludeLink}
              trackColor={{ false: colors.border, true: colors.accent }}
            />
          </View>
        ) : null}
      </Card>

      {/* Collapsible Pratinjau WhatsApp */}
      <Card style={styles.previewCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: previewOpen }}
          onPress={() => {
            animateNextLayout();
            setPreviewOpen((current) => !current);
          }}
          style={styles.previewHeader}
        >
          <Text style={styles.previewTitle}>Pratinjau pesan WhatsApp</Text>
          <Ionicons
            name={previewOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
          />
        </Pressable>

        {previewOpen ? (
          <Text selectable style={styles.shareText} testID="share-text">
            {shareText}
          </Text>
        ) : null}
      </Card>

      <Text style={styles.footer}>
        Subtotal item {formatIDR(split.subtotal)} · diskon {formatIDR(split.discount)} · layanan{' '}
        {formatIDR(split.serviceCharge)} · pajak {formatIDR(split.tax)}.
      </Text>
      <Text style={styles.buildTag}>Build {APP_BUILD}</Text>

      {/* Floating Share Action Sheet */}
      <Modal
        visible={shareSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setShareSheetOpen(false)}
      >
        <View
          style={[
            styles.sheetRoot,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
        >
          <Pressable
            style={styles.sheetBackdrop}
            accessibilityLabel="Tutup menu bagikan"
            onPress={() => setShareSheetOpen(false)}
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Bagikan Tagihan</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                onPress={() => setShareSheetOpen(false)}
                style={styles.sheetClose}
              >
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kirim teks rekap"
              onPress={() => {
                setShareSheetOpen(false);
                void handleShare(shareText);
              }}
              style={({ pressed }) => [styles.sheetItem, pressed ? styles.sheetItemPressed : null]}
            >
              <Ionicons name="chatbubble-outline" size={20} color={colors.text} />
              <View style={styles.sheetItemText}>
                <Text style={styles.sheetItemLabel}>Kirim teks rekap (WhatsApp)</Text>
                <Text style={styles.sheetItemSub}>
                  Format {detailMode === 'lengkap' ? 'lengkap dengan item' : 'ringkas'}
                </Text>
              </View>
            </Pressable>

            {isShareCardSupported ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Simpan kartu gambar PNG"
                disabled={exportingImage}
                onPress={() => {
                  setShareSheetOpen(false);
                  void handleExportImage();
                }}
                style={({ pressed }) => [
                  styles.sheetItem,
                  pressed ? styles.sheetItemPressed : null,
                ]}
              >
                <Ionicons name="image-outline" size={20} color={colors.accentPressed} />
                <View style={styles.sheetItemText}>
                  <Text style={styles.sheetItemLabel}>Simpan / kirim kartu gambar (PNG)</Text>
                  <Text style={styles.sheetItemSub}>
                    Tampilan rapi seperti struk untuk grup WA
                  </Text>
                </View>
              </Pressable>
            ) : null}

            {shareUrl ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Salin link sharing"
                onPress={() => {
                  setShareSheetOpen(false);
                  void handleCopy(
                    shareUrl,
                    'Link tersalin',
                    'Link sharing interaktif siap dikirim ke teman.',
                  );
                }}
                style={({ pressed }) => [
                  styles.sheetItem,
                  pressed ? styles.sheetItemPressed : null,
                ]}
              >
                <Ionicons name="link-outline" size={20} color={colors.text} />
                <View style={styles.sheetItemText}>
                  <Text style={styles.sheetItemLabel}>Salin link sharing interaktif</Text>
                  <Text numberOfLines={1} style={styles.sheetItemSub}>
                    {shareUrl.replace(/^https?:\/\//, '')}
                  </Text>
                </View>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function ParticipantRow({
  participant,
  expanded,
  onToggle,
}: {
  participant: SplitParticipantResult;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={styles.participantBlock}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${participant.name}, total ${formatIDR(
          participant.total,
        )}. ${expanded ? 'Tutup rincian' : 'Buka rincian'}`}
        onPress={onToggle}
        style={styles.participantHeader}
      >
        <View style={styles.participantIdentity}>
          <Avatar name={participant.name} size={34} />
          <Text numberOfLines={1} style={styles.participantName}>
            {participant.name}
          </Text>
        </View>
        <View style={styles.participantRight}>
          <Text style={styles.participantTotal}>{formatIDR(participant.total)}</Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
          />
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.breakdown}>
          {participant.itemShares.length > 0 ? (
            <View style={styles.itemShares}>
              <Text style={styles.itemSharesTitle}>Pesanan</Text>
              {participant.itemShares.map((share) => (
                <View
                  key={`${participant.participantId}-${share.itemId}`}
                  style={styles.breakdownRow}
                >
                  <Text style={styles.breakdownLabel}>{share.itemName}</Text>
                  <Text style={styles.breakdownValue}>{formatIDR(share.amount)}</Text>
                </View>
              ))}
            </View>
          ) : null}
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
        </View>
      ) : null}
    </View>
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
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerTitleBox: {
    flex: 1,
    minWidth: 0,
  },
  editPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginTop: spacing.xs,
  },
  editPillText: {
    fontSize: typography.tiny,
    fontWeight: '800',
    color: colors.accentPressed,
  },
  heroCard: {
    gap: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  billTitleBox: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  billTitle: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
  },
  date: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  heroTotalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroTotal: {
    fontSize: typography.title,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  heroSubTotal: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.accentPressed,
    fontVariant: ['tabular-nums'],
  },
  roundingSection: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  roundingHeader: {
    gap: 2,
  },
  roundingLabel: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  roundingDiff: {
    fontSize: typography.tiny,
    fontWeight: '600',
    color: colors.accentPressed,
  },
  roundingHint: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  peopleCard: {
    paddingVertical: spacing.xs,
    gap: 0,
  },
  personDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  participantBlock: {
    paddingVertical: spacing.sm,
  },
  participantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 46,
  },
  participantIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  participantName: {
    flexShrink: 1,
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  participantRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  participantTotal: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  breakdown: {
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 24,
  },
  breakdownLabel: {
    flex: 1,
    minWidth: 0,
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
    gap: 2,
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: spacing.xs,
  },
  itemSharesTitle: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.textMuted,
  },
  formatCard: {
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  formatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  formatLabel: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  formatToggle: {
    flex: 1,
    maxWidth: 210,
  },
  linkToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  linkToggleLabel: {
    flex: 1,
    fontSize: typography.tiny,
    fontWeight: '600',
    color: colors.textMuted,
  },
  previewCard: {
    paddingVertical: spacing.md,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 32,
  },
  previewTitle: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  shareText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: typography.small,
    lineHeight: 21,
    color: colors.text,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  footerSecondary: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing.sm,
  },
  footerPrimary: {
    flex: 1.5,
    minWidth: 0,
    paddingHorizontal: spacing.sm,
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
    minHeight: 52,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  sheetItemPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  sheetItemText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  sheetItemLabel: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  sheetItemSub: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
});
