import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  enqueuePendingDeletion,
  listPendingDeletions,
  processPendingDeletions,
} from '../pendingDeletions';
import { deleteBill, deleteReceipt } from '../bills';
import { ReceiptServiceError } from '../bills';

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
  deleteBill: jest.fn(),
  deleteReceipt: jest.fn(),
  ReceiptServiceError: class ReceiptServiceError extends Error {
    code: string;
    constructor(code: string, _status: number, message: string) {
      super(message);
      this.code = code;
    }
  },
}));

const deleteBillMock = deleteBill as jest.MockedFunction<typeof deleteBill>;
const deleteReceiptMock = deleteReceipt as jest.MockedFunction<typeof deleteReceipt>;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  deleteBillMock.mockResolvedValue({ photoDeleted: true, receiptPath: null });
  deleteReceiptMock.mockResolvedValue();
});

describe('pendingDeletions', () => {
  it('menyimpan dan memproses penghapusan', async () => {
    await enqueuePendingDeletion('bill-1');
    expect(await listPendingDeletions()).toHaveLength(1);

    const outcome = await processPendingDeletions();

    expect(outcome).toEqual({ processed: 1, remaining: 0 });
    expect(deleteBillMock).toHaveBeenCalledWith('bill-1');
  });

  it('membersihkan foto sisa setelah tagihan terhapus', async () => {
    deleteBillMock.mockResolvedValue({
      photoDeleted: false,
      receiptPath: 'user-1/bill-1/receipt.jpg',
    });
    await enqueuePendingDeletion('bill-1');

    await processPendingDeletions();

    expect(deleteReceiptMock).toHaveBeenCalledWith('user-1/bill-1/receipt.jpg');
    expect(await listPendingDeletions()).toHaveLength(0);
  });

  it('menghapus antrean bila tagihan sudah tidak ada', async () => {
    deleteBillMock.mockRejectedValue(
      new ReceiptServiceError('BILL_NOT_FOUND', 404, 'tidak ada'),
    );
    await enqueuePendingDeletion('bill-1');

    const outcome = await processPendingDeletions();

    expect(outcome).toEqual({ processed: 1, remaining: 0 });
  });

  it('mempertahankan antrean saat jaringan terputus', async () => {
    deleteBillMock.mockRejectedValue(new Error('Network request failed'));
    await enqueuePendingDeletion('bill-1');

    const outcome = await processPendingDeletions();

    expect(outcome).toEqual({ processed: 0, remaining: 1 });
  });
});
