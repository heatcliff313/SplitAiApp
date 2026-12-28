import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Image,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import { Stepper } from '../components/ui/Stepper';
import type { ExtractionResponse } from '../lib/bills';
import {
  describeError,
  errorTitle,
  getErrorMessage,
  isNetworkError,
} from '../lib/errors';
import { APP_BUILD } from '../lib/env';
import { formatIDR } from '../lib/format';
import { setLastBillId } from '../lib/lastBill';
import { enqueuePendingUpload } from '../lib/pendingUploads';
import {
  discardPreparedPhoto,
  prepareReceiptPhoto,
  preparedPhotoExists,
  type PreparedPhoto,
} from '../lib/receiptImage';
import { processReceipt, type ReceiptStage } from '../lib/receiptPipeline';
import {
  pickFromCamera,
  pickFromLibrary,
  subscribeImagePaste,
  type PhotoSource,
  type PickOutcome,
} from '../lib/receiptPicker';
import { ensureAnonymousSession } from '../lib/supabase';
import { colors, radii, spacing, typography } from '../theme';

type Stage = 'idle' | ReceiptStage | 'done' | 'queued' | 'error';

type Issue = {
  title: string;
  message: string;
  retry: PhotoSource | 'gallery';
};

const PROGRESS_STEPS: Array<{ key: ReceiptStage; label: string }> = [
  { key: 'uploading', label: 'Unggah foto struk' },
  { key: 'reading', label: 'Baca dengan AI' },
  { key: 'saving', label: 'Simpan hasil' },
];

type NewBillScreenProps = {
  onExtracted?: (billId: string) => void;
};

