import { requireSupabase } from '../supabase';
import {
  updateBillCharges,
  updateBillItems,
  updateRoundingMode,
} from '../bills';
import type { Bill } from '../types';

jest.mock('../supabase', () => ({
  requireSupabase: jest.fn(),
}));

const requireMock = requireSupabase as jest.MockedFunction<typeof requireSupabase>;
const rpc = jest.fn();

const bill: Bill = {
  id: 'bill-1',
  ownerId: 'user-1',
  title: 'Warung Sederhana',
  billDate: '2026-12-14',
  subtotal: 100000,
  discount: 5000,
  serviceCharge: 4750,
  tax: 9975,
  total: 109725,
  roundingMode: 'raw',
  status: 'draft',
  receiptPath: 'user-1/bill-1/receipt.jpg',
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  requireMock.mockReturnValue({ rpc } as unknown as ReturnType<typeof requireSupabase>);
  rpc.mockResolvedValue({ error: null });
});

describe('updateBillItems', () => {
  it('menyimpan item baru dan mempertahankan biaya tagihan', async () => {
    await updateBillItems('bill-1', bill, [
      { name: 'Nasi Goreng', qty: 2, unitPrice: 25000 },
      { name: 'Es Teh', qty: 1, unitPrice: 5000 },
    ]);

    expect(rpc).toHaveBeenCalledWith('save_receipt_extraction', {
      p_bill_id: 'bill-1',
      p_payload: {
        title: 'Warung Sederhana',
        billDate: '2026-12-14',
        subtotal: 55000,
        discount: 5000,
        serviceCharge: 4750,
        tax: 9975,
        total: 109725,
        items: [
          { name: 'Nasi Goreng', qty: 2, unitPrice: 25000 },
          { name: 'Es Teh', qty: 1, unitPrice: 5000 },
        ],
        aiMeta: {},
      },
    });
  });

  it('menolak daftar item kosong tanpa memanggil server', async () => {
    await expect(updateBillItems('bill-1', bill, [])).rejects.toThrow(
      'Minimal satu item harus ada',
    );
    expect(rpc).not.toHaveBeenCalled();
  });

  it('memberi pesan jelas bila fungsi penyimpanan belum ada', async () => {
    rpc.mockResolvedValue({
      error: {
        code: 'PGRST202',
        message: 'Could not find the function public.save_receipt_extraction',
      },
    });

    await expect(
      updateBillItems('bill-1', bill, [
        { name: 'Nasi Goreng', qty: 2, unitPrice: 25000 },
      ]),
    ).rejects.toThrow(/migrasi 0003/);
  });
});

describe('updateBillCharges', () => {
  const single = jest.fn();
  const select = jest.fn(() => ({ single }));
  const eq = jest.fn(() => ({ select }));
  const update = jest.fn(() => ({ eq }));
  const from = jest.fn(() => ({ update }));

  beforeEach(() => {
    jest.clearAllMocks();
    requireMock.mockReturnValue({ from } as unknown as ReturnType<typeof requireSupabase>);
    single.mockResolvedValue({ data: { id: 'bill-1' }, error: null });
  });

  it('memperbarui diskon, layanan, pajak, dan total', async () => {
    await updateBillCharges('bill-1', {
      discount: 5000,
      serviceCharge: 4750,
      tax: 9975,
      total: 109725,
    });

    expect(from).toHaveBeenCalledWith('bills');
    expect(update).toHaveBeenCalledWith({
      discount: 5000,
      service_charge: 4750,
      tax: 9975,
      total: 109725,
    });
    expect(eq).toHaveBeenCalledWith('id', 'bill-1');
    expect(select).toHaveBeenCalledWith('id');
    expect(single).toHaveBeenCalled();
  });

  it('menyimpan mode pembulatan pada tagihan', async () => {
    await updateRoundingMode('bill-1', 'round');

    expect(update).toHaveBeenCalledWith({ rounding_mode: 'round' });
    expect(eq).toHaveBeenCalledWith('id', 'bill-1');
  });

  it('melempar galat bila baris tidak dapat diperbarui', async () => {
    single.mockResolvedValue({ data: null, error: { message: 'ditolak' } });

    await expect(
      updateBillCharges('bill-1', {
        discount: 0,
        serviceCharge: 0,
        tax: 0,
        total: 0,
      }),
    ).rejects.toThrow(/Biaya tagihan gagal disimpan/);
  });
});
