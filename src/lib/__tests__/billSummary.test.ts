import { requireSupabase } from '../supabase';
import { getBills, mapBillSummary } from '../bills';

jest.mock('../supabase', () => ({
  requireSupabase: jest.fn(),
}));

const requireMock = requireSupabase as jest.MockedFunction<typeof requireSupabase>;

const rows = [
  {
    id: 'bill-1',
    title: 'Warung',
    bill_date: '2026-12-14',
    total: 105000,
    status: 'draft' as const,
    rounding_mode: 'raw' as const,
    created_at: '2026-12-14T10:00:00.000Z',
    updated_at: '2026-12-14T10:00:00.000Z',
  },
];

const limit = jest.fn();
const order = jest.fn(() => ({ limit }));
const select = jest.fn(() => ({ order }));
const from = jest.fn(() => ({ select }));

beforeEach(() => {
  jest.clearAllMocks();
  requireMock.mockReturnValue({ from } as unknown as ReturnType<typeof requireSupabase>);
  limit.mockResolvedValue({ data: rows, error: null });
});

describe('getBills', () => {
  it('memuat tagihan terbaru dan memetakan kolom', async () => {
    const bills = await getBills(20);

    expect(from).toHaveBeenCalledWith('bills');
    expect(select).toHaveBeenCalledWith(
      'id, title, bill_date, total, status, rounding_mode, created_at, updated_at',
    );
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(20);
    expect(bills).toEqual([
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
    ]);
  });

  it('membatasi jumlah riwayat maksimal lima puluh', async () => {
    await getBills(999);
    expect(limit).toHaveBeenCalledWith(50);
  });
});

describe('mapBillSummary', () => {
  it('memetakan satu baris ringkasan', () => {
    expect(mapBillSummary(rows[0])).toMatchObject({
      id: 'bill-1',
      billDate: '2026-12-14',
      roundingMode: 'raw',
    });
  });
});
