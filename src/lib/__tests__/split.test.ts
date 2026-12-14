import { allocateProportional, calculateSplit } from '../split';

const participants = [
  { id: 'a', name: 'Andi' },
  { id: 'b', name: 'Budi' },
  { id: 'c', name: 'Citra' },
];

describe('allocateProportional', () => {
  it('membagi sesuai bobot dan menjaga jumlah', () => {
    expect(allocateProportional(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocateProportional(60000, [75000, 25000])).toEqual([45000, 15000]);
    expect(allocateProportional(10000, [0, 0])).toEqual([5000, 5000]);
  });

  it('mengembalikan nol untuk nominal nol', () => {
    expect(allocateProportional(0, [1, 2])).toEqual([0, 0]);
  });
});

describe('calculateSplit', () => {
  it('membagi item rata dan menjumlahkan total tagihan', () => {
    const result = calculateSplit({
      participants: participants.slice(0, 2),
      items: [
        { id: 'item-1', name: 'Nasi', lineTotal: 10000 },
        { id: 'item-2', name: 'Sate', lineTotal: 20000 },
      ],
      assignments: {
        'item-1': ['a', 'b'],
        'item-2': ['a'],
      },
      discount: 0,
      serviceCharge: 0,
      tax: 0,
      billTotal: 30000,
    });

    expect(result.participants[0].base).toBe(25000);
    expect(result.participants[1].base).toBe(5000);
    expect(result.computedTotal).toBe(30000);
    expect(result.unassignedItemIds).toEqual([]);
  });

  it('membagi sisa rupiah secara deterministik', () => {
    const result = calculateSplit({
      participants,
      items: [{ id: 'item-1', name: 'Nasi', lineTotal: 10000 }],
      assignments: { 'item-1': ['a', 'b', 'c'] },
      discount: 0,
      serviceCharge: 0,
      tax: 0,
      billTotal: 10000,
    });

    expect(result.participants.map((participant) => participant.base)).toEqual([
      3334, 3333, 3333,
    ]);
  });

  it('membagi diskon, layanan, dan pajak proporsional terhadap pesanan', () => {
    const result = calculateSplit({
      participants: participants.slice(0, 2),
      items: [
        { id: 'item-1', name: 'Nasi', lineTotal: 75000 },
        { id: 'item-2', name: 'Teh', lineTotal: 25000 },
      ],
      assignments: { 'item-1': ['a'], 'item-2': ['b'] },
      discount: 10000,
      serviceCharge: 5000,
      tax: 10000,
      billTotal: 105000,
    });

    expect(result.participants[0]).toMatchObject({
      base: 75000,
      discount: 7500,
      serviceCharge: 3750,
      tax: 7500,
      total: 78750,
    });
    expect(result.participants[1]).toMatchObject({
      base: 25000,
      discount: 2500,
      serviceCharge: 1250,
      tax: 2500,
      total: 26250,
    });
    expect(result.computedTotal).toBe(105000);
  });

  it('menyeimbangkan selisih total manual ke peserta dengan dasar terbesar', () => {
    const result = calculateSplit({
      participants: participants.slice(0, 2),
      items: [
        { id: 'item-1', name: 'Nasi', lineTotal: 75000 },
        { id: 'item-2', name: 'Teh', lineTotal: 25000 },
      ],
      assignments: { 'item-1': ['a'], 'item-2': ['b'] },
      discount: 10000,
      serviceCharge: 5000,
      tax: 10000,
      billTotal: 105500,
    });

    expect(result.participants[0].reconciliation).toBe(500);
    expect(result.participants[0].total).toBe(79250);
    expect(result.computedTotal).toBe(105500);
  });

  it('menandai item tanpa peserta dan mengabaikan peserta tak dikenal', () => {
    const result = calculateSplit({
      participants: participants.slice(0, 2),
      items: [
        { id: 'item-1', name: 'Nasi', lineTotal: 50000 },
        { id: 'item-2', name: 'Teh', lineTotal: 10000 },
      ],
      assignments: { 'item-1': ['a', 'tidak-ada'], 'item-2': [] },
      discount: 0,
      serviceCharge: 0,
      tax: 0,
      billTotal: 50000,
    });

    expect(result.participants[0].base).toBe(50000);
    expect(result.participants[1].base).toBe(0);
    expect(result.unassignedItemIds).toEqual(['item-2']);
    expect(result.computedTotal).toBe(50000);
  });

  it('membagi biaya rata bila semua peserta tidak punya item', () => {
    const result = calculateSplit({
      participants: participants.slice(0, 2),
      items: [],
      assignments: {},
      discount: 0,
      serviceCharge: 1000,
      tax: 0,
      billTotal: 1000,
    });

    expect(result.participants.map((participant) => participant.total)).toEqual([
      500, 500,
    ]);
  });

  it('membulatkan total per peserta ke atas ke kelipatan lima ratus', () => {
    const result = calculateSplit({
      participants: participants.slice(0, 2),
      items: [{ id: 'item-1', name: 'Nasi', lineTotal: 50001 }],
      assignments: { 'item-1': ['a', 'b'] },
      discount: 0,
      serviceCharge: 0,
      tax: 0,
      billTotal: 50001,
      roundingMode: 'round',
    });

    expect(result.participants[0].total).toBe(25500);
    expect(result.participants[1].total).toBe(25000);
    expect(result.roundingDifference).toBe(499);
    expect(result.mode).toBe('round');
  });
});
