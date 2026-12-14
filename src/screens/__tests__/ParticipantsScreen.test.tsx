import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ParticipantsScreen } from '../ParticipantsScreen';
import { getBillDetail, type BillDetail } from '../../lib/bills';
import {
  getAssignedItemCount,
  getParticipantDirectory,
  getParticipants,
  syncParticipants,
} from '../../lib/participants';
import { getSettings } from '../../lib/settings';
import {
  clearParticipantDraft,
  getParticipantDraft,
  saveParticipantDraft,
} from '../../lib/participantDrafts';

jest.mock('../../lib/bills', () => ({
  getBillDetail: jest.fn(),
}));

jest.mock('../../lib/participants', () => ({
  getParticipants: jest.fn(),
  syncParticipants: jest.fn(),
  getAssignedItemCount: jest.fn(),
  getParticipantDirectory: jest.fn(),
}));

jest.mock('../../lib/settings', () => ({
  getSettings: jest.fn(),
}));

jest.mock('../../lib/participantDrafts', () => ({
  getParticipantDraft: jest.fn(),
  saveParticipantDraft: jest.fn(),
  clearParticipantDraft: jest.fn(),
}));

const getDetailMock = getBillDetail as jest.MockedFunction<typeof getBillDetail>;
const getParticipantsMock = getParticipants as jest.MockedFunction<typeof getParticipants>;
const syncMock = syncParticipants as jest.MockedFunction<typeof syncParticipants>;
const countMock = getAssignedItemCount as jest.MockedFunction<typeof getAssignedItemCount>;
const directoryMock = getParticipantDirectory as jest.MockedFunction<
  typeof getParticipantDirectory
>;
const settingsMock = getSettings as jest.MockedFunction<typeof getSettings>;
const getDraftMock = getParticipantDraft as jest.MockedFunction<typeof getParticipantDraft>;
const saveDraftMock = saveParticipantDraft as jest.MockedFunction<typeof saveParticipantDraft>;
const clearDraftMock = clearParticipantDraft as jest.MockedFunction<typeof clearParticipantDraft>;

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
  items: [],
};

const participants = [
  { id: 'p1', billId: 'bill-1', name: 'Andi', position: 0 },
];

const threeParticipants = [
  ...participants,
  { id: 'p2', billId: 'bill-1', name: 'Budi', position: 1 },
  { id: 'p3', billId: 'bill-1', name: 'Citra', position: 2 },
];

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const goBack = jest.fn();

function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ParticipantsScreen
        route={{ params: { billId: 'bill-1' } }}
        navigation={{ goBack }}
      />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  getDetailMock.mockResolvedValue(detail);
  getParticipantsMock.mockResolvedValue(participants);
  syncMock.mockResolvedValue(participants);
  countMock.mockResolvedValue(3);
  directoryMock.mockResolvedValue({});
  settingsMock.mockResolvedValue({
    defaultRoundIncrement: 0,
    paymentNote: '',
    savedContacts: [],
  });
  getDraftMock.mockResolvedValue(null);
  saveDraftMock.mockResolvedValue();
  clearDraftMock.mockResolvedValue();
});

