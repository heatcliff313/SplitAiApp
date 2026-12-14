import { mapBillDetail } from '../bills';

const billRow = {
  id: 'bill-1',
  owner_id: 'user-1',
  title: 'Warung Sederhana',
  bill_date: '2026-12-14',
  subtotal: 100000,
  discount: 5000,
  service_charge: 4750,
  tax: 9975,
  total: 109725,
  rounding_mode: 'raw' as const,
  status: 'draft' as const,
  receipt_path: 'user-1/bill-1/receipt.jpg',
  ai_meta: { uncertainPositions: [1] },
  created_at: '2026-12-14T10:00:00.000Z',
  updated_at: '2026-12-14T10:00:00.000Z',
};

const itemRows = [
  {
    id: 'item-1',
    bill_id: 'bill-1',
    name: 'Nasi Goreng',
    qty: 2,
    unit_price: 25000,
    line_total: 50000,
    position: 0,
  },
  {
    id: 'item-2',
    bill_id: 'bill-1',
    name: 'Es Teh',
    qty: 1,
    unit_price: 5000,
    line_total: 5000,
    position: 1,
  },
];

describe('mapBillDetail', () => {
  it('memetakan kolom database dan menandai item yang meragukan', () => {
    const detail = mapBillDetail(billRow, itemRows);

    expect(detail.bill).toEqual({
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
      roundIncrement: 0,
      status: 'draft',
      receiptPath: 'user-1/bill-1/receipt.jpg',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    });
    expect(detail.items[0].uncertain).toBe(false);
    expect(detail.items[1].uncertain).toBe(true);
    expect(detail.items[1].unitPrice).toBe(5000);
    expect(detail.items[1].lineTotal).toBe(5000);
  });

  it('mengabaikan posisi keraguan yang tidak valid', () => {
    const detail = mapBillDetail(
      { ...billRow, ai_meta: { uncertainPositions: ['1', 9, 2.5, null] } },
      itemRows,
    );

    expect(detail.items.every((item) => !item.uncertain)).toBe(true);
  });

  it('tetap bekerja tanpa metadata keraguan', () => {
    const detail = mapBillDetail({ ...billRow, ai_meta: null }, itemRows);
    expect(detail.items.every((item) => !item.uncertain)).toBe(true);
  });
});
