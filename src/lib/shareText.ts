import { formatDateID, formatIDR } from './format';
import type { SplitRoundingMode } from './split';

export type ShareDetailMode = 'ringkas' | 'lengkap';

export type ShareTextParticipant = {
  name: string;
  total: number;
  items?: Array<{ name: string; amount: number }>;
  extraCharges?: number;
  rounding?: number;
};

export type ShareTextInput = {
  title: string | null;
  billDate: string;
  billTotal: number;
  participants: ShareTextParticipant[];
  mode: SplitRoundingMode;
  roundingDifference: number;
  roundIncrement?: number;
  paymentNote?: string;
  detailMode?: ShareDetailMode;
  shareUrl?: string | null;
};

export function buildShareText(input: ShareTextInput): string {
  const title = input.title?.trim();
  const detailed = input.detailMode === 'lengkap';
  const lines: string[] = [
    `Rekap tagihan${title ? ` — ${title}` : ''}`,
    formatDateID(input.billDate),
    `Total tagihan: ${formatIDR(input.billTotal)}`,
    `Nominal: ${
      input.mode === 'round'
        ? `bulat ke atas ${formatIDR(input.roundIncrement ?? 500)}`
        : 'apa adanya'
    }`,
    '',
  ];

  if (input.participants.length === 0) {
    lines.push('Belum ada peserta.');
  } else {
    for (const participant of input.participants) {
      lines.push(`${participant.name}: ${formatIDR(participant.total)}`);
      if (detailed) {
        for (const item of participant.items ?? []) {
          lines.push(`  - ${item.name} (${formatIDR(item.amount)})`);
        }
        if (typeof participant.extraCharges === 'number' && participant.extraCharges !== 0) {
          const sign = participant.extraCharges > 0 ? '+' : '-';
          lines.push(
            `  - Diskon/layanan/pajak: ${sign}${formatIDR(Math.abs(participant.extraCharges))}`,
          );
        }
        if (typeof participant.rounding === 'number' && participant.rounding !== 0) {
          const sign = participant.rounding > 0 ? '+' : '-';
          lines.push(`  - Pembulatan: ${sign}${formatIDR(Math.abs(participant.rounding))}`);
        }
        lines.push('');
      }
    }
  }

  if (input.mode === 'round') {
    if (!detailed) lines.push('');
    lines.push(`Selisih pembulatan: ${formatIDR(input.roundingDifference)}`);
  }

  if (input.paymentNote?.trim()) {
    lines.push('');
    lines.push(`Transfer ke: ${input.paymentNote.trim()}`);
  }

  if (input.shareUrl?.trim()) {
    lines.push('');
    lines.push(`Cek rincian: ${input.shareUrl.trim()}`);
  }

  lines.push('');
  lines.push('Dibagi dengan PatunganAI.');

  return lines.join('\n');
}