describe('ParticipantsScreen', () => {
  it('memuat peserta dan menampilkan petunjuk minimal dua peserta', async () => {
    await renderScreen();

    expect(await screen.findByDisplayValue('Andi')).toBeOnTheScreen();
    expect(screen.getByText('Minimal dua peserta')).toBeOnTheScreen();
    expect(screen.getByText('Daftar peserta (1/20)')).toBeOnTheScreen();
  });

  it('menambah beberapa nama dan melewati duplikat', async () => {
    await renderScreen();
    expect(await screen.findByDisplayValue('Andi')).toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByLabelText('Nama peserta baru'),
      'Budi, Siti\nBudi',
    );
    await fireEvent.press(screen.getByText('Tambah ke daftar'));

    expect(screen.getByText('Sebagian nama dilewati')).toBeOnTheScreen();
    expect(screen.getByText(/2 nama ditambahkan/)).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Nama peserta \d+$/)).toHaveLength(3);
  });

  it('mengubah nama dan menyimpan daftar peserta', async () => {
    await renderScreen();
    expect(await screen.findByDisplayValue('Andi')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nama peserta 1'), 'Andi Wijaya');
    await fireEvent.press(screen.getByText('Simpan peserta'));

    await waitFor(() => {
      expect(syncMock).toHaveBeenCalledWith('bill-1', [
        { id: 'p1', name: 'Andi Wijaya' },
      ]);
    });
    expect(clearDraftMock).toHaveBeenCalledWith('bill-1');
    expect(goBack).toHaveBeenCalled();
  });

  it('menolak nama yang sama setelah diubah', async () => {
    await renderScreen();
    expect(await screen.findByDisplayValue('Andi')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nama peserta baru'), 'Budi');
    await fireEvent.press(screen.getByText('Tambah ke daftar'));
    await fireEvent.changeText(screen.getByLabelText('Nama peserta 2'), 'Andi');
    await fireEvent.press(screen.getByText('Simpan peserta'));

    expect(await screen.findByText('Nama ini sudah dipakai peserta lain.')).toBeOnTheScreen();
    expect(syncMock).not.toHaveBeenCalled();
  });

  it('menyimpan daftar peserta ke antrean saat koneksi terputus', async () => {
    syncMock.mockRejectedValue(new Error('Network request failed'));
    await renderScreen();
    expect(await screen.findByDisplayValue('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Simpan peserta'));

    expect(await screen.findByText('Menunggu koneksi')).toBeOnTheScreen();
    expect(saveDraftMock).toHaveBeenCalledWith('bill-1', [{ id: 'p1', name: 'Andi' }]);
  });

  it('menghapus peserta setelah konfirmasi dan menyimpan sisa peserta', async () => {
    getParticipantsMock.mockResolvedValue(threeParticipants);

    await renderScreen();
    expect(await screen.findByDisplayValue('Budi')).toBeOnTheScreen();

    await fireEvent.press(screen.getAllByText('Hapus peserta')[1]);

    expect(await screen.findByText('Hapus peserta?')).toBeOnTheScreen();
    expect(countMock).toHaveBeenCalledWith('p2');
    expect(screen.getByText(/3 item yang ditugaskan/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Ya, hapus peserta'));

    expect(screen.queryByDisplayValue('Budi')).toBeNull();
    expect(screen.getAllByLabelText(/^Nama peserta \d+$/)).toHaveLength(2);

    await fireEvent.press(screen.getByText('Simpan peserta'));

    await waitFor(() => {
      expect(syncMock).toHaveBeenCalledWith('bill-1', [
        { id: 'p1', name: 'Andi' },
        { id: 'p3', name: 'Citra' },
      ]);
    });
    expect(goBack).toHaveBeenCalled();
  });

  it('menolak penghapusan bila peserta tersisa kurang dari dua', async () => {
    getParticipantsMock.mockResolvedValue(threeParticipants.slice(0, 2));

    await renderScreen();
    expect(await screen.findByDisplayValue('Andi')).toBeOnTheScreen();

    await fireEvent.press(screen.getAllByText('Hapus peserta')[0]);

    expect(
      await screen.findByText(
        'Minimal dua peserta harus tetap ada. Tambahkan peserta lain sebelum menghapus.',
      ),
    ).toBeOnTheScreen();
    expect(countMock).not.toHaveBeenCalled();
    expect(screen.queryByText('Hapus peserta?')).toBeNull();
  });

  it('menghapus peserta baru tanpa memeriksa penugasan', async () => {
    await renderScreen();
    expect(await screen.findByDisplayValue('Andi')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nama peserta baru'), 'Budi, Citra');
    await fireEvent.press(screen.getByText('Tambah ke daftar'));
    countMock.mockClear();

    await fireEvent.press(screen.getAllByText('Hapus peserta')[1]);

    expect(await screen.findByText('Hapus peserta?')).toBeOnTheScreen();
    expect(countMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Ya, hapus peserta'));
    expect(screen.queryByDisplayValue('Budi')).toBeNull();
  });

  it('memuat draf peserta offline', async () => {
    getDraftMock.mockResolvedValue({
      billId: 'bill-1',
      participants: [{ name: 'Citra' }, { name: 'Dewi' }],
      updatedAt: '2026-12-14T10:00:00.000Z',
    });

    await renderScreen();

    expect(await screen.findByText('Belum tersinkron')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Citra')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Dewi')).toBeOnTheScreen();
  });
});
