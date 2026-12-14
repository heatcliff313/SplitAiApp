import AsyncStorage from '@react-native-async-storage/async-storage';

import { updateBillCharges, type BillCharges } from './bills';

export type ChargeDraft = {
  billId: string;
  charges: BillCharges;
  updatedAt: string;
};

const STORAGE_KEY = 'splitapp.chargeDrafts.v1';

type DraftMap = Record<string, ChargeDraft>;

function isCharges(value: unknown): value is BillCharges {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.discount === 'number' &&
    Number.isFinite(record.discount) &&
    record.discount >= 0 &&
    typeof record.serviceCharge === 'number' &&
    Number.isFinite(record.serviceCharge) &&
    record.serviceCharge >= 0 &&
    typeof record.tax === 'number' &&
    Number.isFinite(record.tax) &&
    record.tax >= 0 &&
    typeof record.total === 'number' &&
    Number.isFinite(record.total) &&
    record.total >= 0
  );
}

function isDraft(value: unknown): value is ChargeDraft {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.billId === 'string' &&
    typeof record.updatedAt === 'string' &&
    isCharges(record.charges)
  );
}

async function readDrafts(): Promise<DraftMap> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }

    const drafts: DraftMap = {};
    for (const [billId, value] of Object.entries(parsed)) {
      if (isDraft(value)) drafts[billId] = value;
    }
    return drafts;
  } catch {
    return {};
  }
}

async function writeDrafts(drafts: DraftMap): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
}

export async function saveChargeDraft(
  billId: string,
  charges: BillCharges,
): Promise<void> {
  const drafts = await readDrafts();
  drafts[billId] = {
    billId,
    charges,
    updatedAt: new Date().toISOString(),
  };
  await writeDrafts(drafts);
}

export async function getChargeDraft(billId: string): Promise<ChargeDraft | null> {
  return (await readDrafts())[billId] ?? null;
}

export async function clearChargeDraft(billId: string): Promise<void> {
  const drafts = await readDrafts();
  if (!drafts[billId]) return;
  delete drafts[billId];
  await writeDrafts(drafts);
}

export async function listChargeDrafts(): Promise<ChargeDraft[]> {
  return Object.values(await readDrafts());
}

let running = false;

export async function processChargeDrafts(): Promise<{
  processed: number;
  remaining: number;
}> {
  if (running) {
    return { processed: 0, remaining: (await listChargeDrafts()).length };
  }

  running = true;
  let processed = 0;

  try {
    for (const draft of await listChargeDrafts()) {
      try {
        await updateBillCharges(draft.billId, draft.charges);
        await clearChargeDraft(draft.billId);
        processed += 1;
      } catch {
        break;
      }
    }
  } finally {
    running = false;
  }

  return { processed, remaining: (await listChargeDrafts()).length };
}
