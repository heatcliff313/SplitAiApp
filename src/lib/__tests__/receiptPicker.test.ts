import * as ImagePicker from 'expo-image-picker';

import { pickFromCamera, pickFromLibrary } from '../receiptPicker';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

const requestCamera = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const requestLibrary = ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
const launchCamera = ImagePicker.launchCameraAsync as jest.Mock;
const launchLibrary = ImagePicker.launchImageLibraryAsync as jest.Mock;

const granted = { granted: true, status: 'granted', canAskAgain: true, expires: 'never' };
const denied = { granted: false, status: 'denied', canAskAgain: false, expires: 'never' };

const asset = {
  uri: 'file:///tmp/struk.jpg',
  width: 1200,
  height: 1600,
  fileName: 'struk.jpg',
  mimeType: 'image/jpeg',
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('pickFromCamera', () => {
  it('meminta izin lalu mengembalikan foto dari kamera', async () => {
    requestCamera.mockResolvedValue(granted);
    launchCamera.mockResolvedValue({ canceled: false, assets: [asset] });

    const outcome = await pickFromCamera();

    expect(requestCamera).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({
      status: 'picked',
      photo: {
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        source: 'camera',
      },
    });
  });

  it('tidak membuka kamera bila izin ditolak', async () => {
    requestCamera.mockResolvedValue(denied);

    const outcome = await pickFromCamera();

    expect(outcome).toEqual({ status: 'permission-denied', source: 'camera' });
    expect(launchCamera).not.toHaveBeenCalled();
  });

  it('mengembalikan status batal tanpa galat', async () => {
    requestCamera.mockResolvedValue(granted);
    launchCamera.mockResolvedValue({ canceled: true, assets: null });

    await expect(pickFromCamera()).resolves.toEqual({ status: 'cancelled' });
  });

  it('menangani kamera yang gagal dibuka', async () => {
    requestCamera.mockResolvedValue(granted);
    launchCamera.mockRejectedValue(new Error('Kamera tidak tersedia'));

    const outcome = await pickFromCamera();

    expect(outcome.status).toBe('error');
    if (outcome.status === 'error') {
      expect(outcome.message).toBe('Kamera tidak tersedia');
    }
  });
});

describe('pickFromLibrary', () => {
  it('mengembalikan foto dari galeri', async () => {
    requestLibrary.mockResolvedValue(granted);
    launchLibrary.mockResolvedValue({ canceled: false, assets: [asset] });

    const outcome = await pickFromLibrary();

    expect(outcome.status).toBe('picked');
    if (outcome.status === 'picked') {
      expect(outcome.photo.source).toBe('library');
    }
  });

  it('menolak hasil tanpa berkas', async () => {
    requestLibrary.mockResolvedValue(granted);
    launchLibrary.mockResolvedValue({ canceled: false, assets: [] });

    const outcome = await pickFromLibrary();

    expect(outcome).toEqual({
      status: 'error',
      source: 'library',
      message: 'Foto tidak dapat dibaca. Coba ambil ulang atau pilih foto lain.',
    });
  });
});
