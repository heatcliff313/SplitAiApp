import {
  createDraftBill,
  requestExtraction,
  saveExtraction,
  uploadReceipt,
  type ExtractionResponse,
} from './bills';

export type ReceiptStage = 'uploading' | 'reading' | 'saving';

export type ReceiptResult = {
  billId: string;
  response: ExtractionResponse;
};

export async function processReceipt(options: {
  userId: string;
  photoUri: string;
  billId?: string | null;
  onBillCreated?: (billId: string) => void;
  onStage?: (stage: ReceiptStage) => void;
}): Promise<ReceiptResult> {
  const billId = options.billId ?? (await createDraftBill(options.userId));
  options.onBillCreated?.(billId);

  options.onStage?.('uploading');
  await uploadReceipt(options.userId, billId, options.photoUri);

  options.onStage?.('reading');
  const response = await requestExtraction(billId);

  options.onStage?.('saving');
  await saveExtraction(billId, response.extraction, response.meta);

  return { billId, response };
}

/**
 * Mengunggah foto baru dan meminta bacaan ulang tanpa menyentuh item lama.
 * Item baru baru disimpan setelah pengguna menyetujui hasilnya.
 */
export async function extractReceiptForBill(options: {
  userId: string;
  billId: string;
  photoUri: string;
  onStage?: (stage: 'uploading' | 'reading') => void;
}): Promise<ExtractionResponse> {
  options.onStage?.('uploading');
  await uploadReceipt(options.userId, options.billId, options.photoUri);
  options.onStage?.('reading');
  return requestExtraction(options.billId);
}
