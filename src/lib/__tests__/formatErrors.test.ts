import { isNetworkError } from '../errors';
import { formatIDR } from '../format';

describe('formatIDR', () => {
  it('menampilkan rupiah dengan pemisah ribuan Indonesia', () => {
    expect(formatIDR(55000)).toBe('Rp 55.000');
    expect(formatIDR(1234567.4)).toBe('Rp 1.234.567');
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
