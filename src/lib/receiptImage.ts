import { cacheDirectory, deleteAsync, getInfoAsync } from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat, type Action } from 'expo-image-manipulator';

import type { PickedPhoto } from './receiptPicker';

// Resolusi lebih tinggi menjaga teks struk tetap tajam, terutama untuk struk
// yang difoto dari jarak jauh. Batas berkas tetap dijaga agar unggahan cepat.
export const MAX_LONG_EDGE = 2200;
export const MAX_FILE_BYTES = 1_500_000;

export type PreparedPhoto = PickedPhoto & {
  fileSize: number | null;
  warning: string | null;
};

async function fileSizeOf(uri: string): Promise<number | null> {
  try {
    const info = await getInfoAsync(uri);
    return info.exists ? info.size : null;
  } catch {
    return null;
  }
}

function resizeActions(width: number, height: number, maxEdge: number): Action[] {
  if (Math.max(width, height) <= maxEdge) return [];
  return width >= height
    ? [{ resize: { width: maxEdge } }]
    : [{ resize: { height: maxEdge } }];
}

async function render(
  uri: string,
  width: number,
  height: number,
  maxEdge: number,
  compress: number,
) {
  const actions = resizeActions(width, height, maxEdge);
  return manipulateAsync(uri, actions, { compress, format: SaveFormat.JPEG });
}

/**
 * Menghitung peringatan ringan tanpa memblokir. Rasio ukuran berkas terhadap
 * jumlah piksel dipakai sebagai perkiraan: foto yang gelap atau datar biasanya
 * menghasilkan berkas jauh lebih kecil daripada foto yang terang dan tajam.
 */
export function photoWarning(width: number, height: number, fileSize: number | null): string | null {
  if (Math.max(width, height) < 900) {
    return 'Resolusi foto rendah. Teks struk bisa sulit terbaca; ambil ulang bila hasilnya kabur.';
  }

  const pixels = width * height;
  if (fileSize && pixels > 0 && fileSize / pixels < 0.05) {
    return 'Foto mungkin gelap atau kurang tajam. Periksa hasilnya; Anda tetap bisa melanjutkan.';
  }

  return null;
}

export async function prepareReceiptPhoto(photo: PickedPhoto): Promise<PreparedPhoto> {
  const originalSize = await fileSizeOf(photo.uri);
  const warning = photoWarning(photo.width, photo.height, originalSize);

  try {
    let result = await render(photo.uri, photo.width, photo.height, MAX_LONG_EDGE, 0.9);
    let size = await fileSizeOf(result.uri);

    if (size !== null && size > MAX_FILE_BYTES) {
      result = await render(photo.uri, photo.width, photo.height, 1800, 0.8);
      size = await fileSizeOf(result.uri);
    }

    if (size !== null && size > MAX_FILE_BYTES) {
      result = await render(photo.uri, photo.width, photo.height, 1600, 0.7);
      size = await fileSizeOf(result.uri);
    }

    const baseName = photo.fileName?.replace(/\.[^.]+$/, '') ?? 'struk';
    return {
      ...photo,
      uri: result.uri,
      width: result.width,
      height: result.height,
      fileName: `${baseName}.jpg`,
      mimeType: 'image/jpeg',
      fileSize: size,
      warning,
    };
  } catch {
    return {
      ...photo,
      fileSize: originalSize,
      warning: 'Foto tidak dapat diperkecil. Anda tetap bisa melanjutkan, tetapi unggahan mungkin lebih lambat.',
    };
  }
}

export async function discardPreparedPhoto(uri: string): Promise<void> {
  if (!cacheDirectory || !uri.startsWith(cacheDirectory)) return;
  try {
    await deleteAsync(uri, { idempotent: true });
  } catch {
    // Berkas sementara boleh tertinggal; sistem akan membersihkannya.
  }
}

export async function preparedPhotoExists(uri: string): Promise<boolean> {
  try {
    const info = await getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
}
