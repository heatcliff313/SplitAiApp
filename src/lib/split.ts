export type SplitRoundingMode = 'raw' | 'round';

export type SplitItem = {
  id: string;
  name: string;
  lineTotal: number;
};

export type SplitParticipant = {
  id: string;
  name: string;
};

export type SplitInput = {
  participants: SplitParticipant[];
  items: SplitItem[];
  assignments: Record<string, string[]>;
  discount: number;
  serviceCharge: number;
  tax: number;
  billTotal: number;
  roundingMode?: SplitRoundingMode;
};

export type SplitItemShare = {
  itemId: string;
  itemName: string;
  amount: number;
};

export type SplitParticipantResult = {
  participantId: string;
  name: string;
  base: number;
  discount: number;
  serviceCharge: number;
  tax: number;
  reconciliation: number;
  rounding: number;
  total: number;
  itemShares: SplitItemShare[];
};

export type SplitResult = {
  participants: SplitParticipantResult[];
  subtotal: number;
  discount: number;
  serviceCharge: number;
  tax: number;
  billTotal: number;
  computedTotal: number;
  unassignedItemIds: string[];
  roundingDifference: number;
  mode: SplitRoundingMode;
};

/**
 * Membagi sejumlah uang proporsional terhadap bobot, memakai bilangan bulat
 * rupiah. Sisa pembulatan dibagikan ke bobot dengan pecahan terbesar sehingga
 * jumlah hasil selalu sama dengan amount.
 */
export function allocateProportional(amount: number, weights: number[]): number[] {
  const count = weights.length;
  if (count === 0) return [];

  const total = Math.max(0, Math.round(amount));
  if (total === 0) return weights.map(() => 0);

  const safeWeights = weights.map((weight) =>
    Number.isFinite(weight) && weight > 0 ? weight : 0,
  );
  const totalWeight = safeWeights.reduce((sum, weight) => sum + weight, 0);

  if (totalWeight <= 0) {
    const base = Math.floor(total / count);
    let remainder = total - base * count;
    return safeWeights.map(() => {
      const value = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      return value;
    });
  }

  const exact = safeWeights.map((weight) => (total * weight) / totalWeight);
  const shares = exact.map((value) => Math.floor(value));
  let remainder = total - shares.reduce((sum, value) => sum + value, 0);

  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  for (let index = 0; index < remainder; index += 1) {
    shares[order[index].index] += 1;
  }

  return shares;
}

export function calculateSplit(input: SplitInput): SplitResult {
  const participantIndex = new Map<string, number>();
  input.participants.forEach((participant, index) => {
    participantIndex.set(participant.id, index);
  });

  const bases = input.participants.map(() => 0);
  const itemShares: SplitItemShare[][] = input.participants.map(() => []);
  const unassignedItemIds: string[] = [];

  for (const item of input.items) {
    const assignedIds = [...new Set(input.assignments[item.id] ?? [])].filter((id) =>
      participantIndex.has(id),
    );

    if (assignedIds.length === 0) {
      unassignedItemIds.push(item.id);
      continue;
    }

    const lineTotal = Math.max(0, Math.round(item.lineTotal));
    const base = Math.floor(lineTotal / assignedIds.length);
    let remainder = lineTotal - base * assignedIds.length;

    for (const participantId of assignedIds) {
      const index = participantIndex.get(participantId);
      if (index === undefined) continue;

      const amount = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;

      bases[index] += amount;
      itemShares[index].push({
        itemId: item.id,
        itemName: item.name,
        amount,
      });
    }
  }

  const discountShares = allocateProportional(input.discount, bases);
  const serviceShares = allocateProportional(input.serviceCharge, bases);
  const taxShares = allocateProportional(input.tax, bases);

  const participants: SplitParticipantResult[] = input.participants.map(
    (participant, index) => ({
      participantId: participant.id,
      name: participant.name,
      base: bases[index],
      discount: discountShares[index],
      serviceCharge: serviceShares[index],
      tax: taxShares[index],
      reconciliation: 0,
      rounding: 0,
      total:
        bases[index] -
        discountShares[index] +
        serviceShares[index] +
        taxShares[index],
      itemShares: itemShares[index],
    }),
  );

  const billTotal = Math.max(0, Math.round(input.billTotal));
  const computedBeforeReconciliation = participants.reduce(
    (sum, participant) => sum + participant.total,
    0,
  );
  const difference = billTotal - computedBeforeReconciliation;

  if (difference !== 0 && participants.length > 0) {
    let targetIndex = 0;
    for (let index = 1; index < participants.length; index += 1) {
      if (participants[index].base > participants[targetIndex].base) {
        targetIndex = index;
      }
    }
    participants[targetIndex].reconciliation += difference;
    participants[targetIndex].total += difference;
  }

  const mode = input.roundingMode ?? 'raw';
  let roundingDifference = 0;

  if (mode === 'round') {
    for (const participant of participants) {
      const rounded =
        participant.total > 0
          ? Math.ceil(participant.total / 500) * 500
          : participant.total;
      participant.rounding = rounded - participant.total;
      participant.total = rounded;
    }
    roundingDifference =
      participants.reduce((sum, participant) => sum + participant.total, 0) -
      billTotal;
  }

  return {
    participants,
    subtotal: input.items.reduce(
      (sum, item) => sum + Math.max(0, Math.round(item.lineTotal)),
      0,
    ),
    discount: Math.max(0, Math.round(input.discount)),
    serviceCharge: Math.max(0, Math.round(input.serviceCharge)),
    tax: Math.max(0, Math.round(input.tax)),
    billTotal,
    computedTotal: participants.reduce(
      (sum, participant) => sum + participant.total,
      0,
    ),
    unassignedItemIds,
    roundingDifference,
    mode,
  };
}
