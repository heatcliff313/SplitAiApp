import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

import {
  buildCorsHeaders,
  createRateLimiter,
  isOriginAllowed,
} from '../extract-receipt/lib.ts';

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

const TOKEN_PATTERN = /^[0-9a-f]{16,128}$/i;
const SIGNED_URL_TTL_SECONDS = 120;

const rateLimiter = createRateLimiter({
  maxRequests: parsePositiveInt(Deno.env.get('SHARED_RECEIPT_RATE_LIMIT_MAX'), 20),
  windowMs: parsePositiveInt(Deno.env.get('SHARED_RECEIPT_RATE_LIMIT_WINDOW_MS'), 60_000),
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

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('cf-connecting-ip') ?? 'unknown';
}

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
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceRoleKey) {
    return fail(500, 'SERVER_MISCONFIGURED', 'Konfigurasi server belum lengkap.', corsHeaders);
  }

  let body: { token?: unknown };
  try {
    body = (await request.json()) as { token?: unknown };
  } catch {
    return fail(400, 'INVALID_JSON', 'Payload tidak valid.', corsHeaders);
  }

  const token = typeof body.token === 'string' ? body.token.trim() : '';
  if (!TOKEN_PATTERN.test(token)) {
    return fail(400, 'INVALID_TOKEN', 'Token link sharing tidak valid.', corsHeaders);
  }

  const limit = rateLimiter.check(`${clientIp(request)}:${token.slice(0, 12)}`);
  if (!limit.allowed) {
    return fail(
      429,
      'RATE_LIMITED',
      'Terlalu banyak permintaan. Coba lagi sebentar.',
      corsHeaders,
      { 'Retry-After': String(limit.retryAfterSec) },
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: bill, error: billError } = await admin
    .from('bills')
    .select('receipt_path, share_enabled, share_expires_at')
    .eq('share_token', token)
    .eq('share_enabled', true)
    .maybeSingle();

  if (billError) {
    return fail(500, 'BILL_LOOKUP_FAILED', 'Gagal memeriksa link tagihan.', corsHeaders);
  }

  if (!bill) {
    return fail(404, 'SHARE_NOT_FOUND', 'Link sharing tidak ditemukan atau sudah tidak aktif.', corsHeaders);
  }

  if (bill.share_expires_at && new Date(bill.share_expires_at).getTime() <= Date.now()) {
    return fail(410, 'SHARE_EXPIRED', 'Link sharing sudah kedaluwarsa.', corsHeaders);
  }

  const receiptPath = typeof bill.receipt_path === 'string' ? bill.receipt_path.trim() : '';
  if (!receiptPath) {
    return fail(404, 'RECEIPT_NOT_FOUND', 'Foto struk tidak tersedia untuk tagihan ini.', corsHeaders);
  }

  const { data: signed, error: signError } = await admin.storage
    .from('receipts')
    .createSignedUrl(receiptPath, SIGNED_URL_TTL_SECONDS);

  if (signError || !signed?.signedUrl) {
    return fail(500, 'SIGN_URL_FAILED', 'Gagal menyiapkan foto struk.', corsHeaders);
  }

  return json(200, { url: signed.signedUrl, expiresIn: SIGNED_URL_TTL_SECONDS }, corsHeaders);
});
