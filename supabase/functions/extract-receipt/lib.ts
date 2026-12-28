export const DEEPSEEK_MODEL = 'deepseek-flash';
export const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
export const MAX_ITEMS = 60;
export const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

export type ReceiptItem = {
  name: string;
  qty: number;
  unitPrice: number;
  uncertain: boolean;
};

export type ReceiptExtraction = {
  title: string | null;
  billDate: string | null;
  items: ReceiptItem[];
  discount: number;
  serviceCharge: number;
  tax: number;
  total: number;
};

export class InvalidExtractionError extends Error {
  constructor(message = 'Hasil bacaan struk tidak lengkap.') {
    super(message);
    this.name = 'InvalidExtractionError';
  }
}

export class AiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class AiConfigError extends AiError {
  constructor(message = 'Layanan AI belum dikonfigurasi.') {
    super('AI_NOT_CONFIGURED', 500, message);
  }
}

export class AiBalanceError extends AiError {
  constructor(message = 'Saldo layanan AI tidak cukup.') {
    super('AI_BALANCE', 402, message);
  }
}

export class AiUnavailableError extends AiError {
  constructor(message = 'Layanan AI sedang tidak tersedia. Coba lagi.') {
    super('AI_UNAVAILABLE', 503, message);
  }
}

export class AiTimeoutError extends AiError {
  constructor(message = 'Pembacaan struk melebihi batas waktu.') {
    super('AI_TIMEOUT', 504, message);
  }
}

export class AiInvalidResponseError extends AiError {
  constructor(message = 'Struk tidak dapat dibaca dengan jelas. Coba foto lain atau isi manual.') {
    super('AI_INVALID_RESPONSE', 422, message);
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pick(record: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return undefined;
}

function truthy(value: unknown): boolean {
  return value === true || value === 1 || value === 'true' || value === 'ya';
}

function toInteger(value: unknown, min: number, max: number, fallback: number): number {
  const amount = toAmount(value);
  if (!Number.isFinite(amount) || amount === 0) return fallback;
  return Math.min(max, Math.max(min, Math.round(amount)));
}

/**
 * Menerima angka, "25.000", "Rp 25.000", atau "25.000,00".
 * Rupiah disimpan sebagai bilangan bulat tanpa pecahan.
 */
export function toAmount(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  }
  if (typeof value !== 'string') return 0;

  const raw = value.trim();
  if (!raw) return 0;
  if (raw.startsWith('-')) return 0;

  const cleaned = raw.replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;

  const decimal = /[.,](\d{1,2})$/.exec(cleaned);
  let digits = cleaned;
  if (decimal && cleaned.length > decimal[0].length) {
    digits = cleaned.slice(0, decimal.index);
  }
  digits = digits.replace(/[.,]/g, '');

  const amount = Number(digits);
  return Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function validDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function normalizeDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    return validDate(year, month, day) ? `${year}-${pad(month)}-${pad(day)}` : null;
  }

  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(text);
  if (!local) return null;

  const day = Number(local[1]);
  const month = Number(local[2]);
  let year = Number(local[3]);
  if (year < 100) year += 2000;
  return validDate(year, month, day) ? `${year}-${pad(month)}-${pad(day)}` : null;
}

