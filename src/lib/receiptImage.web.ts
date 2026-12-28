import type { PickedPhoto } from './receiptPicker';

export const MAX_LONG_EDGE = 2200;
export const MAX_FILE_BYTES = 1_500_000;

export type PreparedPhoto = PickedPhoto & {
  fileSize: number | null;
  warning: string | null;
};

const HEIC_WARNING =
  'Format foto tidak didukung browser ini (misalnya HEIC dari iPhone). Gunakan JPEG/PNG atau ambil foto langsung dari kamera.';

async function blobSizeOf(uri: string): Promise<number | null> {
  try {
    const response = await fetch(uri);
    if (!response.ok) return null;
    const blob = await response.blob();
    return blob.size;
  } catch {
    return null;
  }
}

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(HEIC_WARNING));
    img.src = uri;
  });
}

function targetDimensions(width: number, height: number, maxEdge: number) {
  const longest = Math.max(width, height);
  if (longest <= maxEdge || longest <= 0) {
    return { width, height };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function renderWithCanvas(
  img: HTMLImageElement,
  maxEdge: number,
  quality: number,
): Promise<{ uri: string; width: number; height: number; size: number }> {
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  const { width, height } = targetDimensions(naturalWidth, naturalHeight, maxEdge);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return Promise.reject(new Error('Canvas tidak tersedia di browser ini.'));
  }
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Foto gagal dikompresi di browser.'));
          return;
        }
        resolve({
          uri: URL.createObjectURL(blob),
          width,
          height,
          size: blob.size,
        });
      },
      'image/jpeg',
      quality,
    );
  });
}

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
  const originalSize = await blobSizeOf(photo.uri);
  const warning = photoWarning(photo.width, photo.height, originalSize);

  const createdUrls: string[] = [];
  const keepOnly = (keptUri: string) => {
    for (const url of createdUrls) {
      if (url !== keptUri) URL.revokeObjectURL(url);
    }
  };

  try {
    const img = await loadImage(photo.uri);

    let result = await renderWithCanvas(img, MAX_LONG_EDGE, 0.9);
    createdUrls.push(result.uri);

    if (result.size > MAX_FILE_BYTES) {
      result = await renderWithCanvas(img, 1800, 0.8);
      createdUrls.push(result.uri);
    }

    if (result.size > MAX_FILE_BYTES) {
      result = await renderWithCanvas(img, 1600, 0.7);
      createdUrls.push(result.uri);
    }

    keepOnly(result.uri);
    const baseName = photo.fileName?.replace(/\.[^.]+$/, '') ?? 'struk';
    return {
      ...photo,
      uri: result.uri,
      width: result.width,
      height: result.height,
      fileName: `${baseName}.jpg`,
      mimeType: 'image/jpeg',
      fileSize: result.size,
      warning,
    };
  } catch (error) {
    keepOnly('');
    const isHeic =
      /heic|heif/i.test(photo.mimeType ?? '') || /\.heic$|\.heif$/i.test(photo.fileName ?? '');
    return {
      ...photo,
      fileSize: originalSize,
      warning: isHeic
        ? HEIC_WARNING
        : error instanceof Error && error.message === HEIC_WARNING
          ? HEIC_WARNING
          : 'Foto tidak dapat diperkecil. Anda tetap bisa melanjutkan, tetapi unggahan mungkin lebih lambat.',
    };
  }
}

export async function discardPreparedPhoto(uri: string): Promise<void> {
  if (typeof URL !== 'undefined' && uri.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(uri);
    } catch {
      // Abaikan jika URL sudah dibersihkan.
    }
  }
}

export async function preparedPhotoExists(uri: string): Promise<boolean> {
  if (!uri) return false;
  if (uri.startsWith('data:')) return true;
  try {
    const response = await fetch(uri);
    return response.ok;
  } catch {
    return false;
  }
}
