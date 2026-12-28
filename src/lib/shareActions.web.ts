export async function copyShareText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export type ShareOutcome = {
  status: 'shared' | 'dismissed' | 'error';
  message?: string;
};

/**
 * Memanggil navigator.share langsung tanpa await sebelumnya agar user gesture
 * di Safari iOS tetap terjaga. Jika tidak didukung, salin teks dan buka tautan WhatsApp.
 */
export async function shareShareText(text: string): Promise<ShareOutcome> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return { status: 'shared' };
    } catch (error) {
      if ((error as { name?: string })?.name === 'AbortError') {
        return { status: 'dismissed' };
      }
      // Lanjut ke fallback clipboard + tautan WhatsApp.
    }
  }

  const copied = await copyShareText(text);
  try {
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      return { status: 'shared' };
    }
  } catch {
    // Abaikan jika popup diblokir browser.
  }

  if (copied) {
    return { status: 'shared' };
  }

  return {
    status: 'error',
    message: 'Berbagi tidak didukung browser ini. Salin teks secara manual.',
  };
}