export function normalizeExtraction(raw: unknown): ReceiptExtraction {
  const root = asRecord(raw);
  if (!root) throw new InvalidExtractionError();

  const rawItems = pick(root, ['items', 'orders', 'pesanan', 'lineItems', 'line_items']);
  if (!Array.isArray(rawItems)) throw new InvalidExtractionError();

  const items: ReceiptItem[] = [];
  for (const rawItem of rawItems.slice(0, MAX_ITEMS)) {
    const item = asRecord(rawItem);
    if (!item) continue;

    const name = String(pick(item, ['name', 'item', 'nama', 'description', 'deskripsi']) ?? '')
      .trim()
      .slice(0, 80);
    if (!name) continue;

    const qty = toInteger(pick(item, ['qty', 'quantity', 'jumlah']), 1, 99, 1);
    let unitPrice = toAmount(
      pick(item, ['unitPrice', 'unit_price', 'price', 'harga', 'amount', 'nilai']),
    );

    if (unitPrice === 0) {
      const line = toAmount(pick(item, ['lineTotal', 'line_total', 'total', 'subtotal']));
      if (line > 0) unitPrice = Math.round(line / qty);
    }

    const confidence = pick(item, ['confidence']);
    const uncertain =
      truthy(pick(item, ['uncertain', 'flagged', 'ragu'])) ||
      (typeof confidence === 'number' && confidence < 0.7);

    items.push({ name, qty, unitPrice, uncertain });
  }

  if (items.length === 0) {
    throw new InvalidExtractionError('Tidak ada item yang dapat dibaca dari struk ini.');
  }

  const discount = toAmount(pick(root, ['discount', 'diskon', 'potongan']));
  const serviceCharge = toAmount(
    pick(root, ['serviceCharge', 'service_charge', 'service', 'biayaLayanan', 'biaya_layanan']),
  );
  const tax = toAmount(pick(root, ['tax', 'pajak', 'ppn']));

  const itemsSum = items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  let total = toAmount(
    pick(root, ['total', 'grandTotal', 'grand_total', 'jumlahTotal', 'jumlah_total']),
  );
  if (total === 0) {
    total = Math.max(0, itemsSum - discount + serviceCharge + tax);
  }

  const titleValue = pick(root, ['title', 'merchant', 'store', 'namaTempat', 'nama_tempat']);
  const title =
    typeof titleValue === 'string' ? titleValue.trim().slice(0, 80) || null : null;

  return {
    title,
    billDate: normalizeDate(pick(root, ['billDate', 'bill_date', 'date', 'tanggal'])),
    items,
    discount,
    serviceCharge,
    tax,
    total,
  };
}

const SYSTEM_PROMPT = `Anda adalah pembaca struk restoran dan kafe di Indonesia.
Balas HANYA satu objek JSON valid tanpa markdown, tanpa penjelasan.

Skema wajib:
{
  "title": string | null,
  "billDate": "YYYY-MM-DD" | null,
  "items": [
    { "name": string, "qty": number, "unitPrice": number, "uncertain": boolean }
  ],
  "discount": number,
  "serviceCharge": number,
  "tax": number,
  "total": number
}

Aturan:
- Semua nominal adalah bilangan bulat rupiah tanpa titik, koma, atau simbol mata uang.
- unitPrice adalah harga satuan. Jika struk hanya menampilkan total baris, bagi dengan qty.
- qty bilangan bulat minimal 1.
- discount, serviceCharge, tax, dan total bernilai 0 atau lebih.
- Tandai uncertain=true untuk nama atau angka yang tidak yakin.
- Jangan mengarang item. Jika tidak ada item yang terbaca, gunakan items: [].
- total adalah total akhir yang tertera. Jika tidak tertera, hitung item - discount + serviceCharge + tax.`;

const USER_PROMPT =
  'Baca struk pada gambar ini. Kembalikan JSON sesuai skema, termasuk diskon, biaya layanan, pajak, dan total.';

export type DeepSeekPayload = {
  model: string;
  messages: Array<{
    role: 'system' | 'user';
    content:
      | string
      | Array<
          | { type: 'text'; text: string }
          | { type: 'image_url'; image_url: { url: string; detail: 'high' } }
        >;
  }>;
  response_format: { type: 'json_object' };
  thinking: { type: 'disabled' };
  temperature: number;
  max_tokens: number;
  stream: false;
};

export function buildDeepSeekPayload(imageDataUrl: string): DeepSeekPayload {
  return {
    model: DEEPSEEK_MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: USER_PROMPT },
          { type: 'image_url', image_url: { url: imageDataUrl, detail: 'high' } },
        ],
      },
    ],
    response_format: { type: 'json_object' },
    thinking: { type: 'disabled' },
    temperature: 0.1,
    max_tokens: 4000,
    stream: false,
  };
}

/**
 * Mendeteksi format dari isi berkas, bukan dari nama atau tipe deklarasi.
 * Format yang didukung sama dengan yang diterima layanan AI.
 */
export function detectImageType(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  payload: DeepSeekPayload,
  apiKey: string,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    if ((error as { name?: string }).name === 'AbortError') {
      throw new AiTimeoutError();
    }
    throw new AiUnavailableError('Layanan AI tidak dapat dihubungi. Periksa koneksi lalu coba lagi.');
  } finally {
    clearTimeout(timer);
  }
}

