import AsyncStorage from '@react-native-async-storage/async-storage';

import type { RoundIncrement } from './types';

export type AppSettings = {
  defaultRoundIncrement: RoundIncrement;
  paymentNote: string;
  savedContacts: string[];
};

const STORAGE_KEY = 'splitapp.settings.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultRoundIncrement: 0,
  paymentNote: '',
  savedContacts: [],
};

function normalizeIncrement(value: unknown): RoundIncrement {
  return value === 100 || value === 500 || value === 1000 ? value : 0;
}

function normalizeContacts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export async function getSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_SETTINGS;
    const record = parsed as Record<string, unknown>;
    return {
      defaultRoundIncrement: normalizeIncrement(record.defaultRoundIncrement),
      paymentNote:
        typeof record.paymentNote === 'string' ? record.paymentNote.slice(0, 120) : '',
      savedContacts: normalizeContacts(record.savedContacts),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = {
    defaultRoundIncrement:
      patch.defaultRoundIncrement === undefined
        ? current.defaultRoundIncrement
        : normalizeIncrement(patch.defaultRoundIncrement),
    paymentNote:
      patch.paymentNote === undefined
        ? current.paymentNote
        : patch.paymentNote.slice(0, 120),
    savedContacts:
      patch.savedContacts === undefined
        ? current.savedContacts
        : normalizeContacts(patch.savedContacts),
  };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}
