import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  enqueuePendingUpload,
  listPendingUploads,
  processPendingUploads,
} from '../pendingUploads';
import { processReceipt } from '../receiptPipeline';
import { ensureAnonymousSession } from '../supabase';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __store: store,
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

jest.mock('../receiptPipeline', () => ({
  processReceipt: jest.fn(),
}));

jest.mock('../supabase', () => ({
  ensureAnonymousSession: jest.fn(),
}));

const processMock = processReceipt as jest.MockedFunction<typeof processReceipt>;
const sessionMock = ensureAnonymousSession as jest.MockedFunction<typeof ensureAnonymousSession>;

const successResult = {
  billId: 'bill-1',
  response: {
    extraction: {
      title: 'Warung',
      billDate: null,
      items: [{ name: 'Nasi', qty: 1, unitPrice: 25000 }],
      discount: 0,
      serviceCharge: 0,
      tax: 0,
      total: 25000,
    },
  },
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  sessionMock.mockResolvedValue({ ready: true, userId: 'user-1' });
  processMock.mockResolvedValue(successResult);
});

describe('pendingUploads', () => {
  it('menyimpan pekerjaan dan menggabungkan duplikat berdasarkan tagihan', async () => {
    await enqueuePendingUpload({ billId: 'bill-1', photoUri: 'file:///pertama.jpg' });
    await enqueuePendingUpload({ billId: 'bill-1', photoUri: 'file:///kedua.jpg' });

    const jobs = await listPendingUploads();

    expect(jobs).toHaveLength(1);
    expect(jobs[0].photoUri).toBe('file:///kedua.jpg');
  });

  it('menghapus pekerjaan setelah berhasil diproses', async () => {
    await enqueuePendingUpload({ billId: 'bill-1', photoUri: 'file:///foto.jpg' });

    const outcome = await processPendingUploads();

    expect(outcome).toEqual({ processed: 1, remaining: 0 });
    expect(processMock).toHaveBeenCalledWith({
      userId: 'user-1',
      billId: 'bill-1',
      photoUri: 'file:///foto.jpg',
    });
  });

  it('mempertahankan pekerjaan saat jaringan terputus', async () => {
    processMock.mockRejectedValue(new Error('Network request failed'));
    await enqueuePendingUpload({ billId: 'bill-1', photoUri: 'file:///foto.jpg' });

    const outcome = await processPendingUploads();

    expect(outcome).toEqual({ processed: 0, remaining: 1 });
    expect(await listPendingUploads()).toHaveLength(1);
  });

  it('menghapus pekerjaan setelah tiga kegagalan yang tidak dapat dicoba ulang', async () => {
    processMock.mockRejectedValue(new Error('Struk tidak dapat dibaca'));
    await enqueuePendingUpload({ billId: 'bill-1', photoUri: 'file:///foto.jpg' });

    await processPendingUploads();
    await processPendingUploads();
    await processPendingUploads();

    expect(await listPendingUploads()).toHaveLength(0);
  });

  it('tidak memproses apa pun bila sesi belum siap', async () => {
    sessionMock.mockResolvedValue({ ready: false, reason: 'unconfigured' });
    await enqueuePendingUpload({ billId: 'bill-1', photoUri: 'file:///foto.jpg' });

    const outcome = await processPendingUploads();

    expect(outcome).toEqual({ processed: 0, remaining: 1 });
    expect(processMock).not.toHaveBeenCalled();
  });
});
