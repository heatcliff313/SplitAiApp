import { assertEquals, assertRejects } from 'jsr:@std/assert@1';

import {
  AiBalanceError,
  AiInvalidResponseError,
  AiTimeoutError,
  InvalidExtractionError,
  buildCorsHeaders,
  buildDeepSeekPayload,
  createRateLimiter,
  detectImageType,
  encodeBase64,
  extractReceiptWithDeepSeek,
  isOriginAllowed,
  normalizeDate,
  normalizeExtraction,
  parseAllowedOrigins,
  parseJsonContent,
  toAmount,
} from './lib.ts';

function chatResponse(payload: unknown, status = 200): Response {
  return new Response(
    JSON.stringify({
      choices: [{ message: { role: 'assistant', content: JSON.stringify(payload) } }],
    }),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

function sequenceFetch(steps: Array<() => Promise<Response>> | (() => Promise<Response>)) {
  const queue = Array.isArray(steps) ? steps : [steps];
  let calls = 0;
  const fetchImpl = (async () => {
    const step = queue[Math.min(calls, queue.length - 1)];
    calls += 1;
    return step();
  }) as unknown as typeof fetch;

  return { fetchImpl, calls: () => calls };
}

const extractionPayload = {
  title: 'Kafe Senja',
  billDate: '2026-12-10',
  items: [
    { name: 'Nasi Goreng', qty: 2, unitPrice: 25000, uncertain: false },
    { name: 'Es Teh', qty: 1, unitPrice: 5000, uncertain: true },
  ],
  discount: 2000,
  serviceCharge: 5000,
  tax: 2500,
  total: 60500,
};

Deno.test('toAmount menerima berbagai format rupiah', () => {
  assertEquals(toAmount('Rp 25.000'), 25000);
  assertEquals(toAmount('25.000,00'), 25000);
  assertEquals(toAmount('1.234.567'), 1234567);
  assertEquals(toAmount('12,50'), 12);
  assertEquals(toAmount(-5), 0);
  assertEquals(toAmount(null), 0);
});

Deno.test('normalizeExtraction membaca item, diskon, layanan, pajak, dan total', () => {
  const extraction = normalizeExtraction({
    title: 'Kafe Senja',
    billDate: '10/12/2026',
    items: [
      { name: 'Nasi Goreng', qty: '2', unitPrice: '25.000' },
      { name: 'Es Teh', qty: 1, price: '5.000', confidence: 0.4 },
    ],
    discount: '2.000',
    serviceCharge: 5000,
    tax: '2.500',
    total: '60.500',
  });

  assertEquals(extraction.title, 'Kafe Senja');
  assertEquals(extraction.billDate, '2026-12-10');
  assertEquals(extraction.items.length, 2);
  assertEquals(extraction.items[0].unitPrice, 25000);
  assertEquals(extraction.items[1].uncertain, true);
  assertEquals(extraction.total, 60500);
});

Deno.test('normalizeExtraction menghitung total bila tidak tertera', () => {
  const extraction = normalizeExtraction({
    items: [{ name: 'Nasi Goreng', qty: 2, unitPrice: 25000 }],
    discount: 2000,
    serviceCharge: 5000,
    tax: 2500,
  });

  assertEquals(extraction.total, 55500);
});

Deno.test('normalizeExtraction menerima nama kolom alternatif', () => {
  const extraction = normalizeExtraction({
    merchant: 'Warung Malam',
    tanggal: '2026-12-11',
    orders: [{ nama: 'Sate', jumlah: 3, harga: '15.000' }],
    service: 3000,
    pajak: 1500,
    grandTotal: 49500,
  });

  assertEquals(extraction.items[0].name, 'Sate');
  assertEquals(extraction.items[0].qty, 3);
  assertEquals(extraction.serviceCharge, 3000);
  assertEquals(extraction.tax, 1500);
  assertEquals(extraction.total, 49500);
});

Deno.test('normalizeExtraction menolak hasil tanpa item', async () => {
  await assertRejects(async () => normalizeExtraction({ items: [] }), InvalidExtractionError);
});

Deno.test('normalizeExtraction tetap menerima item valid saat sebagian baris rusak', () => {
  const extraction = normalizeExtraction({
    items: [
      { name: '', qty: 1, unitPrice: 10000 },
      { name: 'Nasi Goreng', qty: 2, unitPrice: 25000, uncertain: true },
    ],
    total: 50000,
  });

  assertEquals(extraction.items.length, 1);
  assertEquals(extraction.items[0].name, 'Nasi Goreng');
  assertEquals(extraction.items[0].uncertain, true);
  assertEquals(extraction.total, 50000);
});

Deno.test('parseJsonContent menerima JSON terbungkus pagar markdown', () => {
  const parsed = parseJsonContent('```json\n{"items":[{"name":"Teh"}]}\n```');
  assertEquals((parsed as { items: { name: string }[] }).items[0].name, 'Teh');
});

Deno.test('normalizeDate menolak tanggal yang tidak ada', () => {
  assertEquals(normalizeDate('31/02/2026'), null);
  assertEquals(normalizeDate('2026-12-10'), '2026-12-10');
});

Deno.test('payload DeepSeek memakai model flash, JSON, dan gambar', () => {
  const payload = buildDeepSeekPayload('data:image/jpeg;base64,abc');

  assertEquals(payload.model, 'deepseek-flash');
  assertEquals(payload.response_format.type, 'json_object');
  assertEquals(payload.thinking.type, 'disabled');
  assertEquals(payload.stream, false);

  const userContent = payload.messages[1].content;
  if (typeof userContent === 'string') throw new Error('Konten user harus berupa array.');
  assertEquals(userContent[1].type, 'image_url');
  if (userContent[1].type === 'image_url') {
    assertEquals(userContent[1].image_url.detail, 'high');
    assertEquals(userContent[1].image_url.url, 'data:image/jpeg;base64,abc');
  }
});

Deno.test('extractReceiptWithDeepSeek mengembalikan hasil terstruktur', async () => {
  const { fetchImpl, calls } = sequenceFetch(async () => chatResponse(extractionPayload));

  const extraction = await extractReceiptWithDeepSeek({
    apiKey: 'kunci-uji',
    imageDataUrl: 'data:image/jpeg;base64,abc',
    fetchImpl,
  });

  assertEquals(calls(), 1);
  assertEquals(extraction.items.length, 2);
  assertEquals(extraction.total, 60500);
});

Deno.test('extractReceiptWithDeepSeek mengulang sekali saat layanan sibuk', async () => {
  const { fetchImpl, calls } = sequenceFetch([
    async () => new Response('busy', { status: 503 }),
    async () => chatResponse(extractionPayload),
  ]);

  const extraction = await extractReceiptWithDeepSeek({
    apiKey: 'kunci-uji',
    imageDataUrl: 'data:image/jpeg;base64,abc',
    fetchImpl,
  });

  assertEquals(calls(), 2);
  assertEquals(extraction.items[0].name, 'Nasi Goreng');
});

Deno.test('extractReceiptWithDeepSeek memetakan saldo habis', async () => {
  const { fetchImpl } = sequenceFetch(async () => new Response('no balance', { status: 402 }));

  await assertRejects(
    () =>
      extractReceiptWithDeepSeek({
        apiKey: 'kunci-uji',
        imageDataUrl: 'data:image/jpeg;base64,abc',
        fetchImpl,
      }),
    AiBalanceError,
  );
});

Deno.test('extractReceiptWithDeepSeek menolak jawaban bukan JSON', async () => {
  const { fetchImpl } = sequenceFetch(
    async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: 'bukan json' } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  );

  await assertRejects(
    () =>
      extractReceiptWithDeepSeek({
        apiKey: 'kunci-uji',
        imageDataUrl: 'data:image/jpeg;base64,abc',
        fetchImpl,
      }),
    AiInvalidResponseError,
  );
});

Deno.test('extractReceiptWithDeepSeek memetakan waktu habis', async () => {
  const { fetchImpl } = sequenceFetch(async () => {
    const error = new Error('aborted');
    error.name = 'AbortError';
    throw error;
  });

  await assertRejects(
    () =>
      extractReceiptWithDeepSeek({
        apiKey: 'kunci-uji',
        imageDataUrl: 'data:image/jpeg;base64,abc',
        fetchImpl,
      }),
    AiTimeoutError,
  );
});

Deno.test('encodeBase64 menghasilkan data yang benar', () => {
  assertEquals(encodeBase64(new Uint8Array([104, 101, 108, 108, 111])), 'aGVsbG8=');
});

Deno.test('detectImageType membaca format dari isi berkas', () => {
  assertEquals(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assertEquals(
    detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/png',
  );
  assertEquals(
    detectImageType(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])),
    'image/gif',
  );
  assertEquals(
    detectImageType(
      new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]),
    ),
    'image/webp',
  );
  assertEquals(detectImageType(new Uint8Array([1, 2, 3, 4])), null);
});

