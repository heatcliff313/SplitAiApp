import { getUnsyncedBillIds } from '../syncStatus';
import { listAssignmentDrafts } from '../assignmentDrafts';
import { listChargeDrafts } from '../chargeDrafts';
import { listItemDrafts } from '../itemDrafts';
import { listParticipantDrafts } from '../participantDrafts';
import { listPendingUploads } from '../pendingUploads';

jest.mock('../assignmentDrafts', () => ({ listAssignmentDrafts: jest.fn() }));
jest.mock('../chargeDrafts', () => ({ listChargeDrafts: jest.fn() }));
jest.mock('../itemDrafts', () => ({ listItemDrafts: jest.fn() }));
jest.mock('../participantDrafts', () => ({ listParticipantDrafts: jest.fn() }));
jest.mock('../pendingUploads', () => ({ listPendingUploads: jest.fn() }));

const assignmentMock = listAssignmentDrafts as jest.MockedFunction<typeof listAssignmentDrafts>;
const chargeMock = listChargeDrafts as jest.MockedFunction<typeof listChargeDrafts>;
const itemMock = listItemDrafts as jest.MockedFunction<typeof listItemDrafts>;
const participantMock = listParticipantDrafts as jest.MockedFunction<typeof listParticipantDrafts>;
const uploadMock = listPendingUploads as jest.MockedFunction<typeof listPendingUploads>;

beforeEach(() => {
  jest.clearAllMocks();
  assignmentMock.mockResolvedValue([
    { billId: 'bill-1', assignments: [], updatedAt: '2026-12-14T10:00:00.000Z' },
  ]);
  chargeMock.mockResolvedValue([
    {
      billId: 'bill-1',
      charges: { discount: 0, serviceCharge: 0, tax: 0, total: 0 },
      updatedAt: '2026-12-14T10:00:00.000Z',
    },
  ]);
  itemMock.mockResolvedValue([
    {
      billId: 'bill-2',
      items: [{ name: 'Nasi', qty: 1, unitPrice: 10000 }],
      updatedAt: '2026-12-14T10:00:00.000Z',
    },
  ]);
  participantMock.mockResolvedValue([]);
  uploadMock.mockResolvedValue([]);
});

describe('getUnsyncedBillIds', () => {
  it('menggabungkan tagihan dari semua antrean', async () => {
    const ids = await getUnsyncedBillIds();
    expect([...ids].sort()).toEqual(['bill-1', 'bill-2']);
  });

  it('tetap mengembalikan hasil bila salah satu antrean gagal', async () => {
    uploadMock.mockRejectedValue(new Error('gagal'));
    const ids = await getUnsyncedBillIds();
    expect([...ids].sort()).toEqual(['bill-1', 'bill-2']);
  });
});
