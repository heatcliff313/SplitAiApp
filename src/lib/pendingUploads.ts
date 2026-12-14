import AsyncStorage from '@react-native-async-storage/async-storage';

import { isNetworkError } from './errors';
import { processReceipt } from './receiptPipeline';
import { ensureAnonymousSession } from './supabase';

export type PendingUpload = {
  id: string;
  billId: string;
  photoUri: string;
  createdAt: string;
  attempts: number;
};

const STORAGE_KEY = 'splitapp.pendingUploads.v1';
const MAX_ATTEMPTS = 3;

function isPendingUpload(value: unknown): value is PendingUpload {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.billId === 'string' &&
    typeof record.photoUri === 'string' &&
    typeof record.createdAt === 'string' &&
    typeof record.attempts === 'number'
  );
}

function newId(): string {
  return `pending-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function savePendingUploads(jobs: PendingUpload[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
}

export async function listPendingUploads(): Promise<PendingUpload[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isPendingUpload) : [];
  } catch {
    return [];
  }
}

export async function enqueuePendingUpload(input: {
  billId: string;
  photoUri: string;
}): Promise<PendingUpload> {
  const jobs = await listPendingUploads();
  const existing = jobs.find((job) => job.billId === input.billId);

  if (existing) {
    existing.photoUri = input.photoUri;
    existing.attempts = 0;
    await savePendingUploads(jobs);
    return existing;
  }

  const job: PendingUpload = {
    id: newId(),
    billId: input.billId,
    photoUri: input.photoUri,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  jobs.push(job);
  await savePendingUploads(jobs);
  return job;
}

export async function removePendingUpload(id: string): Promise<void> {
  const jobs = await listPendingUploads();
  await savePendingUploads(jobs.filter((job) => job.id !== id));
}

let running = false;

/**
 * Dipanggil saat aplikasi dibuka atau kembali aktif. Pekerjaan yang tertunda
 * karena jaringan dicoba lagi tanpa membuat tagihan baru.
 */
export async function processPendingUploads(): Promise<{
  processed: number;
  remaining: number;
}> {
  if (running) {
    return { processed: 0, remaining: (await listPendingUploads()).length };
  }

  running = true;
  let processed = 0;

  try {
    const session = await ensureAnonymousSession();
    if (!session.ready) {
      return { processed, remaining: (await listPendingUploads()).length };
    }

    const jobs = await listPendingUploads();
    for (const job of jobs) {
      try {
        await processReceipt({
          userId: session.userId,
          billId: job.billId,
          photoUri: job.photoUri,
        });
        await removePendingUpload(job.id);
        processed += 1;
      } catch (error) {
        if (isNetworkError(error)) break;

        const current = (await listPendingUploads()).find((item) => item.id === job.id);
        if (current) {
          current.attempts += 1;
          if (current.attempts >= MAX_ATTEMPTS) {
            await removePendingUpload(current.id);
          } else {
            await savePendingUploads(
              (await listPendingUploads()).map((item) =>
                item.id === current.id ? current : item,
              ),
            );
          }
        }
        break;
      }
    }
  } catch {
    // Gagal menyiapkan sesi; coba lagi saat aplikasi aktif berikutnya.
  } finally {
    running = false;
  }

  return { processed, remaining: (await listPendingUploads()).length };
}
