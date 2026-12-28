import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Avatar } from '../components/ui/Avatar';
import { BottomNav } from '../components/ui/BottomNav';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { SectionTitle } from '../components/SectionTitle';
import { getErrorMessage } from '../lib/errors';
import { APP_BUILD } from '../lib/env';
import { getSettings, saveSettings, type AppSettings } from '../lib/settings';
import type { RoundIncrement } from '../lib/types';
import { colors, radii, spacing, typography } from '../theme';

type SettingsScreenProps = {
  navigation: {
    navigate: (screen: 'Home' | 'NewBill') => void;
  };
};

export function SettingsScreen({ navigation }: SettingsScreenProps) {
  const [settings, setSettings] = useState<AppSettings>({
    defaultRoundIncrement: 0,
    paymentNote: '',
    savedContacts: [],
  });
  const [contactInput, setContactInput] = useState('');
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [infoVisible, setInfoVisible] = useState(false);

  const load = useCallback(async () => {
    setSettings(await getSettings());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const persist = async (patch: Partial<AppSettings>) => {
    setError('');
    try {
      const next = await saveSettings(patch);
      setSettings(next);
      setSaved('Pengaturan tersimpan.');
      setTimeout(() => setSaved(''), 1800);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  };

  const addContact = () => {
    const name = contactInput.trim().slice(0, 40);
    if (!name) return;
    if (
      settings.savedContacts.some(
        (contact) => contact.toLowerCase() === name.toLowerCase(),
      )
    ) {
      setContactInput('');
      return;
    }
    void persist({ savedContacts: [...settings.savedContacts, name] });
    setContactInput('');
  };

  const removeContact = (name: string) => {
    void persist({
      savedContacts: settings.savedContacts.filter((contact) => contact !== name),
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen contentStyle={styles.content}>
        <SectionTitle
          title="Pengaturan"
          subtitle="Atur cara PatunganAI membagi dan membagikan tagihan."
        />

        <Card>
          <View style={styles.profileRow}>
            <Avatar name="PatunganAI User" size={52} />
            <View style={styles.profileText}>
              <Text style={styles.profileName}>Akun perangkat</Text>
              <Text style={styles.profileMeta}>Sesi anonim aktif · tanpa registrasi</Text>
            </View>
            <Ionicons name="shield-checkmark" size={20} color={colors.accent} />
          </View>
          <Button
            label="Tautkan akun"
            variant="secondary"
            onPress={() => setInfoVisible(true)}
          />
          {infoVisible ? (
            <Notice
              tone="info"
              title="Tautkan akun"
              message="Data saat ini terikat aman ke perangkat. Opsi masuk dengan email akan tersedia pada versi berikutnya."
            />
          ) : null}
        </Card>

        <Card title="Pembulatan default">
          <SegmentedControl
            options={[
              { label: 'Pas', value: '0' },
              { label: 'Rp 100', value: '100' },
              { label: 'Rp 500', value: '500' },
              { label: 'Rp 1.000', value: '1000' },
            ]}
            value={String(settings.defaultRoundIncrement)}
            onChange={(value) =>
              void persist({
                defaultRoundIncrement: Number(value) as RoundIncrement,
              })
            }
          />
          <Text style={styles.helper}>
            Dipakai otomatis saat tagihan baru dibuka. Kamu tetap bisa menggantinya di
            ringkasan.
          </Text>
        </Card>

        <Card title="Info pembayaran">
          <Text style={styles.helper}>
            Disematkan otomatis di teks WhatsApp, misalnya rekening atau e-wallet.
          </Text>
          <TextInput
            value={settings.paymentNote}
            onChangeText={(value) => setSettings((current) => ({ ...current, paymentNote: value }))}
            onBlur={() => void persist({ paymentNote: settings.paymentNote })}
            placeholder="BCA 123456789 a.n. Nama kamu"
            placeholderTextColor={colors.textMuted}
            maxLength={120}
            style={styles.input}
            accessibilityLabel="Info pembayaran"
          />
        </Card>

        <Card title="Teman sering diajak">
          <Text style={styles.helper}>
            Nama ini muncul sebagai chip cepat saat menambah peserta.
          </Text>
          <View style={styles.contactRow}>
            {settings.savedContacts.length === 0 ? (
              <Text style={styles.helper}>Belum ada teman tersimpan.</Text>
            ) : (
              settings.savedContacts.map((contact) => (
                <Pressable
                  key={contact}
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus ${contact} dari teman rutin`}
                  onPress={() => removeContact(contact)}
                  style={styles.contactChip}
                >
                  <Avatar name={contact} size={24} />
                  <Text style={styles.contactName}>{contact}</Text>
                  <Ionicons name="close" size={14} color={colors.textMuted} />
                </Pressable>
              ))
            )}
          </View>
          <View style={styles.addRow}>
            <TextInput
              value={contactInput}
              onChangeText={setContactInput}
              onSubmitEditing={addContact}
              placeholder="Nama teman"
              placeholderTextColor={colors.textMuted}
              maxLength={40}
              style={[styles.input, styles.addInput]}
              accessibilityLabel="Nama teman rutin"
            />
            <Button label="Tambah" variant="secondary" onPress={addContact} />
          </View>
        </Card>

        {saved ? <Notice tone="success" title="Tersimpan" message={saved} /> : null}
        {error ? <Notice tone="error" title="Pengaturan gagal disimpan" message={error} /> : null}

        <Text style={styles.build}>PatunganAI · Versi {APP_BUILD}</Text>
      </Screen>

      <BottomNav
        active="settings"
        onHistory={() => navigation.navigate('Home')}
        onScan={() => navigation.navigate('NewBill')}
        onSettings={() => undefined}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: 132,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  profileMeta: {
    fontSize: typography.tiny,
    color: colors.textMuted,
  },
  helper: {
    fontSize: typography.small,
    lineHeight: 20,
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
  addRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  addInput: {
    flex: 1,
    minWidth: 0,
  },
  contactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  contactChip: {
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
  contactName: {
    fontSize: typography.small,
    color: colors.text,
    fontWeight: '600',
  },
  build: {
    fontSize: typography.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
