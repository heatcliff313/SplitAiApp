import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Button } from './Button';
import { Card } from './Card';
import { Notice } from './Notice';
import { ConfirmModal } from './ui/ConfirmModal';
import {
  buildSharedBillUrl,
  configureBillShare,
  getBillShareConfig,
  type ShareConfig,
} from '../lib/sharedBills';
import { getErrorMessage } from '../lib/errors';
import { copyShareText, shareShareText } from '../lib/shareActions';
import { colors, radii, spacing, typography } from '../theme';

type BillShareCardProps = {
  billId: string;
  billTitle: string | null;
  onShareEnabled?: () => void;
};

export function BillShareCard({
  billId,
  billTitle,
  onShareEnabled,
}: BillShareCardProps) {
  const [config, setConfig] = useState<ShareConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const next = await getBillShareConfig(billId);
      setConfig(next);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [billId]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const updateConfig = async (patch: {
    enabled?: boolean;
    locked?: boolean;
    allowAddItems?: boolean;
    regenerateToken?: boolean;
  }) => {
    if (saving) return;
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const next = await configureBillShare(billId, patch);
      setConfig(next);
      if (patch.enabled) onShareEnabled?.();
      if (patch.regenerateToken) {
        setFeedback('Link sharing direset. Link lama tidak berlaku lagi.');
      } else if (patch.locked === true) {
        setFeedback('Pembagian dikunci (hanya-baca).');
      } else if (patch.locked === false) {
        setFeedback('Pembagian dibuka kembali.');
      }
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setSaving(false);
      setConfirmReset(false);
    }
  };

  const shareUrl = config?.shareToken ? buildSharedBillUrl(config.shareToken) : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    const ok = await copyShareText(shareUrl);
    setFeedback(ok ? 'Link sharing disalin.' : 'Gagal menyalin link. Salin manual.');
  };

  const handleShare = async () => {
    if (!shareUrl) return;
    const title = billTitle ? `Patungan ${billTitle}` : 'Patungan tagihan';
    const message = `${title} — tandai pesananmu di sini:\n${shareUrl}`;
    const outcome = await shareShareText(message);
    if (outcome.status === 'shared') {
      setFeedback('Link dibagikan.');
    } else if (outcome.status === 'error') {
      const ok = await copyShareText(shareUrl);
      setFeedback(ok ? 'Link disalin; tempel manual di WhatsApp.' : 'Gagal membagikan link.');
    }
  };

  if (loading) {
    return (
      <Card title="Mode Sharing">
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.helper}>Memuat pengaturan sharing...</Text>
        </View>
      </Card>
    );
  }

  return (
    <Card title="Mode Sharing">
      <Text style={styles.helper}>
        Bagikan link unik agar teman bisa menandai pesanannya sendiri tanpa login.
      </Text>

      {error ? (
        <Notice tone="warning" title="Mode sharing" message={error} />
      ) : null}

      {config ? (
        <>
          <View style={styles.toggleRow}>
            <View style={styles.toggleText}>
              <Text style={styles.toggleLabel}>Aktifkan link sharing</Text>
              <Text style={styles.toggleSub}>
                Berlaku 7 hari sejak diaktifkan
              </Text>
            </View>
            <Switch
              accessibilityLabel="Aktifkan link sharing"
              value={config.shareEnabled}
              disabled={saving}
              onValueChange={(value) => void updateConfig({ enabled: value })}
              trackColor={{ false: colors.border, true: colors.accent }}
            />
          </View>

          {config.shareEnabled && shareUrl ? (
            <>
              <View style={styles.urlBox}>
                <Ionicons name="link-outline" size={16} color={colors.accentPressed} />
                <Text selectable numberOfLines={1} style={styles.urlText}>
                  {shareUrl}
                </Text>
              </View>

              <View style={styles.actionRow}>
                <Button
                  label="Salin Link"
                  onPress={() => void handleCopy()}
                  disabled={saving}
                  style={styles.actionButton}
                />
                <Button
                  label="Kirim WA"
                  variant="secondary"
                  onPress={() => void handleShare()}
                  disabled={saving}
                  style={styles.actionButton}
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={styles.toggleLabel}>Izinkan teman tambah item</Text>
                  <Text style={styles.toggleSub}>
                    Total dihitung ulang di server; item asli aman
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Izinkan teman tambah item"
                  value={config.shareAllowAddItems}
                  disabled={saving}
                  onValueChange={(value) => void updateConfig({ allowAddItems: value })}
                  trackColor={{ false: colors.border, true: colors.accent }}
                />
              </View>

              <View style={styles.secondaryRow}>
                <Button
                  label={config.shareLocked ? 'Buka kunci' : 'Kunci pembagian'}
                  variant="secondary"
                  disabled={saving}
                  onPress={() => void updateConfig({ locked: !config.shareLocked })}
                  style={styles.actionButton}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Reset link sharing"
                  disabled={saving}
                  onPress={() => setConfirmReset(true)}
                  style={styles.resetButton}
                >
                  <Text style={styles.resetText}>Reset link</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </>
      ) : (
        <Button label="Muat ulang" variant="secondary" onPress={() => void loadConfig()} />
      )}

      {feedback ? (
        <Notice tone="success" title="Berhasil" message={feedback} />
      ) : null}

      <ConfirmModal
        visible={confirmReset}
        title="Reset link sharing?"
        message="Link lama akan langsung tidak berlaku dan diganti link baru."
        confirmLabel="Reset Link"
        destructive
        loading={saving}
        onConfirm={() => void updateConfig({ regenerateToken: true })}
        onCancel={() => setConfirmReset(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  helper: {
    fontSize: typography.small,
    lineHeight: 20,
    color: colors.textMuted,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  toggleLabel: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
  },
  toggleSub: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  urlBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  urlText: {
    flex: 1,
    minWidth: 0,
    fontSize: typography.tiny,
    fontWeight: '600',
    color: colors.accentPressed,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    minWidth: 0,
  },
  resetButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  resetText: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.danger,
  },
});
