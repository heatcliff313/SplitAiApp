import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getBillHistorySnapshot,
  saveBillHistorySnapshot,
} from '../billHistory';
import type { BillSummary } from '../bills';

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

const bills: BillSummary[] = [
  {
    id: 'bill-1',
    title: 'Warung',
    billDate: '2026-12-14',
    total: 105000,
    status: 'draft',
    roundingMode: 'raw',
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:00:00.000Z',
  },
];

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

describe('billHistory', () => {
  it('menyimpan dan membaca salinan riwayat', async () => {
    await saveBillHistorySnapshot(bills);
    expect(await getBillHistorySnapshot()).toEqual(bills);
  });

  it('mengembalikan daftar kosong untuk data rusak', async () => {
    await AsyncStorage.setItem('splitapp.billHistory.v1', '{rusak');
    expect(await getBillHistorySnapshot()).toEqual([]);
  });
});
