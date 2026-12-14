import AsyncStorage from '@react-native-async-storage/async-storage';

import { deleteBill, deleteReceipt } from './bills';

export type PendingDeletion = {
  id: string;
  billId: string;
  createdAt: string;
};

const STORAGE_KEY = 'splitapp.pendingDeletions.v1';

function isPending(value: unknown): value is PendingDeletion {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.billId === 'string' &&
    typeof record.createdAt === 'string'
  );
}

function newId(): string {
  return `delete-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function read(): Promise<PendingDeletion[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isPending) : [];
  } catch {
    return [];
  }
}

async function write(jobs: PendingDeletion[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
}

export async function enqueuePendingDeletion(billId: string): Promise<PendingDeletion> {
  const jobs = await read();
  const existing = jobs.find((job) => job.billId === billId);
  if (existing) return existing;

  const job: PendingDeletion = {
    id: newId(),
    billId,
    createdAt: new Date().toISOString(),
  };
  jobs.push(job);
  await write(jobs);
  return job;
}

export async function listPendingDeletions(): Promise<PendingDeletion[]> {
  return read();
}

export async function removePendingDeletion(id: string): Promise<void> {
  const jobs = await read();
  await write(jobs.filter((job) => job.id !== id));
}

let running = false;

export async function processPendingDeletions(): Promise<{
  processed: number;
  remaining: number;
}> {
  if (running) {
    return { processed: 0, remaining: (await read()).length };
  }

  running = true;
  let processed = 0;

  try {
    for (const job of await read()) {
      try {
        const result = await deleteBill(job.billId);

        if (!result.photoDeleted && result.receiptPath) {
          try {
            await deleteReceipt(result.receiptPath);
          } catch {
            // Foto yatim tidak boleh menggagalkan penghapusan tagihan.
          }
        }

        await removePendingDeletion(job.id);
        processed += 1;
      } catch (error) {
        if ((error as { code?: string }).code === 'BILL_NOT_FOUND') {
          await removePendingDeletion(job.id);
          processed += 1;
          continue;
        }
        break;
      }
    }
  } finally {
    running = false;
  }

  return { processed, remaining: (await read()).length };
}
