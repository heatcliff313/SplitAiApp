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

async function photoFromWebFile(file: File, source: PhotoSource): Promise<PickOutcome> {
  if (typeof URL === 'undefined') {
    return {
      status: 'error',
      source,
      message: 'Pemilih foto tidak tersedia di lingkungan ini.',
    };
  }

  let objectUrl: string | null = null;
  try {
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

async function pickWebPhoto(source: PhotoSource): Promise<PickOutcome> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return {
      status: 'error',
      source,
      message: 'Pemilih foto tidak tersedia di lingkungan ini.',
    };
  }

  try {
    const file = await openFilePicker(source);
    if (!file) return { status: 'cancelled' };
    return await photoFromWebFile(file, source);
  } catch (error) {
    return { status: 'error', source, message: getErrorMessage(error) };
  }
}

export async function pickFromCamera(): Promise<PickOutcome> {
  return pickWebPhoto('camera');
}

export async function pickFromLibrary(): Promise<PickOutcome> {
  return pickWebPhoto('library');
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined') return false;
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

export function extractImageFileFromClipboard(
  clipboardData: DataTransfer | null,
): File | null {
  if (!clipboardData) return null;

  const items = clipboardData.items;
  if (items) {
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
  }

  const files = clipboardData.files;
  if (files) {
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      if (file.type.startsWith('image/')) return file;
    }
  }

  return null;
}

export function subscribeImagePaste(
  onOutcome: (outcome: PickOutcome) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let active = true;
  const handlePaste = (event: ClipboardEvent) => {
    if (isEditableTarget(event.target)) return;
    const file = extractImageFileFromClipboard(event.clipboardData);
    if (!file) return;

    event.preventDefault();
    void photoFromWebFile(file, 'library').then((outcome) => {
      if (active) onOutcome(outcome);
    });
  };

  window.addEventListener('paste', handlePaste);
  return () => {
    active = false;
    window.removeEventListener('paste', handlePaste);
  };
}
