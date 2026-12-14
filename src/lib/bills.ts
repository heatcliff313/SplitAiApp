import { File } from 'expo-file-system';

import { getErrorMessage } from './errors';
import { requireSupabase } from './supabase';
import type {
  Bill,
  BillItem,
  ReceiptExtraction,
  RoundIncrement,
} from './types';

export type ExtractionMeta = {
  model?: string;
  durationMs?: number;
  uncertainCount?: number;
};

export type ExtractionResponse = {
  extraction: ReceiptExtraction;
  meta?: ExtractionMeta;
};

export type BillDetail = {
  bill: Bill;
  items: BillItem[];
};

export type BillSummary = {
  id: string;
  title: string | null;
  billDate: string;
  total: number;
  status: Bill['status'];
  roundingMode: Bill['roundingMode'];
  createdAt: string;
  updatedAt: string;
};

export type EditableBillItem = {
  name: string;
  qty: number;
  unitPrice: number;
};

export type BillCharges = {
  discount: number;
  serviceCharge: number;
  tax: number;
  total: number;
};

export class ReceiptServiceError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ReceiptServiceError';
  }
}

function receiptPathFor(userId: string, billId: string): string {
  return `${userId}/${billId}/receipt.jpg`;
}

export async function createDraftBill(userId: string): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bills')
    .insert({ owner_id: userId, status: 'draft' })
    .select('id')
    .single();

  if (error || !data?.id) {
    throw new ReceiptServiceError(
      'BILL_CREATE_FAILED',
      500,
      error?.message ?? 'Tagihan baru tidak dapat dibuat.',
    );
  }
  return String(data.id);
}

export async function readPhotoBuffer(uri: string): Promise<ArrayBuffer> {
  const reasons: string[] = [];

  try {
    const file = new File(uri);
    if (!file.exists) throw new Error('berkas tidak ditemukan');
    const info = file.info();
    if (typeof info.size === 'number' && info.size <= 0) {
      throw new Error('berkas kosong');
    }
    const buffer = await file.arrayBuffer();
    if (buffer.byteLength === 0) throw new Error('isi berkas kosong');
    return buffer;
  } catch (error) {
    reasons.push(`File: ${getErrorMessage(error)}`);
  }

  try {
    const response = await fetch(uri);
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) throw new Error('isi berkas kosong');
    return buffer;
  } catch (error) {
    reasons.push(`Fetch: ${getErrorMessage(error)}`);
  }

  throw new Error(reasons.join(' · '));
}

export async function uploadReceipt(
  userId: string,
  billId: string,
  photoUri: string,
): Promise<string> {
  const client = requireSupabase();
  const path = receiptPathFor(userId, billId);

  let buffer: ArrayBuffer;
  try {
    buffer = await readPhotoBuffer(photoUri);
  } catch (error) {
    throw new ReceiptServiceError(
      'PHOTO_UNREADABLE',
      422,
      `Foto tidak dapat dibaca: ${getErrorMessage(error)}`,
    );
  }

  if (buffer.byteLength === 0) {
    throw new ReceiptServiceError(
      'PHOTO_EMPTY',
      422,
      'Foto struk kosong. Pilih foto lain.',
    );
  }

  const { error: uploadError } = await client.storage
    .from('receipts')
    .upload(path, buffer, { contentType: 'image/jpeg', upsert: true });

  if (uploadError) {
    throw new ReceiptServiceError(
      'UPLOAD_FAILED',
      0,
      `Foto struk gagal diunggah. ${uploadError.message}`,
    );
  }

  const { error: billError } = await client
    .from('bills')
    .update({ receipt_path: path })
    .eq('id', billId);

  if (billError) {
    throw new ReceiptServiceError(
      'BILL_UPDATE_FAILED',
      500,
      `Foto terunggah tetapi tagihan gagal diperbarui. ${billError.message}`,
    );
  }

  return path;
}

