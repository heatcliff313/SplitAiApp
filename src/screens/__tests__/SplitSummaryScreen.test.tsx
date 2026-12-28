import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SplitSummaryScreen } from '../SplitSummaryScreen';
import {
  getBillDetail,
  updateBillStatus,
  updateRoundingPreference,
  type BillDetail,
} from '../../lib/bills';
import { getSettings } from '../../lib/settings';
import { getParticipants } from '../../lib/participants';
import { getItemAssignments } from '../../lib/assignments';
import { copyShareText, shareShareText } from '../../lib/shareActions';
import { exportShareCardPng } from '../../lib/shareCard';
import { getBillShareConfig } from '../../lib/sharedBills';

jest.mock('../../lib/bills', () => ({
  getBillDetail: jest.fn(),
  updateRoundingPreference: jest.fn(),
  updateBillStatus: jest.fn(),
}));

jest.mock('../../lib/settings', () => ({
  getSettings: jest.fn(),
}));

jest.mock('../../lib/participants', () => ({
  getParticipants: jest.fn(),
}));

jest.mock('../../lib/assignments', () => ({
  getItemAssignments: jest.fn(),
}));

jest.mock('../../lib/shareActions', () => ({
  copyShareText: jest.fn(),
  shareShareText: jest.fn(),
}));

jest.mock('../../lib/shareCard', () => ({
  isShareCardSupported: true,
  exportShareCardPng: jest.fn(),
}));

jest.mock('../../lib/sharedBills', () => ({
  getBillShareConfig: jest.fn(),
  buildSharedBillUrl: (token: string) => `https://split-dev.krusiawan.my.id/s/${token}`,
}));

const getDetailMock = getBillDetail as jest.MockedFunction<typeof getBillDetail>;
const updateModeMock = updateRoundingPreference as jest.MockedFunction<
  typeof updateRoundingPreference
>;
const updateStatusMock = updateBillStatus as jest.MockedFunction<typeof updateBillStatus>;
const getSettingsMock = getSettings as jest.MockedFunction<typeof getSettings>;
const getParticipantsMock = getParticipants as jest.MockedFunction<typeof getParticipants>;
const getAssignmentsMock = getItemAssignments as jest.MockedFunction<typeof getItemAssignments>;
const copyMock = copyShareText as jest.MockedFunction<typeof copyShareText>;
const shareMock = shareShareText as jest.MockedFunction<typeof shareShareText>;
const exportCardMock = exportShareCardPng as jest.MockedFunction<typeof exportShareCardPng>;
const getShareConfigMock = getBillShareConfig as jest.MockedFunction<typeof getBillShareConfig>;

const detail: BillDetail = {
  bill: {
    id: 'bill-1',
    ownerId: 'user-1',
    title: 'Warung',
    billDate: '2026-12-14',
    subtotal: 100000,
    discount: 10000,
    serviceCharge: 5000,
    tax: 10000,
    total: 105000,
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
      name: 'Nasi',
      qty: 3,
      unitPrice: 25000,
      lineTotal: 75000,
      position: 0,
      uncertain: false,
    },
    {
      id: 'item-2',
      billId: 'bill-1',
      name: 'Teh',
      qty: 1,
      unitPrice: 25000,
      lineTotal: 25000,
      position: 1,
      uncertain: false,
    },
  ],
};

const participants = [
  { id: 'p1', billId: 'bill-1', name: 'Andi', position: 0 },
  { id: 'p2', billId: 'bill-1', name: 'Budi', position: 1 },
];

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const navigate = jest.fn();

function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <SplitSummaryScreen
        route={{ params: { billId: 'bill-1' } }}
        navigation={{ navigate }}
      />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  getDetailMock.mockResolvedValue(detail);
  getParticipantsMock.mockResolvedValue(participants);
  updateModeMock.mockResolvedValue();
  updateStatusMock.mockResolvedValue();
  getSettingsMock.mockResolvedValue({
    defaultRoundIncrement: 0,
    paymentNote: '',
    savedContacts: [],
  });
  copyMock.mockResolvedValue(true);
  shareMock.mockResolvedValue({ status: 'shared' });
  exportCardMock.mockResolvedValue({ status: 'downloaded' });
  getShareConfigMock.mockResolvedValue({
    shareToken: '8f3a9c12e4b07d21',
    shareEnabled: true,
    shareLocked: false,
    shareAllowAddItems: false,
    shareExpiresAt: '2027-01-04T00:00:00Z',
  });
  getAssignmentsMock.mockResolvedValue({
    'item-1': ['p1'],
    'item-2': ['p2'],
  });
});

