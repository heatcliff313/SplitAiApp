import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AssignItemsScreen } from '../AssignItemsScreen';
import {
  getBillDetail,
  updateBillStatus,
  type BillDetail,
} from '../../lib/bills';
import { getParticipants, syncParticipants } from '../../lib/participants';
import { getItemAssignments, syncItemAssignments } from '../../lib/assignments';
import {
  clearAssignmentDraft,
  getAssignmentDraft,
  saveAssignmentDraft,
} from '../../lib/assignmentDrafts';

jest.mock('../../lib/bills', () => ({
  getBillDetail: jest.fn(),
  updateBillStatus: jest.fn(),
}));

jest.mock('../../lib/participants', () => ({
  getParticipants: jest.fn(),
  syncParticipants: jest.fn(),
}));

jest.mock('../../lib/assignments', () => ({
  getItemAssignments: jest.fn(),
  syncItemAssignments: jest.fn(),
}));

jest.mock('../../lib/assignmentDrafts', () => ({
  getAssignmentDraft: jest.fn(),
  saveAssignmentDraft: jest.fn(),
  clearAssignmentDraft: jest.fn(),
}));

const getDetailMock = getBillDetail as jest.MockedFunction<typeof getBillDetail>;
const updateStatusMock = updateBillStatus as jest.MockedFunction<typeof updateBillStatus>;
const getParticipantsMock = getParticipants as jest.MockedFunction<typeof getParticipants>;
const syncParticipantsMock = syncParticipants as jest.MockedFunction<typeof syncParticipants>;
const getAssignmentsMock = getItemAssignments as jest.MockedFunction<typeof getItemAssignments>;
const syncMock = syncItemAssignments as jest.MockedFunction<typeof syncItemAssignments>;
const getDraftMock = getAssignmentDraft as jest.MockedFunction<typeof getAssignmentDraft>;
const saveDraftMock = saveAssignmentDraft as jest.MockedFunction<typeof saveAssignmentDraft>;
const clearDraftMock = clearAssignmentDraft as jest.MockedFunction<typeof clearAssignmentDraft>;

