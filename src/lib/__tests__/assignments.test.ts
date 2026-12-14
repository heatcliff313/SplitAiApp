import { requireSupabase } from '../supabase';
import { getItemAssignments, syncItemAssignments } from '../assignments';

jest.mock('../supabase', () => ({
  requireSupabase: jest.fn(),
}));

const requireMock = requireSupabase as jest.MockedFunction<typeof requireSupabase>;

const rows = [
  {
    id: 'item-1',
    item_assignments: [{ participant_id: 'p1' }, { participant_id: 'p2' }],
  },
  { id: 'item-2', item_assignments: null },
];

const order = jest.fn();
const eq = jest.fn(() => ({ order }));
const select = jest.fn(() => ({ eq }));
const from = jest.fn(() => ({ select }));
const rpc = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  requireMock.mockReturnValue({ from, rpc } as unknown as ReturnType<typeof requireSupabase>);
  order.mockResolvedValue({ data: rows, error: null });
  rpc.mockResolvedValue({ data: 3, error: null });
});

describe('getItemAssignments', () => {
  it('memetakan peserta per item', async () => {
    const assignments = await getItemAssignments('bill-1');

    expect(from).toHaveBeenCalledWith('bill_items');
    expect(select).toHaveBeenCalledWith('id, item_assignments(participant_id)');
    expect(eq).toHaveBeenCalledWith('bill_id', 'bill-1');
    expect(assignments).toEqual({
      'item-1': ['p1', 'p2'],
      'item-2': [],
    });
  });
});

describe('syncItemAssignments', () => {
  it('mengirim item dengan peserta unik dan melewati item kosong', async () => {
    const count = await syncItemAssignments('bill-1', [
      { itemId: 'item-1', participantIds: ['p1', 'p2', 'p1'] },
      { itemId: 'item-2', participantIds: [] },
    ]);

    expect(rpc).toHaveBeenCalledWith('sync_item_assignments', {
      p_bill_id: 'bill-1',
      p_assignments: [{ item_id: 'item-1', participant_ids: ['p1', 'p2'] }],
    });
    expect(count).toBe(3);
  });

  it('menolak item ganda dalam satu permintaan', async () => {
    await expect(
      syncItemAssignments('bill-1', [
        { itemId: 'item-1', participantIds: ['p1'] },
        { itemId: 'item-1', participantIds: ['p2'] },
      ]),
    ).rejects.toThrow(/Item yang sama/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('memberi pesan jelas bila migrasi 0005 belum dijalankan', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: {
        code: 'PGRST202',
        message: 'Could not find the function public.sync_item_assignments',
      },
    });

    await expect(
      syncItemAssignments('bill-1', [{ itemId: 'item-1', participantIds: ['p1'] }]),
    ).rejects.toThrow(/migrasi 0005/);
  });
});