function mapHttpError(status: number): AiError {
  if (status === 401 || status === 403) {
    return new AiConfigError('Kredensial layanan AI ditolak.');
  }
  if (status === 402) return new AiBalanceError();
  if (status === 429) return new AiUnavailableError('Layanan AI sedang sibuk. Coba lagi.');
  if (status >= 500) return new AiUnavailableError('Layanan AI sedang bermasalah. Coba lagi.');
  return new AiUnavailableError('Permintaan ke layanan AI ditolak.');
}

export async function extractReceiptWithDeepSeek(options: {
  apiKey: string;
  imageDataUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<ReceiptExtraction> {
  const apiKey = options.apiKey.trim();
  if (!apiKey) throw new AiConfigError();

  const fetchImpl = options.fetchImpl ?? fetch;
  const payload = buildDeepSeekPayload(options.imageDataUrl);
  const timeoutMs = options.timeoutMs ?? 30_000;

  let response: Response | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetchWithTimeout(fetchImpl, payload, apiKey, timeoutMs);
      if (!RETRYABLE_STATUS.has(response.status) || attempt === 1) break;
    } catch (error) {
      lastError = error;
      if (error instanceof AiTimeoutError || attempt === 1) throw error;
    }
    await delay(750);
  }

  if (!response) {
    throw lastError instanceof AiError
      ? lastError
      : new AiUnavailableError('Layanan AI tidak dapat dihubungi.');
  }

  if (!response.ok) throw mapHttpError(response.status);

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new AiInvalidResponseError();
  }

  const content = asRecord(data);
  const choices = content?.choices;
  const firstChoice = Array.isArray(choices) ? asRecord(choices[0]) : null;
  const message = firstChoice ? asRecord(firstChoice.message) : null;
  const text = message?.content;

  if (typeof text !== 'string' || text.trim().length === 0) {
    throw new AiInvalidResponseError();
  }

  const parsed = parseJsonContent(text);

  try {
    return normalizeExtraction(parsed);
  } catch {
    throw new AiInvalidResponseError();
  }
}

/**
 * Menerima JSON murni maupun jawaban yang terbungkus pagar markdown.
 * Sebagian kecil item yang meragukan tidak membuat seluruh hasil ditolak;
 * normalizeExtraction hanya menolak bila tidak ada item utama yang terbaca.
 */
export function parseJsonContent(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Coba ambil objek JSON pertama dari jawaban yang terbungkus teks.
  }

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      // Jatuh ke galat di bawah.
    }
  }

  throw new AiInvalidResponseError();
}

const BASE_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

export function parseAllowedOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map(normalizeOrigin)
    .filter((origin) => origin.length > 0 && origin !== '*');
}

export function isOriginAllowed(
  requestOrigin: string | null,
  allowedOriginEnv: string,
): boolean {
  if (!requestOrigin) return true;
  const normalized = normalizeOrigin(requestOrigin);
  if (!normalized) return true;
  return parseAllowedOrigins(allowedOriginEnv).includes(normalized);
}

export function buildCorsHeaders(
  requestOrigin: string | null,
  allowedOriginEnv: string,
): Record<string, string> {
  const headers: Record<string, string> = { ...BASE_CORS_HEADERS };
  if (!requestOrigin) return headers;

  const normalized = normalizeOrigin(requestOrigin);
  if (normalized && parseAllowedOrigins(allowedOriginEnv).includes(normalized)) {
    headers['Access-Control-Allow-Origin'] = normalized;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSec: number;
};

export function createRateLimiter(options: {
  maxRequests: number;
  windowMs: number;
  now?: () => number;
}): { check: (key: string) => RateLimitResult } {
  const maxRequests = Math.max(1, Math.floor(options.maxRequests));
  const windowMs = Math.max(1_000, Math.floor(options.windowMs));
  const nowFn = options.now ?? Date.now;
  const buckets = new Map<string, number[]>();

  const pruneAll = (cutoff: number) => {
    for (const [key, timestamps] of buckets) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, fresh);
      }
    }
  };

  return {
    check(key: string): RateLimitResult {
      const now = nowFn();
      const cutoff = now - windowMs;
      if (buckets.size > 1_000) {
        pruneAll(cutoff);
      }

      const fresh = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);
      if (fresh.length >= maxRequests) {
        const oldest = fresh[0];
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1_000));
        buckets.set(key, fresh);
        return { allowed: false, retryAfterSec };
      }

      fresh.push(now);
      buckets.set(key, fresh);
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}
