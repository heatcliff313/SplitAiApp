import * as SecureStore from 'expo-secure-store';

import { getSecureItem, removeSecureItem, setSecureItem } from '../secureStorage';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;

beforeEach(() => {
  store.clear();
  jest.clearAllMocks();
});

describe('secureStorage', () => {
  it('menyimpan dan membaca nilai pendek', async () => {
    await setSecureItem('session', 'nilai-pendek');
    expect(await getSecureItem('session')).toBe('nilai-pendek');
  });

  it('memecah nilai panjang dan menyusunnya kembali utuh', async () => {
    const value = 'a'.repeat(4000);
    await setSecureItem('session', value);
    expect(await getSecureItem('session')).toBe(value);
    expect(store.get('session.manifest')).toBe(JSON.stringify({ chunks: 3 }));
  });

  it('menghapus seluruh potongan saat nilai dihapus', async () => {
    await setSecureItem('session', 'b'.repeat(4000));
    await removeSecureItem('session');
    expect(await getSecureItem('session')).toBeNull();
    expect(store.size).toBe(0);
  });

  it('tidak menyisakan potongan lama saat nilai diganti pendek', async () => {
    await setSecureItem('session', 'c'.repeat(4000));
    await setSecureItem('session', 'baru');
    expect(await getSecureItem('session')).toBe('baru');
    expect(store.get('session.manifest')).toBeUndefined();
  });
});
