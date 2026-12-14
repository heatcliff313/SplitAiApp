import AsyncStorage from '@react-native-async-storage/async-storage';

import { syncParticipants, type ParticipantInput } from './participants';

export type ParticipantDraft = {
  billId: string;
  participants: ParticipantInput[];
  updatedAt: string;
};

const STORAGE_KEY = 'splitapp.participantDrafts.v1';

type DraftMap = Record<string, ParticipantDraft>;

function isInput(value: unknown): value is ParticipantInput {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.name === 'string' &&
    (record.id === undefined || typeof record.id === 'string')
  );
}

function isDraft(value: unknown): value is ParticipantDraft {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.billId === 'string' &&
    typeof record.updatedAt === 'string' &&
    Array.isArray(record.participants) &&
    record.participants.every(isInput)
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

export async function saveParticipantDraft(
  billId: string,
  participants: ParticipantInput[],
): Promise<void> {
  const drafts = await readDrafts();
  drafts[billId] = {
    billId,
    participants,
    updatedAt: new Date().toISOString(),
  };
  await writeDrafts(drafts);
}

export async function getParticipantDraft(
  billId: string,
): Promise<ParticipantDraft | null> {
  return (await readDrafts())[billId] ?? null;
}

export async function clearParticipantDraft(billId: string): Promise<void> {
  const drafts = await readDrafts();
  if (!drafts[billId]) return;
  delete drafts[billId];
  await writeDrafts(drafts);
}

export async function listParticipantDrafts(): Promise<ParticipantDraft[]> {
  return Object.values(await readDrafts());
}

let running = false;

export async function processParticipantDrafts(): Promise<{
  processed: number;
  remaining: number;
}> {
  if (running) {
    return { processed: 0, remaining: (await listParticipantDrafts()).length };
  }

  running = true;
  let processed = 0;

  try {
    for (const draft of await listParticipantDrafts()) {
      try {
        await syncParticipants(draft.billId, draft.participants);
        await clearParticipantDraft(draft.billId);
        processed += 1;
      } catch {
        break;
      }
    }
  } finally {
    running = false;
  }

  return { processed, remaining: (await listParticipantDrafts()).length };
}
