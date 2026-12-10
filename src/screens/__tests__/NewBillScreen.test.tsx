import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NewBillScreen } from '../NewBillScreen';
import { pickFromCamera, pickFromLibrary } from '../../lib/receiptPicker';

jest.mock('../../lib/receiptPicker', () => ({
  pickFromCamera: jest.fn(),
  pickFromLibrary: jest.fn(),
}));

const cameraMock = pickFromCamera as jest.MockedFunction<typeof pickFromCamera>;
const libraryMock = pickFromLibrary as jest.MockedFunction<typeof pickFromLibrary>;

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
  });

  it('menghapus pratinjau tanpa galat', async () => {
    cameraMock.mockResolvedValue({ status: 'picked', photo });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));
    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Hapus foto'));

    expect(screen.queryByTestId('preview-image')).toBeNull();
    expect(screen.getByText('Ambil dengan kamera')).toBeOnTheScreen();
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
