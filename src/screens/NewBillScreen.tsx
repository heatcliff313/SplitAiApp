import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, StyleSheet, Text, View } from 'react-native';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import {
  discardPreparedPhoto,
  prepareReceiptPhoto,
  preparedPhotoExists,
  type PreparedPhoto,
} from '../lib/receiptImage';
import {
  pickFromCamera,
  pickFromLibrary,
  type PhotoSource,
} from '../lib/receiptPicker';
import { colors, radii, spacing, typography } from '../theme';

type Issue = {
  title: string;
  message: string;
  retry: PhotoSource | 'gallery';
};

export function NewBillScreen() {
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState<PhotoSource | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);
  const photoRef = useRef<PreparedPhoto | null>(null);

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

  const pick = useCallback(async (source: PhotoSource) => {
    setIssue(null);
    setBusy(source);

    const outcome = source === 'camera' ? await pickFromCamera() : await pickFromLibrary();
    setBusy(null);

    if (outcome.status === 'cancelled') {
      return;
    }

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
  }, []);

  const removePhoto = async () => {
    if (photo) {
      await discardPreparedPhoto(photo.uri);
    }
    setPhoto(null);
    setIssue(null);
  };

  const retry = () => {
    if (!issue) return;
    void pick(issue.retry === 'gallery' ? 'library' : issue.retry);
  };

  const loading = preparing || busy !== null;
  const sizeLabel = photo?.fileSize
    ? `${Math.max(1, Math.round(photo.fileSize / 1024))} KB`
    : null;

  return (
    <Screen>
      <SectionTitle
        title="Unggah struk"
        subtitle="Ambil foto struk yang terang dan tidak terpotong. Foto diperkecil dan dibersihkan dari metadata sebelum diunggah."
      />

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
              loading={loading}
              onPress={() => void pick(photo.source)}
              style={styles.actionButton}
            />
            <Button
              label="Hapus foto"
              variant="ghost"
              onPress={() => void removePhoto()}
              style={styles.actionButton}
            />
          </View>
        </Card>
      ) : (
        <Card title="Pilih sumber foto">
          <Text style={styles.helper}>
            Kamera diminta hanya saat Anda memilihnya. Jika izin ditolak, galeri tetap tersedia.
          </Text>
          <Button
            label="Ambil dengan kamera"
            loading={busy === 'camera'}
            disabled={loading}
            onPress={() => void pick('camera')}
            accessibilityHint="Meminta izin kamera lalu membuka kamera perangkat."
          />
          <Button
            label="Pilih dari galeri"
            variant="secondary"
            loading={busy === 'library'}
            disabled={loading}
            onPress={() => void pick('library')}
            accessibilityHint="Membuka galeri foto perangkat."
          />
        </Card>
      )}

      {preparing ? (
        <Notice
          tone="info"
          title="Menyiapkan foto"
          message="Memperkecil ukuran, mengubah ke format hemat, dan membersihkan metadata lokasi."
        />
      ) : null}

      {issue ? (
        <View style={styles.issue}>
          <Notice tone="warning" title={issue.title} message={issue.message} />
          <Button
            label={issue.retry === 'gallery' ? 'Buka galeri' : 'Coba lagi'}
            variant="secondary"
            onPress={retry}
          />
        </View>
      ) : null}

      <Notice
        tone="info"
        title="Tanpa jaringan"
        message="Foto disiapkan di perangkat. Pembacaan struk menunggu koneksi dan dapat dicoba lagi tanpa memilih ulang foto."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  helper: {
    fontSize: typography.small,
    lineHeight: 20,
    color: colors.textMuted,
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
});
