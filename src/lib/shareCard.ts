import type { ShareDetailMode } from './shareText';

export type ShareCardParticipant = {
  name: string;
  total: number;
  items: Array<{ name: string; amount: number }>;
  extraCharges?: number;
  rounding?: number;
};

export type ShareCardBillBreakdown = {
  subtotal: number;
  discount: number;
  serviceCharge: number;
  tax: number;
};

export type ShareCardInput = {
  title: string | null;
  billDate: string;
  computedTotal: number;
  roundingIncrement: number;
  roundingDifference: number;
  participants: ShareCardParticipant[];
  detailMode: ShareDetailMode;
  paymentNote?: string;
  shareUrl?: string | null;
  billBreakdown?: ShareCardBillBreakdown;
};

export const isShareCardSupported = false;

export async function exportShareCardPng(
  _input: ShareCardInput,
): Promise<{ status: 'shared' | 'downloaded' | 'error'; message?: string }> {
  return {
    status: 'error',
    message: 'Ekspor kartu gambar tersedia di versi web.',
  };
}
