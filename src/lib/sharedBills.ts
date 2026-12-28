import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { requireSupabase } from './supabase';
import type { BillStatus, RoundIncrement, RoundingMode } from './types';

export type ShareConfig = {
  shareToken: string | null;
  shareEnabled: boolean;
  shareLocked: boolean;
  shareAllowAddItems: boolean;
  shareExpiresAt: string | null;
};

export type SharedBillHeader = {
  title: string | null;
  billDate: string;
  subtotal: number;
  discount: number;
  serviceCharge: number;
  tax: number;
  total: number;
  roundingMode: RoundingMode;
  roundIncrement: RoundIncrement;
  status: BillStatus;
  shareLocked: boolean;
  shareAllowAddItems: boolean;
  shareExpiresAt: string | null;
  hasReceipt: boolean;
};

export type SharedBillItem = {
  id: string;
  billId: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  position: number;
  addedByGuest: boolean;
  addedByName: string | null;
};

export type SharedParticipant = {
  id: string;
  billId: string;
  name: string;
  position: number;
};

export type SharedBillSnapshot = {
  bill: SharedBillHeader;
  items: SharedBillItem[];
  participants: SharedParticipant[];
  assignments: Record<string, string[]>;
};

export type AddSharedItemResult = {
  item: SharedBillItem;
  subtotal: number;
  total: number;
};

const DEFAULT_WEB_ORIGIN = 'https://split-dev.krusiawan.my.id';
const GUEST_ACTOR_KEY_PREFIX = 'patunganai:share-actor:';

export class SharedBillError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'SharedBillError';
  }
}

export function buildSharedBillUrl(token: string): string {
  const origin =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.location?.origin
      ? window.location.origin
      : DEFAULT_WEB_ORIGIN;
  return `${origin}/s/${encodeURIComponent(token)}`;
}

function mapRpcError(error: { code?: string; message?: string }, fallback: string): SharedBillError {
  const raw = error.message ?? fallback;
  const code = error.code ?? 'SHARE_ERROR';
  if (code === 'PGRST202' || /could not find the function/i.test(raw)) {
    return new SharedBillError(
      'MIGRATION_MISSING',
      'Fitur sharing belum aktif di server. Jalankan migrasi 0006_shared_bills.sql terlebih dahulu.',
    );
  }
  return new SharedBillError(code, raw);
}

export async function getBillShareConfig(billId: string): Promise<ShareConfig> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_bill_share_config', {
    p_bill_id: billId,
  });

  if (error || !data) {
    throw mapRpcError(error ?? {}, 'Konfigurasi sharing gagal dimuat.');
  }
  return data as ShareConfig;
}

export async function configureBillShare(
  billId: string,
  patch: {
    enabled?: boolean;
    locked?: boolean;
    allowAddItems?: boolean;
    regenerateToken?: boolean;
  },
): Promise<ShareConfig> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('configure_bill_share', {
    p_bill_id: billId,
    p_enabled: patch.enabled ?? null,
    p_locked: patch.locked ?? null,
    p_allow_add_items: patch.allowAddItems ?? null,
    p_regenerate_token: patch.regenerateToken ?? false,
  });

  if (error || !data) {
    throw mapRpcError(error ?? {}, 'Pengaturan sharing gagal disimpan.');
  }
  return data as ShareConfig;
}

export async function getSharedBill(token: string): Promise<SharedBillSnapshot> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_shared_bill', {
    p_token: token,
  });

  if (error || !data) {
    throw mapRpcError(error ?? {}, 'Link sharing tidak ditemukan atau sudah tidak aktif.');
  }
  return data as SharedBillSnapshot;
}

export async function addSharedParticipant(
  token: string,
  name: string,
): Promise<SharedParticipant> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('add_shared_participant', {
    p_token: token,
    p_name: name,
  });

  if (error || !data) {
    throw mapRpcError(error ?? {}, 'Gagal menambahkan peserta.');
  }
  return data as SharedParticipant;
}

export async function toggleSharedAssignment(
  token: string,
  itemId: string,
  participantId: string,
  checked: boolean,
): Promise<{ itemId: string; participantId: string; checked: boolean }> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('toggle_shared_assignment', {
    p_token: token,
    p_item_id: itemId,
    p_participant_id: participantId,
    p_checked: checked,
  });

  if (error || !data) {
    throw mapRpcError(error ?? {}, 'Gagal memperbarui pilihan item.');
  }
  return data as { itemId: string; participantId: string; checked: boolean };
}

export async function addSharedItem(
  token: string,
  input: {
    name: string;
    qty: number;
    unitPrice: number;
    addedBy?: string | null;
  },
): Promise<AddSharedItemResult> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('add_shared_item', {
    p_token: token,
    p_name: input.name,
    p_qty: input.qty,
    p_unit_price: input.unitPrice,
    p_added_by: input.addedBy ?? null,
  });

  if (error || !data) {
    throw mapRpcError(error ?? {}, 'Gagal menambahkan item baru.');
  }
  return data as AddSharedItemResult;
}

export async function getSharedReceiptUrl(
  token: string,
): Promise<{ url: string; expiresIn: number }> {
  const client = requireSupabase();

  let result: {
    data: { url?: string; expiresIn?: number } | null;
    error: { message?: string; context?: unknown } | null;
  };
  try {
    result = await client.functions.invoke('shared-receipt', {
      body: { token },
    });
  } catch (error) {
    throw new SharedBillError(
      'RECEIPT_UNREACHABLE',
      error instanceof Error ? error.message : 'Foto struk tidak dapat dimuat.',
    );
  }

  if (result.error) {
    let message = result.error.message || 'Foto struk tidak dapat dimuat.';
    const context = result.error.context;
    if (context && typeof (context as { json?: unknown }).json === 'function') {
      try {
        const body = (await (context as Response).json()) as {
          error?: { message?: string };
        };
        if (typeof body?.error?.message === 'string') message = body.error.message;
      } catch {
        // Badan galat tidak selalu JSON.
      }
    }
    throw new SharedBillError('RECEIPT_LOAD_FAILED', message);
  }

  const url = result.data?.url;
  if (!url || typeof url !== 'string') {
    throw new SharedBillError('RECEIPT_MISSING', 'Foto struk tidak tersedia.');
  }

  return {
    url,
    expiresIn: typeof result.data?.expiresIn === 'number' ? result.data.expiresIn : 120,
  };
}

export async function loadSavedGuestActor(token: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(`${GUEST_ACTOR_KEY_PREFIX}${token}`);
  } catch {
    return null;
  }
}

export async function saveGuestActor(token: string, participantId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(`${GUEST_ACTOR_KEY_PREFIX}${token}`, participantId);
  } catch {
    // Preferensi lokal opsional.
  }
}
