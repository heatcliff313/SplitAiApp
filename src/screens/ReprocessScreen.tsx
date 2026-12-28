import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, StyleSheet, Text, View } from 'react-native';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import {
  requestExtraction,
  saveExtraction,
  type ExtractionResponse,
} from '../lib/bills';
import { clearChargeDraft } from '../lib/chargeDrafts';
import { APP_BUILD } from '../lib/env';
import { describeError, errorTitle, getErrorMessage } from '../lib/errors';
import { formatIDR } from '../lib/format';
import { clearItemDraft } from '../lib/itemDrafts';
import { setLastBillId } from '../lib/lastBill';
import {
  discardPreparedPhoto,
  prepareReceiptPhoto,
  type PreparedPhoto,
} from '../lib/receiptImage';
import { extractReceiptForBill } from '../lib/receiptPipeline';
import {
  pickFromCamera,
  pickFromLibrary,
  subscribeImagePaste,
  type PhotoSource,
  type PickOutcome,
} from '../lib/receiptPicker';
import { ensureAnonymousSession } from '../lib/supabase';
import { colors, radii, spacing, typography } from '../theme';

type ReprocessScreenProps = {
  route: { params: { billId: string } };
  navigation: { goBack: () => void };
};

type Stage = 'idle' | 'uploading' | 'reading' | 'done' | 'error';

