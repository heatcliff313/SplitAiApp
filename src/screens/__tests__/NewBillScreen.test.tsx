import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NewBillScreen } from '../NewBillScreen';
import { pickFromCamera, pickFromLibrary } from '../../lib/receiptPicker';
import {
  discardPreparedPhoto,
  prepareReceiptPhoto,
  preparedPhotoExists,
} from '../../lib/receiptImage';

jest.mock('../../lib/receiptPicker', () => ({
  pickFromCamera: jest.fn(),
  pickFromLibrary: jest.fn(),
}));

jest.mock('../../lib/receiptImage', () => ({
  prepareReceiptPhoto: jest.fn(),
  discardPreparedPhoto: jest.fn(),
  preparedPhotoExists: jest.fn(),
}));

const cameraMock = pickFromCamera as jest.MockedFunction<typeof pickFromCamera>;
const libraryMock = pickFromLibrary as jest.MockedFunction<typeof pickFromLibrary>;
const prepareMock = prepareReceiptPhoto as jest.MockedFunction<typeof prepareReceiptPhoto>;
const discardMock = discardPreparedPhoto as jest.MockedFunction<typeof discardPreparedPhoto>;
const existsMock = preparedPhotoExists as jest.MockedFunction<typeof preparedPhotoExists>;

const photo = {
  uri: 'file:///tmp/struk.jpg',
  width: 1200,
  height: 1600,
  fileName: 'struk.jpg',
  mimeType: 'image/jpeg',
  source: 'camera' as const,
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <NewBillScreen />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  prepareMock.mockImplementation(async (picked) => ({
    ...picked,
    fileSize: 480_000,
    warning: null,
  }));
  discardMock.mockResolvedValue();
  existsMock.mockResolvedValue(true);
});

describe('NewBillScreen', () => {
  it('menampilkan pilihan kamera dan galeri', async () => {
    await renderScreen();

    expect(screen.getByText('Ambil dengan kamera')).toBeOnTheScreen();
    expect(screen.getByText('Pilih dari galeri')).toBeOnTheScreen();
    expect(screen.queryByTestId('preview-image')).toBeNull();
  });

  it('menawarkan galeri saat izin kamera ditolak', async () => {
    cameraMock.mockResolvedValue({ status: 'permission-denied', source: 'camera' });
    libraryMock.mockResolvedValue({ status: 'picked', photo });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));

    expect(await screen.findByText('Izin kamera diperlukan')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Buka galeri'));

    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();
    expect(libraryMock).toHaveBeenCalledTimes(1);
  });

  it('menampilkan pratinjau foto yang dipilih', async () => {
    libraryMock.mockResolvedValue({
      status: 'picked',
      photo: { ...photo, source: 'library' },
    });

    await renderScreen();
    await fireEvent.press(screen.getByText('Pilih dari galeri'));

    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();
    expect(screen.getByText('Galeri')).toBeOnTheScreen();
    expect(screen.getByText('Ganti foto')).toBeOnTheScreen();
    expect(screen.getByText(/1200 x 1600 piksel/)).toBeOnTheScreen();
  });

  it('menampilkan peringatan foto tanpa memblokir', async () => {
    cameraMock.mockResolvedValue({ status: 'picked', photo });
    prepareMock.mockResolvedValue({
      ...photo,
      fileSize: 100_000,
      warning: 'Foto mungkin gelap atau kurang tajam. Periksa hasilnya; Anda tetap bisa melanjutkan.',
    });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));

    expect(await screen.findByText('Periksa foto')).toBeOnTheScreen();
    expect(screen.getByText(/Foto mungkin gelap/)).toBeOnTheScreen();
    expect(screen.getByTestId('preview-image')).toBeOnTheScreen();
  });

  it('menghapus pratinjau tanpa galat', async () => {
    cameraMock.mockResolvedValue({ status: 'picked', photo });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));
    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Hapus foto'));

    expect(screen.queryByTestId('preview-image')).toBeNull();
    expect(screen.getByText('Ambil dengan kamera')).toBeOnTheScreen();
    expect(discardMock).toHaveBeenCalledWith(photo.uri);
  });

  it('membersihkan berkas lama saat foto diganti', async () => {
    cameraMock.mockResolvedValue({ status: 'picked', photo });
    prepareMock
      .mockResolvedValueOnce({
        ...photo,
        uri: 'file:///cache/pertama.jpg',
        fileSize: 400_000,
        warning: null,
      })
      .mockResolvedValueOnce({
        ...photo,
        uri: 'file:///cache/kedua.jpg',
        fileSize: 420_000,
        warning: null,
      });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));
    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Ganti foto'));

    expect(discardMock).toHaveBeenCalledWith('file:///cache/pertama.jpg');
  });

  it('menampilkan pesan saat foto tidak dapat dibaca', async () => {
    cameraMock.mockResolvedValue({
      status: 'error',
      source: 'camera',
      message: 'Berkas tidak ditemukan',
    });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));

    expect(await screen.findByText('Foto tidak dapat dibuka')).toBeOnTheScreen();
    expect(screen.getByText('Berkas tidak ditemukan')).toBeOnTheScreen();
  });
});
