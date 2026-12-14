import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EditItemsScreen } from '../EditItemsScreen';
import { getBillDetail, updateBillItems, type BillDetail } from '../../lib/bills';
import {
  clearItemDraft,
  getItemDraft,
  saveItemDraft,
} from '../../lib/itemDrafts';

jest.mock('../../lib/bills', () => ({
  getBillDetail: jest.fn(),
  updateBillItems: jest.fn(),
}));

jest.mock('../../lib/itemDrafts', () => ({
  getItemDraft: jest.fn(),
  saveItemDraft: jest.fn(),
  clearItemDraft: jest.fn(),
}));

const getDetailMock = getBillDetail as jest.MockedFunction<typeof getBillDetail>;
const updateMock = updateBillItems as jest.MockedFunction<typeof updateBillItems>;
const getDraftMock = getItemDraft as jest.MockedFunction<typeof getItemDraft>;
const saveDraftMock = saveItemDraft as jest.MockedFunction<typeof saveItemDraft>;
const clearDraftMock = clearItemDraft as jest.MockedFunction<typeof clearItemDraft>;

const detail: BillDetail = {
  bill: {
    id: 'bill-1',
    ownerId: 'user-1',
    title: 'Warung',
    billDate: '2026-12-14',
    subtotal: 50000,
    discount: 0,
    serviceCharge: 0,
    tax: 0,
    total: 50000,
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
      unitPrice: 25000,
      lineTotal: 50000,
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
      <EditItemsScreen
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

describe('EditItemsScreen', () => {
  it('mengubah nama, jumlah, dan harga lalu menyimpan', async () => {
    await renderScreen();

    expect(await screen.findByDisplayValue('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nama item 1'), 'Nasi Goreng Spesial');
    await fireEvent.changeText(screen.getByLabelText('Jumlah item 1'), '3');
    await fireEvent.changeText(screen.getByLabelText('Harga item 1'), '30000');

    await fireEvent.press(screen.getByText('Simpan perubahan'));

    await waitFor(() => {
      expect(updateMock).toHaveBeenCalledWith('bill-1', detail.bill, [
        { name: 'Nasi Goreng Spesial', qty: 3, unitPrice: 30000 },
      ]);
    });
    expect(clearDraftMock).toHaveBeenCalledWith('bill-1');
    expect(goBack).toHaveBeenCalled();
  });

  it('menolak nama kosong tanpa menyimpan', async () => {
    await renderScreen();
    expect(await screen.findByDisplayValue('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nama item 1'), '');
    await fireEvent.press(screen.getByText('Simpan perubahan'));

    expect(await screen.findByText('Nama item wajib diisi.')).toBeOnTheScreen();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('menyimpan perubahan ke antrean saat koneksi terputus', async () => {
    updateMock.mockRejectedValue(new Error('Network request failed'));
    await renderScreen();
    expect(await screen.findByDisplayValue('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Simpan perubahan'));

    expect(await screen.findByText('Menunggu koneksi')).toBeOnTheScreen();
    expect(saveDraftMock).toHaveBeenCalledWith('bill-1', [
      { name: 'Nasi Goreng', qty: 2, unitPrice: 25000 },
    ]);
  });

  it('menambah dan menghapus item dengan pembatalan', async () => {
    await renderScreen();
    expect(await screen.findByDisplayValue('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Tambah item'));
    expect(screen.getAllByLabelText(/^Nama item/)).toHaveLength(2);

    await fireEvent.press(screen.getAllByText('Hapus')[0]);
    expect(await screen.findByText('Item dihapus')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Urungkan'));
    expect(screen.getAllByLabelText(/^Nama item/)).toHaveLength(2);
  });

  it('memuat draf offline bila ada', async () => {
    getDraftMock.mockResolvedValue({
      billId: 'bill-1',
      items: [{ name: 'Nasi Goreng Dingin', qty: 1, unitPrice: 20000 }],
      updatedAt: '2026-12-14T10:00:00.000Z',
    });

    await renderScreen();

    expect(await screen.findByDisplayValue('Nasi Goreng Dingin')).toBeOnTheScreen();
    expect(screen.getByText('Belum tersinkron')).toBeOnTheScreen();
  });
});
