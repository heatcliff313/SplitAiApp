export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.length > 0) return error;
  return 'Terjadi kesalahan yang tidak terduga.';
}

export function isNetworkError(error: unknown): boolean {
  if (error instanceof Error && error.name === 'AbortError') return true;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /network request failed|failed to fetch|fetch failed|load failed|failed to send a request|offline|internet connection|timed out/i.test(
    message,
  );
}

