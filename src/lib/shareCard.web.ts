import { formatDateID, formatIDR } from './format';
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

export const isShareCardSupported = true;

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let value = text;
  while (value.length > 1 && ctx.measureText(`${value}…`).width > maxWidth) {
    value = value.slice(0, -1);
  }
  return `${value}…`;
}

function formatSignedIDR(value: number): string {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}${formatIDR(Math.abs(value))}`;
}

function buildBreakdownStrip(breakdown?: ShareCardBillBreakdown): string | null {
  if (!breakdown) return null;
  const parts: string[] = [`Subtotal ${formatIDR(breakdown.subtotal)}`];
  if (breakdown.discount > 0) parts.push(`Diskon -${formatIDR(breakdown.discount)}`);
  if (breakdown.serviceCharge > 0) parts.push(`Layanan ${formatIDR(breakdown.serviceCharge)}`);
  if (breakdown.tax > 0) parts.push(`Pajak ${formatIDR(breakdown.tax)}`);
  return parts.join('  ·  ');
}

function renderCardToBlob(input: ShareCardInput): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const SCALE = 2;
  const width = 720;
  const isLengkap = input.detailMode === 'lengkap';
  const cardTop = 236;
  const headerBlockH = isLengkap ? 82 : 104;
  const breakdownText = buildBreakdownStrip(input.billBreakdown);
  const breakdownStripH = breakdownText ? 52 : 0;

  const extraRowCount = (participant: ShareCardParticipant) => {
    if (!isLengkap) return 0;
    let count = participant.items.length;
    if (typeof participant.extraCharges === 'number' && participant.extraCharges !== 0) {
      count += 1;
    }
    if (typeof participant.rounding === 'number' && participant.rounding !== 0) {
      count += 1;
    }
    return count;
  };

  const rowHeight = (participant: ShareCardParticipant) => {
    const subRows = extraRowCount(participant);
    return 42 + (subRows > 0 ? subRows * 26 + 14 : 0) + 26;
  };

  const rowsHeight = input.participants.reduce((sum, p) => sum + rowHeight(p), 0);
  const cardH = headerBlockH + Math.max(rowsHeight, 48) + breakdownStripH + 12;
  const hasPayment = Boolean(input.paymentNote?.trim());
  const paymentY = cardTop + cardH + (hasPayment ? 22 : 0);
  const paymentH = hasPayment ? 86 : 0;
  const hasLink = Boolean(input.shareUrl?.trim());
  const footerSpace = hasLink ? 56 : 42;
  const height = paymentY + paymentH + footerSpace;

  canvas.width = width * SCALE;
  canvas.height = height * SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return Promise.reject(new Error('Canvas tidak tersedia di browser ini.'));
  }
  ctx.scale(SCALE, SCALE);

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Header gelap bergaya PatunganAI
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#0F172A');
  grad.addColorStop(1, '#1E293B');
  drawRoundedRect(ctx, 36, 36, 648, 176, 28);
  ctx.fillStyle = grad;
  ctx.fill();

  drawRoundedRect(ctx, 68, 66, 138, 30, 15);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
  ctx.fill();
  ctx.fillStyle = '#6EE7B7';
  ctx.font = '700 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('PatunganAI', 92, 87);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(truncateText(ctx, input.title?.trim() || 'Tagihan Bersama', 340), 68, 140);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${formatDateID(input.billDate)}  ·  ${input.participants.length} peserta`,
    68,
    172,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    input.roundingIncrement > 0 ? 'Total terkumpul' : 'Total tagihan',
    652,
    86,
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatIDR(input.computedTotal), 652, 136);
  if (input.roundingIncrement > 0) {
    ctx.fillStyle = '#6EE7B7';
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    const sign = input.roundingDifference >= 0 ? '+' : '';
    ctx.fillText(
      `Bulat ${formatIDR(input.roundingIncrement)} (${sign}${formatIDR(input.roundingDifference)})`,
      652,
      170,
    );
  }
  ctx.textAlign = 'left';

  // Card daftar peserta dengan tinggi eksak
  drawRoundedRect(ctx, 36, cardTop, 648, cardH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = '700 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('RINCIAN PER PESERTA', 68, cardTop + 42);
  if (!isLengkap) {
    ctx.font = '500 15px system-ui, -apple-system, sans-serif';
    ctx.fillText('Sudah termasuk diskon, layanan & pajak', 68, cardTop + 68);
  }

  let y = cardTop + headerBlockH;
  input.participants.forEach((participant, index) => {
    if (index > 0) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(68, y - 24);
      ctx.lineTo(652, y - 24);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(92, y + 6, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#ECFDF5';
    ctx.fill();
    ctx.fillStyle = '#047857';
    ctx.font = '800 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(initialsOf(participant.name), 92, y + 12);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, participant.name, 330), 130, y + 14);

    ctx.textAlign = 'right';
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatIDR(participant.total), 652, y + 14);
    ctx.textAlign = 'left';

    y += 42;
    const subRows = extraRowCount(participant);
    if (isLengkap && subRows > 0) {
      ctx.font = '500 17px system-ui, -apple-system, sans-serif';
      for (const item of participant.items) {
        ctx.fillStyle = '#64748B';
        ctx.fillText(truncateText(ctx, `• ${item.name}`, 360), 130, y);
        ctx.textAlign = 'right';
        ctx.fillText(formatIDR(item.amount), 652, y);
        ctx.textAlign = 'left';
        y += 26;
      }
      if (typeof participant.extraCharges === 'number' && participant.extraCharges !== 0) {
        ctx.fillStyle = '#64748B';
        ctx.fillText('• Diskon, layanan & pajak', 130, y);
        ctx.textAlign = 'right';
        ctx.fillText(formatSignedIDR(participant.extraCharges), 652, y);
        ctx.textAlign = 'left';
        y += 26;
      }
      if (typeof participant.rounding === 'number' && participant.rounding !== 0) {
        ctx.fillStyle = '#059669';
        ctx.fillText('• Pembulatan', 130, y);
        ctx.textAlign = 'right';
        ctx.fillText(formatSignedIDR(participant.rounding), 652, y);
        ctx.textAlign = 'left';
        y += 26;
      }
      y += 14;
    }
    y += 26;
  });

  if (breakdownText) {
    const stripLineY = cardTop + cardH - breakdownStripH + 2;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(68, stripLineY);
    ctx.lineTo(652, stripLineY);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '500 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(truncateText(ctx, breakdownText, 590), width / 2, stripLineY + 28);
    ctx.textAlign = 'left';
  }

  if (hasPayment && input.paymentNote) {
    drawRoundedRect(ctx, 36, paymentY, 648, paymentH, 22);
    ctx.fillStyle = '#ECFDF5';
    ctx.fill();
    ctx.strokeStyle = '#A7F3D0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#065F46';
    ctx.font = '700 15px system-ui, -apple-system, sans-serif';
    ctx.fillText('TRANSFER KE', 64, paymentY + 32);
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, input.paymentNote.trim(), 590), 64, paymentY + 64);
  }

  ctx.fillStyle = '#64748B';
  ctx.font = '600 15px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    hasLink && input.shareUrl
      ? `Cek rincian: ${truncateText(ctx, input.shareUrl.replace(/^https?:\/\//, ''), 560)}`
      : 'Dibagi dengan PatunganAI',
    width / 2,
    height - 20,
  );
  ctx.textAlign = 'left';

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Gagal membuat gambar PNG.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

function safeFileName(title: string | null): string {
  const slug = (title ?? 'patunganai')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `rekap-${slug || 'patunganai'}.png`;
}

export async function exportShareCardPng(
  input: ShareCardInput,
): Promise<{ status: 'shared' | 'downloaded' | 'error'; message?: string }> {
  if (typeof document === 'undefined') {
    return { status: 'error', message: 'Ekspor gambar tidak tersedia.' };
  }

  try {
    const blob = await renderCardToBlob(input);
    const fileName = safeFileName(input.title);

    // Gunakan Web Share API file jika browser mendukung (Android Chrome / iOS Safari).
    if (
      typeof File !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function'
    ) {
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: input.title ? `Rekap ${input.title}` : 'Rekap PatunganAI',
          });
          return { status: 'shared' };
        } catch (error) {
          if ((error as { name?: string })?.name === 'AbortError') {
            return { status: 'error', message: 'Pengiriman gambar dibatalkan.' };
          }
        }
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    return { status: 'downloaded' };
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Gagal membuat kartu PNG.',
    };
  }
}
