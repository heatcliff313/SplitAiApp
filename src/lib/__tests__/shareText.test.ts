import { buildShareText } from '../shareText';

const base = {
  title: 'Warung Sederhana',
  billDate: '2026-12-14',
  billTotal: 105000,
  participants: [
    { name: 'Andi', total: 78750 },
    { name: 'Budi', total: 26250 },
  ],
  mode: 'raw' as const,
  roundingDifference: 0,
};

describe('buildShareText', () => {
  it('menyusun rekap lengkap dengan format Indonesia', () => {
    const text = buildShareText(base);

    expect(text).toContain('Rekap tagihan — Warung Sederhana');
    expect(text).toContain('14 Desember 2026');
    expect(text).toContain('Total tagihan: Rp 105.000');
    expect(text).toContain('Nominal: apa adanya');
    expect(text).toContain('Andi: Rp 78.750');
    expect(text).toContain('Budi: Rp 26.250');
    expect(text).toContain('Dibagi dengan PatunganAI.');
    expect(text).not.toContain('Selisih pembulatan');
  });

  it('menyebut mode bulat dan selisih pembulatan', () => {
    const text = buildShareText({
      ...base,
      mode: 'round',
      participants: [
        { name: 'Andi', total: 79000 },
        { name: 'Budi', total: 26500 },
      ],
      roundingDifference: 500,
    });

    expect(text).toContain('Nominal: bulat ke atas Rp 500');
    expect(text).toContain('Selisih pembulatan: Rp 500');
  });

  it('tetap menyusun teks saat nama tempat kosong', () => {
    const text = buildShareText({ ...base, title: null });
    expect(text).toContain('Rekap tagihan\n');
  });

  it('menyertakan info pembayaran bila diisi', () => {
    const text = buildShareText({ ...base, paymentNote: 'BCA 123456789 a.n. Andi' });
    expect(text).toContain('Transfer ke: BCA 123456789 a.n. Andi');
  });

  it('menyusun mode lengkap beserta item dan link sharing', () => {
    const text = buildShareText({
      ...base,
      detailMode: 'lengkap',
      shareUrl: 'https://split-dev.krusiawan.my.id/s/8f3a9c12e4b07d21',
      participants: [
        {
          name: 'Andi',
          total: 78750,
          items: [{ name: 'Nasi', amount: 75000 }],
          extraCharges: 3750,
          rounding: 0,
        },
      ],
    });

    expect(text).toContain('  - Nasi (Rp 75.000)');
    expect(text).toContain('  - Diskon/layanan/pajak: +Rp 3.750');
    expect(text).toContain('Cek rincian: https://split-dev.krusiawan.my.id/s/8f3a9c12e4b07d21');
  });
});
