import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ReprocessScreen } from '../ReprocessScreen';
import { pickFromCamera, pickFromLibrary } from '../../lib/receiptPicker';
import {
  discardPreparedPhoto,
  prepareReceiptPhoto,
} from '../../lib/receiptImage';
import { extractReceiptForBill } from '../../lib/receiptPipeline';
import { requestExtraction, saveExtraction } from '../../lib/bills';
import { ensureAnonymousSession } from '../../lib/supabase';
import { clearItemDraft } from '../../lib/itemDrafts';
import { clearChargeDraft } from '../../lib/chargeDrafts';
import { setLastBillId } from '../../lib/lastBill';

jest.mock('../../lib/receiptPicker', () => ({
  pickFromCamera: jest.fn(),
  pickFromLibrary: jest.fn(),
  subscribeImagePaste: jest.fn(() => () => undefined),
}));

jest.mock('../../lib/receiptImage', () => ({
  prepareReceiptPhoto: jest.fn(),
  discardPreparedPhoto: jest.fn(),
}));

jest.mock('../../lib/receiptPipeline', () => ({
  extractReceiptForBill: jest.fn(),
}));

jest.mock('../../lib/bills', () => ({
  requestExtraction: jest.fn(),
  saveExtraction: jest.fn(),
}));

jest.mock('../../lib/supabase', () => ({
  ensureAnonymousSession: jest.fn(),
}));

jest.mock('../../lib/itemDrafts', () => ({
  clearItemDraft: jest.fn(),
}));

jest.mock('../../lib/chargeDrafts', () => ({
  clearChargeDraft: jest.fn(),
}));

jest.mock('../../lib/lastBill', () => ({
  setLastBillId: jest.fn(),
}));

const cameraMock = pickFromCamera as jest.MockedFunction<typeof pickFromCamera>;
const libraryMock = pickFromLibrary as jest.MockedFunction<typeof pickFromLibrary>;
const prepareMock = prepareReceiptPhoto as jest.MockedFunction<typeof prepareReceiptPhoto>;
const discardMock = discardPreparedPhoto as jest.MockedFunction<typeof discardPreparedPhoto>;
const extractMock = extractReceiptForBill as jest.MockedFunction<typeof extractReceiptForBill>;
const requestMock = requestExtraction as jest.MockedFunction<typeof requestExtraction>;
const saveMock = saveExtraction as jest.MockedFunction<typeof saveExtraction>;
const sessionMock = ensureAnonymousSession as jest.MockedFunction<typeof ensureAnonymousSession>;
const clearItemMock = clearItemDraft as jest.MockedFunction<typeof clearItemDraft>;
const clearChargeMock = clearChargeDraft as jest.MockedFunction<typeof clearChargeDraft>;
const lastBillMock = setLastBillId as jest.MockedFunction<typeof setLastBillId>;

const photo = {
  uri: 'file:///tmp/struk-baru.jpg',
  width: 1200,
  height: 1600,
  fileName: 'struk-baru.jpg',
  mimeType: 'image/jpeg',
  source: 'library' as const,
};

const prepared = { ...photo, fileSize: 300_000, warning: null };

const response = {
  extraction: {
    title: 'Warung Baru',
    billDate: '2026-12-14',
    items: [{ name: 'Nasi Goreng', qty: 2, unitPrice: 25000 }],
    discount: 0,
    serviceCharge: 0,
    tax: 0,
    total: 50000,
  },
  meta: { model: 'deepseek-flash', durationMs: 1200, uncertainCount: 0 },
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const goBack = jest.fn();

function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ReprocessScreen
        route={{ params: { billId: 'bill-1' } }}
        navigation={{ goBack }}
      />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  cameraMock.mockResolvedValue({ status: 'picked', photo: { ...photo, source: 'camera' } });
  libraryMock.mockResolvedValue({ status: 'picked', photo });
  prepareMock.mockImplementation(async (picked) => ({
    ...picked,
    fileSize: 300_000,
    warning: null,
  }));
  discardMock.mockResolvedValue();
  extractMock.mockResolvedValue(response);
  requestMock.mockResolvedValue(response);
  saveMock.mockResolvedValue();
  sessionMock.mockResolvedValue({ ready: true, userId: 'user-1' });
  clearItemMock.mockResolvedValue();
  clearChargeMock.mockResolvedValue();
  lastBillMock.mockResolvedValue();
});

describe('ReprocessScreen', () => {
  it('membaca ulang lalu menyimpan hasil setelah disetujui', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByText('Pilih dari galeri'));
    expect(await screen.findByTestId('reprocess-preview')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Baca ulang'));

    expect(await screen.findByText('Hasil baru')).toBeOnTheScreen();
    expect(screen.getByText(/1 item dengan total Rp 50.000/)).toBeOnTheScreen();
    expect(saveMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Gunakan hasil baru'));

    await waitFor(() => {
      expect(saveMock).toHaveBeenCalledWith('bill-1', response.extraction, response.meta);
    });
    expect(clearItemMock).toHaveBeenCalledWith('bill-1');
    expect(clearChargeMock).toHaveBeenCalledWith('bill-1');
    expect(lastBillMock).toHaveBeenCalledWith('bill-1');
    expect(goBack).toHaveBeenCalled();
  });

  it('membaca ulang foto yang sudah tersimpan tanpa memilih foto baru', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByText('Baca ulang foto tersimpan'));

    expect(await screen.findByText('Hasil baru')).toBeOnTheScreen();
    expect(requestMock).toHaveBeenCalledWith('bill-1');
  });

  it('membatalkan hasil baru tanpa mengubah item lama', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByText('Pilih dari galeri'));
    expect(await screen.findByTestId('reprocess-preview')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Baca ulang'));
    expect(await screen.findByText('Hasil baru')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Batalkan'));

    expect(saveMock).not.toHaveBeenCalled();
    expect(goBack).toHaveBeenCalled();
  });

  it('menampilkan kode galat saat pembacaan ulang gagal', async () => {
    extractMock.mockRejectedValue(
      Object.assign(new Error('Struk tidak dapat dibaca'), {
        code: 'AI_INVALID_RESPONSE',
        status: 422,
      }),
    );

    await renderScreen();
    await fireEvent.press(screen.getByText('Pilih dari galeri'));
    expect(await screen.findByTestId('reprocess-preview')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Baca ulang'));

    expect(await screen.findByText('Belum berhasil')).toBeOnTheScreen();
    expect(screen.getByText('Kode: AI_INVALID_RESPONSE · HTTP 422')).toBeOnTheScreen();
  });
});
