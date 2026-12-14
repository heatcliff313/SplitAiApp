import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import {
  getItemAssignments,
  syncItemAssignments,
  type ItemAssignmentState,
} from '../lib/assignments';
import {
  clearAssignmentDraft,
  getAssignmentDraft,
  saveAssignmentDraft,
} from '../lib/assignmentDrafts';
import {
  getBillDetail,
  updateBillStatus,
  type BillDetail,
} from '../lib/bills';
import { describeError, errorTitle, getErrorMessage, isNetworkError } from '../lib/errors';
import { APP_BUILD } from '../lib/env';
import { formatIDR } from '../lib/format';
import { getParticipants } from '../lib/participants';
import type { BillItem, Participant } from '../lib/types';
import { colors, radii, spacing, typography } from '../theme';

type AssignItemsScreenProps = {
  route: { params: { billId: string } };
  navigation: {
    goBack: () => void;
    navigate: (screen: 'SplitSummary', params: { billId: string }) => void;
  };
};

export function AssignItemsScreen({ route, navigation }: AssignItemsScreenProps) {
  const { billId } = route.params;
  const [view, setView] = useState<'loading' | 'ready' | 'error'>('loading');
  const [detail, setDetail] = useState<BillDetail | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [assignmentMap, setAssignmentMap] = useState<Record<string, string[]>>({});
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [pickerItemId, setPickerItemId] = useState<string | null>(null);
  const [pickerSelection, setPickerSelection] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveDetail, setSaveDetail] = useState('');
  const [saveHeading, setSaveHeading] = useState('Penugasan gagal disimpan');
  const [queued, setQueued] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unassigned'>('all');

  const load = useCallback(async () => {
    setView('loading');
    try {
      const [billDetail, participantList, assignments, draft] = await Promise.all([
        getBillDetail(billId),
        getParticipants(billId),
        getItemAssignments(billId),
        getAssignmentDraft(billId),
      ]);

      const map = draft
        ? Object.fromEntries(
            draft.assignments.map((assignment) => [
              assignment.itemId,
              assignment.participantIds,
            ]),
          )
        : assignments;

      setDetail(billDetail);
      setParticipants(participantList);
      setAssignmentMap(map);
      setDraftLoaded(Boolean(draft));
      setDirty(false);
      setView('ready');
    } catch (error) {
      setLoadError(getErrorMessage(error));
      setView('error');
    }
  }, [billId]);

  useEffect(() => {
    void load();
  }, [load]);

  const participantName = useMemo(() => {
    const map = new Map<string, string>();
    for (const participant of participants) map.set(participant.id, participant.name);
    return map;
  }, [participants]);

  const pickerItem = detail?.items.find((item) => item.id === pickerItemId) ?? null;

  const assignedNames = (item: BillItem): string[] => {
    const ids = assignmentMap[item.id] ?? [];
    return ids.map((id) => participantName.get(id) ?? 'Peserta');
  };

  const unassignedItems = detail
    ? detail.items.filter((item) => (assignmentMap[item.id]?.length ?? 0) === 0)
    : [];
  const unassignedCount = unassignedItems.length;
  const visibleItems =
    detail && filter === 'unassigned' ? unassignedItems : detail?.items ?? [];
  const calculateReason =
    unassignedCount > 0
      ? `${unassignedCount} item belum ditugaskan.`
      : dirty
        ? 'Simpan penugasan terlebih dahulu.'
        : '';

  const totals = useMemo(() => {
    if (!detail) return [];
    return participants.map((participant) => {
      let total = 0;
      for (const item of detail.items) {
        const ids = assignmentMap[item.id] ?? [];
        if (ids.includes(participant.id) && ids.length > 0) {
          total += item.lineTotal / ids.length;
        }
      }
      return { participant, total: Math.round(total) };
    });
  }, [assignmentMap, detail, participants]);

  const openPicker = (item: BillItem) => {
    setPickerItemId(item.id);
    setPickerSelection(assignmentMap[item.id] ?? []);
  };

  const closePicker = () => {
    setPickerItemId(null);
    setPickerSelection([]);
  };

  const toggleParticipant = (participantId: string) => {
    setPickerSelection((current) =>
      current.includes(participantId)
        ? current.filter((id) => id !== participantId)
        : [...current, participantId],
    );
  };

  const savePicker = () => {
    if (!pickerItemId) return;

    setAssignmentMap((current) => {
      const next = { ...current };
      if (pickerSelection.length === 0) {
        delete next[pickerItemId];
      } else {
        next[pickerItemId] = [...pickerSelection];
      }
      return next;
    });
    setDirty(true);
    closePicker();
  };

  const openNextUnassigned = () => {
    if (unassignedItems.length > 0) openPicker(unassignedItems[0]);
  };

  const handleSave = async () => {
    if (!detail || saving) return;

    setSaveError('');
    setSaveDetail('');
    setQueued(false);
    setSaving(true);

    const assignments: ItemAssignmentState[] = detail.items.map((item) => ({
      itemId: item.id,
      participantIds: assignmentMap[item.id] ?? [],
    }));

    try {
      await syncItemAssignments(detail.bill.id, assignments);
      await clearAssignmentDraft(detail.bill.id);

      const allAssigned = detail.items.every(
        (item) => (assignmentMap[item.id]?.length ?? 0) > 0,
      );
      if (allAssigned && participants.length >= 2) {
        void updateBillStatus(detail.bill.id, 'ready').catch(() => undefined);
      }

      setSaving(false);
      setDirty(false);
      navigation.goBack();
    } catch (error) {
      setSaving(false);
      setSaveError(getErrorMessage(error));
      setSaveDetail(describeError(error));
      setSaveHeading(errorTitle(error));

      if (isNetworkError(error)) {
        try {
          await saveAssignmentDraft(detail.bill.id, assignments);
          setQueued(true);
          setSaveHeading('Menunggu koneksi');
          setSaveError(
            'Koneksi terputus. Penugasan disimpan di perangkat dan akan dicoba lagi saat online.',
          );
        } catch {
          setQueued(false);
        }
      }
    }
  };

  if (view === 'loading') {
    return (
      <Screen>
        <SectionTitle title="Bagikan item" subtitle="Memuat item dan peserta." />
        <Card>
          <View style={styles.loading} accessibilityLabel="Memuat penugasan item">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.helper}>Memuat penugasan...</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (view === 'error' || !detail) {
    return (
      <Screen>
        <SectionTitle title="Bagikan item" />
        <Card title="Tidak dapat dimuat">
          <Notice tone="error" title="Penugasan gagal dimuat" message={loadError} />
          <Button label="Coba lagi" variant="secondary" onPress={() => void load()} />
        </Card>
      </Screen>
    );
  }

  const splitPreview =
    pickerItem && pickerSelection.length > 0
      ? Math.round(pickerItem.lineTotal / pickerSelection.length)
      : 0;

  return (
    <Screen contentStyle={styles.screenContent}>
      <SectionTitle
        title="Bagikan item"
        subtitle="Ketuk item lalu pilih satu atau beberapa peserta. Item bisa dibagi rata."
      />

      {draftLoaded ? (
        <Notice
          tone="warning"
          title="Belum tersinkron"
          message="Penugasan dari sesi offline dimuat. Simpan lagi untuk mengirimkannya."
        />
      ) : null}

      {participants.length === 0 ? (
        <Notice
          tone="warning"
          title="Belum ada peserta"
          message="Tambahkan peserta di layar Peserta sebelum membagikan item."
        />
      ) : null}

      <Card title="Status penugasan">
        <View style={styles.statusRow}>
          {unassignedCount > 0 ? (
            <Badge
              label={`${unassignedCount} item belum ditugaskan`}
              tone="warning"
            />
          ) : (
            <Badge label="Semua item sudah ditugaskan" tone="success" />
          )}
          <Text style={styles.helper}>{detail.items.length} item total</Text>
        </View>
        <View style={styles.filterRow}>
          <Button
            label="Semua item"
            variant={filter === 'all' ? 'primary' : 'secondary'}
            onPress={() => setFilter('all')}
            style={styles.filterButton}
          />
          <Button
            label={`Belum ditugaskan (${unassignedCount})`}
            variant={filter === 'unassigned' ? 'primary' : 'secondary'}
            onPress={() => setFilter('unassigned')}
            style={styles.filterButton}
          />
        </View>
        <Button
          label="Lengkapi berikutnya"
          variant="secondary"
          disabled={unassignedCount === 0}
          onPress={openNextUnassigned}
        />
      </Card>

      <Card title={`Item (${visibleItems.length})`}>
        {visibleItems.length === 0 ? (
          <Text style={styles.helper}>
            {filter === 'unassigned'
              ? 'Semua item sudah ditugaskan.'
              : 'Belum ada item pada tagihan ini.'}
          </Text>
        ) : (
          visibleItems.map((item) => {
            const names = assignedNames(item);
            return (
              <Pressable
                key={item.id}
                testID={`assign-item-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${
                  names.length > 0 ? `dibagi ke ${names.join(', ')}` : 'belum ditugaskan'
                }`}
                onPress={() => openPicker(item)}
                style={({ pressed }) => [styles.itemRow, pressed ? styles.itemRowPressed : null]}
              >
                <View style={styles.itemMain}>
                  <View style={styles.itemTitleRow}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    {names.length === 0 ? (
                      <Badge label="Belum ditugaskan" tone="warning" />
                    ) : null}
                  </View>
                  <Text style={styles.itemMeta}>
                    {item.qty} x {formatIDR(item.unitPrice)}
                  </Text>
                  {names.length > 0 ? (
                    <View style={styles.nameBadges}>
                      {names.map((name) => (
                        <Badge key={`${item.id}-${name}`} label={name} />
                      ))}
                    </View>
                  ) : null}
                </View>
                <Text style={styles.itemTotal}>{formatIDR(item.lineTotal)}</Text>
              </Pressable>
            );
          })
        )}
      </Card>

      <Card title="Total sementara">
        {totals.length === 0 ? (
          <Text style={styles.helper}>Belum ada peserta.</Text>
        ) : (
          totals.map(({ participant, total }) => (
            <View key={participant.id} style={styles.totalRow}>
              <Text style={styles.totalName}>{participant.name}</Text>
              <Text style={styles.totalValue}>{formatIDR(total)}</Text>
            </View>
          ))
        )}
        <Text style={styles.helper}>
          Subtotal sementara, belum termasuk pajak, biaya layanan, dan diskon.
        </Text>
      </Card>

      <Card title="Hitung pembagian">
        {calculateReason ? (
          <Notice
            tone="warning"
            title="Belum siap dihitung"
            message={calculateReason}
          />
        ) : null}
        <Button
          label="Hitung pembagian"
          disabled={Boolean(calculateReason)}
          onPress={() => navigation.navigate('SplitSummary', { billId })}
        />
      </Card>

      {dirty ? (
        <Notice
          tone="info"
          title="Belum disimpan"
          message="Tekan Simpan penugasan agar pembagian item tersimpan."
        />
      ) : null}

      {saveError ? (
        <View style={styles.saveError}>
          <Notice
            tone={queued ? 'warning' : 'error'}
            title={saveHeading}
            message={saveError}
          />
          {saveDetail ? (
            <Text selectable style={styles.errorDetail}>
              Kode: {saveDetail}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Button
        label={queued ? 'Coba simpan' : 'Simpan penugasan'}
        loading={saving}
        disabled={participants.length === 0}
        onPress={() => void handleSave()}
      />
      <Button label="Batal" variant="ghost" onPress={navigation.goBack} />
      <Text style={styles.buildTag}>Build {APP_BUILD}</Text>

      <Modal
        visible={pickerItem !== null}
        transparent
        animationType="slide"
        onRequestClose={closePicker}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.backdrop}
            accessibilityLabel="Tutup pilihan peserta"
            onPress={closePicker}
          />
          <View style={styles.sheet}>
            {pickerItem ? (
              <>
                <Text style={styles.sheetTitle}>{pickerItem.name}</Text>
                <Text style={styles.sheetMeta}>
                  {pickerItem.qty} x {formatIDR(pickerItem.unitPrice)} ·{' '}
                  {formatIDR(pickerItem.lineTotal)}
                </Text>

                <View style={styles.sheetActions}>
                  <Button
                    label="Semua peserta"
                    variant="secondary"
                    onPress={() =>
                      setPickerSelection(participants.map((participant) => participant.id))
                    }
                    style={styles.sheetActionButton}
                  />
                  <Button
                    label="Kosongkan"
                    variant="ghost"
                    onPress={() => setPickerSelection([])}
                    style={styles.sheetActionButton}
                  />
                </View>

                <ScrollView style={styles.sheetList} keyboardShouldPersistTaps="handled">
                  {participants.map((participant) => {
                    const selected = pickerSelection.includes(participant.id);
                    return (
                      <Pressable
                        key={participant.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={`Pilih ${participant.name}`}
                        onPress={() => toggleParticipant(participant.id)}
                        style={styles.optionRow}
                      >
                        <View style={[styles.checkbox, selected ? styles.checkboxOn : null]}>
                          {selected ? <Text style={styles.checkmark}>✓</Text> : null}
                        </View>
                        <Text style={styles.optionName}>{participant.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {pickerSelection.length > 0 ? (
                  <Notice
                    tone="info"
                    title="Dibagi rata"
                    message={`${formatIDR(splitPreview)} per orang untuk ${
                      pickerSelection.length
                    } peserta.`}
                  />
                ) : (
                  <Notice
                    tone="warning"
                    title="Belum ditugaskan"
                    message="Item ini akan ditandai belum ditugaskan."
                  />
                )}

                <Button
                  label="Simpan item"
                  onPress={savePicker}
                  disabled={participants.length === 0}
                />
                <Button label="Batal" variant="ghost" onPress={closePicker} />
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 120,
  },
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  helper: {
    fontSize: typography.small,
    lineHeight: 20,
    color: colors.textMuted,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterButton: {
    flex: 1,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemRowPressed: {
    opacity: 0.7,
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
  nameBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  itemTotal: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 30,
  },
  totalName: {
    fontSize: typography.small,
    color: colors.text,
  },
  totalValue: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  saveError: {
    gap: spacing.xs,
  },
  errorDetail: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  buildTag: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(28, 25, 23, 0.45)',
  },
  sheet: {
    maxHeight: '82%',
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sheetTitle: {
    fontSize: typography.heading,
    fontWeight: '800',
    color: colors.text,
  },
  sheetMeta: {
    fontSize: typography.small,
    color: colors.textMuted,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  sheetActionButton: {
    flex: 1,
  },
  sheetList: {
    maxHeight: 260,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkmark: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: typography.tiny,
  },
  optionName: {
    fontSize: typography.body,
    color: colors.text,
  },
});