describe('SplitSummaryScreen', () => {
  it('menampilkan total tiap peserta dan menjumlah ke total tagihan', async () => {
    await renderScreen();

    expect(await screen.findByText('Andi')).toBeOnTheScreen();
    expect(screen.getByText('Budi')).toBeOnTheScreen();
    expect(screen.getAllByText('Rp 78.750').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rp 26.250').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rp 105.000').length).toBeGreaterThan(0);
  });

  it('membuka pratinjau teks rekap saat ditekan (default tertutup)', async () => {
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();
    expect(screen.queryByTestId('share-text')).toBeNull();

    await fireEvent.press(screen.getByText('Pratinjau pesan WhatsApp'));

    expect(screen.getByTestId('share-text')).toHaveTextContent(
      /Rekap tagihan — Warung/,
    );
    expect(screen.getByTestId('share-text')).toHaveTextContent(/Andi: Rp 78\.750/);
    expect(screen.getByTestId('share-text')).toHaveTextContent(
      /Cek rincian: https:\/\/split-dev\.krusiawan\.my\.id\/s\/8f3a9c12e4b07d21/,
    );
    expect(screen.getByTestId('share-text')).toHaveTextContent(
      /Dibagi dengan PatunganAI\./,
    );
  });

  it('beralih ke format Lengkap di pratinjau teks', async () => {
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Lengkap'));
    await fireEvent.press(screen.getByText('Pratinjau pesan WhatsApp'));

    expect(screen.getByTestId('share-text')).toHaveTextContent(/Nasi \(Rp 75\.000\)/);
  });

  it('menyalin teks rekap, menampilkan Tersalin, dan membuka menu bagikan', async () => {
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Salin WA' }));
    expect(await screen.findByText('Tersalin ✓')).toBeOnTheScreen();
    expect(copyMock).toHaveBeenCalledWith(expect.stringContaining('Rekap tagihan'));

    await fireEvent.press(screen.getByRole('button', { name: 'Bagikan' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Kirim teks rekap' }));
    expect(await screen.findByText('Siap dibagikan')).toBeOnTheScreen();
    expect(shareMock).toHaveBeenCalledWith(expect.stringContaining('Rekap tagihan'));
  });

  it('mengekspor kartu gambar PNG dari menu bagikan', async () => {
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Bagikan' }));
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Simpan kartu gambar PNG' }),
    );

    await waitFor(() => {
      expect(exportCardMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Warung',
          computedTotal: 105000,
          detailMode: 'ringkas',
          billBreakdown: {
            subtotal: 100000,
            discount: 10000,
            serviceCharge: 5000,
            tax: 10000,
          },
          participants: expect.arrayContaining([
            expect.objectContaining({
              name: 'Andi',
              total: 78750,
              extraCharges: 3750,
              rounding: 0,
            }),
          ]),
        }),
      );
    });
    expect(await screen.findByText('Gambar diunduh')).toBeOnTheScreen();
  });

  it('menyalin sebagai cadangan saat berbagi gagal', async () => {
    shareMock.mockResolvedValue({ status: 'error', message: 'gagal' });
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Bagikan' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Kirim teks rekap' }));

    expect(await screen.findByText('Berbagi gagal')).toBeOnTheScreen();
    expect(copyMock).toHaveBeenCalled();
  });

  it('membuka rincian dasar, diskon, layanan, dan pajak', async () => {
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Andi'));

    expect(await screen.findByText('Dasar pesanan')).toBeOnTheScreen();
    expect(screen.getByText('Diskon')).toBeOnTheScreen();
    expect(screen.getByText('Biaya layanan')).toBeOnTheScreen();
    expect(screen.getByText('Pajak')).toBeOnTheScreen();
    expect(screen.getByText('Pesanan')).toBeOnTheScreen();
  });

  it('mengarahkan ke Edit bagi pesanan lewat shortcut header', async () => {
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit bagi pesanan' }));

    expect(navigate).toHaveBeenCalledWith('AssignItems', { billId: 'bill-1' });
  });

  it('menampilkan peringatan dan jalan keluar saat ada item belum ditugaskan', async () => {
    getAssignmentsMock.mockResolvedValue({ 'item-1': ['p1'], 'item-2': [] });

    await renderScreen();

    expect(await screen.findByText('1 item belum ditugaskan')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Lengkapi item'));

    expect(navigate).toHaveBeenCalledWith('AssignItems', { billId: 'bill-1' });
  });

  it('mengarahkan ke peserta bila belum ada peserta', async () => {
    getParticipantsMock.mockResolvedValue([]);

    await renderScreen();

    expect(await screen.findByText('Belum ada peserta')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Tambah peserta'));

    expect(navigate).toHaveBeenCalledWith('Participants', { billId: 'bill-1' });
  });

  it('mengubah ke nominal bulat dan menyimpan mode', async () => {
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Rp 500'));
    await fireEvent.press(screen.getByText('Pratinjau pesan WhatsApp'));

    await waitFor(() => {
      expect(updateModeMock).toHaveBeenCalledWith('bill-1', 500);
    });
    expect(screen.getAllByText('Rp 79.000').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rp 26.500').length).toBeGreaterThan(0);
    expect(screen.getByText(/Total terkumpul Rp 105\.500/)).toBeOnTheScreen();
    expect(screen.getByText(/Selisih pembulatan \+Rp 500/)).toBeOnTheScreen();
    expect(screen.getByTestId('share-text')).toHaveTextContent(
      /Nominal: bulat ke atas Rp 500/,
    );
  });

  it('mengembalikan mode bila penyimpanan gagal', async () => {
    updateModeMock.mockRejectedValue(new Error('Jaringan terputus'));
    await renderScreen();
    expect(await screen.findByText('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Rp 500'));

    expect(await screen.findByText('Mode gagal disimpan')).toBeOnTheScreen();
    expect(screen.getAllByText('Rp 78.750').length).toBeGreaterThan(0);
  });

  it('menjelaskan penyesuaian total manual', async () => {
    getDetailMock.mockResolvedValue({
      ...detail,
      bill: { ...detail.bill, total: 105500 },
    });

    await renderScreen();

    expect(await screen.findByText('Total manual disesuaikan')).toBeOnTheScreen();
    expect(screen.getAllByText('Rp 79.250').length).toBeGreaterThan(0);
  });
});
