import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  clearAssignmentDraft,
  getAssignmentDraft,
  listAssignmentDrafts,
  processAssignmentDrafts,
  saveAssignmentDraft,
} from '../assignmentDrafts';
import { syncItemAssignments } from '../assignments';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    getItem: jest.fn(async (key: string) => store.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    clear: jest.fn(async () => {
      store.clear();
    }),
  };
});

jest.mock('../assignments', () => ({
  syncItemAssignments: jest.fn(),
}));

const syncMock = syncItemAssignments as jest.MockedFunction<typeof syncItemAssignments>;

const assignments = [
  { itemId: 'item-1', participantIds: ['p1', 'p2'] },
  { itemId: 'item-2', participantIds: [] },
];

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  syncMock.mockResolvedValue(2);
});

describe('assignmentDrafts', () => {
  it('menyimpan, membaca, dan menghapus draf penugasan', async () => {
    await saveAssignmentDraft('bill-1', assignments);

    expect((await getAssignmentDraft('bill-1'))?.assignments).toEqual(assignments);
    expect(await listAssignmentDrafts()).toHaveLength(1);

    await clearAssignmentDraft('bill-1');
    expect(await getAssignmentDraft('bill-1')).toBeNull();
  });

  it('memproses draf lalu menghapusnya setelah berhasil', async () => {
    await saveAssignmentDraft('bill-1', assignments);

    const outcome = await processAssignmentDrafts();

    expect(outcome).toEqual({ processed: 1, remaining: 0 });
    expect(syncMock).toHaveBeenCalledWith('bill-1', assignments);
    expect(await getAssignmentDraft('bill-1')).toBeNull();
  });

  it('mempertahankan draf bila sinkronisasi gagal', async () => {
    syncMock.mockRejectedValue(new Error('Network request failed'));
    await saveAssignmentDraft('bill-1', assignments);

    const outcome = await processAssignmentDrafts();

    expect(outcome).toEqual({ processed: 0, remaining: 1 });
    expect(await getAssignmentDraft('bill-1')).not.toBeNull();
  });
});
