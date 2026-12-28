import {
  addSharedItem,
  addSharedParticipant,
  buildSharedBillUrl,
  configureBillShare,
  getSharedBill,
  getSharedReceiptUrl,
  toggleSharedAssignment,
} from '../sharedBills';
import { requireSupabase } from '../supabase';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../supabase', () => ({
  requireSupabase: jest.fn(),
}));

const requireSupabaseMock = requireSupabase as jest.MockedFunction<typeof requireSupabase>;

function makeClient(overrides: {
  rpc?: jest.Mock;
  invoke?: jest.Mock;
}) {
  return {
    rpc: overrides.rpc ?? jest.fn(),
    functions: {
      invoke: overrides.invoke ?? jest.fn(),
    },
  } as unknown as ReturnType<typeof requireSupabase>;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('sharedBills', () => {
  it('membangun URL sharing dari token', () => {
    expect(buildSharedBillUrl('8f3a9c12e4b07d21')).toMatch(/\/s\/8f3a9c12e4b07d21$/);
  });

  it('memanggil configure_bill_share dengan parameter yang sesuai', async () => {
    const rpc = jest.fn().mockResolvedValue({
      data: {
        shareToken: 'abc1234567890def',
        shareEnabled: true,
        shareLocked: false,
        shareAllowAddItems: true,
        shareExpiresAt: '2026-12-31T00:00:00Z',
      },
      error: null,
    });
    requireSupabaseMock.mockReturnValue(makeClient({ rpc }));

    const result = await configureBillShare('bill-1', {
      enabled: true,
      allowAddItems: true,
    });

    expect(rpc).toHaveBeenCalledWith('configure_bill_share', {
      p_bill_id: 'bill-1',
      p_enabled: true,
      p_locked: null,
      p_allow_add_items: true,
      p_regenerate_token: false,
    });
    expect(result.shareToken).toBe('abc1234567890def');
  });

  it('mengubah error PGRST202 menjadi pesan migrasi 0006', async () => {
    const rpc = jest.fn().mockResolvedValue({
      data: null,
      error: { code: 'PGRST202', message: 'Could not find the function' },
    });
    requireSupabaseMock.mockReturnValue(makeClient({ rpc }));

    await expect(getSharedBill('8f3a9c12e4b07d21')).rejects.toThrow(/0006_shared_bills\.sql/);
  });

  it('memanggil RPC tambah peserta, toggle assignment, dan tambah item', async () => {
    const rpc = jest
      .fn()
      .mockResolvedValueOnce({
        data: { id: 'p-1', billId: 'b-1', name: 'Ani', position: 0 },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { itemId: 'i-1', participantId: 'p-1', checked: true },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          item: {
            id: 'i-2',
            billId: 'b-1',
            name: 'Es Teh',
            qty: 2,
            unitPrice: 5000,
            lineTotal: 10000,
            position: 1,
            addedByGuest: true,
            addedByName: 'Ani',
          },
          subtotal: 30000,
          total: 33000,
        },
        error: null,
      });
    requireSupabaseMock.mockReturnValue(makeClient({ rpc }));

    const person = await addSharedParticipant('8f3a9c12e4b07d21', 'Ani');
    expect(person.name).toBe('Ani');

    const toggle = await toggleSharedAssignment('8f3a9c12e4b07d21', 'i-1', 'p-1', true);
    expect(toggle.checked).toBe(true);

    const added = await addSharedItem('8f3a9c12e4b07d21', {
      name: 'Es Teh',
      qty: 2,
      unitPrice: 5000,
      addedBy: 'Ani',
    });
    expect(added.total).toBe(33000);
    expect(rpc).toHaveBeenLastCalledWith('add_shared_item', {
      p_token: '8f3a9c12e4b07d21',
      p_name: 'Es Teh',
      p_qty: 2,
      p_unit_price: 5000,
      p_added_by: 'Ani',
    });
  });

  it('meminta signed URL foto struk melalui edge function shared-receipt', async () => {
    const invoke = jest.fn().mockResolvedValue({
      data: { url: 'https://example.supabase.co/signed', expiresIn: 120 },
      error: null,
    });
    requireSupabaseMock.mockReturnValue(makeClient({ invoke }));

    const result = await getSharedReceiptUrl('8f3a9c12e4b07d21');
    expect(invoke).toHaveBeenCalledWith('shared-receipt', {
      body: { token: '8f3a9c12e4b07d21' },
    });
    expect(result).toEqual({
      url: 'https://example.supabase.co/signed',
      expiresIn: 120,
    });
  });
});
