import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

import {
  AiError,
  detectImageType,
  encodeBase64,
  extractReceiptWithDeepSeek,
  type ReceiptExtraction,
} from './lib.ts';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function fail(status: number, code: string, message: string): Response {
  return json(status, { error: { code, message } });
}

type RequestBody = {
  billId?: unknown;
  receiptPath?: unknown;
};

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== 'POST') {
    return fail(405, 'METHOD_NOT_ALLOWED', 'Gunakan metode POST.');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const deepseekKey = Deno.env.get('DEEPSEEK_API_KEY') ?? '';

  if (!supabaseUrl || !anonKey) {
    return fail(500, 'SERVER_MISCONFIGURED', 'Konfigurasi Supabase di server belum lengkap.');
  }
  if (!deepseekKey) {
    return fail(500, 'AI_NOT_CONFIGURED', 'Kunci layanan AI belum diatur di server.');
  }

  const authHeader = request.headers.get('Authorization') ?? '';
  const accessToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!accessToken) {
    return fail(401, 'UNAUTHORIZED', 'Sesi perangkat tidak ditemukan.');
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData.user) {
    return fail(401, 'UNAUTHORIZED', 'Sesi perangkat tidak sah atau sudah berakhir.');
  }
  const userId = userData.user.id;

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return fail(400, 'INVALID_BODY', 'Isi permintaan bukan JSON yang valid.');
  }

  const billId = typeof body.billId === 'string' ? body.billId.trim() : '';
  if (!UUID_PATTERN.test(billId)) {
    return fail(400, 'INVALID_BILL_ID', 'Pengenal tagihan tidak valid.');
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
    return fail(500, 'DB_ERROR', 'Tagihan tidak dapat dibaca saat ini.');
  }
  if (!bill) {
    return fail(404, 'BILL_NOT_FOUND', 'Tagihan tidak ditemukan untuk sesi ini.');
  }
  if (bill.owner_id !== userId) {
    return fail(403, 'FORBIDDEN', 'Tagihan ini bukan milik sesi Anda.');
  }

  const receiptPath = bill.receipt_path ?? requestedPath;
  if (!receiptPath) {
    return fail(400, 'RECEIPT_NOT_READY', 'Foto struk belum tersedia untuk tagihan ini.');
  }
  if (!receiptPath.startsWith(`${userId}/`) || receiptPath.includes('..')) {
    return fail(403, 'FORBIDDEN', 'Foto struk ini bukan milik sesi Anda.');
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from('receipts')
    .download(receiptPath);

  if (downloadError || !blob) {
    return fail(404, 'RECEIPT_NOT_FOUND', 'Foto struk tidak ditemukan di penyimpanan.');
  }
  if (blob.size > MAX_IMAGE_BYTES) {
    return fail(413, 'RECEIPT_TOO_LARGE', 'Ukuran foto struk melebihi batas 8 MB.');
  }
  if (blob.size === 0) {
    return fail(422, 'RECEIPT_EMPTY', 'Foto struk kosong atau tidak dapat dibaca.');
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const contentType = detectImageType(bytes);
  if (!contentType) {
    return fail(415, 'UNSUPPORTED_IMAGE', 'Format foto harus JPEG, PNG, WebP, atau GIF.');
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

    return json(200, {
      extraction,
      meta: {
        model: 'deepseek-flash',
        durationMs,
        uncertainCount: extraction.items.filter((item) => item.uncertain).length,
      },
    });
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    if (error instanceof AiError) {
      console.error('receipt_extract_failed', {
        billId,
        code: error.code,
        durationMs,
      });
      return fail(error.status, error.code, error.message);
    }

    console.error('receipt_extract_failed', { billId, code: 'INTERNAL', durationMs });
    return fail(500, 'INTERNAL', 'Terjadi kesalahan saat membaca struk.');
  }
});
