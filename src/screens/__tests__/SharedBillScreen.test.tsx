import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SharedBillScreen } from '../SharedBillScreen';
import {
  addSharedItem,
  addSharedParticipant,
  getSharedBill,
  getSharedReceiptUrl,
  loadSavedGuestActor,
  saveGuestActor,
  toggleSharedAssignment,
  type SharedBillSnapshot,
} from '../../lib/sharedBills';

jest.mock('../../lib/sharedBills', () => ({
  getSharedBill: jest.fn(),
  addSharedParticipant: jest.fn(),
  toggleSharedAssignment: jest.fn(),
  addSharedItem: jest.fn(),
  getSharedReceiptUrl: jest.fn(),
  loadSavedGuestActor: jest.fn(),
  saveGuestActor: jest.fn(),
}));

const getBillMock = getSharedBill as jest.MockedFunction<typeof getSharedBill>;
const addPersonMock = addSharedParticipant as jest.MockedFunction<typeof addSharedParticipant>;
const toggleMock = toggleSharedAssignment as jest.MockedFunction<typeof toggleSharedAssignment>;
const addItemMock = addSharedItem as jest.MockedFunction<typeof addSharedItem>;
const receiptUrlMock = getSharedReceiptUrl as jest.MockedFunction<typeof getSharedReceiptUrl>;
const loadActorMock = loadSavedGuestActor as jest.MockedFunction<typeof loadSavedGuestActor>;
const saveActorMock = saveGuestActor as jest.MockedFunction<typeof saveGuestActor>;

const baseSnapshot: SharedBillSnapshot = {
  bill: {
    title: 'Kopi Senopati',
    billDate: '2026-12-28',
    subtotal: 50000,
    discount: 0,
    serviceCharge: 0,
    tax: 5000,
    total: 55000,
    roundingMode: 'raw',
    roundIncrement: 0,
    status: 'shared',
    shareLocked: false,
    shareAllowAddItems: true,
    shareExpiresAt: '2027-01-04T00:00:00Z',
    hasReceipt: true,
  },
  items: [
    {
      id: 'item-1',
      billId: 'bill-1',
      name: 'Kopi Susu',
      qty: 1,
      unitPrice: 25000,
      lineTotal: 25000,
      position: 0,
      addedByGuest: false,
      addedByName: null,
    },
    {
      id: 'item-2',
      billId: 'bill-1',
      name: 'Croissant',
      qty: 1,
      unitPrice: 25000,
      lineTotal: 25000,
      position: 1,
      addedByGuest: false,
      addedByName: null,
    },
  ],
  participants: [
    { id: 'p-1', billId: 'bill-1', name: 'Raka', position: 0 },
  ],
  assignments: {
    'item-1': ['p-1'],
  },
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <SharedBillScreen route={{ params: { token: '8f3a9c12e4b07d21' } }} />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  getBillMock.mockResolvedValue(baseSnapshot);
  loadActorMock.mockResolvedValue('p-1');
  saveActorMock.mockResolvedValue();
  toggleMock.mockResolvedValue({ itemId: 'item-2', participantId: 'p-1', checked: true });
  addPersonMock.mockResolvedValue({ id: 'p-2', billId: 'bill-1', name: 'Sari', position: 1 });
  addItemMock.mockResolvedValue({
    item: {
      id: 'item-3',
      billId: 'bill-1',
      name: 'Es Teh',
      qty: 1,
      unitPrice: 10000,
      lineTotal: 10000,
      position: 2,
      addedByGuest: true,
      addedByName: 'Raka',
    },
    subtotal: 60000,
    total: 65000,
  });
  receiptUrlMock.mockResolvedValue({
    url: 'https://example.supabase.co/signed-receipt.jpg',
    expiresIn: 120,
  });
});

describe('SharedBillScreen', () => {
  it('tidak memuat URL foto struk sebelum tombol Lihat Struk ditekan', async () => {
    await renderScreen();
    expect(await screen.findByText('Kopi Senopati')).toBeOnTheScreen();
    expect(receiptUrlMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Lihat struk asli' }));

    await waitFor(() => {
      expect(receiptUrlMock).toHaveBeenCalledWith('8f3a9c12e4b07d21');
    });
    expect(await screen.findByText('Foto Struk Asli')).toBeOnTheScreen();
  });

  it('menambah teman dan mengklaim item secara per pasangan', async () => {
    await renderScreen();
    expect(await screen.findByText('Kopi Senopati')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nama kamu atau teman'), 'Sari');
    await fireEvent.press(screen.getByText('+ Tambah'));

    await waitFor(() => {
      expect(addPersonMock).toHaveBeenCalledWith('8f3a9c12e4b07d21', 'Sari');
    });
    expect(saveActorMock).toHaveBeenCalledWith('8f3a9c12e4b07d21', 'p-2');

    await fireEvent.press(screen.getByRole('button', { name: /Croissant/ }));
    await waitFor(() => {
      expect(toggleMock).toHaveBeenCalledWith('8f3a9c12e4b07d21', 'item-2', 'p-2', true);
    });
  });

  it('menambah item baru saat diizinkan owner', async () => {
    await renderScreen();
    expect(await screen.findByText('Kopi Senopati')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('+ Tambah Item'));
    await fireEvent.changeText(screen.getByLabelText('Nama item baru'), 'Es Teh');
    await fireEvent.changeText(screen.getByLabelText('Harga satuan item baru'), '10000');
    await fireEvent.press(screen.getByText('Simpan Item'));

    await waitFor(() => {
      expect(addItemMock).toHaveBeenCalledWith('8f3a9c12e4b07d21', {
        name: 'Es Teh',
        qty: 1,
        unitPrice: 10000,
        addedBy: 'Raka',
      });
    });
    expect(await screen.findByText('Es Teh')).toBeOnTheScreen();
    expect(screen.getByText('Tambahan · Raka')).toBeOnTheScreen();
  });

  it('menonaktifkan perubahan saat pembagian dikunci', async () => {
    getBillMock.mockResolvedValue({
      ...baseSnapshot,
      bill: { ...baseSnapshot.bill, shareLocked: true },
    });

    await renderScreen();

    expect(await screen.findByText('Pembagian dikunci')).toBeOnTheScreen();
    expect(screen.queryByText('+ Tambah Item')).toBeNull();
    expect(screen.queryByLabelText('Nama kamu atau teman')).toBeNull();
  });

  it('menyembunyikan tombol Tambah Item saat shareAllowAddItems false', async () => {
    getBillMock.mockResolvedValue({
      ...baseSnapshot,
      bill: { ...baseSnapshot.bill, shareAllowAddItems: false },
    });

    await renderScreen();

    expect(await screen.findByText('Kopi Senopati')).toBeOnTheScreen();
    expect(screen.queryByText('+ Tambah Item')).toBeNull();
  });
});