async function functionErrorMessage(error: {
  message?: string;
  context?: unknown;
}): Promise<{ status: number; code: string; message: string }> {
  let status = 0;
  const context = error.context;
  if (context && typeof (context as { status?: unknown }).status === 'number') {
    status = (context as { status: number }).status;
  }

  let code = 'AI_REQUEST_FAILED';
  let message = error.message || 'Layanan pembaca struk tidak dapat dihubungi.';
  if (context && typeof (context as { json?: unknown }).json === 'function') {
    try {
      const body = (await (context as Response).json()) as {
        error?: { code?: string; message?: string };
      };
      if (typeof body?.error?.code === 'string') {
        code = body.error.code;
      }
      if (typeof body?.error?.message === 'string') {
        message = body.error.message;
      }
    } catch {
      // Badan galat tidak selalu berupa JSON.
    }
  }
  return { status, code, message };
}

export async function requestExtraction(billId: string): Promise<ExtractionResponse> {
  const client = requireSupabase();

  let result: {
    data: ExtractionResponse | null;
    error: { message?: string; context?: unknown } | null;
  };
  try {
    result = await client.functions.invoke<ExtractionResponse>('extract-receipt', {
      body: { billId },
    });
  } catch (error) {
    throw new ReceiptServiceError(
      'AI_UNREACHABLE',
      0,
      error instanceof Error ? error.message : 'Layanan pembaca struk tidak dapat dihubungi.',
    );
  }

  if (result.error) {
    const detail = await functionErrorMessage(result.error);
    throw new ReceiptServiceError(detail.code, detail.status, detail.message);
  }

  const extraction = result.data?.extraction;
  if (!extraction || !Array.isArray(extraction.items) || extraction.items.length === 0) {
    throw new ReceiptServiceError(
      'AI_INVALID_RESPONSE',
      422,
      'Struk tidak dapat dibaca dengan jelas. Coba foto lain atau isi manual.',
    );
  }

  return { extraction, meta: result.data?.meta };
}

async function saveBillPayload(
  billId: string,
  payload: Record<string, unknown>,
  failureMessage: string,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('save_receipt_extraction', {
    p_bill_id: billId,
    p_payload: payload,
  });

  if (error) {
    const missingFunction =
      error.code === 'PGRST202' || /could not find the function/i.test(error.message);
    throw new ReceiptServiceError(
      'SAVE_FAILED',
      500,
      missingFunction
        ? 'Layanan penyimpanan hasil belum siap. Jalankan migrasi 0003 lalu coba lagi.'
        : `${failureMessage} ${error.message}`,
    );
  }
}

function itemSubtotal(items: EditableBillItem[]): number {
  return items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
}

export async function saveExtraction(
  billId: string,
  extraction: ReceiptExtraction,
  meta?: ExtractionMeta,
): Promise<void> {
  if (extraction.items.length === 0) {
    throw new ReceiptServiceError(
      'EXTRACTION_EMPTY',
      422,
      'Tidak ada item yang dapat disimpan.',
    );
  }

  const items: EditableBillItem[] = extraction.items.map((item) => ({
    name: item.name,
    qty: item.qty,
    unitPrice: item.unitPrice,
  }));

  const uncertainPositions = extraction.items
    .map((item, index) => (item.uncertain ? index : -1))
    .filter((index) => index >= 0);

  const payload = {
    title: extraction.title ?? null,
    billDate: extraction.billDate ?? null,
    subtotal: itemSubtotal(items),
    discount: extraction.discount,
    serviceCharge: extraction.serviceCharge,
    tax: extraction.tax,
    total: extraction.total,
    items,
    aiMeta: { ...(meta ?? {}), uncertainPositions },
  };

  await saveBillPayload(billId, payload, 'Hasil bacaan gagal disimpan.');
}

export async function updateBillItems(
  billId: string,
  bill: Bill,
  items: EditableBillItem[],
): Promise<void> {
  if (items.length === 0) {
    throw new ReceiptServiceError(
      'ITEMS_EMPTY',
      422,
      'Minimal satu item harus ada sebelum menyimpan.',
    );
  }

  const payload = {
    title: bill.title,
    billDate: bill.billDate,
    subtotal: itemSubtotal(items),
    discount: bill.discount,
    serviceCharge: bill.serviceCharge,
    tax: bill.tax,
    total: bill.total,
    items: items.map((item) => ({
      name: item.name,
      qty: item.qty,
      unitPrice: item.unitPrice,
    })),
    // Item yang diedit manual tidak lagi membawa penanda keraguan AI.
    aiMeta: {},
  };

  await saveBillPayload(billId, payload, 'Perubahan item gagal disimpan.');
}

