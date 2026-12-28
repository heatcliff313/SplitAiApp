import { getErrorMessage } from './errors';

export type PhotoSource = 'camera' | 'library';

export type PickedPhoto = {
  uri: string;
  width: number;
  height: number;
  fileName: string | null;
  mimeType: string | null;
  source: PhotoSource;
};

export type PickOutcome =
  | { status: 'picked'; photo: PickedPhoto }
  | { status: 'cancelled' }
  | { status: 'permission-denied'; source: PhotoSource }
  | { status: 'error'; source: PhotoSource; message: string };

const HEIC_PATTERN = /\.heic$|\.heif$/i;
const HEIC_MIME_PATTERN = /image\/(heic|heif)/i;
const UNSUPPORTED_FORMAT_MESSAGE =
  'Format foto tidak didukung browser ini (misalnya HEIC dari iPhone). Gunakan JPEG/PNG atau ambil foto langsung dari kamera.';

function isHeicFile(file: File): boolean {
  return HEIC_MIME_PATTERN.test(file.type) || HEIC_PATTERN.test(file.name);
}

function readImageDimensions(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      });
    };
    img.onerror = () => reject(new Error(UNSUPPORTED_FORMAT_MESSAGE));
    img.src = uri;
  });
}

function openFilePicker(source: PhotoSource): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (source === 'camera') {
      input.capture = 'environment';
    }
    input.style.display = 'none';

    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.removeEventListener('change', onChange);
      input.removeEventListener('cancel', onCancel);
      input.remove();
      resolve(file);
    };

    const onChange = () => {
      finish(input.files?.[0] ?? null);
    };
    const onCancel = () => {
      finish(null);
    };

    input.addEventListener('change', onChange);
    input.addEventListener('cancel', onCancel);
    document.body.appendChild(input);
    input.click();
  });
}

async function pickWebPhoto(source: PhotoSource): Promise<PickOutcome> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return {
      status: 'error',
      source,
      message: 'Pemilih foto tidak tersedia di lingkungan ini.',
    };
  }

  let objectUrl: string | null = null;
  try {
    const file = await openFilePicker(source);
    if (!file) return { status: 'cancelled' };

    objectUrl = URL.createObjectURL(file);
    let dimensions: { width: number; height: number };
    try {
      dimensions = await readImageDimensions(objectUrl);
    } catch {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
      return {
        status: 'error',
        source,
        message: isHeicFile(file)
          ? UNSUPPORTED_FORMAT_MESSAGE
          : 'Foto tidak dapat dibaca. Coba pilih foto JPEG atau PNG lain.',
      };
    }

    return {
      status: 'picked',
      photo: {
        uri: objectUrl,
        width: dimensions.width,
        height: dimensions.height,
        fileName: file.name || null,
        mimeType: file.type || null,
        source,
      },
    };
  } catch (error) {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    return { status: 'error', source, message: getErrorMessage(error) };
  }
}

export async function pickFromCamera(): Promise<PickOutcome> {
  return pickWebPhoto('camera');
}

export async function pickFromLibrary(): Promise<PickOutcome> {
  return pickWebPhoto('library');
}
