import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import Ionicons from '@expo/vector-icons/Ionicons';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import { Avatar } from '../components/ui/Avatar';
import { Stepper } from '../components/ui/Stepper';
import { StickyActionBar } from '../components/ui/StickyActionBar';
import { getBillDetail } from '../lib/bills';
import { describeError, errorTitle, getErrorMessage, isNetworkError } from '../lib/errors';
import {
  getParticipantDraft,
  saveParticipantDraft,
  clearParticipantDraft,
} from '../lib/participantDrafts';
import {
  getAssignedItemCount,
  getParticipantDirectory,
  getParticipants,
  syncParticipants,
  type ParticipantInput,
} from '../lib/participants';
import { getSettings } from '../lib/settings';
import { colors, radii, spacing, typography } from '../theme';

type ParticipantsScreenProps = {
  route: { params: { billId: string } };
  navigation: { goBack: () => void };
};

type RowState = {
  key: string;
  id?: string;
  name: string;
};

let rowCounter = 0;

function nextKey(): string {
  rowCounter += 1;
  return `participant-row-${Date.now()}-${rowCounter}`;
}

function toRow(participant: { id?: string; name: string }): RowState {
  return { key: nextKey(), id: participant.id, name: participant.name };
}

function nameKey(value: string): string {
  return value.trim().toLocaleLowerCase('id-ID');
}

