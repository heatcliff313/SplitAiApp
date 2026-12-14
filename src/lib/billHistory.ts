import AsyncStorage from '@react-native-async-storage/async-storage';

import type { BillSummary } from './bills';

const STORAGE_KEY = 'splitapp.billHistory.v1';

function isSummary(value: unknown): value is BillSummary {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    (record.title === null || typeof record.title === 'string') &&
    typeof record.billDate === 'string' &&
    typeof record.total === 'number' &&
    (record.status === 'draft' ||
      record.status === 'ready' ||
      record.status === 'shared') &&
    (record.roundingMode === 'raw' || record.roundingMode === 'round') &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string'
  );
}

export async function saveBillHistorySnapshot(bills: BillSummary[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(bills));
  } catch {
    // Cache lokal opsional; daftar tetap bisa diambil dari server.
  }
}

export async function getBillHistorySnapshot(): Promise<BillSummary[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSummary) : [];
  } catch {
    return [];
  }
}
