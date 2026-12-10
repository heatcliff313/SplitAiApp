import { deleteAsync, getInfoAsync } from 'expo-file-system/legacy';
import { manipulateAsync } from 'expo-image-manipulator';

import {
  prepareReceiptPhoto,
  photoWarning,
  discardPreparedPhoto,
  preparedPhotoExists,
} from '../receiptImage';

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: 'jpeg' },
}));

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  getInfoAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

const manipulate = manipulateAsync as jest.Mock;
const info = getInfoAsync as jest.Mock;
const remove = deleteAsync as jest.Mock;

const photo = {
  uri: 'file:///tmp/struk.jpg',
  width: 1200,
  height: 2400,
  fileName: 'struk.png',
  mimeType: 'image/png',
  source: 'camera' as const,
};

function fileInfo(exists: boolean, size = 0) {
  return exists
    ? { exists: true, size, uri: '', isDirectory: false, modificationTime: 0 }
    : { exists: false, uri: '', isDirectory: false };
}

beforeEach(() => {
  jest.clearAllMocks();
  info.mockResolvedValue(fileInfo(false));
  manipulate.mockResolvedValue({
    uri: 'file:///cache/hasil.jpg',
    width: 800,
    height: 1600,
  });
});

describe('prepareReceiptPhoto', () => {
  it('memperkecil foto potret ke sisi terpanjang 1600 piksel', async () => {
    info.mockImplementation(async (uri: string) =>
      uri === photo.uri ? fileInfo(true, 500_000) : fileInfo(true, 300_000),
    );
    manipulate.mockResolvedValue({
      uri: 'file:///cache/hasil.jpg',
      width: 800,
      height: 1600,
    });

    const prepared = await prepareReceiptPhoto(photo);

    expect(manipulate).toHaveBeenCalledWith(
      photo.uri,
      [{ resize: { height: 1600 } }],
      { compress: 0.8, format: 'jpeg' },
    );
    expect(prepared.uri).toBe('file:///cache/hasil.jpg');
    expect(prepared.width).toBe(800);
    expect(prepared.height).toBe(1600);
    expect(prepared.fileName).toBe('struk.jpg');
    expect(prepared.mimeType).toBe('image/jpeg');
    expect(prepared.fileSize).toBe(300_000);
  });

  it('memperkecil foto lanskap berdasarkan lebar', async () => {
    info.mockImplementation(async (uri: string) =>
      uri === photo.uri ? fileInfo(true, 500_000) : fileInfo(true, 300_000),
    );

    await prepareReceiptPhoto({ ...photo, width: 2400, height: 1200 });

    expect(manipulate).toHaveBeenCalledWith(
      photo.uri,
      [{ resize: { width: 1600 } }],
      { compress: 0.8, format: 'jpeg' },
    );
  });

  it('tidak memperbesar foto yang sudah kecil', async () => {
    info.mockResolvedValue(fileInfo(true, 100_000));

    await prepareReceiptPhoto({ ...photo, width: 800, height: 600 });

    expect(manipulate).toHaveBeenCalledWith(photo.uri, [], {
      compress: 0.8,
      format: 'jpeg',
    });
  });

  it('menurunkan kualitas lagi bila hasil masih di atas 1,5 MB', async () => {
    info.mockImplementation(async (uri: string) => {
      if (uri === photo.uri) return fileInfo(true, 3_000_000);
      if (uri === 'file:///cache/pertama.jpg') return fileInfo(true, 2_000_000);
      return fileInfo(true, 1_400_000);
    });
    manipulate
      .mockResolvedValueOnce({
        uri: 'file:///cache/pertama.jpg',
        width: 1066,
        height: 1600,
      })
      .mockResolvedValueOnce({
        uri: 'file:///cache/kedua.jpg',
        width: 853,
        height: 1280,
      });

    const prepared = await prepareReceiptPhoto(photo);

    expect(manipulate).toHaveBeenCalledTimes(2);
    expect(manipulate).toHaveBeenLastCalledWith(
      photo.uri,
      [{ resize: { height: 1280 } }],
      { compress: 0.65, format: 'jpeg' },
    );
    expect(prepared.uri).toBe('file:///cache/kedua.jpg');
  });

  it('memakai foto asli bila pengolahan gagal', async () => {
    info.mockResolvedValue(fileInfo(true, 500_000));
    manipulate.mockRejectedValue(new Error('gagal'));

    const prepared = await prepareReceiptPhoto(photo);

    expect(prepared.uri).toBe(photo.uri);
    expect(prepared.warning).toContain('tidak dapat diperkecil');
  });
});

describe('photoWarning', () => {
  it('memberi peringatan untuk resolusi rendah', () => {
    expect(photoWarning(600, 800, 80_000)).toContain('Resolusi');
  });

  it('memberi peringatan untuk foto yang tampak gelap', () => {
    expect(photoWarning(1600, 1600, 50_000)).toContain('gelap');
  });

  it('tidak memberi peringatan untuk foto yang wajar', () => {
    expect(photoWarning(1600, 1600, 400_000)).toBeNull();
  });
});

describe('berkas sementara', () => {
  it('hanya menghapus berkas di folder cache', async () => {
    await discardPreparedPhoto('file:///cache/hasil.jpg');
    expect(remove).toHaveBeenCalledWith('file:///cache/hasil.jpg', { idempotent: true });

    remove.mockClear();
    await discardPreparedPhoto('file:///storage/asli.jpg');
    expect(remove).not.toHaveBeenCalled();
  });

  it('memeriksa keberadaan foto saat aplikasi aktif kembali', async () => {
    info.mockResolvedValue(fileInfo(true, 10));
    await expect(preparedPhotoExists('file:///cache/hasil.jpg')).resolves.toBe(true);
  });
});
