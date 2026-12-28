export type PendingUpload = {
  id: string;
  billId: string;
  photoUri: string;
  createdAt: string;
  attempts: number;
};

/**
 * Antrean retry unggahan foto berbasis URI lokal dinonaktifkan di web karena
 * blob: URL langsung hilang saat tab di-refresh atau ditutup.
 */
export async function listPendingUploads(): Promise<PendingUpload[]> {
  return [];
}

export async function enqueuePendingUpload(_input: {
  billId: string;
  photoUri: string;
}): Promise<PendingUpload> {
  throw new Error(
    'Antrean unggah ulang otomatis tidak tersedia di web. Unggah ulang foto saat koneksi stabil.',
  );
}

export async function removePendingUpload(_id: string): Promise<void> {
  // Tidak ada antrean lokal di web.
}

export async function processPendingUploads(): Promise<{
  processed: number;
  remaining: number;
}> {
  return { processed: 0, remaining: 0 };
}
