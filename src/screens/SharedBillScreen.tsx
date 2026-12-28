import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { Avatar } from '../components/ui/Avatar';
import { Money } from '../components/ui/Money';
import { getErrorMessage } from '../lib/errors';
import { formatDateID, formatIDR } from '../lib/format';
import { applyRounding } from '../lib/rounding';
import {
  addSharedItem,
  addSharedParticipant,
  getSharedBill,
  getSharedReceiptUrl,
  loadSavedGuestActor,
  saveGuestActor,
  toggleSharedAssignment,
  type SharedBillSnapshot,
} from '../lib/sharedBills';
import { calculateSplit } from '../lib/split';
import { colors, radii, shadows, spacing, typography } from '../theme';

type SharedBillScreenProps = {
  route: { params: { token: string } };
};

function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, '');
}

export function SharedBillScreen({ route }: SharedBillScreenProps) {
  const { token } = route.params;
  const { height } = useWindowDimensions();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [snapshot, setSnapshot] = useState<SharedBillSnapshot | null>(null);
  const [loadError, setLoadError] = useState('');
  const [activeActorId, setActiveActorId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [addingPerson, setAddingPerson] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  // Popup Lihat Struk (lazy fetch hanya saat tombol ditekan)
  const [receiptVisible, setReceiptVisible] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState('');

  // Modal Tambah Item Baru
  const [addItemVisible, setAddItemVisible] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemPrice, setItemPrice] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [addItemError, setAddItemError] = useState('');

  const load = useCallback(async () => {
    setStatus('loading');
    setLoadError('');
    try {
      const [data, savedActor] = await Promise.all([
        getSharedBill(token),
        loadSavedGuestActor(token),
      ]);
      setSnapshot(data);

      const savedExists =
        savedActor && data.participants.some((p) => p.id === savedActor);
      setActiveActorId(
        savedExists ? savedActor : data.participants[0]?.id ?? null,
      );
      setStatus('ready');
    } catch (error) {
      setLoadError(getErrorMessage(error));
      setStatus('error');
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectActor = (participantId: string) => {
    setActiveActorId(participantId);
    void saveGuestActor(token, participantId);
  };

  const handleAddParticipant = async () => {
    const trimmed = newName.trim().slice(0, 40);
    if (!trimmed || !snapshot || snapshot.bill.shareLocked || addingPerson) return;

    setAddingPerson(true);
    setActionError('');
    try {
      const created = await addSharedParticipant(token, trimmed);
      setSnapshot((current) => {
        if (!current) return current;
        const exists = current.participants.some((p) => p.id === created.id);
        return exists
          ? current
          : { ...current, participants: [...current.participants, created] };
      });
      selectActor(created.id);
      setNewName('');
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setAddingPerson(false);
    }
  };

  const handleToggleItem = async (itemId: string) => {
    if (!snapshot || snapshot.bill.shareLocked || !activeActorId || busyItemId) return;

    const currentIds = snapshot.assignments[itemId] ?? [];
    const nextChecked = !currentIds.includes(activeActorId);

    setBusyItemId(itemId);
    setActionError('');

    // Optimistic update per pasangan
    setSnapshot((current) => {
      if (!current) return current;
      const list = current.assignments[itemId] ?? [];
      const updated = nextChecked
        ? list.includes(activeActorId)
          ? list
          : [...list, activeActorId]
        : list.filter((id) => id !== activeActorId);
      const nextAssignments = { ...current.assignments };
      if (updated.length === 0) delete nextAssignments[itemId];
      else nextAssignments[itemId] = updated;
      return { ...current, assignments: nextAssignments };
    });

    try {
      await toggleSharedAssignment(token, itemId, activeActorId, nextChecked);
    } catch (error) {
      // Rollback jika gagal
      setSnapshot((current) => {
        if (!current) return current;
        const nextAssignments = { ...current.assignments };
        if (currentIds.length === 0) delete nextAssignments[itemId];
        else nextAssignments[itemId] = currentIds;
        return { ...current, assignments: nextAssignments };
      });
      setActionError(getErrorMessage(error));
    } finally {
      setBusyItemId(null);
    }
  };

  const fetchReceipt = async () => {
    setReceiptLoading(true);
    setReceiptError('');
    setReceiptUrl(null);
    try {
      const result = await getSharedReceiptUrl(token);
      setReceiptUrl(result.url);
    } catch (error) {
      setReceiptError(getErrorMessage(error));
    } finally {
      setReceiptLoading(false);
    }
  };

  const openReceipt = () => {
    setReceiptVisible(true);
    void fetchReceipt();
  };

  const handleAddItem = async () => {
    if (!snapshot || snapshot.bill.shareLocked || !snapshot.bill.shareAllowAddItems || addingItem) {
      return;
    }

    const name = itemName.trim().slice(0, 80);
    const qty = Number(digitsOnly(itemQty));
    const unitPrice = Number(digitsOnly(itemPrice));

    if (!name) {
      setAddItemError('Nama item wajib diisi.');
      return;
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      setAddItemError('Jumlah harus 1 sampai 99.');
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      setAddItemError('Harga satuan tidak valid.');
      return;
    }

    const activePerson = snapshot.participants.find((p) => p.id === activeActorId);

    setAddingItem(true);
    setAddItemError('');
    try {
      const result = await addSharedItem(token, {
        name,
        qty,
        unitPrice,
        addedBy: activePerson?.name ?? null,
      });

      setSnapshot((current) => {
        if (!current) return current;
        const nextAssignments = { ...current.assignments };
        if (activePerson) {
          nextAssignments[result.item.id] = [activePerson.id];
        }
        return {
          ...current,
          bill: {
            ...current.bill,
            subtotal: result.subtotal,
            total: result.total,
          },
          items: [...current.items, result.item],
          assignments: nextAssignments,
        };
      });

      if (activePerson) {
        void toggleSharedAssignment(token, result.item.id, activePerson.id, true).catch(
          () => undefined,
        );
      }

      setItemName('');
      setItemQty('1');
      setItemPrice('');
      setAddItemVisible(false);
    } catch (error) {
      setAddItemError(getErrorMessage(error));
    } finally {
      setAddingItem(false);
    }
  };

  const split = useMemo(() => {
    if (!snapshot || snapshot.participants.length === 0) return null;
    const raw = calculateSplit({
      participants: snapshot.participants,
      items: snapshot.items.map((i) => ({
        id: i.id,
        name: i.name,
        lineTotal: i.lineTotal,
      })),
      assignments: snapshot.assignments,
      discount: snapshot.bill.discount,
      serviceCharge: snapshot.bill.serviceCharge,
      tax: snapshot.bill.tax,
      billTotal: snapshot.bill.total,
      roundingMode: 'raw',
    });
    return snapshot.bill.roundIncrement > 0
      ? applyRounding(raw, snapshot.bill.roundIncrement)
      : raw;
  }, [snapshot]);

  if (status === 'loading') {
    return (
      <Screen>
        <Card>
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={styles.helper}>Memuat tagihan bersama...</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (status === 'error' || !snapshot) {
    return (
      <Screen>
        <Card title="Link tidak dapat dibuka">
          <Notice
            tone="error"
            title="Tagihan tidak ditemukan"
            message={loadError || 'Link sharing sudah tidak aktif atau kedaluwarsa.'}
          />
          <Button label="Coba lagi" variant="secondary" onPress={() => void load()} />
        </Card>
      </Screen>
    );
  }

  const { bill, items, participants, assignments } = snapshot;
  const activePerson = participants.find((p) => p.id === activeActorId) ?? null;
  const unclaimedItems = items.filter((item) => (assignments[item.id]?.length ?? 0) === 0);
  const claimedCount = items.length - unclaimedItems.length;
  const participantMap = new Map(participants.map((p) => [p.id, p.name]));

  return (
    <Screen contentStyle={styles.content}>
      {/* Header Card */}
      <Card>
        <View style={styles.headerTop}>
          <View style={styles.headerText}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{bill.title ?? 'Tagihan Bersama'}</Text>
              <Badge
                label={bill.shareLocked ? 'Terkunci' : 'Aktif'}
                tone={bill.shareLocked ? 'warning' : 'success'}
              />
            </View>
            <Text style={styles.date}>{formatDateID(bill.billDate)} · Tagihan bersama</Text>
          </View>

          {bill.hasReceipt ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Lihat struk asli"
              onPress={openReceipt}
              style={styles.receiptButton}
            >
              <Ionicons name="receipt-outline" size={16} color={colors.text} />
              <Text style={styles.receiptButtonText}>Lihat Struk</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total tagihan</Text>
            <Money value={bill.total} size={20} weight="800" />
          </View>
          <View style={[styles.statBox, styles.statRight]}>
            <Text style={styles.statLabel}>Progres klaim</Text>
            <Text style={styles.statValue}>
              {claimedCount}/{items.length} item
            </Text>
          </View>
        </View>
      </Card>

      {bill.shareLocked ? (
        <Notice
          tone="warning"
          title="Pembagian dikunci"
          message="Pembuat tagihan sudah mengunci daftar ini. Kamu tetap bisa melihat rincian dan foto struk."
        />
      ) : null}

      {actionError ? (
        <Notice tone="error" title="Gagal memperbarui" message={actionError} />
      ) : null}

      {/* Pilih identitas / tambah teman */}
      <Card title="Siapa namamu?">
        <Text style={styles.helper}>
          Pilih namamu atau pilih nama teman untuk membantu menandai pesanannya.
        </Text>

        {participants.length > 0 ? (
          <View style={styles.chipRow}>
            {participants.map((person) => {
              const selected = person.id === activeActorId;
              return (
                <Pressable
                  key={person.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => selectActor(person.id)}
                  style={[styles.personChip, selected ? styles.personChipActive : null]}
                >
                  <Avatar name={person.name} size={24} />
                  <Text
                    style={[
                      styles.personChipName,
                      selected ? styles.personChipNameActive : null,
                    ]}
                  >
                    {person.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text style={styles.helper}>Belum ada peserta. Tambahkan namamu di bawah.</Text>
        )}

        {!bill.shareLocked ? (
          <View style={styles.addPersonRow}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              onSubmitEditing={() => void handleAddParticipant()}
              placeholder="Nama kamu atau teman"
              placeholderTextColor={colors.textMuted}
              maxLength={40}
              style={styles.input}
              accessibilityLabel="Nama kamu atau teman"
            />
            <Button
              label="+ Tambah"
              variant="secondary"
              loading={addingPerson}
              onPress={() => void handleAddParticipant()}
            />
          </View>
        ) : null}
      </Card>

      {/* Daftar Item Interaktif */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionHeaderText}>
          <Text style={styles.sectionTitle}>Daftar Item</Text>
          <Text style={styles.sectionSub}>
            {bill.shareLocked
              ? 'Mode hanya-baca aktif.'
              : activePerson
                ? `Ketuk item untuk tandai pesanan ${activePerson.name}.`
                : 'Pilih atau tambah nama terlebih dahulu.'}
          </Text>
        </View>

        {bill.shareAllowAddItems && !bill.shareLocked ? (
          <Button
            label="+ Tambah Item"
            onPress={() => {
              setAddItemError('');
              setAddItemVisible(true);
            }}
            style={styles.addItemButton}
          />
        ) : null}
      </View>

      {items.map((item) => {
        const assignedIds = assignments[item.id] ?? [];
        const assignedNames = assignedIds
          .map((id) => participantMap.get(id))
          .filter((n): n is string => Boolean(n));
        const isClaimedByActive = activeActorId ? assignedIds.includes(activeActorId) : false;
        const perPerson =
          assignedNames.length > 0 ? Math.round(item.lineTotal / assignedNames.length) : 0;

        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${formatIDR(item.lineTotal)}`}
            disabled={bill.shareLocked || !activeActorId || busyItemId === item.id}
            onPress={() => void handleToggleItem(item.id)}
            style={({ pressed }) => [
              styles.itemCard,
              assignedIds.length === 0 ? styles.itemCardUnclaimed : null,
              isClaimedByActive ? styles.itemCardActive : null,
              pressed && !bill.shareLocked ? styles.itemPressed : null,
            ]}
          >
            <View style={styles.itemTop}>
              <View style={styles.itemInfo}>
                <View style={styles.itemTitleRow}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  {item.addedByGuest ? (
                    <Badge
                      label={
                        item.addedByName
                          ? `Tambahan · ${item.addedByName}`
                          : 'Item tambahan'
                      }
                      tone="success"
                    />
                  ) : null}
                </View>
                <Text style={styles.itemMeta}>
                  {item.qty} x {formatIDR(item.unitPrice)}
                </Text>
              </View>
              <Money value={item.lineTotal} size={15} weight="800" />
            </View>

            <View style={styles.itemBottom}>
              <View style={styles.assigneeChips}>
                {assignedNames.length === 0 ? (
                  <Badge label="Belum dipilih" tone="warning" />
                ) : (
                  <>
                    {assignedNames.map((n, index) => (
                      <View key={`${item.id}-${n}-${index}`} style={styles.miniChip}>
                        <Text style={styles.miniChipText}>{n}</Text>
                      </View>
                    ))}
                    {assignedNames.length > 1 ? (
                      <Text style={styles.splitHint}>@{formatIDR(perPerson)}</Text>
                    ) : null}
                  </>
                )}
              </View>

              {!bill.shareLocked && activePerson ? (
                <Text
                  style={[
                    styles.claimHint,
                    isClaimedByActive ? styles.claimHintActive : null,
                  ]}
                >
                  {busyItemId === item.id
                    ? '...'
                    : isClaimedByActive
                      ? '✓ Terpilih'
                      : '+ Tandai'}
                </Text>
              ) : null}
            </View>
          </Pressable>
        );
      })}

      {/* Ringkasan Sementara */}
      <Card title="Ringkasan Sementara">
        <View style={styles.summaryMetaRow}>
          <Text style={styles.helper}>
            Subtotal {formatIDR(bill.subtotal)} · diskon {formatIDR(bill.discount)} · layanan{' '}
            {formatIDR(bill.serviceCharge)} · pajak {formatIDR(bill.tax)}
          </Text>
        </View>

        {split ? (
          <View style={styles.splitList}>
            {split.participants.map((person) => (
              <View key={person.participantId} style={styles.splitRow}>
                <View style={styles.splitPerson}>
                  <Avatar name={person.name} size={28} />
                  <Text style={styles.splitName}>{person.name}</Text>
                </View>
                <Money value={person.total} size={15} weight="800" />
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.helper}>Belum ada peserta untuk dihitung.</Text>
        )}

        {unclaimedItems.length > 0 ? (
          <Notice
            tone="warning"
            title={`${unclaimedItems.length} item belum dipilih`}
            message={unclaimedItems.map((i) => i.name).join(', ')}
          />
        ) : null}

        <Button label="Muat ulang" variant="secondary" onPress={() => void load()} />
      </Card>

      {/* Popup Lihat Struk (lazy fetch) */}
      <Modal
        visible={receiptVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Tutup foto struk"
            onPress={() => setReceiptVisible(false)}
          />
          <View style={[styles.modalCard, { maxHeight: Math.min(height * 0.85, 680) }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderText}>
                <Text style={styles.modalTitle}>Foto Struk Asli</Text>
                <Text style={styles.modalSub}>Tautan sementara · berlaku 120 detik</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                onPress={() => setReceiptVisible(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>

            {receiptLoading ? (
              <View style={styles.receiptBox}>
                <ActivityIndicator size="large" color={colors.accent} />
                <Text style={styles.helper}>Menyiapkan foto struk...</Text>
              </View>
            ) : receiptError ? (
              <View style={styles.receiptErrorBox}>
                <Notice tone="error" title="Gagal memuat struk" message={receiptError} />
                <Button label="Coba lagi" variant="secondary" onPress={() => void fetchReceipt()} />
              </View>
            ) : receiptUrl ? (
              <View style={styles.receiptImageFrame}>
                <Image
                  source={{ uri: receiptUrl }}
                  style={styles.receiptImage}
                  resizeMode="contain"
                  accessibilityLabel="Foto struk asli"
                />
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Modal Tambah Item Baru */}
      <Modal
        visible={addItemVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddItemVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Tutup form tambah item"
            onPress={() => setAddItemVisible(false)}
          />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderText}>
                <Text style={styles.modalTitle}>Tambah Item Baru</Text>
                <Text style={styles.modalSub}>Total tagihan dihitung ulang otomatis.</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                onPress={() => setAddItemVisible(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Nama item</Text>
              <TextInput
                value={itemName}
                onChangeText={setItemName}
                placeholder="Contoh: Es Teh Manis"
                placeholderTextColor={colors.textMuted}
                maxLength={80}
                style={styles.modalInput}
                accessibilityLabel="Nama item baru"
              />
            </View>

            <View style={styles.numberRow}>
              <View style={styles.qtyField}>
                <Text style={styles.fieldLabel}>Qty</Text>
                <TextInput
                  value={itemQty}
                  onChangeText={(value) => setItemQty(digitsOnly(value).slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.modalInput}
                  accessibilityLabel="Jumlah item baru"
                />
              </View>
              <View style={styles.priceField}>
                <Text style={styles.fieldLabel}>Harga satuan (Rp)</Text>
                <TextInput
                  value={itemPrice}
                  onChangeText={(value) => setItemPrice(digitsOnly(value).slice(0, 9))}
                  placeholder="12000"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  maxLength={9}
                  style={styles.modalInput}
                  accessibilityLabel="Harga satuan item baru"
                />
              </View>
            </View>

            {addItemError ? (
              <Notice tone="error" title="Periksa input" message={addItemError} />
            ) : null}

            <View style={styles.modalActions}>
              <Button
                label="Batal"
                variant="secondary"
                disabled={addingItem}
                onPress={() => setAddItemVisible(false)}
                style={styles.modalActionBtn}
              />
              <Button
                label="Simpan Item"
                loading={addingItem}
                onPress={() => void handleAddItem()}
                style={styles.modalActionBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxl,
  },
  centerState: {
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
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    fontSize: typography.heading,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
  },
  date: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  receiptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  receiptButtonText: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.text,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statBox: {
    gap: 2,
  },
  statRight: {
    alignItems: 'flex-end',
  },
  statLabel: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  statValue: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  personChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: 4,
    paddingRight: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  personChipActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  personChipName: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
  },
  personChipNameActive: {
    color: colors.accentPressed,
    fontWeight: '800',
  },
  addPersonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.text,
  },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  sectionHeaderText: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  sectionTitle: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
  },
  sectionSub: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  addItemButton: {
    minHeight: 42,
    paddingHorizontal: spacing.md,
  },
  itemCard: {
    ...shadows.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  itemCardUnclaimed: {
    borderStyle: 'dashed',
    borderColor: '#FCD34D',
    backgroundColor: '#FFFDF5',
  },
  itemCardActive: {
    borderColor: colors.accent,
  },
  itemPressed: {
    opacity: 0.82,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  itemTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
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
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  assigneeChips: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  miniChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniChipText: {
    fontSize: typography.tiny,
    fontWeight: '600',
    color: colors.text,
  },
  splitHint: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  claimHint: {
    fontSize: typography.tiny,
    fontWeight: '700',
    color: colors.textMuted,
  },
  claimHintActive: {
    color: colors.accentPressed,
  },
  summaryMetaRow: {
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  splitList: {
    gap: spacing.sm,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  splitPerson: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  splitName: {
    flexShrink: 1,
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    ...shadows.nav,
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  modalHeaderText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  modalTitle: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
  },
  modalSub: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptBox: {
    height: 280,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  receiptErrorBox: {
    gap: spacing.sm,
  },
  receiptImageFrame: {
    height: 380,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  receiptImage: {
    width: '100%',
    height: '100%',
  },
  field: {
    gap: spacing.xs,
  },
  fieldLabel: {
    fontSize: typography.tiny,
    fontWeight: '600',
    color: colors.textMuted,
  },
  modalInput: {
    minWidth: 0,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.text,
  },
  numberRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  qtyField: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  priceField: {
    flex: 2,
    minWidth: 0,
    gap: spacing.xs,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modalActionBtn: {
    flex: 1,
  },
});
