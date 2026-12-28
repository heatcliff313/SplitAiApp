import { render, screen, fireEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BillReviewScreen } from '../BillReviewScreen';
import {
  deleteBill,
  deleteReceipt,
  getBillDetail,
  type BillDetail,
} from '../../lib/bills';
import { enqueuePendingDeletion } from '../../lib/pendingDeletions';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (effect: () => void) => {
    const React = jest.requireActual('react');
    React.useEffect(effect, [effect]);
  },
}));

jest.mock('../../lib/bills', () => ({
  getBillDetail: jest.fn(),
  deleteBill: jest.fn(),
  deleteReceipt: jest.fn(),
}));

jest.mock('../../lib/pendingDeletions', () => ({
  enqueuePendingDeletion: jest.fn(),
}));

jest.mock('../../lib/sharedBills', () => ({
  getBillShareConfig: jest.fn().mockResolvedValue({
    shareToken: null,
    shareEnabled: false,
    shareLocked: false,
    shareAllowAddItems: false,
    shareExpiresAt: null,
  }),
  configureBillShare: jest.fn(),
  buildSharedBillUrl: (token: string) => `https://split-dev.krusiawan.my.id/s/${token}`,
}));

jest.mock('../../lib/shareActions', () => ({
  copyShareText: jest.fn().mockResolvedValue(true),
  shareShareText: jest.fn().mockResolvedValue({ status: 'shared' }),
}));

const getDetailMock = getBillDetail as jest.MockedFunction<typeof getBillDetail>;
const deleteBillMock = deleteBill as jest.MockedFunction<typeof deleteBill>;
const deleteReceiptMock = deleteReceipt as jest.MockedFunction<typeof deleteReceipt>;
const enqueueDeleteMock = enqueuePendingDeletion as jest.MockedFunction<
  typeof enqueuePendingDeletion
>;

const detail: BillDetail = {
  bill: {
    id: 'bill-1',
    ownerId: 'user-1',
    title: 'Warung Sederhana',
    billDate: '2026-12-14',
    subtotal: 100000,
    discount: 5000,
    serviceCharge: 4750,
    tax: 9975,
    total: 109725,
    roundingMode: 'raw',
    status: 'draft',
    receiptPath: 'user-1/bill-1/receipt.jpg',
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
    {
      id: 'item-2',
      billId: 'bill-1',
      name: 'Es Teh',
      qty: 1,
      unitPrice: 5000,
      lineTotal: 5000,
      position: 1,
      uncertain: true,
    },
  ],
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const navigate = jest.fn();

function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <BillReviewScreen
        route={{ params: { billId: 'bill-1' } }}
        navigation={{ navigate }}
      />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  navigate.mockClear();
  getDetailMock.mockResolvedValue(detail);
  deleteBillMock.mockResolvedValue({ photoDeleted: true, receiptPath: 'path' });
  deleteReceiptMock.mockResolvedValue();
  enqueueDeleteMock.mockResolvedValue({
    id: 'delete-1',
    billId: 'bill-1',
    createdAt: '2026-12-14T10:00:00.000Z',
  });
});

