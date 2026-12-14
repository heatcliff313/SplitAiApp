import { File } from 'expo-file-system';

import { readPhotoBuffer } from '../bills';

jest.mock('expo-file-system', () => ({
  File: jest.fn(),
}));

jest.mock('../supabase', () => ({
  requireSupabase: jest.fn(),
}));

const FileMock = File as unknown as jest.Mock;
const fetchMock = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe('readPhotoBuffer', () => {
  it('membaca berkas lewat File API tanpa fetch', async () => {
    const buffer = new Uint8Array([1, 2, 3]).buffer;
    FileMock.mockImplementation(() => ({
      exists: true,
      info: () => ({ size: 3 }),
      arrayBuffer: async () => buffer,
    }));

    await expect(readPhotoBuffer('file:///foto.jpg')).resolves.toBe(buffer);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('jatuh ke fetch bila File API gagal', async () => {
    FileMock.mockImplementation(() => {
      throw new Error('format tidak didukung');
    });
    const buffer = new Uint8Array([4, 5]).buffer;
    fetchMock.mockResolvedValue({ arrayBuffer: async () => buffer });

    await expect(readPhotoBuffer('content://foto.jpg')).resolves.toBe(buffer);
  });

  it('melaporkan alasan File dan fetch saat keduanya gagal', async () => {
    FileMock.mockImplementation(() => ({
      exists: false,
      info: () => ({}),
      arrayBuffer: async () => new ArrayBuffer(0),
    }));
    fetchMock.mockRejectedValue(new Error('jaringan gagal'));

    await expect(readPhotoBuffer('file:///hilang.jpg')).rejects.toThrow(
      /File: .*Fetch: .*jaringan gagal/,
    );
  });
});