export function ReprocessScreen({ route, navigation }: ReprocessScreenProps) {
  const { billId } = route.params;
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState<PhotoSource | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [stage, setStage] = useState<Stage>('idle');
  const [result, setResult] = useState<ExtractionResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorDetail, setErrorDetail] = useState('');
  const [errorHeading, setErrorHeading] = useState('Gagal membaca ulang');
  const [saveError, setSaveError] = useState('');
  const [saveDetail, setSaveDetail] = useState('');
  const [issue, setIssue] = useState<{ title: string; message: string; retry: PhotoSource | 'gallery' } | null>(null);

  const processing = stage === 'uploading' || stage === 'reading';
  const loading = preparing || busy !== null || processing || saving;

  const handleOutcome = useCallback(
    async (outcome: PickOutcome) => {
      if (outcome.status === 'cancelled') return;

      if (outcome.status === 'permission-denied') {
        setIssue({
          title: outcome.source === 'camera' ? 'Izin kamera diperlukan' : 'Izin galeri diperlukan',
          message:
            outcome.source === 'camera'
              ? 'Kamera tidak dapat dibuka tanpa izin. Pilih foto dari galeri.'
              : 'Akses galeri ditolak. Aktifkan izin foto di pengaturan perangkat.',
          retry: outcome.source === 'camera' ? 'gallery' : 'library',
        });
        return;
      }

      if (outcome.status === 'error') {
        setIssue({
          title: 'Foto tidak dapat dibuka',
          message: outcome.message,
          retry: outcome.source,
        });
        return;
      }

      setPreparing(true);
      const prepared = await prepareReceiptPhoto(outcome.photo);
      setPreparing(false);

      if (photo) await discardPreparedPhoto(photo.uri);
      setPhoto(prepared);
    },
    [photo],
  );

  const pick = async (source: PhotoSource) => {
    if (loading) return;

    setIssue(null);
    setStage('idle');
    setResult(null);
    setSaveError('');
    setBusy(source);

    const outcome = source === 'camera' ? await pickFromCamera() : await pickFromLibrary();
    setBusy(null);

    await handleOutcome(outcome);
  };

  useEffect(() => {
    return subscribeImagePaste((outcome) => {
      if (loading) return;
      setIssue(null);
      setStage('idle');
      setResult(null);
      setSaveError('');
      void handleOutcome(outcome);
    });
  }, [handleOutcome, loading]);

  const removePhoto = async () => {
    if (processing || saving) return;
    if (photo) await discardPreparedPhoto(photo.uri);
    setPhoto(null);
    setStage('idle');
    setResult(null);
    setSaveError('');
  };

  const runExtraction = async (
    initialStage: 'uploading' | 'reading',
    task: (userId: string) => Promise<ExtractionResponse>,
  ) => {
    if (processing) return;

    setErrorMessage('');
    setErrorDetail('');
    setSaveError('');
    setResult(null);
    setStage(initialStage);

    try {
      const session = await ensureAnonymousSession();
      if (!session.ready) {
        throw new Error('Sesi perangkat belum siap. Periksa koneksi lalu coba lagi.');
      }

      const response = await task(session.userId);
      setResult(response);
      setStage('done');
    } catch (error) {
      setStage('error');
      setErrorMessage(getErrorMessage(error));
      setErrorDetail(describeError(error));
      setErrorHeading(errorTitle(error));
    }
  };

  const handleReprocess = async () => {
    if (!photo) return;
    await runExtraction('uploading', (userId) =>
      extractReceiptForBill({
        userId,
        billId,
        photoUri: photo.uri,
        onStage: (next) => setStage(next),
      }),
    );
  };

  const handleReprocessStored = async () => {
    await runExtraction('reading', () => requestExtraction(billId));
  };

  const handleUseResult = async () => {
    if (!result || saving) return;

    setSaving(true);
    setSaveError('');
    setSaveDetail('');
    try {
      await saveExtraction(billId, result.extraction, result.meta);
      await clearItemDraft(billId);
      await clearChargeDraft(billId);
      await setLastBillId(billId);
      setSaving(false);
      navigation.goBack();
    } catch (error) {
      setSaving(false);
      setSaveError(getErrorMessage(error));
      setSaveDetail(describeError(error));
    }
  };

  return (
    <Screen safeTop={false}>
      <SectionTitle
        title="Proses ulang foto"
        subtitle="Baca ulang struk yang sama. Item lama tidak diubah sampai Anda menyetujui hasil baru."
      />

      <Notice
        tone="info"
        title="Item lama aman"
        message="Hasil baru hanya menggantikan item dan biaya setelah Anda menekan Gunakan hasil baru."
      />

      <Card title="Foto tersimpan">
        <Text style={styles.helper}>
          Baca ulang foto struk yang sudah diunggah tanpa memilih foto baru.
        </Text>
        <Button
          label="Baca ulang foto tersimpan"
          variant="secondary"
          disabled={loading}
          onPress={() => void handleReprocessStored()}
        />
      </Card>

      {photo ? (
        <Card title="Foto baru">
          <View style={styles.previewFrame}>
            <Image
              accessibilityLabel="Pratinjau foto struk baru"
              testID="reprocess-preview"
              source={{ uri: photo.uri }}
              style={styles.preview}
              resizeMode="contain"
            />
          </View>
          <View style={styles.metaRow}>
            <Badge label={photo.source === 'camera' ? 'Kamera' : 'Galeri'} tone="success" />
            <Text style={styles.metaText}>
              {photo.width} x {photo.height} piksel
            </Text>
          </View>
          <View style={styles.actions}>
            <Button
              label="Ganti foto"
              variant="secondary"
              disabled={processing || saving}
              loading={preparing}
              onPress={() => void pick(photo.source)}
              style={styles.actionButton}
            />
            <Button
              label="Hapus foto"
              variant="ghost"
              disabled={processing || saving}
              onPress={() => void removePhoto()}
              style={styles.actionButton}
            />
          </View>
          {stage === 'idle' ? (
            <Button label="Baca ulang" onPress={() => void handleReprocess()} />
          ) : null}
        </Card>
      ) : (
        <Card title="Pilih foto baru">
          <Text style={styles.helper}>
            Gunakan foto yang lebih terang atau lebih dekat agar teks struk terbaca.
          </Text>
          <Button
            label="Ambil dengan kamera"
            loading={busy === 'camera'}
            disabled={loading}
            onPress={() => void pick('camera')}
          />
          <Button
            label="Pilih dari galeri"
            variant="secondary"
            loading={busy === 'library'}
            disabled={loading}
            onPress={() => void pick('library')}
          />
          {Platform.OS === 'web' ? (
            <Text style={styles.pasteHint}>
              Atau tekan Ctrl+V / Cmd+V untuk menempel gambar dari clipboard.
            </Text>
          ) : null}
        </Card>
      )}

      {preparing ? (
        <Notice tone="info" title="Menyiapkan foto" message="Memperkecil dan membersihkan metadata foto." />
      ) : null}

      {processing ? (
        <Card title="Membaca ulang">
          <View style={styles.progressRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.helper}>
              {stage === 'uploading' ? 'Mengunggah foto baru...' : 'Membaca struk dengan AI...'}
            </Text>
          </View>
        </Card>
      ) : null}

      {stage === 'done' && result ? (
        <Card title="Hasil baru">
          <Notice
            tone="success"
            title="Bacaan ulang selesai"
            message={`${result.extraction.items.length} item dengan total ${formatIDR(
              result.extraction.total,
            )}. Item lama belum diubah.`}
          />
          {(result.meta?.uncertainCount ?? 0) > 0 ? (
            <Notice
              tone="warning"
              title="Perlu diperiksa"
              message={`${result.meta?.uncertainCount} angka ditandai meragukan.`}
            />
          ) : null}
          <Button
            label="Gunakan hasil baru"
            onPress={() => void handleUseResult()}
            loading={saving}
          />
          <Button
            label="Batalkan"
            variant="secondary"
            disabled={saving}
            onPress={navigation.goBack}
          />
          {saveError ? (
            <View style={styles.saveError}>
              <Notice tone="error" title="Hasil baru gagal disimpan" message={saveError} />
              {saveDetail ? (
                <Text selectable style={styles.errorDetail}>
                  Kode: {saveDetail}
                </Text>
              ) : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      {stage === 'error' ? (
        <Card title="Belum berhasil">
          <Notice tone="error" title={errorHeading} message={errorMessage} />
          {errorDetail ? (
            <Text selectable style={styles.errorDetail}>
              Kode: {errorDetail}
            </Text>
          ) : null}
          <Button label="Coba lagi" variant="secondary" onPress={() => void handleReprocess()} />
        </Card>
      ) : null}

      {issue ? (
        <View style={styles.issue}>
          <Notice tone="warning" title={issue.title} message={issue.message} />
          <Button
            label={issue.retry === 'gallery' ? 'Buka galeri' : 'Coba lagi'}
            variant="secondary"
            onPress={() =>
              void pick(issue.retry === 'gallery' ? 'library' : (issue.retry as PhotoSource))
            }
          />
        </View>
      ) : null}

      <Text style={styles.buildTag}>Build {APP_BUILD}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  previewFrame: {
    height: 260,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  preview: {
    width: '100%',
    height: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metaText: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
  helper: {
    flex: 1,
    fontSize: typography.small,
    lineHeight: 20,
    color: colors.textMuted,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  saveError: {
    gap: spacing.xs,
  },
  errorDetail: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  issue: {
    gap: spacing.sm,
  },
  buildTag: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
  pasteHint: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