export function NewBillScreen({ onExtracted }: NewBillScreenProps = {}) {
  const { width } = useWindowDimensions();
  const stackDropActions = width < 480;
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState<PhotoSource | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [result, setResult] = useState<ExtractionResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorDetail, setErrorDetail] = useState('');
  const [errorHeading, setErrorHeading] = useState('Gagal membaca struk');
  const photoRef = useRef<PreparedPhoto | null>(null);
  const billIdRef = useRef<string | null>(null);

  useEffect(() => {
    photoRef.current = photo;
  }, [photo]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const current = photoRef.current;
      if (!current) return;

      void preparedPhotoExists(current.uri).then((exists) => {
        if (exists || photoRef.current?.uri !== current.uri) return;
        setPhoto(null);
        setIssue({
          title: 'Foto sementara hilang',
          message:
            'Foto tidak ditemukan setelah aplikasi dibuka kembali. Silakan pilih ulang foto struk.',
          retry: 'library',
        });
      });
    });

    return () => subscription.remove();
  }, []);

  const processing = stage === 'uploading' || stage === 'reading' || stage === 'saving';
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (!processing) {
      pulse.setValue(0.45);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [processing, pulse]);

  const resetFlow = useCallback(() => {
    billIdRef.current = null;
    setResult(null);
    setStage('idle');
    setErrorMessage('');
  }, []);

  const handleOutcome = useCallback(
    async (outcome: PickOutcome) => {
      if (outcome.status === 'cancelled') return;

      if (outcome.status === 'permission-denied') {
        if (outcome.source === 'camera') {
          setIssue({
            title: 'Izin kamera diperlukan',
            message:
              'Kamera tidak dapat dibuka tanpa izin. Anda tetap bisa memilih foto struk dari galeri.',
            retry: 'gallery',
          });
        } else {
          setIssue({
            title: 'Izin galeri diperlukan',
            message:
              'Akses galeri ditolak. Aktifkan izin foto di pengaturan perangkat, lalu coba lagi.',
            retry: 'library',
          });
        }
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

      if (photoRef.current) {
        await discardPreparedPhoto(photoRef.current.uri);
      }
      setPhoto(prepared);
    },
    [],
  );

  const pick = useCallback(
    async (source: PhotoSource) => {
      if (processing || preparing) return;

      setIssue(null);
      if (stage !== 'idle') resetFlow();
      setBusy(source);

      const outcome = source === 'camera' ? await pickFromCamera() : await pickFromLibrary();
      setBusy(null);

      await handleOutcome(outcome);
    },
    [handleOutcome, preparing, processing, resetFlow, stage],
  );

  useEffect(() => {
    return subscribeImagePaste((outcome) => {
      if (processing || preparing) return;
      setIssue(null);
      if (stage !== 'idle') resetFlow();
      void handleOutcome(outcome);
    });
  }, [handleOutcome, preparing, processing, resetFlow, stage]);

  const removePhoto = async () => {
    if (processing) return;
    if (photo) {
      await discardPreparedPhoto(photo.uri);
    }
    setPhoto(null);
    setIssue(null);
    resetFlow();
  };

  const retryPick = () => {
    if (!issue) return;
    void pick(issue.retry === 'gallery' ? 'library' : issue.retry);
  };

  const startExtraction = async () => {
    if (!photo || processing) return;

    setErrorMessage('');
    setResult(null);
    setErrorDetail('');
    setErrorHeading('Gagal membaca struk');
    setStage('uploading');

    try {
      const session = await ensureAnonymousSession();
      if (!session.ready) {
        throw new Error('Sesi perangkat belum siap. Periksa koneksi lalu coba lagi.');
      }

      const receipt = await processReceipt({
        userId: session.userId,
        billId: billIdRef.current,
        photoUri: photo.uri,
        onBillCreated: (billId) => {
          billIdRef.current = billId;
        },
        onStage: setStage,
      });

      setResult(receipt.response);
      setStage('done');
      await setLastBillId(receipt.billId);
      onExtracted?.(receipt.billId);
    } catch (error) {
      const message = getErrorMessage(error);
      setErrorDetail(describeError(error));
      setErrorHeading(errorTitle(error));

      if (isNetworkError(error) && billIdRef.current) {
        try {
          await enqueuePendingUpload({ billId: billIdRef.current, photoUri: photo.uri });
          setStage('queued');
          setErrorMessage(
            'Koneksi terputus. Pekerjaan disimpan dan akan dilanjutkan saat aplikasi kembali online.',
          );
        } catch {
          setStage('error');
          setErrorMessage(message);
        }
      } else {
        setStage('error');
        setErrorMessage(message);
      }
    }
  };

  const startAnother = async () => {
    if (photo) {
      await discardPreparedPhoto(photo.uri);
    }
    setPhoto(null);
    setIssue(null);
    resetFlow();
  };

  const loading = preparing || busy !== null || processing;
  const sizeLabel = photo?.fileSize
    ? `${Math.max(1, Math.round(photo.fileSize / 1024))} KB`
    : null;
  const currentStep = PROGRESS_STEPS.findIndex((step) => step.key === stage);
  const uncertainCount = result?.meta?.uncertainCount ?? 0;

  return (
    <Screen safeTop={false} header={<Stepper steps={['Struk', 'Peserta', 'Bagi']} current={0} />}>
      <SectionTitle
        title="Unggah struk"
        subtitle="Ambil foto struk yang terang dan tidak terpotong. Foto diperkecil dan dibersihkan dari metadata sebelum diunggah."
      />
      <Text style={styles.buildTag}>Build {APP_BUILD}</Text>

      {photo ? (
        <Card title="Pratinjau struk">
          <View style={styles.previewFrame}>
            <Image
              accessibilityLabel="Pratinjau foto struk"
              testID="preview-image"
              source={{ uri: photo.uri }}
              style={styles.preview}
              resizeMode="contain"
            />
          </View>
          <View style={styles.previewMeta}>
            <Badge label={photo.source === 'camera' ? 'Kamera' : 'Galeri'} tone="success" />
            <Text style={styles.metaText}>
              {photo.width} x {photo.height} piksel
              {sizeLabel ? ` · ${sizeLabel}` : ''}
            </Text>
          </View>
          {photo.warning ? (
            <Notice tone="warning" title="Periksa foto" message={photo.warning} />
          ) : null}
          <View style={styles.actions}>
            <Button
              label="Ganti foto"
              variant="secondary"
              disabled={processing}
              loading={preparing}
              onPress={() => void pick(photo.source)}
              style={styles.actionButton}
            />
            <Button
              label="Hapus foto"
              variant="ghost"
              disabled={processing}
              onPress={() => void removePhoto()}
              style={styles.actionButton}
            />
          </View>
          {stage === 'idle' ? (
            <Button
              label="Baca struk"
              onPress={() => void startExtraction()}
              disabled={preparing}
              accessibilityHint="Mengunggah foto lalu membaca item dengan AI."
            />
          ) : null}
        </Card>
      ) : (
        <Card>
          <View style={[styles.dropzone, stackDropActions ? styles.dropzoneCompact : null]}>
            <View style={styles.dropIcon}>
              <Ionicons name="cloud-upload-outline" size={28} color={colors.accentPressed} />
            </View>
            <Text style={styles.dropTitle}>Foto struk kamu</Text>
            <Text style={styles.helper}>
              Ambil foto baru atau pilih dari galeri. Izin kamera diminta hanya saat diperlukan.
            </Text>
            <View style={[styles.dropActions, stackDropActions ? styles.dropActionsStack : null]}>
              <Button
                label="Ambil dengan kamera"
                loading={busy === 'camera'}
                disabled={loading}
                onPress={() => void pick('camera')}
                accessibilityHint="Meminta izin kamera lalu membuka kamera perangkat."
                style={stackDropActions ? undefined : styles.dropAction}
              />
              <Button
                label="Pilih dari galeri"
                variant="secondary"
                loading={busy === 'library'}
                disabled={loading}
                onPress={() => void pick('library')}
                accessibilityHint="Membuka galeri foto perangkat."
                style={stackDropActions ? undefined : styles.dropAction}
              />
            </View>
            {Platform.OS === 'web' ? (
              <Text style={styles.pasteHint}>
                Atau tekan Ctrl+V / Cmd+V untuk menempel gambar dari clipboard.
              </Text>
            ) : null}
          </View>
        </Card>
      )}

      {preparing ? (
        <Notice
          tone="info"
          title="Menyiapkan foto"
          message="Memperkecil ukuran, mengubah ke format hemat, dan membersihkan metadata lokasi."
        />
      ) : null}

      {processing ? (
        <Card title="Membaca struk">
          <Animated.View
            style={[
              styles.scanBar,
              { opacity: pulse, transform: [{ scaleX: pulse }] },
            ]}
          />
          {PROGRESS_STEPS.map((step, index) => {
            const state =
              index < currentStep ? 'selesai' : index === currentStep ? 'berjalan' : 'menunggu';
            return (
              <View
                key={step.key}
                style={styles.progressRow}
                accessibilityLabel={`${step.label}: ${state}`}
              >
                <View style={styles.progressDot}>
                  {index < currentStep ? (
                    <Text style={styles.progressCheck}>✓</Text>
                  ) : index === currentStep ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text style={styles.progressIdle}>·</Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.progressLabel,
                    index === currentStep ? styles.progressLabelActive : null,
                  ]}
                >
                  {step.label}
                </Text>
              </View>
            );
          })}
          <Text style={styles.helper}>
            Jangan menutup aplikasi. Bila koneksi terputus, pekerjaan disimpan dan dicoba lagi.
          </Text>
        </Card>
      ) : null}

      {stage === 'done' && result ? (
        <Card title="Hasil tersimpan">
          <Notice
            tone="success"
            title="Bacaan struk selesai"
            message={`${result.extraction.items.length} item dengan total ${formatIDR(
              result.extraction.total,
            )} sudah disimpan sebagai draf.`}
          />
          {uncertainCount > 0 ? (
            <Notice
              tone="warning"
              title="Perlu diperiksa"
              message={`${uncertainCount} angka ditandai meragukan. Periksa sebelum membagikan tagihan.`}
            />
          ) : null}
          <Text style={styles.helper}>
            Pemeriksaan item dan penentuan pemesan dilakukan pada tahap berikutnya.
          </Text>
          <Button
            label="Unggah struk lain"
            variant="secondary"
            onPress={() => void startAnother()}
          />
        </Card>
      ) : null}

      {stage === 'queued' ? (
        <Card title="Menunggu koneksi">
          <Notice tone="warning" title="Pekerjaan disimpan" message={errorMessage} />
          {errorDetail ? (
            <Text selectable style={styles.errorDetail}>
              Kode: {errorDetail}
            </Text>
          ) : null}
          <Button
            label="Proses sekarang"
            variant="secondary"
            onPress={() => void startExtraction()}
          />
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
          <Button label="Coba lagi" variant="secondary" onPress={() => void startExtraction()} />
        </Card>
      ) : null}

      {issue ? (
        <View style={styles.issue}>
          <Notice tone="warning" title={issue.title} message={issue.message} />
          <Button
            label={issue.retry === 'gallery' ? 'Buka galeri' : 'Coba lagi'}
            variant="secondary"
            onPress={retryPick}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  helper: {
    fontSize: typography.small,
    lineHeight: 20,
    color: colors.textMuted,
  },
  dropzone: {
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: radii.lg,
    backgroundColor: '#F8FAFC',
    padding: spacing.xl,
  },
  dropzoneCompact: {
    padding: spacing.lg,
  },
  dropIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  dropTitle: {
    fontSize: typography.subheading,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
  },
  dropActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
    marginTop: spacing.sm,
  },
  dropActionsStack: {
    flexDirection: 'column',
  },
  dropAction: {
    flex: 1,
  },
  pasteHint: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  scanBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
    alignSelf: 'stretch',
  },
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
  previewMeta: {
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
  issue: {
    gap: spacing.sm,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 32,
  },
  progressDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressCheck: {
    color: colors.success,
    fontWeight: '800',
  },
  progressIdle: {
    color: colors.textMuted,
    fontWeight: '800',
  },
  progressLabel: {
    flex: 1,
    fontSize: typography.small,
    color: colors.textMuted,
  },
  progressLabelActive: {
    color: colors.text,
    fontWeight: '700',
  },
  // Detail sementara untuk membantu debugging di perangkat.
  errorDetail: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  buildTag: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
