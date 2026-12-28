function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage
      ? window.localStorage
      : null;
  } catch {
    return null;
  }
}

/**
 * Adapter web untuk menyimpan sesi anonim di localStorage.
 * Browser tidak memiliki Keychain/Keystore; mitigasi XSS ditangani oleh
 * CSP ketat di Nginx dan larangan render HTML mentah.
 */
export async function getSecureItem(key: string): Promise<string | null> {
  const storage = getStorage();
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    // Abaikan kegagalan quota atau mode privat browser.
  }
}

export async function removeSecureItem(key: string): Promise<void> {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Abaikan kegagalan akses storage.
  }
}

export const secureStorage = {
  getItem: getSecureItem,
  setItem: setSecureItem,
  removeItem: removeSecureItem,
};
