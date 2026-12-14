import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_SETTINGS,
  getSettings,
  saveSettings,
} from '../settings';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    getItem: jest.fn(async (key: string) => store.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    clear: jest.fn(async () => {
      store.clear();
    }),
  };
});

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

describe('settings', () => {
  it('memakai default saat belum ada pengaturan', async () => {
    await expect(getSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it('menyimpan dan menggabungkan pengaturan', async () => {
    await saveSettings({
      defaultRoundIncrement: 500,
      paymentNote: 'BCA 123 a.n. Andi',
      savedContacts: ['Andi', 'Budi'],
    });

    const loaded = await getSettings();
    expect(loaded).toEqual({
      defaultRoundIncrement: 500,
      paymentNote: 'BCA 123 a.n. Andi',
      savedContacts: ['Andi', 'Budi'],
    });

    await saveSettings({ paymentNote: 'Gopay 0812' });
    expect((await getSettings()).paymentNote).toBe('Gopay 0812');
    expect((await getSettings()).savedContacts).toEqual(['Andi', 'Budi']);
  });
});
