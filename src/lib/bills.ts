import { requireSupabase } from './supabase';
import type { ReceiptExtraction } from './types';

export type ExtractionMeta = {
  model?: string;
  durationMs?: number;
  uncertainCount?: number;
};

export type ExtractionResponse = {
  extraction: ReceiptExtraction;
  meta?: ExtractionMeta;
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

export async function uploadReceipt(
  userId: string,
  billId: string,
  photoUri: string,
): Promise<string> {
  const client = requireSupabase();
  const path = receiptPathFor(userId, billId);

  let buffer: ArrayBuffer;
  try {
    const response = await fetch(photoUri);
    if (!response.ok) throw new Error('Berkas foto tidak dapat dibuka.');
    buffer = await response.arrayBuffer();
  } catch {
    throw new ReceiptServiceError(
      'PHOTO_UNREADABLE',
      422,
      'Foto tidak dapat dibaca. Pilih ulang foto struk.',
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
}): Promise<{ status: number; message: string }> {
  let status = 0;
  const context = error.context;
  if (context && typeof (context as { status?: unknown }).status === 'number') {
    status = (context as { status: number }).status;
  }

  let message = error.message || 'Layanan pembaca struk tidak dapat dihubungi.';
  if (context && typeof (context as { json?: unknown }).json === 'function') {
    try {
      const body = (await (context as Response).json()) as {
        error?: { message?: string };
      };
      if (typeof body?.error?.message === 'string') {
        message = body.error.message;
      }
    } catch {
      // Badan galat tidak selalu berupa JSON.
    }
  }
  return { status, message };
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
    throw new ReceiptServiceError('AI_REQUEST_FAILED', detail.status, detail.message);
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

export async function saveExtraction(
  billId: string,
  extraction: ReceiptExtraction,
  meta?: ExtractionMeta,
): Promise<void> {
  const client = requireSupabase();

  if (extraction.items.length === 0) {
    throw new ReceiptServiceError(
      'EXTRACTION_EMPTY',
      422,
      'Tidak ada item yang dapat disimpan.',
    );
  }

  const subtotal = extraction.items.reduce(
    (sum, item) => sum + item.qty * item.unitPrice,
    0,
  );

  const payload = {
    title: extraction.title ?? null,
    billDate: extraction.billDate ?? null,
    subtotal,
    discount: extraction.discount,
    serviceCharge: extraction.serviceCharge,
    tax: extraction.tax,
    total: extraction.total,
    items: extraction.items.map((item) => ({
      name: item.name,
      qty: item.qty,
      unitPrice: item.unitPrice,
    })),
    aiMeta: meta ?? {},
  };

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
        : `Hasil bacaan gagal disimpan. ${error.message}`,
    );
  }
}
