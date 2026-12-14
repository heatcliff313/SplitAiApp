import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  clearChargeDraft,
  getChargeDraft,
  listChargeDrafts,
  processChargeDrafts,
  saveChargeDraft,
} from '../chargeDrafts';
import { updateBillCharges } from '../bills';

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
  updateBillCharges: jest.fn(),
}));

const updateMock = updateBillCharges as jest.MockedFunction<typeof updateBillCharges>;

const charges = {
  discount: 5000,
  serviceCharge: 4750,
  tax: 9975,
  total: 109725,
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  updateMock.mockResolvedValue();
});

describe('chargeDrafts', () => {
  it('menyimpan, membaca, dan menghapus draf biaya', async () => {
    await saveChargeDraft('bill-1', charges);

    expect((await getChargeDraft('bill-1'))?.charges).toEqual(charges);
    expect(await listChargeDrafts()).toHaveLength(1);

    await clearChargeDraft('bill-1');
    expect(await getChargeDraft('bill-1')).toBeNull();
  });

  it('memproses draf lalu menghapusnya setelah berhasil', async () => {
    await saveChargeDraft('bill-1', charges);

    const outcome = await processChargeDrafts();

    expect(outcome).toEqual({ processed: 1, remaining: 0 });
    expect(updateMock).toHaveBeenCalledWith('bill-1', charges);
    expect(await getChargeDraft('bill-1')).toBeNull();
  });

  it('mempertahankan draf bila sinkronisasi gagal', async () => {
    updateMock.mockRejectedValue(new Error('Network request failed'));
    await saveChargeDraft('bill-1', charges);

    const outcome = await processChargeDrafts();

    expect(outcome).toEqual({ processed: 0, remaining: 1 });
    expect(await getChargeDraft('bill-1')).not.toBeNull();
  });
});
