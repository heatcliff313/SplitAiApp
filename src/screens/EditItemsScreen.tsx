import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import {
  getBillDetail,
  updateBillItems,
  type EditableBillItem,
} from '../lib/bills';
import type { Bill } from '../lib/types';
import { describeError, errorTitle, getErrorMessage, isNetworkError } from '../lib/errors';
import { formatIDR } from '../lib/format';
import { clearItemDraft, getItemDraft, saveItemDraft } from '../lib/itemDrafts';
import { colors, radii, spacing, typography } from '../theme';

type EditItemsScreenProps = {
  route: { params: { billId: string } };
  navigation: { goBack: () => void };
};

type ItemRowState = {
  key: string;
  name: string;
  qty: string;
  unitPrice: string;
};

let rowCounter = 0;

function nextKey(): string {
  rowCounter += 1;
  return `item-row-${Date.now()}-${rowCounter}`;
}

function toRow(item: { name: string; qty: number; unitPrice: number }): ItemRowState {
  return {
    key: nextKey(),
    name: item.name,
    qty: String(item.qty),
    unitPrice: String(item.unitPrice),
  };
}

function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, '');
}

function parseAmount(value: string): number {
  const parsed = Number(digitsOnly(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function EditItemsScreen({ route, navigation }: EditItemsScreenProps) {
  const { billId } = route.params;
  const [view, setView] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bill, setBill] = useState<Bill | null>(null);
  const [rows, setRows] = useState<ItemRowState[]>([]);
  const [loadError, setLoadError] = useState('');
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [removed, setRemoved] = useState<{ row: ItemRowState; index: number } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveDetail, setSaveDetail] = useState('');
  const [saveHeading, setSaveHeading] = useState('Perubahan gagal disimpan');
  const [queued, setQueued] = useState(false);

  const load = useCallback(async () => {
    setView('loading');
    try {
      const detail = await getBillDetail(billId);
      const draft = await getItemDraft(billId);
      setBill(detail.bill);
      setRows((draft?.items ?? detail.items).map(toRow));
      setDraftLoaded(Boolean(draft));
      setView('ready');
    } catch (error) {
      setLoadError(getErrorMessage(error));
      setView('error');
    }
  }, [billId]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateRow = (key: string, field: keyof ItemRowState, value: string) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
    setRowErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const addItem = () => {
    if (rows.length >= 60) {
      setFormError('Maksimal 60 item per tagihan.');
      return;
    }
    setFormError('');
    setRows((current) => [
      ...current,
      { key: nextKey(), name: '', qty: '1', unitPrice: '0' },
    ]);
  };

  const removeItem = (key: string) => {
    const index = rows.findIndex((row) => row.key === key);
    if (index < 0) return;
    setRemoved({ row: rows[index], index });
    setRows((current) => current.filter((row) => row.key !== key));
    setFormError('');
  };

  const undoRemove = () => {
    if (!removed) return;
    setRows((current) => {
      const next = [...current];
      next.splice(removed.index, 0, removed.row);
      return next;
    });
    setRemoved(null);
  };

  const validate = (): EditableBillItem[] | null => {
    if (rows.length === 0) {
      setFormError('Minimal satu item harus ada sebelum menyimpan.');
      setRowErrors({});
      return null;
    }

    const errors: Record<string, string> = {};
    const items: EditableBillItem[] = [];

    for (const row of rows) {
      const name = row.name.trim();
      const qty = parseAmount(row.qty);
      const unitPrice = parseAmount(row.unitPrice);

      let message = '';
      if (!name) message = 'Nama item wajib diisi.';
      else if (name.length > 80) message = 'Nama maksimal 80 karakter.';
      else if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
        message = 'Jumlah harus 1 sampai 99.';
      } else if (unitPrice < 0) {
        message = 'Harga tidak boleh negatif.';
      }

      if (message) errors[row.key] = message;
      items.push({ name: name || 'Item', qty, unitPrice });
    }

    setRowErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError('Periksa item yang ditandai sebelum menyimpan.');
      return null;
    }

    setFormError('');
    return items;
  };

  const handleSave = async () => {
    if (!bill || saving) return;

    setSaveError('');
    setSaveDetail('');
    setQueued(false);

    const items = validate();
    if (!items) return;

    setSaving(true);
    try {
      await updateBillItems(billId, bill, items);
      await clearItemDraft(billId);
      setSaving(false);
      navigation.goBack();
    } catch (error) {
      setSaving(false);
      const message = getErrorMessage(error);
      setSaveError(message);
      setSaveDetail(describeError(error));
      setSaveHeading(errorTitle(error));

      if (isNetworkError(error)) {
        try {
          await saveItemDraft(billId, items);
          setQueued(true);
          setSaveHeading('Menunggu koneksi');
          setSaveError(
            'Koneksi terputus. Perubahan disimpan di perangkat dan akan dicoba lagi saat online.',
          );
        } catch {
          setQueued(false);
        }
      }
    }
  };

  if (view === 'loading') {
    return (
      <Screen safeTop={false}>
        <SectionTitle title="Edit item" subtitle="Memuat item tagihan." />
        <Card>
          <View style={styles.loading} accessibilityLabel="Memuat item tagihan">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.helper}>Memuat item...</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (view === 'error') {
    return (
      <Screen safeTop={false}>
        <SectionTitle title="Edit item" />
        <Card title="Tidak dapat dimuat">
          <Notice tone="error" title="Item gagal dimuat" message={loadError} />
          <Button label="Coba lagi" variant="secondary" onPress={() => void load()} />
        </Card>
      </Screen>
    );
  }

  const subtotal = rows.reduce(
    (sum, row) => sum + parseAmount(row.qty) * parseAmount(row.unitPrice),
    0,
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen safeTop={false} contentStyle={styles.screenContent}>
        <SectionTitle
          title="Edit item"
          subtitle="Perbaiki nama, jumlah, atau harga agar sesuai struk. Perubahan disimpan ke tagihan."
        />

        {draftLoaded ? (
          <Notice
            tone="warning"
            title="Belum tersinkron"
            message="Perubahan dari sesi offline dimuat. Simpan lagi untuk mengirimkannya."
          />
        ) : null}

        <Card>
          {rows.map((row, index) => {
            const lineTotal = parseAmount(row.qty) * parseAmount(row.unitPrice);
            return (
              <View key={row.key}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.itemBlock}>
                  <TextInput
                    value={row.name}
                    onChangeText={(value) => updateRow(row.key, 'name', value)}
                    placeholder="Nama item"
                    placeholderTextColor={colors.textMuted}
                    maxLength={80}
                    style={styles.nameInput}
                    accessibilityLabel={`Nama item ${index + 1}`}
                  />

                  <View style={styles.numberRow}>
                    <View style={styles.qtyField}>
                      <Text style={styles.fieldLabel}>Jumlah</Text>
                      <TextInput
                        value={row.qty}
                        onChangeText={(value) =>
                          updateRow(row.key, 'qty', digitsOnly(value).slice(0, 2))
                        }
                        placeholder="1"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="number-pad"
                        maxLength={2}
                        selectTextOnFocus
                        style={styles.numberInput}
                        accessibilityLabel={`Jumlah item ${index + 1}`}
                      />
                    </View>

                    <View style={styles.priceField}>
                      <Text style={styles.fieldLabel}>Harga satuan</Text>
                      <TextInput
                        value={row.unitPrice}
                        onChangeText={(value) =>
                          updateRow(row.key, 'unitPrice', digitsOnly(value).slice(0, 12))
                        }
                        placeholder="0"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="numeric"
                        maxLength={12}
                        selectTextOnFocus
                        style={styles.numberInput}
                        accessibilityLabel={`Harga item ${index + 1}`}
                      />
                    </View>
                  </View>

                  <View style={styles.itemFooter}>
                    <Text style={styles.lineTotal}>{formatIDR(lineTotal)}</Text>
                    <Button
                      label="Hapus"
                      variant="ghost"
                      onPress={() => removeItem(row.key)}
                    />
                  </View>

                  {rowErrors[row.key] ? (
                    <Text style={styles.rowError}>{rowErrors[row.key]}</Text>
                  ) : null}
                </View>
              </View>
            );
          })}

          <Button label="Tambah item" variant="secondary" onPress={addItem} />
        </Card>

        {removed ? (
          <View style={styles.undoBox}>
            <Notice
              tone="info"
              title="Item dihapus"
              message={`"${removed.row.name || 'Item tanpa nama'}" dihapus dari daftar.`}
            />
            <Button label="Urungkan" variant="secondary" onPress={undoRemove} />
          </View>
        ) : null}

        {formError ? <Notice tone="error" title="Periksa item" message={formError} /> : null}

        <Card title="Subtotal item">
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{rows.length} item</Text>
            <Text style={styles.summaryValue}>{formatIDR(subtotal)}</Text>
          </View>
        </Card>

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
          label={queued ? 'Coba simpan' : 'Simpan perubahan'}
          loading={saving}
          onPress={() => void handleSave()}
        />
        <Button label="Batal" variant="ghost" onPress={navigation.goBack} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screenContent: {
    paddingBottom: 160,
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
  itemBlock: {
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  nameInput: {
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
  fieldLabel: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  numberInput: {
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
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  lineTotal: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  rowError: {
    fontSize: typography.tiny,
    color: colors.danger,
  },
  undoBox: {
    gap: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: typography.small,
    color: colors.textMuted,
  },
  summaryValue: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  saveError: {
    gap: spacing.xs,
  },
  errorDetail: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
});
