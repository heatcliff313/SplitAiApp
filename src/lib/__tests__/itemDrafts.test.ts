import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  clearItemDraft,
  getItemDraft,
  listItemDrafts,
  processItemDrafts,
  saveItemDraft,
} from '../itemDrafts';
import { getBillDetail, updateBillItems } from '../bills';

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

jest.mock('../bills', () => ({
  getBillDetail: jest.fn(),
  updateBillItems: jest.fn(),
}));

const getDetailMock = getBillDetail as jest.MockedFunction<typeof getBillDetail>;
const updateMock = updateBillItems as jest.MockedFunction<typeof updateBillItems>;

const detail = {
  bill: {
    id: 'bill-1',
    ownerId: 'user-1',
    title: 'Warung',
    billDate: '2026-12-14',
    subtotal: 25000,
    discount: 0,
    serviceCharge: 0,
    tax: 0,
    total: 25000,
    roundingMode: 'raw' as const,
    status: 'draft' as const,
    receiptPath: null,
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:00:00.000Z',
  },
  items: [],
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  getDetailMock.mockResolvedValue(detail);
  updateMock.mockResolvedValue();
});

describe('itemDrafts', () => {
  it('menyimpan, membaca, dan menghapus draf item', async () => {
    await saveItemDraft('bill-1', [{ name: 'Nasi', qty: 2, unitPrice: 25000 }]);

    const draft = await getItemDraft('bill-1');
    expect(draft?.items).toEqual([{ name: 'Nasi', qty: 2, unitPrice: 25000 }]);
    expect(await listItemDrafts()).toHaveLength(1);

    await clearItemDraft('bill-1');
    expect(await getItemDraft('bill-1')).toBeNull();
  });

  it('memproses draf lalu menghapusnya setelah berhasil', async () => {
    await saveItemDraft('bill-1', [{ name: 'Nasi', qty: 2, unitPrice: 25000 }]);

    const outcome = await processItemDrafts();

    expect(outcome).toEqual({ processed: 1, remaining: 0 });
    expect(updateMock).toHaveBeenCalledWith('bill-1', detail.bill, [
      { name: 'Nasi', qty: 2, unitPrice: 25000 },
    ]);
    expect(await getItemDraft('bill-1')).toBeNull();
  });

  it('mempertahankan draf bila sinkronisasi gagal', async () => {
    updateMock.mockRejectedValue(new Error('Network request failed'));
    await saveItemDraft('bill-1', [{ name: 'Nasi', qty: 2, unitPrice: 25000 }]);

    const outcome = await processItemDrafts();

    expect(outcome).toEqual({ processed: 0, remaining: 1 });
    expect(await getItemDraft('bill-1')).not.toBeNull();
  });
});