export async function updateBillStatus(
  billId: string,
  status: Bill['status'],
): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bills')
    .update({ status })
    .eq('id', billId)
    .select('id')
    .single();

  if (error || !data) {
    throw new ReceiptServiceError(
      'STATUS_SAVE_FAILED',
      500,
      `Status tagihan gagal disimpan.${error?.message ? ` ${error.message}` : ''}`,
    );
  }
}

export async function updateRoundingPreference(
  billId: string,
  increment: RoundIncrement,
): Promise<void> {
  const client = requireSupabase();
  const { data: bill, error: loadError } = await client
    .from('bills')
    .select('ai_meta')
    .eq('id', billId)
    .single();

  if (loadError || !bill) {
    throw new ReceiptServiceError(
      'BILL_NOT_FOUND',
      404,
      'Tagihan tidak ditemukan untuk sesi ini.',
    );
  }

  const currentMeta =
    bill.ai_meta && typeof bill.ai_meta === 'object' && !Array.isArray(bill.ai_meta)
      ? (bill.ai_meta as Record<string, unknown>)
      : {};

  const { data, error } = await client
    .from('bills')
    .update({
      rounding_mode: increment === 0 ? 'raw' : 'round',
      ai_meta: { ...currentMeta, roundIncrement: increment },
    })
    .eq('id', billId)
    .select('id')
    .single();

  if (error || !data) {
    throw new ReceiptServiceError(
      'ROUNDING_SAVE_FAILED',
      500,
      `Pilihan pembulatan gagal disimpan.${error?.message ? ` ${error.message}` : ''}`,
    );
  }
}

export async function updateRoundingMode(
  billId: string,
  mode: Bill['roundingMode'],
): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bills')
    .update({ rounding_mode: mode })
    .eq('id', billId)
    .select('id')
    .single();

  if (error || !data) {
    throw new ReceiptServiceError(
      'ROUNDING_SAVE_FAILED',
      500,
      `Pilihan pembulatan gagal disimpan.${error?.message ? ` ${error.message}` : ''}`,
    );
  }
}

export async function updateBillCharges(
  billId: string,
  charges: BillCharges,
): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bills')
    .update({
      discount: charges.discount,
      service_charge: charges.serviceCharge,
      tax: charges.tax,
      total: charges.total,
    })
    .eq('id', billId)
    .select('id')
    .single();

  if (error || !data) {
    throw new ReceiptServiceError(
      'CHARGES_SAVE_FAILED',
      500,
      `Biaya tagihan gagal disimpan.${error?.message ? ` ${error.message}` : ''}`,
    );
  }
}

type BillSummaryRow = {
  id: string;
  title: string | null;
  bill_date: string;
  total: number;
  status: Bill['status'];
  rounding_mode: Bill['roundingMode'];
  created_at: string;
  updated_at: string;
};

