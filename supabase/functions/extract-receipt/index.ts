import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

import {
  AiError,
  buildCorsHeaders,
  createRateLimiter,
  detectImageType,
  encodeBase64,
  extractReceiptWithDeepSeek,
  isOriginAllowed,
  type ReceiptExtraction,
} from './lib.ts';

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const rateLimiter = createRateLimiter({
  maxRequests: parsePositiveInt(Deno.env.get('RATE_LIMIT_MAX'), 10),
  windowMs: parsePositiveInt(Deno.env.get('RATE_LIMIT_WINDOW_MS'), 60_000),
});

function json(
  status: number,
  body: unknown,
  corsHeaders: Record<string, string>,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', ...extraHeaders },
  });
}

function fail(
  status: number,
  code: string,
  message: string,
  corsHeaders: Record<string, string>,
  extraHeaders?: Record<string, string>,
): Response {
  return json(status, { error: { code, message } }, corsHeaders, extraHeaders);
}

type RequestBody = {
  billId?: unknown;
  receiptPath?: unknown;
};

Deno.serve(async (request: Request): Promise<Response> => {
  const allowedOriginEnv = Deno.env.get('ALLOWED_ORIGIN') ?? '';
  const requestOrigin = request.headers.get('Origin');
  const corsHeaders = buildCorsHeaders(requestOrigin, allowedOriginEnv);

  if (request.method === 'OPTIONS') {
    if (!isOriginAllowed(requestOrigin, allowedOriginEnv)) {
      return new Response(null, { status: 403, headers: corsHeaders });
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (!isOriginAllowed(requestOrigin, allowedOriginEnv)) {
    return fail(403, 'ORIGIN_FORBIDDEN', 'Origin tidak diizinkan.', corsHeaders);
  }
  if (request.method !== 'POST') {
    return fail(405, 'METHOD_NOT_ALLOWED', 'Gunakan metode POST.', corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const deepseekKey = Deno.env.get('DEEPSEEK_API_KEY') ?? '';

  if (!supabaseUrl || !anonKey) {
    return fail(500, 'SERVER_MISCONFIGURED', 'Konfigurasi Supabase di server belum lengkap.', corsHeaders);
  }
  if (!deepseekKey) {
    return fail(500, 'AI_NOT_CONFIGURED', 'Kunci layanan AI belum diatur di server.', corsHeaders);
  }

  const authHeader = request.headers.get('Authorization') ?? '';
  const accessToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!accessToken) {
    return fail(401, 'UNAUTHORIZED', 'Sesi perangkat tidak ditemukan.', corsHeaders);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData.user) {
    return fail(401, 'UNAUTHORIZED', 'Sesi perangkat tidak sah atau sudah berakhir.', corsHeaders);
  }
  const userId = userData.user.id;

  const limit = rateLimiter.check(userId);
  if (!limit.allowed) {
    return fail(
      429,
      'RATE_LIMITED',
      'Terlalu banyak permintaan pembacaan struk. Coba lagi sebentar lagi.',
      corsHeaders,
      { 'Retry-After': String(limit.retryAfterSec) },
    );
  }

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return fail(400, 'INVALID_BODY', 'Isi permintaan bukan JSON yang valid.', corsHeaders);
  }

  const billId = typeof body.billId === 'string' ? body.billId.trim() : '';
  if (!UUID_PATTERN.test(billId)) {
    return fail(400, 'INVALID_BILL_ID', 'Pengenal tagihan tidak valid.', corsHeaders);
  }

  const requestedPath =
    typeof body.receiptPath === 'string' ? body.receiptPath.trim() : null;

  const { data: bill, error: billError } = await supabase
    .from('bills')
    .select('id, owner_id, receipt_path')
    .eq('id', billId)
    .maybeSingle();

  if (billError) {
    console.error('bill_lookup_failed', { billId, code: billError.code });
    return fail(500, 'DB_ERROR', 'Tagihan tidak dapat dibaca saat ini.', corsHeaders);
  }
  if (!bill) {
    return fail(404, 'BILL_NOT_FOUND', 'Tagihan tidak ditemukan untuk sesi ini.', corsHeaders);
  }
  if (bill.owner_id !== userId) {
    return fail(403, 'FORBIDDEN', 'Tagihan ini bukan milik sesi Anda.', corsHeaders);
  }

  const receiptPath = bill.receipt_path ?? requestedPath;
  if (!receiptPath) {
    return fail(400, 'RECEIPT_NOT_READY', 'Foto struk belum tersedia untuk tagihan ini.', corsHeaders);
  }
  if (!receiptPath.startsWith(`${userId}/`) || receiptPath.includes('..')) {
    return fail(403, 'FORBIDDEN', 'Foto struk ini bukan milik sesi Anda.', corsHeaders);
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from('receipts')
    .download(receiptPath);

  if (downloadError || !blob) {
    return fail(404, 'RECEIPT_NOT_FOUND', 'Foto struk tidak ditemukan di penyimpanan.', corsHeaders);
  }
  if (blob.size > MAX_IMAGE_BYTES) {
    return fail(413, 'RECEIPT_TOO_LARGE', 'Ukuran foto struk melebihi batas 8 MB.', corsHeaders);
  }
  if (blob.size === 0) {
    return fail(422, 'RECEIPT_EMPTY', 'Foto struk kosong atau tidak dapat dibaca.', corsHeaders);
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const contentType = detectImageType(bytes);
  if (!contentType) {
    return fail(415, 'UNSUPPORTED_IMAGE', 'Format foto harus JPEG, PNG, WebP, atau GIF.', corsHeaders);
  }

  const startedAt = Date.now();
  try {
    const imageDataUrl = `data:${contentType};base64,${encodeBase64(bytes)}`;

    const extraction: ReceiptExtraction = await extractReceiptWithDeepSeek({
      apiKey: deepseekKey,
      imageDataUrl,
    });

    const durationMs = Date.now() - startedAt;
    console.info('receipt_extracted', {
      billId,
      itemCount: extraction.items.length,
      durationMs,
    });

    return json(
      200,
      {
        extraction,
        meta: {
          model: 'deepseek-flash',
          durationMs,
          uncertainCount: extraction.items.filter((item) => item.uncertain).length,
        },
      },
      corsHeaders,
    );
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    if (error instanceof AiError) {
      console.error('receipt_extract_failed', {
        billId,
        code: error.code,
        durationMs,
      });
      return fail(error.status, error.code, error.message, corsHeaders);
    }

    console.error('receipt_extract_failed', { billId, code: 'INTERNAL', durationMs });
    return fail(500, 'INTERNAL', 'Terjadi kesalahan saat membaca struk.', corsHeaders);
  }
});