const detail: BillDetail = {
  bill: {
    id: 'bill-1',
    ownerId: 'user-1',
    title: 'Warung',
    billDate: '2026-12-14',
    subtotal: 60000,
    discount: 0,
    serviceCharge: 0,
    tax: 0,
    total: 60000,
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
    {
      id: 'item-2',
      billId: 'bill-1',
      name: 'Es Teh',
      qty: 1,
      unitPrice: 10000,
      lineTotal: 10000,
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
      <AssignItemsScreen
        route={{ params: { billId: 'bill-1' } }}
        navigation={{ navigate }}
      />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  getDetailMock.mockResolvedValue(detail);
  updateStatusMock.mockResolvedValue();
  getParticipantsMock.mockResolvedValue(participants);
  syncParticipantsMock.mockResolvedValue([
    ...participants,
    { id: 'p3', billId: 'bill-1', name: 'Sari', position: 2 },
  ]);
  getAssignmentsMock.mockResolvedValue({ 'item-1': ['p1'], 'item-2': [] });
  syncMock.mockResolvedValue(2);
  getDraftMock.mockResolvedValue(null);
  saveDraftMock.mockResolvedValue();
  clearDraftMock.mockResolvedValue();
});

describe('AssignItemsScreen', () => {
  it('menampilkan item, progres, dan quick assign', async () => {
    await renderScreen();

    expect(await screen.findByText('Nasi Goreng')).toBeOnTheScreen();
    expect(screen.getByText('1/2 terbagi')).toBeOnTheScreen();
    expect(screen.getAllByText('Rp 50.000').length).toBeGreaterThan(0);
    expect(screen.getByText('1 dari 2 item sudah terbagi')).toBeOnTheScreen();
    expect(screen.getByLabelText('Quick assign Andi')).toBeOnTheScreen();
  });

  it('memfilter item yang belum ditugaskan', async () => {
    await renderScreen();
    expect(await screen.findByText('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Belum (1)'));

    expect(screen.queryByText('Nasi Goreng')).toBeNull();
    expect(screen.getByText('Es Teh')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Semua (2)'));

    expect(screen.getByText('Nasi Goreng')).toBeOnTheScreen();
    expect(screen.getByText('Es Teh')).toBeOnTheScreen();
  });

  it('membuka item berikutnya yang belum ditugaskan', async () => {
    await renderScreen();
    expect(await screen.findByText('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Lengkapi berikutnya' }));

    expect(await screen.findByText('Simpan item')).toBeOnTheScreen();
    expect(screen.getAllByText('Es Teh').length).toBeGreaterThan(0);
  });

  it('menonaktifkan simpan selama ada item belum ditugaskan', async () => {
    await renderScreen();
    expect(await screen.findByText('Nasi Goreng')).toBeOnTheScreen();

    expect(
      screen.getByRole('button', { name: 'Simpan & Hitung Ringkasan' }),
    ).toBeDisabled();
    expect(screen.getByText('1 dari 2 item sudah terbagi')).toBeOnTheScreen();
  });

  it('menyimpan lalu membuka ringkasan setelah semua item ditugaskan', async () => {
    getAssignmentsMock.mockResolvedValue({
      'item-1': ['p1'],
      'item-2': ['p1', 'p2'],
    });

    await renderScreen();
    expect(await screen.findByText('Siap hitung')).toBeOnTheScreen();

    const calculate = screen.getByRole('button', {
      name: 'Simpan & Hitung Ringkasan',
    });
    expect(calculate).not.toBeDisabled();

    await fireEvent.press(calculate);

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith('SplitSummary', { billId: 'bill-1' });
    });
  });

  it('menugaskan item ke beberapa peserta dengan pembagian rata', async () => {
    await renderScreen();
    expect(await screen.findByText('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('assign-item-item-2'));
    expect(await screen.findByText('Simpan item')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Pilih Andi'));
    await fireEvent.press(screen.getByLabelText('Pilih Budi'));

    expect(screen.getByText(/Rp 5.000 per orang untuk 2 peserta/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Simpan item'));

    expect(screen.getByText('Belum disimpan')).toBeOnTheScreen();
    expect(screen.getByText(/Dibagi 2 orang/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Simpan & Hitung Ringkasan'));

    await waitFor(() => {
      expect(syncMock).toHaveBeenCalledWith('bill-1', [
        { itemId: 'item-1', participantIds: ['p1'] },
        { itemId: 'item-2', participantIds: ['p1', 'p2'] },
      ]);
    });
    expect(clearDraftMock).toHaveBeenCalledWith('bill-1');
    expect(navigate).toHaveBeenCalledWith('SplitSummary', { billId: 'bill-1' });
  });

  it('menyimpan penugasan ke antrean saat koneksi terputus', async () => {
    getAssignmentsMock.mockResolvedValue({
      'item-1': ['p1'],
      'item-2': ['p1', 'p2'],
    });
    syncMock.mockRejectedValue(new Error('Network request failed'));
    await renderScreen();
    expect(await screen.findByText('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Simpan & Hitung Ringkasan'));

    expect(await screen.findByText('Menunggu koneksi')).toBeOnTheScreen();
    expect(saveDraftMock).toHaveBeenCalledWith('bill-1', [
      { itemId: 'item-1', participantIds: ['p1'] },
      { itemId: 'item-2', participantIds: ['p1', 'p2'] },
    ]);
  });

  it('memuat draf penugasan offline', async () => {
    getDraftMock.mockResolvedValue({
      billId: 'bill-1',
      assignments: [
        { itemId: 'item-1', participantIds: [] },
        { itemId: 'item-2', participantIds: ['p2'] },
      ],
      updatedAt: '2026-12-14T10:00:00.000Z',
    });

    await renderScreen();

    expect(await screen.findByText('Belum tersinkron')).toBeOnTheScreen();
    expect(screen.getAllByText('Rp 10.000').length).toBeGreaterThan(0);
  });

  it('menambah peserta langsung lewat modal inline', async () => {
    await renderScreen();
    expect(await screen.findByText('Nasi Goreng')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Tambah peserta' }));
    await fireEvent.changeText(screen.getByLabelText('Nama peserta baru'), 'Sari');
    await fireEvent.press(screen.getByRole('button', { name: 'Simpan peserta' }));

    await waitFor(() => {
      expect(syncParticipantsMock).toHaveBeenCalledWith('bill-1', [
        { id: 'p1', name: 'Andi' },
        { id: 'p2', name: 'Budi' },
        { name: 'Sari' },
      ]);
    });
    expect(await screen.findByLabelText('Quick assign Sari')).toBeOnTheScreen();
  });

  it('menonaktifkan penyimpanan bila belum ada peserta', async () => {
    getParticipantsMock.mockResolvedValue([]);

    await renderScreen();

    expect(await screen.findByText('Belum ada peserta')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Simpan & Hitung Ringkasan' }),
    ).toBeDisabled();
  });
});
