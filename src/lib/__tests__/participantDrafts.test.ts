import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  clearParticipantDraft,
  getParticipantDraft,
  listParticipantDrafts,
  processParticipantDrafts,
  saveParticipantDraft,
} from '../participantDrafts';
import { syncParticipants } from '../participants';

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

jest.mock('../participants', () => ({
  syncParticipants: jest.fn(),
}));

const syncMock = syncParticipants as jest.MockedFunction<typeof syncParticipants>;

const participants = [
  { id: 'p1', name: 'Andi' },
  { name: 'Budi' },
];

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  syncMock.mockResolvedValue([
    { id: 'p1', billId: 'bill-1', name: 'Andi', position: 0 },
    { id: 'p2', billId: 'bill-1', name: 'Budi', position: 1 },
  ]);
});

describe('participantDrafts', () => {
  it('menyimpan, membaca, dan menghapus draf peserta', async () => {
    await saveParticipantDraft('bill-1', participants);

    expect((await getParticipantDraft('bill-1'))?.participants).toEqual(participants);
    expect(await listParticipantDrafts()).toHaveLength(1);

    await clearParticipantDraft('bill-1');
    expect(await getParticipantDraft('bill-1')).toBeNull();
  });

  it('memproses draf lalu menghapusnya setelah berhasil', async () => {
    await saveParticipantDraft('bill-1', participants);

    const outcome = await processParticipantDrafts();

    expect(outcome).toEqual({ processed: 1, remaining: 0 });
    expect(syncMock).toHaveBeenCalledWith('bill-1', participants);
    expect(await getParticipantDraft('bill-1')).toBeNull();
  });

  it('mempertahankan draf bila sinkronisasi gagal', async () => {
    syncMock.mockRejectedValue(new Error('Network request failed'));
    await saveParticipantDraft('bill-1', participants);

    const outcome = await processParticipantDrafts();

    expect(outcome).toEqual({ processed: 0, remaining: 1 });
    expect(await getParticipantDraft('bill-1')).not.toBeNull();
  });
});
