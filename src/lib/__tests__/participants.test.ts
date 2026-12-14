import { requireSupabase } from '../supabase';
import {
  getAssignedItemCount,
  getParticipants,
  syncParticipants,
} from '../participants';

jest.mock('../supabase', () => ({
  requireSupabase: jest.fn(),
}));

const requireMock = requireSupabase as jest.MockedFunction<typeof requireSupabase>;

const rows = [
  { id: 'p1', bill_id: 'bill-1', name: 'Andi', position: 0 },
  { id: 'p2', bill_id: 'bill-1', name: 'Budi', position: 1 },
];

const order = jest.fn();
const eq = jest.fn(() => ({ order }));
const select = jest.fn(() => ({ eq }));
const countEq = jest.fn();
const countSelect = jest.fn(() => ({ eq: countEq }));
const from = jest.fn((table: string) =>
  table === 'item_assignments' ? { select: countSelect } : { select },
);
const rpc = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  requireMock.mockReturnValue({ from, rpc } as unknown as ReturnType<typeof requireSupabase>);
  order.mockResolvedValue({ data: rows, error: null });
  rpc.mockResolvedValue({ data: rows, error: null });
  countEq.mockResolvedValue({ count: 3, error: null });
});

describe('getParticipants', () => {
  it('memuat peserta sesuai urutan', async () => {
    const participants = await getParticipants('bill-1');

    expect(from).toHaveBeenCalledWith('participants');
    expect(select).toHaveBeenCalledWith('id, bill_id, name, position');
    expect(eq).toHaveBeenCalledWith('bill_id', 'bill-1');
    expect(order).toHaveBeenCalledWith('position', { ascending: true });
    expect(participants).toEqual([
      { id: 'p1', billId: 'bill-1', name: 'Andi', position: 0 },
      { id: 'p2', billId: 'bill-1', name: 'Budi', position: 1 },
    ]);
  });
});

describe('getAssignedItemCount', () => {
  it('menghitung item yang ditugaskan ke peserta', async () => {
    const count = await getAssignedItemCount('p1');

    expect(from).toHaveBeenCalledWith('item_assignments');
    expect(countSelect).toHaveBeenCalledWith('participant_id', {
      count: 'exact',
      head: true,
    });
    expect(countEq).toHaveBeenCalledWith('participant_id', 'p1');
    expect(count).toBe(3);
  });

  it('mengembalikan nol bila tidak ada penugasan', async () => {
    countEq.mockResolvedValue({ count: null, error: null });
    await expect(getAssignedItemCount('p1')).resolves.toBe(0);
  });
});

describe('syncParticipants', () => {
  it('mengirim nama, posisi, dan id yang sudah ada', async () => {
    await syncParticipants('bill-1', [
      { id: 'p1', name: ' Andi ' },
      { name: 'Budi' },
    ]);

    expect(rpc).toHaveBeenCalledWith('sync_bill_participants', {
      p_bill_id: 'bill-1',
      p_participants: [
        { id: 'p1', name: 'Andi', position: 0 },
        { name: 'Budi', position: 1 },
      ],
    });
  });

  it('menolak nama ganda tanpa membedakan huruf besar kecil', async () => {
    await expect(
      syncParticipants('bill-1', [{ name: 'Budi' }, { name: ' budi ' }]),
    ).rejects.toThrow(/muncul lebih dari sekali/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('menolak lebih dari 20 peserta', async () => {
    const participants = Array.from({ length: 21 }, (_, index) => ({
      name: `Peserta ${index + 1}`,
    }));

    await expect(syncParticipants('bill-1', participants)).rejects.toThrow(/maksimal 20/);
  });

  it('memberi pesan jelas bila migrasi 0004 belum dijalankan', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: {
        code: 'PGRST202',
        message: 'Could not find the function public.sync_bill_participants',
      },
    });

    await expect(syncParticipants('bill-1', [{ name: 'Andi' }])).rejects.toThrow(
      /migrasi 0004/,
    );
  });
});
