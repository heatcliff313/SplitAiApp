import { describeError, errorTitle, isNetworkError } from '../errors';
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

describe('describeError', () => {
  it('menampilkan kode dan status untuk debugging', () => {
    const error = Object.assign(new Error('Foto tidak dapat dibaca'), {
      code: 'PHOTO_UNREADABLE',
      status: 422,
    });

    expect(describeError(error)).toBe('PHOTO_UNREADABLE · HTTP 422');
  });

  it('menandai kegagalan jaringan', () => {
    expect(describeError(new Error('Network request failed'))).toBe('NETWORK');
  });
});

describe('errorTitle', () => {
  it('memberi judul sesuai kelompok galat', () => {
    expect(errorTitle({ code: 'PHOTO_UNREADABLE', status: 422 })).toBe('Foto gagal diunggah');
    expect(errorTitle({ code: 'AI_TIMEOUT', status: 504 })).toBe('Gagal membaca struk');
    expect(errorTitle({ code: 'SAVE_FAILED', status: 500 })).toBe('Hasil gagal disimpan');
    expect(errorTitle(new Error('Network request failed'))).toBe('Koneksi terputus');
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
