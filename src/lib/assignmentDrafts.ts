import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  syncItemAssignments,
  type ItemAssignmentState,
} from './assignments';

export type AssignmentDraft = {
  billId: string;
  assignments: ItemAssignmentState[];
  updatedAt: string;
};

const STORAGE_KEY = 'splitapp.assignmentDrafts.v1';

type DraftMap = Record<string, AssignmentDraft>;

function isState(value: unknown): value is ItemAssignmentState {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.itemId === 'string' &&
    Array.isArray(record.participantIds) &&
    record.participantIds.every((id) => typeof id === 'string')
  );
}

function isDraft(value: unknown): value is AssignmentDraft {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.billId === 'string' &&
    typeof record.updatedAt === 'string' &&
    Array.isArray(record.assignments) &&
    record.assignments.every(isState)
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

export async function saveAssignmentDraft(
  billId: string,
  assignments: ItemAssignmentState[],
): Promise<void> {
  const drafts = await readDrafts();
  drafts[billId] = {
    billId,
    assignments,
    updatedAt: new Date().toISOString(),
  };
  await writeDrafts(drafts);
}

export async function getAssignmentDraft(
  billId: string,
): Promise<AssignmentDraft | null> {
  return (await readDrafts())[billId] ?? null;
}

export async function clearAssignmentDraft(billId: string): Promise<void> {
  const drafts = await readDrafts();
  if (!drafts[billId]) return;
  delete drafts[billId];
  await writeDrafts(drafts);
}

export async function listAssignmentDrafts(): Promise<AssignmentDraft[]> {
  return Object.values(await readDrafts());
}

let running = false;

export async function processAssignmentDrafts(): Promise<{
  processed: number;
  remaining: number;
}> {
  if (running) {
    return { processed: 0, remaining: (await listAssignmentDrafts()).length };
  }

  running = true;
  let processed = 0;

  try {
    for (const draft of await listAssignmentDrafts()) {
      try {
        await syncItemAssignments(draft.billId, draft.assignments);
        await clearAssignmentDraft(draft.billId);
        processed += 1;
      } catch {
        break;
      }
    }
  } finally {
    running = false;
  }

  return { processed, remaining: (await listAssignmentDrafts()).length };
}
