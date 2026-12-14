import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';

import { copyShareText, shareShareText } from '../shareActions';

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(),
}));

const setString = Clipboard.setStringAsync as jest.Mock;
let shareSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  shareSpy = jest.spyOn(Share, 'share');
});

afterEach(() => {
  shareSpy.mockRestore();
});

describe('copyShareText', () => {
  it('menyalin teks ke papan klip', async () => {
    setString.mockResolvedValue(undefined);

    await expect(copyShareText('halo')).resolves.toBe(true);
    expect(setString).toHaveBeenCalledWith('halo');
  });

  it('mengembalikan false bila papan klip gagal', async () => {
    setString.mockRejectedValue(new Error('gagal'));

    await expect(copyShareText('halo')).resolves.toBe(false);
  });
});

describe('shareShareText', () => {
  it('mengembalikan status dibagikan', async () => {
    shareSpy.mockResolvedValue({ action: Share.sharedAction });

    await expect(shareShareText('halo')).resolves.toEqual({ status: 'shared' });
  });

  it('mengembalikan status dibatalkan tanpa galat', async () => {
    shareSpy.mockResolvedValue({ action: Share.dismissedAction });

    await expect(shareShareText('halo')).resolves.toEqual({
      status: 'dismissed',
    });
  });

  it('mengembalikan status galat saat lembar berbagi gagal', async () => {
    shareSpy.mockRejectedValue(new Error('tidak tersedia'));

    await expect(shareShareText('halo')).resolves.toEqual({
      status: 'error',
      message: 'tidak tersedia',
    });
  });
});
