import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen, CONTENT_MAX_WIDTH } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import { Avatar } from '../components/ui/Avatar';
import { Money } from '../components/ui/Money';
import { Stepper } from '../components/ui/Stepper';
import { StickyActionBar } from '../components/ui/StickyActionBar';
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
import { formatIDR } from '../lib/format';
import { animateNextLayout } from '../lib/layout';
import { getParticipants } from '../lib/participants';
import type { BillItem, Participant } from '../lib/types';
import { colors, radii, shadows, spacing, typography } from '../theme';

type AssignItemsScreenProps = {
  route: { params: { billId: string } };
  navigation: {
    navigate: (
      screen: 'SplitSummary' | 'EditItems',
      params: { billId: string },
    ) => void;
  };
};

export function AssignItemsScreen({ route, navigation }: AssignItemsScreenProps) {
  const { billId } = route.params;
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const stackFilter = width < 480;
  const [view, setView] = useState<'loading' | 'ready' | 'error'>('loading');
  const [detail, setDetail] = useState<BillDetail | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [assignmentMap, setAssignmentMap] = useState<Record<string, string[]>>({});
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [pickerItemId, setPickerItemId] = useState<string | null>(null);
  const [pickerSelection, setPickerSelection] = useState<string[]>([]);
  const [quickAssignId, setQuickAssignId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unassigned'>('all');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveDetail, setSaveDetail] = useState('');
  const [saveHeading, setSaveHeading] = useState('Penugasan gagal disimpan');
  const [queued, setQueued] = useState(false);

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
  const quickParticipant = participants.find((p) => p.id === quickAssignId) ?? null;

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
  const assignedCount = detail ? detail.items.length - unassignedCount : 0;

  const updateAssignment = (itemId: string, participantIds: string[]) => {
    setAssignmentMap((current) => {
      const next = { ...current };
      if (participantIds.length === 0) delete next[itemId];
      else next[itemId] = participantIds;
      return next;
    });
    setDirty(true);
    animateNextLayout();
  };

  const openPicker = (item: BillItem) => {
    if (quickAssignId) {
      const current = assignmentMap[item.id] ?? [];
      const next = current.includes(quickAssignId)
        ? current.filter((id) => id !== quickAssignId)
        : [...current, quickAssignId];
      updateAssignment(item.id, next);
      Vibration.vibrate(8);
      return;
    }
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
    updateAssignment(pickerItemId, pickerSelection);
    closePicker();
  };

  const assignAllToItem = (item: BillItem) => {
    updateAssignment(
      item.id,
      participants.map((participant) => participant.id),
    );
    Vibration.vibrate(8);
  };

  const openNextUnassigned = () => {
    if (unassignedItems.length > 0) openPicker(unassignedItems[0]);
  };

  const handleSaveAndCalculate = async () => {
    if (!detail || saving) return;
    if (participants.length < 2) {
      setSaveError('Tambahkan minimal dua peserta sebelum menghitung.');
      return;
    }
    if (unassignedCount > 0) {
      setSaveError(`${unassignedCount} item belum ditugaskan.`);
      return;
    }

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
      await updateBillStatus(detail.bill.id, 'ready').catch(() => undefined);
      setSaving(false);
      setDirty(false);
      navigation.navigate('SplitSummary', { billId });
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
      <Screen safeTop={false} header={<Stepper steps={['Struk', 'Peserta', 'Bagi']} current={1} />}>
        <SectionTitle title="Bagi Pesanan" subtitle="Memuat item dan peserta." />
        <Card>
          <View style={styles.loading} accessibilityLabel="Memuat penugasan item">
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={styles.helper}>Memuat penugasan...</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (view === 'error' || !detail) {
    return (
      <Screen safeTop={false} header={<Stepper steps={['Struk', 'Peserta', 'Bagi']} current={1} />}>
        <SectionTitle title="Bagi Pesanan" />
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
    <Screen safeTop={false}
      contentStyle={styles.content}
      header={
        <View>
          <Stepper steps={['Struk', 'Peserta', 'Bagi']} current={1} />
          <View style={[styles.quickBar, compact ? styles.quickBarCompact : null]}>
            <View style={styles.quickBarHeader}>
              <Text style={styles.quickBarTitle}>
                {quickParticipant
                  ? `Quick assign: ${quickParticipant.name}`
                  : 'Ketuk nama untuk quick-assign'}
              </Text>
              {quickParticipant ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Selesai quick assign"
                  onPress={() => setQuickAssignId(null)}
                >
                  <Text style={styles.quickDone}>Selesai</Text>
                </Pressable>
              ) : null}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickPeople}
            >
              {participants.length === 0 ? (
                <Text style={styles.helper}>Belum ada peserta.</Text>
              ) : (
                participants.map((participant) => {
                  const active = participant.id === quickAssignId;
                  return (
                    <Pressable
                      key={participant.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Quick assign ${participant.name}`}
                      onPress={() =>
                        setQuickAssignId((current) =>
                          current === participant.id ? null : participant.id,
                        )
                      }
                      style={styles.quickPerson}
                    >
                      <View
                        style={[
                          styles.quickAvatarRing,
                          active ? styles.quickAvatarActive : null,
                        ]}
                      >
                        <Avatar name={participant.name} size={36} />
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.quickPersonName,
                          active ? styles.quickPersonActive : null,
                        ]}
                      >
                        {participant.name}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      }
      footer={
        <StickyActionBar>
          <View style={styles.progressInfo}>
            <Ionicons
              name={unassignedCount === 0 ? 'checkmark-circle' : 'ellipse-outline'}
              size={16}
              color={unassignedCount === 0 ? colors.accent : colors.warning}
            />
            <Text style={styles.progressText}>
              {assignedCount} dari {detail.items.length} item sudah terbagi
            </Text>
          </View>
          <Button
            label={queued ? 'Coba simpan & hitung' : 'Simpan & Hitung Ringkasan'}
            loading={saving}
            disabled={unassignedCount > 0 || participants.length < 2}
            onPress={() => void handleSaveAndCalculate()}
          />
        </StickyActionBar>
      }
    >
      <SectionTitle
        title="Bagi Pesanan"
        subtitle="Ketuk nama di atas lalu ketuk item, atau ketuk item untuk memilih beberapa orang."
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
            <Badge label={`${unassignedCount} item belum ditugaskan`} tone="warning" />
          ) : (
            <Badge label="Semua item sudah ditugaskan" tone="success" />
          )}
          <Text style={styles.helper}>{detail.items.length} item total</Text>
        </View>
        <View style={[styles.filterRow, stackFilter ? styles.filterRowStack : null]}>
          <Button
            label="Semua item"
            variant={filter === 'all' ? 'primary' : 'secondary'}
            onPress={() => setFilter('all')}
            style={stackFilter ? undefined : styles.filterButton}
          />
          <Button
            label={`Belum ditugaskan (${unassignedCount})`}
            variant={filter === 'unassigned' ? 'primary' : 'secondary'}
            onPress={() => setFilter('unassigned')}
            style={stackFilter ? undefined : styles.filterButton}
          />
        </View>
        <Button
          label="Lengkapi berikutnya"
          variant="secondary"
          disabled={unassignedCount === 0}
          onPress={openNextUnassigned}
        />
      </Card>

      {visibleItems.length === 0 ? (
        <Notice
          tone="success"
          title="Semua item sudah ditugaskan"
          message={
            filter === 'unassigned'
              ? 'Tidak ada item yang tersisa.'
              : 'Belum ada item pada tagihan ini.'
          }
        />
      ) : (
        visibleItems.map((item) => {
          const names = assignedNames(item);
          const perPerson =
            names.length > 0 ? Math.round(item.lineTotal / names.length) : 0;
          return (
            <Pressable
              key={item.id}
              testID={`assign-item-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${
                names.length > 0 ? `dibagi ke ${names.join(', ')}` : 'belum ditugaskan'
              }`}
              onPress={() => openPicker(item)}
              style={({ pressed }) => [
                styles.itemCard,
                names.length === 0 ? styles.itemCardUnassigned : null,
                pressed ? styles.itemCardPressed : null,
              ]}
            >
              <View style={styles.itemTop}>
                <View style={styles.itemText}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemMeta}>
                    {item.qty} x {formatIDR(item.unitPrice)}
                  </Text>
                </View>
                <Money value={item.lineTotal} size={15} weight="800" />
              </View>

              <View style={styles.itemBottom}>
                {names.length === 0 ? (
                  <Badge label="Belum ditugaskan" tone="warning" />
                ) : (
                  <View style={styles.assigneeRow}>
                    <View style={styles.avatarStack}>
                      {names.slice(0, 4).map((name, index) => (
                        <View
                          key={`${item.id}-${name}-${index}`}
                          style={[styles.avatarWrap, index > 0 ? styles.avatarOverlap : null]}
                        >
                          <Avatar name={name} size={24} />
                        </View>
                      ))}
                    </View>
                    {names.length > 1 ? (
                      <Badge
                        label={`Dibagi ${names.length} orang · @${formatIDR(perPerson)}`}
                        tone="success"
                      />
                    ) : null}
                  </View>
                )}
                <View style={styles.itemActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Bagi rata semua item ${item.name}`}
                    onPress={() => assignAllToItem(item)}
                    style={styles.itemAction}
                  >
                    <Ionicons name="people-outline" size={14} color={colors.accentPressed} />
                    <Text style={styles.itemActionText}>Bagi Rata Semua</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit item ${item.name}`}
                    onPress={() => navigation.navigate('EditItems', { billId })}
                    style={styles.iconAction}
                  >
                    <Ionicons name="create-outline" size={16} color={colors.textMuted} />
                  </Pressable>
                </View>
              </View>
            </Pressable>
          );
        })
      )}

      {dirty ? (
        <Notice
          tone="info"
          title="Belum disimpan"
          message="Tekan Simpan & Hitung Ringkasan untuk menyimpan dan melanjutkan."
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
                        <Avatar name={participant.name} size={30} />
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
  content: {
    paddingBottom: spacing.lg,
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
  quickBar: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  quickBarCompact: {
    paddingHorizontal: spacing.lg,
  },
  quickBarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickBarTitle: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.textMuted,
  },
  quickDone: {
    fontSize: typography.tiny,
    fontWeight: '800',
    color: colors.accentPressed,
  },
  quickPeople: {
    gap: spacing.md,
    alignItems: 'center',
  },
  quickPerson: {
    width: 56,
    alignItems: 'center',
    gap: 4,
  },
  quickAvatarRing: {
    padding: 2,
    borderRadius: 99,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  quickAvatarActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  quickPersonName: {
    maxWidth: 56,
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600',
  },
  quickPersonActive: {
    color: colors.accentPressed,
    fontWeight: '800',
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
  filterRowStack: {
    flexDirection: 'column',
  },
  filterButton: {
    flex: 1,
  },
  itemCard: {
    ...shadows.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  itemCardUnassigned: {
    borderStyle: 'dashed',
    borderColor: '#FCD34D',
    backgroundColor: '#FFFDF5',
  },
  itemCardPressed: {
    opacity: 0.82,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemText: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  itemMeta: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  itemBottom: {
    gap: spacing.sm,
  },
  assigneeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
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
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.xs,
  },
  itemActionText: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.accentPressed,
  },
  iconAction: {
    padding: spacing.xs,
  },
  progressInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  progressText: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    fontWeight: '600',
  },
  saveError: {
    gap: spacing.xs,
  },
  errorDetail: {
    fontSize: typography.tiny,
    color: colors.textMuted,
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
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheet: {
    maxHeight: '82%',
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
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
    backgroundColor: colors.accent,
    borderColor: colors.accent,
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