Deno.test('parseAllowedOrigins menolak wildcard dan merapikan slash', () => {
  assertEquals(
    parseAllowedOrigins('https://app.example.com/, *, http://localhost:8081 '),
    ['https://app.example.com', 'http://localhost:8081'],
  );
  assertEquals(parseAllowedOrigins(''), []);
});

Deno.test('isOriginAllowed dan buildCorsHeaders ketat terhadap origin', () => {
  const allowed = 'https://app.example.com, http://localhost:8081';

  assertEquals(isOriginAllowed(null, allowed), true);
  assertEquals(isOriginAllowed('https://app.example.com', allowed), true);
  assertEquals(isOriginAllowed('https://evil.example.com', allowed), false);
  assertEquals(isOriginAllowed('https://evil.example.com', ''), false);

  const okHeaders = buildCorsHeaders('https://app.example.com', allowed);
  assertEquals(okHeaders['Access-Control-Allow-Origin'], 'https://app.example.com');
  assertEquals(okHeaders['Vary'], 'Origin');

  const blockedHeaders = buildCorsHeaders('https://evil.example.com', allowed);
  assertEquals(blockedHeaders['Access-Control-Allow-Origin'], undefined);
});

Deno.test('createRateLimiter membatasi burst per user dan reset setelah jendela lewat', () => {
  let now = 1_000;
  const limiter = createRateLimiter({ maxRequests: 2, windowMs: 10_000, now: () => now });

  assertEquals(limiter.check('user-a').allowed, true);
  now = 2_000;
  assertEquals(limiter.check('user-a').allowed, true);
  now = 3_000;
  const blocked = limiter.check('user-a');
  assertEquals(blocked.allowed, false);
  assertEquals(blocked.retryAfterSec, 8);

  // User lain tidak ikut terblokir.
  assertEquals(limiter.check('user-b').allowed, true);

  // Setelah jendela lewat, user-a bisa mengirim lagi.
  now = 11_001;
  assertEquals(limiter.check('user-a').allowed, true);
});
