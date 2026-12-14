export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.length > 0) return error;
  return 'Terjadi kesalahan yang tidak terduga.';
}

/**
 * Ringkasan teknis singkat untuk debugging di layar. Kode datang dari
 * ReceiptServiceError atau galat layanan, bukan dari input pengguna.
 */
export function describeError(error: unknown): string {
  if (isNetworkError(error)) return 'NETWORK';

  const record = error as { code?: unknown; status?: unknown };
  if (record && typeof record.code === 'string') {
    const status =
      typeof record.status === 'number' && record.status > 0
        ? ` · HTTP ${record.status}`
        : '';
    return `${record.code}${status}`;
  }
  if (error instanceof Error) return error.name;
  return 'UNKNOWN';
}

export function errorTitle(error: unknown): string {
  const detail = describeError(error);
  if (detail === 'NETWORK') return 'Koneksi terputus';
  if (detail.startsWith('PHOTO_') || detail.startsWith('UPLOAD_')) {
    return 'Foto gagal diunggah';
  }
  if (detail.startsWith('BILL_')) return 'Tagihan gagal disiapkan';
  if (detail.startsWith('SAVE_')) return 'Hasil gagal disimpan';
  if (detail.startsWith('AI_')) return 'Gagal membaca struk';
  return 'Proses belum berhasil';
}

export function isNetworkError(error: unknown): boolean {
  if (error instanceof Error && error.name === 'AbortError') return true;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /network request failed|failed to fetch|fetch failed|load failed|failed to send a request|offline|internet connection|timed out/i.test(
    message,
  );
}