describe('BillReviewScreen', () => {
  it('menampilkan item, total, dan penanda keraguan', async () => {
    await renderScreen();

    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();
    expect(screen.getByTestId('bill-total')).toHaveTextContent('Rp 109.725');
    expect(screen.getByText('Nasi Goreng')).toBeOnTheScreen();
    expect(screen.getByText('Es Teh')).toBeOnTheScreen();
    expect(screen.getByText('Periksa')).toBeOnTheScreen();
    expect(getDetailMock).toHaveBeenCalledWith('bill-1');
  });

  it('menampilkan peringatan bila total tidak cocok', async () => {
    getDetailMock.mockResolvedValue({
      ...detail,
      bill: { ...detail.bill, total: 100000 },
    });

    await renderScreen();

    expect(await screen.findByText('Total tidak cocok')).toBeOnTheScreen();
    expect(screen.getByText(/sedangkan total struk Rp 100.000/)).toBeOnTheScreen();
  });

  it('membuka editor item dari layar hasil', async () => {
    await renderScreen();

    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit item' }));

    expect(navigate).toHaveBeenCalledWith('EditItems', { billId: 'bill-1' });
  });

  it('membuka koreksi biaya dari layar hasil', async () => {
    await renderScreen();

    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Koreksi biaya' }));

    expect(navigate).toHaveBeenCalledWith('EditCharges', { billId: 'bill-1' });
  });

  it('membuka daftar peserta dari layar hasil', async () => {
    await renderScreen();

    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Peserta' }));

    expect(navigate).toHaveBeenCalledWith('Participants', { billId: 'bill-1' });
  });

  it('membuka pembagian item dari layar hasil', async () => {
    await renderScreen();

    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Bagikan item' }));

    expect(navigate).toHaveBeenCalledWith('AssignItems', { billId: 'bill-1' });
  });

  it('membuka pembagian dari layar hasil', async () => {
    await renderScreen();

    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Ringkasan' }));

    expect(navigate).toHaveBeenCalledWith('SplitSummary', { billId: 'bill-1' });
  });

  it('membuka proses ulang foto dari menu lainnya', async () => {
    await renderScreen();

    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Opsi lainnya' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Proses ulang foto' }));

    expect(navigate).toHaveBeenCalledWith('Reprocess', { billId: 'bill-1' });
  });

  it('menghapus tagihan setelah konfirmasi', async () => {
    await renderScreen();
    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Opsi lainnya' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Hapus tagihan' }));
    expect(await screen.findByText('Hapus tagihan?')).toBeOnTheScreen();
    expect(screen.getByText(/beserta item, peserta, penugasan, dan foto struk/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Ya, hapus tagihan'));

    expect(deleteBillMock).toHaveBeenCalledWith('bill-1');
    expect(navigate).toHaveBeenCalledWith('Home');
  });

  it('menyimpan penghapusan ke antrean saat offline', async () => {
    deleteBillMock.mockRejectedValue(new Error('Network request failed'));
    await renderScreen();
    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Opsi lainnya' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Hapus tagihan' }));
    await fireEvent.press(screen.getByText('Ya, hapus tagihan'));

    expect(await screen.findByText('Menunggu koneksi')).toBeOnTheScreen();
    expect(enqueueDeleteMock).toHaveBeenCalledWith('bill-1');
  });

  it('menawarkan pembersihan foto bila foto gagal dihapus', async () => {
    deleteBillMock.mockResolvedValue({
      photoDeleted: false,
      receiptPath: 'user-1/bill-1/receipt.jpg',
    });
    await renderScreen();
    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Opsi lainnya' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Hapus tagihan' }));
    await fireEvent.press(screen.getByText('Ya, hapus tagihan'));

    expect(await screen.findByText('Tagihan dihapus')).toBeOnTheScreen();
    expect(screen.getByText('Foto belum terhapus')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Coba bersihkan foto'));

    expect(deleteReceiptMock).toHaveBeenCalledWith('user-1/bill-1/receipt.jpg');
    expect(navigate).toHaveBeenCalledWith('Home');
  });

  it('menampilkan keadaan kosong tanpa item', async () => {
    getDetailMock.mockResolvedValue({ ...detail, items: [] });

    await renderScreen();

    expect(await screen.findByText('Belum ada item')).toBeOnTheScreen();
  });

  it('menampilkan galat dan dapat mencoba lagi', async () => {
    getDetailMock.mockRejectedValueOnce(new Error('Jaringan terputus'));

    await renderScreen();

    expect(await screen.findByText('Hasil struk gagal dimuat')).toBeOnTheScreen();
    expect(screen.getByText('Jaringan terputus')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Coba lagi'));

    expect(await screen.findByText('Warung Sederhana')).toBeOnTheScreen();
  });
});
