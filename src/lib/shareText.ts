import { formatDateID, formatIDR } from './format';
import type { SplitRoundingMode } from './split';

export type ShareTextParticipant = {
  name: string;
  total: number;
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
};

export function buildShareText(input: ShareTextInput): string {
  const title = input.title?.trim();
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
    }
  }

  if (input.mode === 'round') {
    lines.push('');
    lines.push(`Selisih pembulatan: ${formatIDR(input.roundingDifference)}`);
  }

  if (input.paymentNote?.trim()) {
    lines.push('');
    lines.push(`Transfer ke: ${input.paymentNote.trim()}`);
  }

  lines.push('');
  lines.push('Dibagi dengan PatunganAI.');

  return lines.join('\n');
}
