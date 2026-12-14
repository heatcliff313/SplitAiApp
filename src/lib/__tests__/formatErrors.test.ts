import { isNetworkError } from '../errors';
import { formatDateID, formatIDR } from '../format';

describe('formatIDR', () => {
  it('menampilkan rupiah dengan pemisah ribuan Indonesia', () => {
    expect(formatIDR(55000)).toBe('Rp 55.000');
    expect(formatIDR(1234567.4)).toBe('Rp 1.234.567');
  });
});

describe('formatDateID', () => {
  it('menampilkan tanggal Indonesia', () => {
    expect(formatDateID('2026-12-14')).toBe('14 Desember 2026');
    expect(formatDateID(null)).toBe('Tanggal tidak tercatat');
  });
});

describe('isNetworkError', () => {
  it('mengenali kegagalan jaringan dan pembatalan', () => {
    expect(isNetworkError(new Error('Network request failed'))).toBe(true);
    expect(isNetworkError(new Error('Failed to fetch'))).toBe(true);
    expect(isNetworkError(new Error('Failed to send a request to the Edge Function'))).toBe(true);

    const aborted = new Error('aborted');
    aborted.name = 'AbortError';
    expect(isNetworkError(aborted)).toBe(true);
  });

  it('tidak menganggap galat server sebagai galat jaringan', () => {
    expect(isNetworkError(new Error('Saldo layanan AI tidak cukup'))).toBe(false);
  });
});
