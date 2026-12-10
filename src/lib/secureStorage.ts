import * as SecureStore from 'expo-secure-store';

const CHUNK_SIZE = 1800;
const MANIFEST_SUFFIX = '.manifest';

type Manifest = { chunks: number };

function chunkKey(key: string, index: number) {
  return `${key}.chunk.${index}`;
}

/**
 * Menyimpan sesi di SecureStore/Keychain. Nilai panjang dipecah karena
 * sebagian perangkat menolak nilai yang terlalu besar dalam satu entri.
 */
export async function getSecureItem(key: string): Promise<string | null> {
  const manifestRaw = await SecureStore.getItemAsync(key + MANIFEST_SUFFIX);
  if (!manifestRaw) {
    return SecureStore.getItemAsync(key);
  }

  let manifest: Manifest;
  try {
    manifest = JSON.parse(manifestRaw) as Manifest;
  } catch {
    return null;
  }

  if (!Number.isInteger(manifest.chunks) || manifest.chunks < 1) {
    return null;
  }

  const parts: string[] = [];
  for (let index = 0; index < manifest.chunks; index += 1) {
    const part = await SecureStore.getItemAsync(chunkKey(key, index));
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join('');
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  await removeSecureItem(key);

  if (value.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, value);
    return;
  }

  const chunks: string[] = [];
  for (let index = 0; index < value.length; index += CHUNK_SIZE) {
    chunks.push(value.slice(index, index + CHUNK_SIZE));
  }

  const manifest: Manifest = { chunks: chunks.length };
  await SecureStore.setItemAsync(key + MANIFEST_SUFFIX, JSON.stringify(manifest));
  await Promise.all(
    chunks.map((part, index) => SecureStore.setItemAsync(chunkKey(key, index), part)),
  );
}

export async function removeSecureItem(key: string): Promise<void> {
  const manifestRaw = await SecureStore.getItemAsync(key + MANIFEST_SUFFIX);
  if (manifestRaw) {
    try {
      const manifest = JSON.parse(manifestRaw) as Manifest;
      if (Number.isInteger(manifest.chunks) && manifest.chunks > 0) {
        await Promise.all(
          Array.from({ length: manifest.chunks }, (_, index) =>
            SecureStore.deleteItemAsync(chunkKey(key, index)),
          ),
        );
      }
    } catch {
      // Manifest rusak tetap dibersihkan di bawah.
    }
    await SecureStore.deleteItemAsync(key + MANIFEST_SUFFIX);
  }
  await SecureStore.deleteItemAsync(key);
}

export const secureStorage = {
  getItem: getSecureItem,
  setItem: setSecureItem,
  removeItem: removeSecureItem,
};
