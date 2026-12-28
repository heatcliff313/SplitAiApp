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
  updateBillCharges,
  type BillCharges,
} from '../lib/bills';
import { clearChargeDraft, getChargeDraft, saveChargeDraft } from '../lib/chargeDrafts';
import type { Bill } from '../lib/types';
import { describeError, errorTitle, getErrorMessage, isNetworkError } from '../lib/errors';
import { formatIDR } from '../lib/format';
import { colors, radii, spacing, typography } from '../theme';

type EditChargesScreenProps = {
  route: { params: { billId: string } };
  navigation: { goBack: () => void };
};

function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, '');
}

function parseAmount(value: string): number {
  const parsed = Number(digitsOnly(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function EditChargesScreen({ route, navigation }: EditChargesScreenProps) {
  const { billId } = route.params;
  const [view, setView] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bill, setBill] = useState<Bill | null>(null);
  const [itemsSubtotal, setItemsSubtotal] = useState(0);
  const [discount, setDiscount] = useState('0');
  const [serviceCharge, setServiceCharge] = useState('0');
  const [tax, setTax] = useState('0');
  const [total, setTotal] = useState('0');
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [confirmMismatch, setConfirmMismatch] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveDetail, setSaveDetail] = useState('');
  const [saveHeading, setSaveHeading] = useState('Biaya gagal disimpan');
  const [queued, setQueued] = useState(false);

  const load = useCallback(async () => {
    setView('loading');
    try {
      const detail = await getBillDetail(billId);
      const draft = await getChargeDraft(billId);
      const charges: BillCharges = draft?.charges ?? {
        discount: detail.bill.discount,
        serviceCharge: detail.bill.serviceCharge,
        tax: detail.bill.tax,
        total: detail.bill.total,
      };

      setBill(detail.bill);
      setItemsSubtotal(detail.items.reduce((sum, item) => sum + item.lineTotal, 0));
      setDiscount(String(charges.discount));
      setServiceCharge(String(charges.serviceCharge));
      setTax(String(charges.tax));
      setTotal(String(charges.total));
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

  const parsed: BillCharges = {
    discount: parseAmount(discount),
    serviceCharge: parseAmount(serviceCharge),
    tax: parseAmount(tax),
    total: parseAmount(total),
  };

  const proposedTotal = Math.max(
    0,
    itemsSubtotal - parsed.discount + parsed.serviceCharge + parsed.tax,
  );
  const mismatch = parsed.total !== proposedTotal;
  const difference = parsed.total - proposedTotal;

  const changeField = (
    setter: (value: string) => void,
    value: string,
  ) => {
    setter(digitsOnly(value).slice(0, 12));
    setConfirmMismatch(false);
  };

  const handleSave = async (force = false) => {
    if (!bill || saving) return;

    setSaveError('');
    setSaveDetail('');
    setQueued(false);

    if (mismatch && !force) {
      setConfirmMismatch(true);
      return;
    }

    setSaving(true);
    try {
      await updateBillCharges(billId, parsed);
      await clearChargeDraft(billId);
      setSaving(false);
      navigation.goBack();
    } catch (error) {
      setSaving(false);
      setSaveError(getErrorMessage(error));
      setSaveDetail(describeError(error));
      setSaveHeading(errorTitle(error));

      if (isNetworkError(error)) {
        try {
          await saveChargeDraft(billId, parsed);
          setQueued(true);
          setSaveHeading('Menunggu koneksi');
          setSaveError(
            'Koneksi terputus. Perubahan biaya disimpan di perangkat dan akan dicoba lagi saat online.',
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
        <SectionTitle title="Koreksi biaya" subtitle="Memuat biaya tagihan." />
        <Card>
          <View style={styles.loading} accessibilityLabel="Memuat biaya tagihan">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.helper}>Memuat biaya...</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (view === 'error') {
    return (
      <Screen safeTop={false}>
        <SectionTitle title="Koreksi biaya" />
        <Card title="Tidak dapat dimuat">
          <Notice tone="error" title="Biaya gagal dimuat" message={loadError} />
          <Button label="Coba lagi" variant="secondary" onPress={() => void load()} />
        </Card>
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen safeTop={false} contentStyle={styles.screenContent}>
        <SectionTitle
          title="Koreksi biaya"
          subtitle="Sesuaikan diskon, biaya layanan, pajak, dan total agar sama dengan struk."
        />

        {draftLoaded ? (
          <Notice
            tone="warning"
            title="Belum tersinkron"
            message="Perubahan biaya dari sesi offline dimuat. Simpan lagi untuk mengirimkannya."
          />
        ) : null}

        <Card title="Ringkasan item">
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal item</Text>
            <Text style={styles.summaryValue}>{formatIDR(itemsSubtotal)}</Text>
          </View>
        </Card>

        <Card title="Biaya tambahan">
          <AmountField label="Diskon" value={discount} onChange={(value) => changeField(setDiscount, value)} />
          <AmountField
            label="Biaya layanan"
            value={serviceCharge}
            onChange={(value) => changeField(setServiceCharge, value)}
          />
          <AmountField label="Pajak" value={tax} onChange={(value) => changeField(setTax, value)} />
        </Card>

        <Card title="Total tagihan">
          <View style={styles.proposedBox}>
            <Text style={styles.proposedLabel}>Total otomatis</Text>
            <Text style={styles.proposedValue} testID="proposed-total">
              {formatIDR(proposedTotal)}
            </Text>
          </View>
          <Text style={styles.helper}>
            Dihitung dari subtotal item dikurangi diskon ditambah biaya layanan dan pajak.
          </Text>
          <Button
            label="Pakai total otomatis"
            variant="secondary"
            onPress={() => {
              setTotal(String(proposedTotal));
              setConfirmMismatch(false);
            }}
          />
          <AmountField
            label="Total tagihan"
            value={total}
            onChange={(value) => changeField(setTotal, value)}
          />
        </Card>

        {mismatch ? (
          <Notice
            tone="warning"
            title="Total berbeda dari hitungan"
            message={`Selisih ${formatIDR(Math.abs(difference))} dari total otomatis ${formatIDR(
              proposedTotal,
            )}. Konfirmasi diperlukan sebelum menyimpan.`}
          />
        ) : null}

        {confirmMismatch && mismatch ? (
          <Card title="Konfirmasi total manual">
            <Notice
              tone="warning"
              title="Simpan total manual?"
              message={`Total yang diisi ${formatIDR(
                parsed.total,
              )}, sedangkan total otomatis ${formatIDR(proposedTotal)}.`}
            />
            <Button
              label="Ya, simpan total manual"
              onPress={() => void handleSave(true)}
              loading={saving}
            />
            <Button
              label="Pakai total otomatis"
              variant="secondary"
              onPress={() => {
                setTotal(String(proposedTotal));
                setConfirmMismatch(false);
              }}
            />
          </Card>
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
          label={queued ? 'Coba simpan' : 'Simpan biaya'}
          loading={saving}
          onPress={() => void handleSave()}
        />
        <Button label="Batal" variant="ghost" onPress={navigation.goBack} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function AmountField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="0"
        placeholderTextColor={colors.textMuted}
        keyboardType="numeric"
        maxLength={12}
        selectTextOnFocus
        style={styles.input}
        accessibilityLabel={label}
      />
    </View>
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
    lineHeight: 20,
    color: colors.textMuted,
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
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  field: {
    gap: spacing.xs,
  },
  fieldLabel: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.text,
  },
  proposedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  proposedLabel: {
    fontSize: typography.small,
    color: colors.textMuted,
  },
  proposedValue: {
    fontSize: typography.heading,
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
