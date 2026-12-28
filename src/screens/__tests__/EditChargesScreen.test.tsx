import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EditChargesScreen } from '../EditChargesScreen';
import { getBillDetail, updateBillCharges, type BillDetail } from '../../lib/bills';
import {
  clearChargeDraft,
  getChargeDraft,
  saveChargeDraft,
} from '../../lib/chargeDrafts';

jest.mock('../../lib/bills', () => ({
  getBillDetail: jest.fn(),
  updateBillCharges: jest.fn(),
}));

jest.mock('../../lib/chargeDrafts', () => ({
  getChargeDraft: jest.fn(),
  saveChargeDraft: jest.fn(),
  clearChargeDraft: jest.fn(),
}));

const getDetailMock = getBillDetail as jest.MockedFunction<typeof getBillDetail>;
const updateMock = updateBillCharges as jest.MockedFunction<typeof updateBillCharges>;
const getDraftMock = getChargeDraft as jest.MockedFunction<typeof getChargeDraft>;
const saveDraftMock = saveChargeDraft as jest.MockedFunction<typeof saveChargeDraft>;
const clearDraftMock = clearChargeDraft as jest.MockedFunction<typeof clearChargeDraft>;

const detail: BillDetail = {
  bill: {
    id: 'bill-1',
    ownerId: 'user-1',
    title: 'Warung',
    billDate: '2026-12-14',
    subtotal: 100000,
    discount: 5000,
    serviceCharge: 4750,
    tax: 9975,
    total: 109725,
    roundingMode: 'raw',
    status: 'draft',
    receiptPath: null,
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:00:00.000Z',
  },
  items: [
    {
      id: 'item-1',
      billId: 'bill-1',
      name: 'Nasi Goreng',
      qty: 2,
      unitPrice: 50000,
      lineTotal: 100000,
      position: 0,
      uncertain: false,
    },
  ],
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const goBack = jest.fn();

function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <EditChargesScreen
        route={{ params: { billId: 'bill-1' } }}
        navigation={{ goBack }}
      />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  getDetailMock.mockResolvedValue(detail);
  getDraftMock.mockResolvedValue(null);
  updateMock.mockResolvedValue();
  saveDraftMock.mockResolvedValue();
  clearDraftMock.mockResolvedValue();
});

describe('EditChargesScreen', () => {
  it('menampilkan total usulan dari item dan biaya', async () => {
    await renderScreen();

    expect(await screen.findByTestId('proposed-total')).toHaveTextContent('Rp 109.725');
    expect(screen.getByLabelText('Diskon')).toHaveDisplayValue('5000');
    expect(screen.getByLabelText('Total tagihan')).toHaveDisplayValue('109725');
  });

  it('meminta konfirmasi saat total berbeda dari usulan', async () => {
    await renderScreen();
    expect(await screen.findByTestId('proposed-total')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Diskon'), '10000');
    await fireEvent.press(screen.getByText('Simpan biaya'));

    expect(await screen.findByText('Konfirmasi total manual')).toBeOnTheScreen();
    expect(updateMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Ya, simpan total manual'));

    await waitFor(() => {
      expect(updateMock).toHaveBeenCalledWith('bill-1', {
        discount: 10000,
        serviceCharge: 4750,
        tax: 9975,
        total: 109725,
      });
    });
    expect(clearDraftMock).toHaveBeenCalledWith('bill-1');
    expect(goBack).toHaveBeenCalled();
  });

  it('mengisi total dengan usulan lalu menyimpan tanpa konfirmasi', async () => {
    await renderScreen();
    expect(await screen.findByTestId('proposed-total')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Diskon'), '10000');
    await fireEvent.press(screen.getByText('Pakai total otomatis'));

    expect(screen.getByLabelText('Total tagihan')).toHaveDisplayValue('104725');

    await fireEvent.press(screen.getByText('Simpan biaya'));

    await waitFor(() => {
      expect(updateMock).toHaveBeenCalledWith('bill-1', {
        discount: 10000,
        serviceCharge: 4750,
        tax: 9975,
        total: 104725,
      });
    });
  });

  it('menyimpan biaya ke antrean saat koneksi terputus', async () => {
    updateMock.mockRejectedValue(new Error('Network request failed'));
    await renderScreen();
    expect(await screen.findByTestId('proposed-total')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Simpan biaya'));

    expect(await screen.findByText('Menunggu koneksi')).toBeOnTheScreen();
    expect(saveDraftMock).toHaveBeenCalledWith('bill-1', {
      discount: 5000,
      serviceCharge: 4750,
      tax: 9975,
      total: 109725,
    });
  });

  it('memuat draf biaya offline', async () => {
    getDraftMock.mockResolvedValue({
      billId: 'bill-1',
      charges: {
        discount: 2500,
        serviceCharge: 3000,
        tax: 5000,
        total: 105500,
      },
      updatedAt: '2026-12-14T10:00:00.000Z',
    });

    await renderScreen();

    expect(await screen.findByText('Belum tersinkron')).toBeOnTheScreen();
    expect(screen.getByLabelText('Diskon')).toHaveDisplayValue('2500');
  });
});