export function ParticipantsScreen({ route, navigation }: ParticipantsScreenProps) {
  const { billId } = route.params;
  const [view, setView] = useState<'loading' | 'ready' | 'error'>('loading');
  const [billTitle, setBillTitle] = useState<string | null>(null);
  const [rows, setRows] = useState<RowState[]>([]);
  const [input, setInput] = useState('');
  const [addMessage, setAddMessage] = useState<{ tone: 'info' | 'warning'; text: string } | null>(
    null,
  );
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveDetail, setSaveDetail] = useState('');
  const [saveHeading, setSaveHeading] = useState('Peserta gagal disimpan');
  const [queued, setQueued] = useState(false);
  const [removal, setRemoval] = useState<{ row: RowState; count: number } | null>(null);
  const [checkingRemoval, setCheckingRemoval] = useState<string | null>(null);
  const [removalError, setRemovalError] = useState('');
  const [quickContacts, setQuickContacts] = useState<string[]>([]);

  const load = useCallback(async () => {
    setView('loading');
    setRemoval(null);
    setRemovalError('');
    try {
      const [detail, participants, draft, settings, directory] = await Promise.all([
        getBillDetail(billId),
        getParticipants(billId),
        getParticipantDraft(billId),
        getSettings(),
        getParticipantDirectory().catch(() => ({})),
      ]);

      const currentRows = (draft?.participants ?? participants).map(toRow);
      const currentNames = new Set(currentRows.map((row) => nameKey(row.name)));
      const frequency = new Map<string, number>();
      for (const names of Object.values(directory)) {
        for (const name of names) {
          const key = nameKey(name);
          if (!key || currentNames.has(key)) continue;
          frequency.set(name, (frequency.get(name) ?? 0) + 1);
        }
      }
      const frequent = [...frequency.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name]) => name);
      const quick = [...settings.savedContacts, ...frequent].filter(
        (name, index, all) =>
          Boolean(nameKey(name)) &&
          all.findIndex((candidate) => nameKey(candidate) === nameKey(name)) === index &&
          !currentNames.has(nameKey(name)),
      );
      setQuickContacts(quick.slice(0, 8));

      setBillTitle(detail.bill.title);
      setRows(currentRows);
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

  const requestRemove = async (row: RowState) => {
    if (rows.length <= 2) {
      setFormError('Minimal dua peserta harus tetap ada. Tambahkan peserta lain sebelum menghapus.');
      setRemoval(null);
      return;
    }

    setFormError('');
    setRemovalError('');

    if (!row.id) {
      setRemoval({ row, count: 0 });
      return;
    }

    setCheckingRemoval(row.key);
    try {
      const count = await getAssignedItemCount(row.id);
      setRemoval({ row, count });
    } catch (error) {
      setRemovalError(getErrorMessage(error));
    } finally {
      setCheckingRemoval(null);
    }
  };

  const confirmRemove = () => {
    if (!removal) return;

    if (rows.length <= 2) {
      setFormError('Minimal dua peserta harus tetap ada.');
      setRemoval(null);
      return;
    }

    setRows((current) => current.filter((row) => row.key !== removal.row.key));
    setRowErrors((current) => {
      const next = { ...current };
      delete next[removal.row.key];
      return next;
    });
    setAddMessage({
      tone: 'info',
      text: 'Peserta dihapus dari daftar. Tekan Simpan peserta untuk menerapkan perubahan.',
    });
    setRemoval(null);
  };

  const updateName = (key: string, name: string) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, name } : row)),
    );
    setRowErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const addNames = () => {
    const candidates = input
      .split(/[,;\n]+/)
      .map((value) => value.trim())
      .filter(Boolean);

    if (candidates.length === 0) {
      setAddMessage({ tone: 'warning', text: 'Tulis minimal satu nama peserta.' });
      return;
    }

    const next = [...rows];
    const seen = new Set(next.map((row) => nameKey(row.name)));
    let added = 0;
    let skipped = 0;
    let truncated = 0;

    for (const raw of candidates) {
      if (next.length >= 20) {
        skipped += 1;
        continue;
      }

      const name = raw.slice(0, 40);
      if (raw.length > 40) truncated += 1;
      const key = nameKey(name);
      if (!key || seen.has(key)) {
        skipped += 1;
        continue;
      }

      seen.add(key);
      next.push({ key: nextKey(), name });
      added += 1;
    }

    setRows(next);
    setInput('');
    setFormError('');

    const parts: string[] = [];
    if (added > 0) parts.push(`${added} nama ditambahkan.`);
    if (skipped > 0) parts.push(`${skipped} nama dilewati karena duplikat atau batas 20.`);
    if (truncated > 0) parts.push(`${truncated} nama dipotong menjadi 40 karakter.`);

    setAddMessage({
      tone: skipped > 0 || truncated > 0 ? 'warning' : 'info',
      text: parts.join(' ') || 'Tidak ada nama yang ditambahkan.',
    });
  };

  const addQuickContact = (name: string) => {
    if (rows.length >= 20) {
      setFormError('Maksimal 20 peserta per tagihan.');
      return;
    }
    const key = nameKey(name);
    if (!key) return;
    if (rows.some((row) => nameKey(row.name) === key)) {
      setAddMessage({ tone: 'warning', text: `${name} sudah ada di daftar.` });
      return;
    }
    setRows((current) => [...current, { key: nextKey(), name }]);
    setQuickContacts((current) => current.filter((candidate) => nameKey(candidate) !== key));
    setAddMessage({ tone: 'info', text: `${name} ditambahkan ke daftar.` });
    setFormError('');
  };

  const validate = (): ParticipantInput[] | null => {
    if (rows.length === 0) {
      setFormError('Tambahkan minimal satu peserta.');
      setRowErrors({});
      return null;
    }

    const errors: Record<string, string> = {};
    const seen = new Set<string>();
    const participants: ParticipantInput[] = [];

    for (const row of rows) {
      const name = row.name.trim();
      let message = '';

      if (!name) message = 'Nama peserta wajib diisi.';
      else if (name.length > 40) message = 'Nama maksimal 40 karakter.';
      else {
        const key = nameKey(name);
        if (seen.has(key)) message = 'Nama ini sudah dipakai peserta lain.';
        seen.add(key);
      }

      if (message) errors[row.key] = message;
      participants.push({ ...(row.id ? { id: row.id } : {}), name });
    }

    setRowErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError('Periksa nama peserta yang ditandai.');
      return null;
    }

    setFormError('');
    return participants;
  };

  const handleSave = async () => {
    if (saving) return;

    setSaveError('');
    setSaveDetail('');
    setQueued(false);

    const participants = validate();
    if (!participants) return;

    setSaving(true);
    try {
      await syncParticipants(billId, participants);
      await clearParticipantDraft(billId);
      setSaving(false);
      navigation.goBack();
    } catch (error) {
      setSaving(false);
      setSaveError(getErrorMessage(error));
      setSaveDetail(describeError(error));
      setSaveHeading(errorTitle(error));

      if (isNetworkError(error)) {
        try {
          await saveParticipantDraft(billId, participants);
          setQueued(true);
          setSaveHeading('Menunggu koneksi');
          setSaveError(
            'Koneksi terputus. Daftar peserta disimpan di perangkat dan akan dicoba lagi saat online.',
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
        <SectionTitle title="Peserta" subtitle="Memuat daftar peserta." />
        <Card>
          <View style={styles.loading} accessibilityLabel="Memuat peserta">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.helper}>Memuat peserta...</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (view === 'error') {
    return (
      <Screen safeTop={false}>
        <SectionTitle title="Peserta" />
        <Card title="Tidak dapat dimuat">
          <Notice tone="error" title="Peserta gagal dimuat" message={loadError} />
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
      <Screen safeTop={false}
        contentStyle={styles.screenContent}
        header={<Stepper steps={['Struk', 'Peserta', 'Bagi']} current={1} />}
        footer={
          <StickyActionBar>
            <Button
              label={queued ? 'Coba simpan' : 'Simpan peserta'}
              loading={saving}
              onPress={() => void handleSave()}
            />
            <Button label="Batal" variant="ghost" onPress={navigation.goBack} />
          </StickyActionBar>
        }
      >
        <SectionTitle
          title="Peserta"
          subtitle={billTitle ? `Siapa saja yang ikut di ${billTitle}?` : 'Siapa saja yang ikut patungan?'}
        />

        {draftLoaded ? (
          <Notice
            tone="warning"
            title="Belum tersinkron"
            message="Daftar peserta dari sesi offline dimuat. Simpan lagi untuk mengirimkannya."
          />
        ) : null}

        {quickContacts.length > 0 ? (
          <Card title="Teman sering diajak">
            <View style={styles.quickRow}>
              {quickContacts.map((name) => (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={`Tambahkan ${name}`}
                  onPress={() => addQuickContact(name)}
                  style={styles.quickChip}
                >
                  <Avatar name={name} size={24} />
                  <Text style={styles.quickName}>{name}</Text>
                  <Ionicons name="add-circle" size={16} color={colors.accent} />
                </Pressable>
              ))}
            </View>
          </Card>
        ) : null}

        <Card title="Tambah peserta">
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Nama teman, pisahkan dengan koma atau baris baru"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={400}
            style={styles.bulkInput}
            accessibilityLabel="Nama peserta baru"
          />
          <Text style={styles.helper}>
            Bisa menambah beberapa nama sekaligus. Nama ganda otomatis dilewati.
          </Text>
          <Button label="Tambah ke daftar" variant="secondary" onPress={addNames} />
        </Card>

        {addMessage ? (
          <Notice
            tone={addMessage.tone}
            title={addMessage.tone === 'warning' ? 'Sebagian nama dilewati' : 'Nama ditambahkan'}
            message={addMessage.text}
          />
        ) : null}

        <Card title={`Daftar peserta (${rows.length}/20)`}>
          {rows.length === 0 ? (
            <Text style={styles.helper}>Belum ada peserta. Tambahkan nama di atas.</Text>
          ) : (
            rows.map((row, index) => (
              <View key={row.key} style={styles.participantBlock}>
                <View style={styles.participantHeader}>
                  <View style={styles.participantIdentity}>
                    <Avatar name={row.name || `Peserta ${index + 1}`} size={34} />
                    <Badge label={`Peserta ${index + 1}`} />
                  </View>
                  {row.id ? null : <Text style={styles.newLabel}>Baru</Text>}
                </View>
                <TextInput
                  value={row.name}
                  onChangeText={(value) => updateName(row.key, value)}
                  placeholder="Nama peserta"
                  placeholderTextColor={colors.textMuted}
                  maxLength={40}
                  style={styles.nameInput}
                  accessibilityLabel={`Nama peserta ${index + 1}`}
                />
                {rowErrors[row.key] ? (
                  <Text style={styles.rowError}>{rowErrors[row.key]}</Text>
                ) : null}
                <Button
                  label="Hapus peserta"
                  variant="ghost"
                  loading={checkingRemoval === row.key}
                  disabled={saving}
                  onPress={() => void requestRemove(row)}
                />
              </View>
            ))
          )}
        </Card>

        {removalError ? (
          <Notice tone="error" title="Tidak dapat memeriksa item" message={removalError} />
        ) : null}

        {removal ? (
          <Card title="Hapus peserta?">
            <Notice
              tone="warning"
              title={`Hapus ${removal.row.name || 'peserta'}?`}
              message={
                removal.count > 0
                  ? `${removal.count} item yang ditugaskan akan menjadi belum ditugaskan. Tekan Simpan peserta untuk menerapkan.`
                  : 'Belum ada item yang ditugaskan. Tekan Simpan peserta untuk menerapkan.'
              }
            />
            <Button label="Ya, hapus peserta" variant="danger" onPress={confirmRemove} />
            <Button
              label="Batal"
              variant="secondary"
              onPress={() => setRemoval(null)}
            />
          </Card>
        ) : null}

        {rows.length < 2 ? (
          <Notice
            tone="warning"
            title="Minimal dua peserta"
            message="Pembagian baru bisa dimulai setelah ada minimal dua peserta."
          />
        ) : null}

        {formError ? <Notice tone="error" title="Periksa peserta" message={formError} /> : null}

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

      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screenContent: {
    paddingBottom: spacing.md,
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
  bulkInput: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: typography.body,
    color: colors.text,
    textAlignVertical: 'top',
  },
  participantBlock: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  participantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  participantIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  quickName: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.text,
  },
  newLabel: {
    fontSize: typography.tiny,
    color: colors.primary,
    fontWeight: '700',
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
  rowError: {
    fontSize: typography.tiny,
    color: colors.danger,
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
});
