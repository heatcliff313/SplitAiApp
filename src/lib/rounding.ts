import type { RoundIncrement } from './types';
import type { SplitResult } from './split';

/**
 * Menerapkan pembulatan tampilan tanpa mengubah mesin hitung proporsional.
 * Total tiap peserta dibulatkan ke atas ke kelipatan yang dipilih.
 */
export function applyRounding(
  split: SplitResult,
  increment: RoundIncrement,
): SplitResult {
  if (increment <= 0) return split;

  const participants = split.participants.map((participant) => {
    const rounded =
      participant.total > 0
        ? Math.ceil(participant.total / increment) * increment
        : participant.total;
    return {
      ...participant,
      rounding: rounded - participant.total,
      total: rounded,
    };
  });

  const computedTotal = participants.reduce(
    (sum, participant) => sum + participant.total,
    0,
  );

  return {
    ...split,
    participants,
    computedTotal,
    roundingDifference: computedTotal - split.billTotal,
    mode: 'round',
  };
}