export function mapBillSummary(row: BillSummaryRow): BillSummary {
  return {
    id: row.id,
    title: row.title,
    billDate: row.bill_date,
    total: row.total,
    status: row.status,
    roundingMode: row.rounding_mode,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getBills(limit = 20): Promise<BillSummary[]> {
  const client = requireSupabase();
  const safeLimit = Math.min(50, Math.max(1, Math.round(limit)));

  const { data, error } = await client
    .from('bills')
    .select('id, title, bill_date, total, status, rounding_mode, created_at, updated_at')
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (error) {
    throw new ReceiptServiceError(
      'BILLS_LOAD_FAILED',
      500,
      `Riwayat tagihan gagal dimuat. ${error.message}`,
    );
  }

  return ((data ?? []) as BillSummaryRow[]).map(mapBillSummary);
}

export type DeleteBillResult = {
  photoDeleted: boolean;
  receiptPath: string | null;
};

export async function deleteReceipt(path: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.storage.from('receipts').remove([path]);
  if (error) {
    throw new ReceiptServiceError(
      'PHOTO_DELETE_FAILED',
      500,
      `Foto struk gagal dihapus. ${error.message}`,
    );
  }
}

export async function deleteBill(billId: string): Promise<DeleteBillResult> {
  const client = requireSupabase();

  const { data: bill, error: loadError } = await client
    .from('bills')
    .select('id, receipt_path')
    .eq('id', billId)
    .single();

  if (loadError || !bill) {
    throw new ReceiptServiceError(
      'BILL_NOT_FOUND',
      404,
      'Tagihan tidak ditemukan untuk sesi ini.',
    );
  }

  const receiptPath =
    typeof bill.receipt_path === 'string' ? bill.receipt_path : null;

  const { data: deleted, error: deleteError } = await client
    .from('bills')
    .delete()
    .eq('id', billId)
    .select('id')
    .single();

  if (deleteError || !deleted) {
    throw new ReceiptServiceError(
      'BILL_DELETE_FAILED',
      500,
      `Tagihan gagal dihapus.${deleteError?.message ? ` ${deleteError.message}` : ''}`,
    );
  }

  if (!receiptPath) {
    return { photoDeleted: true, receiptPath: null };
  }

  const { error: storageError } = await client.storage
    .from('receipts')
    .remove([receiptPath]);

  return { photoDeleted: !storageError, receiptPath };
}

type BillRow = {
  id: string;
  owner_id: string;
  title: string | null;
  bill_date: string;
  subtotal: number;
  discount: number;
  service_charge: number;
  tax: number;
  total: number;
  rounding_mode: Bill['roundingMode'];
  status: Bill['status'];
  receipt_path: string | null;
  ai_meta: unknown;
  created_at: string;
  updated_at: string;
};

type BillItemRow = {
  id: string;
  bill_id: string;
  name: string;
  qty: number;
  unit_price: number;
  line_total: number;
  position: number;
};

export function mapBillDetail(billRow: BillRow, itemRows: BillItemRow[]): BillDetail {
  const positions = new Set<number>();
  const meta = billRow.ai_meta;
  let roundIncrement: RoundIncrement = 0;

  if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
    const rawIncrement = (meta as { roundIncrement?: unknown }).roundIncrement;
    if (rawIncrement === 100 || rawIncrement === 500 || rawIncrement === 1000) {
      roundIncrement = rawIncrement;
    }
    const rawPositions = (meta as { uncertainPositions?: unknown }).uncertainPositions;
    if (Array.isArray(rawPositions)) {
      for (const value of rawPositions) {
        if (typeof value === 'number' && Number.isInteger(value)) {
          positions.add(value);
        }
      }
    }
  }

  const items: BillItem[] = itemRows.map((row) => ({
    id: row.id,
    billId: row.bill_id,
    name: row.name,
    qty: row.qty,
    unitPrice: row.unit_price,
    lineTotal: row.line_total,
    position: row.position,
    uncertain: positions.has(row.position),
  }));

  const bill: Bill = {
    id: billRow.id,
    ownerId: billRow.owner_id,
    title: billRow.title,
    billDate: billRow.bill_date,
    subtotal: billRow.subtotal,
    discount: billRow.discount,
    serviceCharge: billRow.service_charge,
    tax: billRow.tax,
    total: billRow.total,
    roundingMode: billRow.rounding_mode,
    roundIncrement,
    status: billRow.status,
    receiptPath: billRow.receipt_path,
    createdAt: billRow.created_at,
    updatedAt: billRow.updated_at,
  };

  return { bill, items };
}

export async function getBillDetail(billId: string): Promise<BillDetail> {
  const client = requireSupabase();

  const { data: bill, error: billError } = await client
    .from('bills')
    .select(
      'id, owner_id, title, bill_date, subtotal, discount, service_charge, tax, total, rounding_mode, status, receipt_path, ai_meta, created_at, updated_at',
    )
    .eq('id', billId)
    .single();

  if (billError || !bill) {
    throw new ReceiptServiceError(
      'BILL_NOT_FOUND',
      404,
      'Tagihan tidak ditemukan untuk sesi ini.',
    );
  }

  const { data: items, error: itemsError } = await client
    .from('bill_items')
    .select('id, bill_id, name, qty, unit_price, line_total, position')
    .eq('bill_id', billId)
    .order('position', { ascending: true });

  if (itemsError) {
    throw new ReceiptServiceError(
      'BILL_ITEMS_FAILED',
      500,
      'Item tagihan tidak dapat dimuat.',
    );
  }

  return mapBillDetail(
    bill as unknown as BillRow,
    (items ?? []) as unknown as BillItemRow[],
  );
}
