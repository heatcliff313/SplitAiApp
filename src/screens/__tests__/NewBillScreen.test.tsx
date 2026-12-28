import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NewBillScreen } from '../NewBillScreen';
import {
  pickFromCamera,
  pickFromLibrary,
  subscribeImagePaste,
} from '../../lib/receiptPicker';
import {
  discardPreparedPhoto,
  prepareReceiptPhoto,
  preparedPhotoExists,
} from '../../lib/receiptImage';
import { processReceipt, type ReceiptResult } from '../../lib/receiptPipeline';
import { enqueuePendingUpload } from '../../lib/pendingUploads';
import { setLastBillId } from '../../lib/lastBill';
import { ensureAnonymousSession } from '../../lib/supabase';

jest.mock('../../lib/receiptPicker', () => ({
  pickFromCamera: jest.fn(),
  pickFromLibrary: jest.fn(),
  subscribeImagePaste: jest.fn(() => () => undefined),
}));

jest.mock('../../lib/receiptImage', () => ({
  prepareReceiptPhoto: jest.fn(),
  discardPreparedPhoto: jest.fn(),
  preparedPhotoExists: jest.fn(),
}));

jest.mock('../../lib/receiptPipeline', () => ({
  processReceipt: jest.fn(),
}));

jest.mock('../../lib/pendingUploads', () => ({
  enqueuePendingUpload: jest.fn(),
}));

jest.mock('../../lib/supabase', () => ({
  ensureAnonymousSession: jest.fn(),
}));

jest.mock('../../lib/lastBill', () => ({
  setLastBillId: jest.fn(),
  getLastBillId: jest.fn(),
}));

const cameraMock = pickFromCamera as jest.MockedFunction<typeof pickFromCamera>;
const libraryMock = pickFromLibrary as jest.MockedFunction<typeof pickFromLibrary>;
const prepareMock = prepareReceiptPhoto as jest.MockedFunction<typeof prepareReceiptPhoto>;
const discardMock = discardPreparedPhoto as jest.MockedFunction<typeof discardPreparedPhoto>;
const existsMock = preparedPhotoExists as jest.MockedFunction<typeof preparedPhotoExists>;
const processMock = processReceipt as jest.MockedFunction<typeof processReceipt>;
const enqueueMock = enqueuePendingUpload as jest.MockedFunction<typeof enqueuePendingUpload>;
const sessionMock = ensureAnonymousSession as jest.MockedFunction<typeof ensureAnonymousSession>;
const lastBillMock = setLastBillId as jest.MockedFunction<typeof setLastBillId>;
const pasteMock = subscribeImagePaste as jest.MockedFunction<typeof subscribeImagePaste>;

const photo = {
  uri: 'file:///tmp/struk.jpg',
  width: 1200,
  height: 1600,
  fileName: 'struk.jpg',
  mimeType: 'image/jpeg',
  source: 'camera' as const,
};

const prepared = {
  ...photo,
  fileSize: 480_000,
  warning: null,
};

const receiptResult: ReceiptResult = {
  billId: 'bill-1',
  response: {
    extraction: {
      title: 'Warung Sederhana',
      billDate: '2026-12-10',
      items: [
        { name: 'Nasi Goreng', qty: 2, unitPrice: 25000, uncertain: false },
        { name: 'Es Teh', qty: 1, unitPrice: 5000, uncertain: true },
      ],
      discount: 0,
      serviceCharge: 0,
      tax: 0,
      total: 55000,
    },
    meta: { model: 'deepseek-flash', durationMs: 1200, uncertainCount: 1 },
  },
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function renderScreen(onExtracted?: (billId: string) => void) {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <NewBillScreen onExtracted={onExtracted} />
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
  sessionMock.mockResolvedValue({ ready: true, userId: 'user-1' });
  processMock.mockResolvedValue(receiptResult);
  lastBillMock.mockResolvedValue();
  enqueueMock.mockResolvedValue({
    id: 'pending-1',
    billId: 'bill-queue',
    photoUri: photo.uri,
    createdAt: '2026-12-14T00:00:00.000Z',
    attempts: 0,
  });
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
      ...prepared,
      fileSize: 100_000,
      warning: 'Foto mungkin gelap atau kurang tajam. Periksa hasilnya; Anda tetap bisa melanjutkan.',
    });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));

    expect(await screen.findByText('Periksa foto')).toBeOnTheScreen();
    expect(screen.getByText(/Foto mungkin gelap/)).toBeOnTheScreen();
    expect(screen.getByTestId('preview-image')).toBeOnTheScreen();
  });

  it('membaca struk, menyimpan hasil, dan membuka pemeriksaan', async () => {
    cameraMock.mockResolvedValue({ status: 'picked', photo });
    const onExtracted = jest.fn();

    await renderScreen(onExtracted);
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));
    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Baca struk'));

    expect(await screen.findByText('Hasil tersimpan')).toBeOnTheScreen();
    expect(screen.getByText(/2 item dengan total Rp 55.000/)).toBeOnTheScreen();
    expect(processMock).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', photoUri: photo.uri }),
    );
    expect(lastBillMock).toHaveBeenCalledWith('bill-1');
    expect(onExtracted).toHaveBeenCalledWith('bill-1');
  });

  it('menampilkan kode galat spesifik saat pembacaan gagal', async () => {
    cameraMock.mockResolvedValue({ status: 'picked', photo });
    processMock.mockRejectedValueOnce(
      Object.assign(new Error('Foto tidak dapat dibaca: berkas hilang'), {
        code: 'PHOTO_UNREADABLE',
        status: 422,
      }),
    );

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));
    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Baca struk'));

    expect(await screen.findByText('Foto gagal diunggah')).toBeOnTheScreen();
    expect(screen.getByText('Kode: PHOTO_UNREADABLE · HTTP 422')).toBeOnTheScreen();
  });

  it('menyimpan antrean saat koneksi terputus', async () => {
    cameraMock.mockResolvedValue({ status: 'picked', photo });
    processMock.mockImplementationOnce(async (options) => {
      options.onBillCreated?.('bill-queue');
      throw new Error('Network request failed');
    });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));
    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Baca struk'));

    expect(await screen.findByText('Menunggu koneksi')).toBeOnTheScreen();
    expect(enqueueMock).toHaveBeenCalledWith({
      billId: 'bill-queue',
      photoUri: photo.uri,
    });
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
        ...prepared,
        uri: 'file:///cache/pertama.jpg',
      })
      .mockResolvedValueOnce({
        ...prepared,
        uri: 'file:///cache/kedua.jpg',
      });

    await renderScreen();
    await fireEvent.press(screen.getByText('Ambil dengan kamera'));
    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Ganti foto'));

    expect(discardMock).toHaveBeenCalledWith('file:///cache/pertama.jpg');
  });

  it('menampilkan pratinjau saat gambar ditempel dari clipboard', async () => {
    await renderScreen();
    expect(pasteMock).toHaveBeenCalledTimes(1);

    const onPaste = pasteMock.mock.calls[0][0];
    await act(async () => {
      onPaste({ status: 'picked', photo: { ...photo, source: 'library' } });
    });

    expect(await screen.findByTestId('preview-image')).toBeOnTheScreen();
    expect(prepareMock).toHaveBeenCalledTimes(1);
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
