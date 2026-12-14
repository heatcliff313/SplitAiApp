import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getBillDetail,
  updateBillItems,
  type EditableBillItem,
} from './bills';

export type ItemDraft = {
  billId: string;
  items: EditableBillItem[];
  updatedAt: string;
};

const STORAGE_KEY = 'splitapp.itemDrafts.v1';

type DraftMap = Record<string, ItemDraft>;

function isEditableItem(value: unknown): value is EditableBillItem {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.name === 'string' &&
    typeof record.qty === 'number' &&
    Number.isInteger(record.qty) &&
    record.qty >= 1 &&
    record.qty <= 99 &&
    typeof record.unitPrice === 'number' &&
    Number.isFinite(record.unitPrice) &&
    record.unitPrice >= 0
  );
}

function isDraft(value: unknown): value is ItemDraft {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.billId === 'string' &&
    typeof record.updatedAt === 'string' &&
    Array.isArray(record.items) &&
    record.items.length > 0 &&
    record.items.every(isEditableItem)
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

export async function saveItemDraft(
  billId: string,
  items: EditableBillItem[],
): Promise<void> {
  const drafts = await readDrafts();
  drafts[billId] = {
    billId,
    items,
    updatedAt: new Date().toISOString(),
  };
  await writeDrafts(drafts);
}

export async function getItemDraft(billId: string): Promise<ItemDraft | null> {
  return (await readDrafts())[billId] ?? null;
}

export async function clearItemDraft(billId: string): Promise<void> {
  const drafts = await readDrafts();
  if (!drafts[billId]) return;
  delete drafts[billId];
  await writeDrafts(drafts);
}

export async function listItemDrafts(): Promise<ItemDraft[]> {
  return Object.values(await readDrafts());
}

let running = false;

/**
 * Menyimpan perubahan item yang tertunda karena jaringan. Dipanggil saat
 * aplikasi dibuka atau kembali aktif.
 */
export async function processItemDrafts(): Promise<{
  processed: number;
  remaining: number;
}> {
  if (running) {
    return { processed: 0, remaining: (await listItemDrafts()).length };
  }

  running = true;
  let processed = 0;

  try {
    for (const draft of await listItemDrafts()) {
      try {
        const detail = await getBillDetail(draft.billId);
        await updateBillItems(draft.billId, detail.bill, draft.items);
        await clearItemDraft(draft.billId);
        processed += 1;
      } catch {
        break;
      }
    }
  } finally {
    running = false;
  }

  return { processed, remaining: (await listItemDrafts()).length };
}
