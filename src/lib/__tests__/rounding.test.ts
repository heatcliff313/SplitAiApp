import { applyRounding } from '../rounding';
import { calculateSplit } from '../split';

const raw = calculateSplit({
  participants: [
    { id: 'a', name: 'Andi' },
    { id: 'b', name: 'Budi' },
  ],
  items: [{ id: 'item-1', name: 'Nasi', lineTotal: 50001 }],
  assignments: { 'item-1': ['a', 'b'] },
  discount: 0,
  serviceCharge: 0,
  tax: 0,
  billTotal: 50001,
});

describe('applyRounding', () => {
  it('mengembalikan hasil yang sama untuk mode eksak', () => {
    expect(applyRounding(raw, 0)).toBe(raw);
  });

  it('membulatkan total peserta ke atas ke kelipatan 500', () => {
    const result = applyRounding(raw, 500);

    expect(result.participants.map((participant) => participant.total)).toEqual([
      25500, 25000,
    ]);
    expect(result.participants.map((participant) => participant.rounding)).toEqual([
      499, 0,
    ]);
    expect(result.roundingDifference).toBe(499);
    expect(result.mode).toBe('round');
  });

  it('mendukung kelipatan 100 dan 1000', () => {
    expect(
      applyRounding(raw, 100).participants.map((participant) => participant.total),
    ).toEqual([25100, 25000]);
    expect(
      applyRounding(raw, 1000).participants.map((participant) => participant.total),
    ).toEqual([26000, 25000]);
  });
});
