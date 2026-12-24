/**
 * Tests untuk sync/client.ts API functions.
 */

import type { Order } from '@delivery/shared';

// Import module under test (top-level import for jest)
import * as clientModule from './client';
import * as syncEventsModule from './syncEvents';

describe('pullBatch dengan heldOrderIds', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = jest.fn();
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue('test-token'),
    }));
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.clearAllMocks();
    jest.resetModules();
  });

  it('tidak mengirim parameter heldOrderIds ketika daftar kosong', async () => {
    const { pullBatch } = clientModule;
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      ok: true,
      json: () => Promise.resolve({ nextCursor: null, records: [], serverTime: new Date().toISOString() }),
    });

    await pullBatch('device-1', null, []);

    const url = (globalThis.fetch as jest.Mock).mock.calls[0][0] as string;
    expect(url).not.toContain('heldOrderIds');
  });

  it('mengirim heldOrderIds hasil encodeURIComponent ketika daftar berisi id', async () => {
    const { pullBatch } = clientModule;
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      ok: true,
      json: () => Promise.resolve({ nextCursor: null, records: [], serverTime: new Date().toISOString() }),
    });

    await pullBatch('device-1', null, ['order-1', 'order-2']);

    const url = (globalThis.fetch as jest.Mock).mock.calls[0][0] as string;
    expect(url).toContain('heldOrderIds=order-1%2Corder-2');
  });
});

describe('createOrder', () => {
  const ID_ORDER = '7b0c3f52-4c0e-4d8e-9a55-2f1f6f0f7a01';
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = jest.fn();
    // Mock getCurrentToken untuk return token test
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue('test-token'),
    }));
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.clearAllMocks();
    jest.resetModules();
  });

  it('201: sukses buat order, return parsed Order', async () => {
    const { createOrder } = clientModule;

    const mockOrder: Order = {
      id: 'order-123',
      customerId: 'user-456',
      status: 'PENDING',
      items: [
        { id: 'item-1', productId: 'prod-1', name: 'Nasi Goreng', quantity: 2, unitPriceCents: 25000 },
      ],
      deliveryAddress: {
        recipientName: 'Budi',
        phone: '081234567890',
        street: 'Jl. Merdeka No. 1',
        city: 'Jakarta',
        postalCode: '10110',
      },
      totalCents: 50000,
      currency: 'IDR',
      version: 1,
      createdAt: '2026-08-30T00:00:00.000Z',
      updatedAt: '2026-08-30T00:00:00.000Z',
    };

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 201,
      ok: true,
      json: () => Promise.resolve(mockOrder),
    });

    const input = {
      id: ID_ORDER,
      items: [
        { productId: 'prod-1', name: 'Nasi Goreng', quantity: 2, unitPriceCents: 25000 },
      ],
      deliveryAddress: {
        recipientName: 'Budi',
        phone: '081234567890',
        street: 'Jl. Merdeka No. 1',
        city: 'Jakarta',
        postalCode: '10110',
      },
    };

    const result = await createOrder(input);

    expect(result).toEqual(mockOrder);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:3000/orders',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(input),
      })
    );
  });

  it('throw error dengan pesan jelas saat 4xx', async () => {
    const { createOrder } = clientModule;

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 403,
      ok: false,
      text: () => Promise.resolve('Only customers can create orders'),
    });

    const input = {
      id: ID_ORDER,
      items: [{ productId: 'p1', name: 'Item', quantity: 1, unitPriceCents: 10000 }],
      deliveryAddress: { recipientName: 'X', phone: '0', street: 'Y', city: 'Z', postalCode: '0' },
    };

    await expect(createOrder(input)).rejects.toThrow('Gagal membuat order: 403 - Only customers can create orders');
  });

  it('throw error dengan pesan jelas saat 5xx', async () => {
    const { createOrder } = clientModule;

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 500,
      ok: false,
      text: () => Promise.resolve('Internal Server Error'),
    });

    const input = {
      id: ID_ORDER,
      items: [{ productId: 'p1', name: 'Item', quantity: 1, unitPriceCents: 10000 }],
      deliveryAddress: { recipientName: 'X', phone: '0', street: 'Y', city: 'Z', postalCode: '0' },
    };

    await expect(createOrder(input)).rejects.toThrow('Gagal membuat order: 500 - Internal Server Error');
  });

  it('403: galat berjenis ApiError dengan status 403', async () => {
    const { createOrder, ApiError } = clientModule;

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 403,
      ok: false,
      text: () => Promise.resolve('Only customers can create orders'),
    });

    const input = {
      id: ID_ORDER,
      items: [{ productId: 'p1', name: 'Item', quantity: 1, unitPriceCents: 10000 }],
      deliveryAddress: { recipientName: 'X', phone: '0', street: 'Y', city: 'Z', postalCode: '0' },
    };

    const galat = createOrder(input);

    await expect(galat).rejects.toBeInstanceOf(ApiError);
    await expect(galat).rejects.toMatchObject({ name: 'ApiError', status: 403 });
  });

  it('500: galat berjenis ApiError dengan status 500', async () => {
    const { createOrder, ApiError } = clientModule;

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 500,
      ok: false,
      text: () => Promise.resolve('Internal Server Error'),
    });

    const input = {
      id: ID_ORDER,
      items: [{ productId: 'p1', name: 'Item', quantity: 1, unitPriceCents: 10000 }],
      deliveryAddress: { recipientName: 'X', phone: '0', street: 'Y', city: 'Z', postalCode: '0' },
    };

    const galat = createOrder(input);

    await expect(galat).rejects.toBeInstanceOf(ApiError);
    await expect(galat).rejects.toMatchObject({ name: 'ApiError', status: 500 });
  });

  it('401: galat tetap UnauthorizedError', async () => {
    const { createOrder, UnauthorizedError } = clientModule;

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 401,
      ok: false,
      text: () => Promise.resolve('Unauthorized'),
    });

    const input = {
      id: ID_ORDER,
      items: [{ productId: 'p1', name: 'Item', quantity: 1, unitPriceCents: 10000 }],
      deliveryAddress: { recipientName: 'X', phone: '0', street: 'Y', city: 'Z', postalCode: '0' },
    };

    await expect(createOrder(input)).rejects.toBeInstanceOf(UnauthorizedError);
  });
});

// 401 dari server harus memicu 'auth-expired' lewat syncEvents dengan token
// yang dipakai untuk request itu. 401 tanpa token, 403, dan 500: tidak ada
// event. Setelah emit, fungsi pemanggil tetap melempar UnauthorizedError.

describe('fetchWithAuth: 401 memicu auth-expired dengan token yang dipakai', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.resetModules();
    globalThis.fetch = jest.fn();
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue('test-token'),
    }));
    jest.doMock('./syncEvents', () => ({
      syncEvents: {
        emit: jest.fn(),
        on: jest.fn(),
        off: jest.fn(),
      },
    }));
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.clearAllMocks();
    jest.resetModules();
  });

  it('getOrderById menerima 401: auth-expired dipancarkan sekali dengan token itu, fungsi melempar UnauthorizedError', async () => {
    const syncEvents = jest.requireMock<typeof import('./syncEvents')>('./syncEvents');
    const { getOrderById, UnauthorizedError } = jest.requireActual<typeof import('./client')>('./client');

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 401,
      ok: false,
      json: () => Promise.reject(new Error('not used')),
    });

    await expect(getOrderById('order-123')).rejects.toBeInstanceOf(UnauthorizedError);

    expect(syncEvents.syncEvents.emit).toHaveBeenCalledTimes(1);
    expect(syncEvents.syncEvents.emit).toHaveBeenCalledWith(
      'auth-expired',
      { source: 'http', token: 'test-token' },
    );
  });

  it('401 tanpa token tersimpan: tidak ada event', async () => {
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue(null),
    }));
    const syncEvents = jest.requireMock<typeof import('./syncEvents')>('./syncEvents');
    const { getOrderById, UnauthorizedError } = jest.requireActual<typeof import('./client')>('./client');

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 401,
      ok: false,
      json: () => Promise.reject(new Error('not used')),
    });

    await expect(getOrderById('order-123')).rejects.toBeInstanceOf(UnauthorizedError);

    expect(syncEvents.syncEvents.emit).not.toHaveBeenCalled();
  });

  it('403: tidak ada event', async () => {
    const syncEvents = jest.requireMock<typeof import('./syncEvents')>('./syncEvents');
    const { getOrderById } = jest.requireActual<typeof import('./client')>('./client');

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 403,
      ok: false,
      text: () => Promise.resolve('forbidden'),
    });

    await expect(getOrderById('order-123')).rejects.toThrow('getOrderById failed: 403');

    expect(syncEvents.syncEvents.emit).not.toHaveBeenCalled();
  });

  it('500: tidak ada event', async () => {
    const syncEvents = jest.requireMock<typeof import('./syncEvents')>('./syncEvents');
    const { getOrderById } = jest.requireActual<typeof import('./client')>('./client');

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 500,
      ok: false,
      text: () => Promise.resolve('server error'),
    });

    await expect(getOrderById('order-123')).rejects.toThrow('getOrderById failed: 500');

    expect(syncEvents.syncEvents.emit).not.toHaveBeenCalled();
  });
});

describe('fetchAvailableOrders: timeout 8 detik', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.resetModules();
    globalThis.fetch = jest.fn();
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue('test-token'),
    }));
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    globalThis.fetch = originalFetch;
    jest.clearAllMocks();
    jest.resetModules();
  });

  it('request dibatalkan timeout: fungsi melempar galat AbortError, bukan daftar kosong', async () => {
    const { fetchAvailableOrders } = jest.requireActual<typeof import('./client')>('./client');

    // Fetch tiruan menolak dengan galat bernama AbortError kalau signal-nya
    // di-abort. Kalau signal sudah di-abort sebelum fetch dipanggil, langsung
    // menolak juga.
    (globalThis.fetch as jest.Mock).mockImplementation(
      (_url: string, options: { signal?: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          const batal = () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          };
          if (options.signal?.aborted) {
            batal();
            return;
          }
          options.signal?.addEventListener('abort', batal);
        }),
    );

    const panggil = fetchAvailableOrders();
    const harapan = expect(panggil).rejects.toMatchObject({ name: 'AbortError' });

    // Beri waktu modul client menyelesaikan await token dan memanggil fetch.
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    jest.advanceTimersByTime(8000);

    await harapan;
  });
});

describe('requestNewDriver', () => {
  const originalFetch = globalThis.fetch;

  const ORDER: Order = {
    id: 'order-123',
    customerId: 'customer-1',
    status: 'ASSIGNED',
    items: [
      { id: 'item-1', productId: 'prod-1', name: 'Nasi Goreng', quantity: 1, unitPriceCents: 25000 },
    ],
    deliveryAddress: {
      recipientName: 'Budi',
      phone: '081234567890',
      street: 'Jl. Merdeka No. 1',
      city: 'Jakarta',
      postalCode: '10110',
    },
    totalCents: 25000,
    currency: 'IDR',
    version: 8,
    createdAt: '2026-08-30T00:00:00.000Z',
    updatedAt: '2026-08-30T00:00:00.000Z',
  };

  function clientBaru(): typeof import('./client') {
    return jest.requireActual<typeof import('./client')>('./client');
  }

  function sebagaiApiError(err: unknown): InstanceType<typeof import('./client').ApiError> {
    const { ApiError } = clientBaru();
    if (err instanceof ApiError) return err;
    throw new Error('galat yang diterima bukan ApiError');
  }

  beforeEach(() => {
    jest.resetModules();
    globalThis.fetch = jest.fn();
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue('test-token'),
    }));
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    globalThis.fetch = originalFetch;
    jest.clearAllMocks();
    jest.resetModules();
  });

  it('POST ke /orders/:id/request-new-driver dengan body { version }', async () => {
    const { requestNewDriver } = clientBaru();

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      ok: true,
      json: () => Promise.resolve(ORDER),
    });

    await requestNewDriver('order-123', 7);

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:3000/orders/order-123/request-new-driver',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ version: 7 }),
      }),
    );
  });

  it('sukses mengembalikan order dari jawaban server', async () => {
    const { requestNewDriver } = clientBaru();

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      ok: true,
      json: () => Promise.resolve(ORDER),
    });

    await expect(requestNewDriver('order-123', 7)).resolves.toEqual(ORDER);
  });

  it('401 melempar UnauthorizedError', async () => {
    const { requestNewDriver, UnauthorizedError } = clientBaru();

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 401,
      ok: false,
      json: () => Promise.reject(new Error('not used')),
    });

    await expect(requestNewDriver('order-123', 7)).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('409 jadi ApiError dengan status dan code dari server', async () => {
    const { requestNewDriver } = clientBaru();

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      status: 409,
      ok: false,
      text: () =>
        Promise.resolve(
          JSON.stringify({ code: 'DRIVER_STILL_REACHABLE', message: 'Driver masih tersambung' }),
        ),
    });

    const galat = await requestNewDriver('order-123', 7).catch((err: unknown) => err);
    const apiError = sebagaiApiError(galat);

    expect(apiError.status).toBe(409);
    expect(apiError.code).toBe('DRIVER_STILL_REACHABLE');
  });

  it('batas waktu 8 detik melempar galat AbortError', async () => {
    const { requestNewDriver } = clientBaru();

    (globalThis.fetch as jest.Mock).mockImplementation(
      (_url: string, options: { signal?: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          const batal = () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          };
          if (options.signal?.aborted) {
            batal();
            return;
          }
          options.signal?.addEventListener('abort', batal);
        }),
    );

    const panggilan = requestNewDriver('order-123', 7);
    const harapan = expect(panggilan).rejects.toMatchObject({ name: 'AbortError' });

    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    jest.advanceTimersByTime(8000);

    await harapan;
  });
});

void syncEventsModule;

describe('pesan galat masuk dan daftar', () => {
  const originalFetch = globalThis.fetch;
  let mockFetch: jest.Mock;

  beforeEach(() => {
    mockFetch = jest.fn();
    globalThis.fetch = mockFetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.clearAllMocks();
  });

  /** Ambil pesan dari galat yang dilempar. */
  function pesanGalat(err: unknown): string {
    if (err instanceof Error) {
      return err.message;
    }
    throw new Error('galat yang diterima bukan Error');
  }

  /** Ambil status dari RegisterError yang dilempar. */
  function statusGalat(err: unknown): number | undefined {
    if (err instanceof clientModule.RegisterError) {
      return err.status;
    }
    return undefined;
  }

  it('login 401 melempar InvalidCredentialsError dengan pesan yang jelas', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 401,
      ok: false,
      json: () => Promise.reject(new Error('not used')),
    });

    const galat = await clientModule.login('0812', 'sandi').catch((err: unknown) => err);

    expect(galat).toBeInstanceOf(clientModule.InvalidCredentialsError);
    expect(pesanGalat(galat)).toBe('Nomor HP atau kata sandi salah');
  });

  it('register 409 memberi pesan nomor sudah terdaftar dan status 409', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 409,
      ok: false,
      text: () => Promise.resolve(JSON.stringify({ message: 'duplicate' })),
    });

    const galat = await clientModule
      .register({ phone: '0812', password: 'sandi', name: 'Budi', role: 'CUSTOMER' })
      .catch((err: unknown) => err);

    expect(galat).toBeInstanceOf(clientModule.RegisterError);
    expect(pesanGalat(galat)).toBe('Nomor HP ini sudah terdaftar');
    expect(statusGalat(galat)).toBe(409);
  });

  it('register 400 dengan message larik memakai elemen pertama', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 400,
      ok: false,
      text: () =>
        Promise.resolve(
          JSON.stringify({ message: ['Nomor HP tidak valid', 'Kata sandi terlalu pendek'] }),
        ),
    });

    const galat = await clientModule
      .register({ phone: '0812', password: 'sandi', name: 'Budi', role: 'CUSTOMER' })
      .catch((err: unknown) => err);

    expect(pesanGalat(galat)).toBe('Nomor HP tidak valid');
    expect(statusGalat(galat)).toBe(400);
  });

  it('register 400 dengan message string memakai pesan itu', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 400,
      ok: false,
      text: () => Promise.resolve(JSON.stringify({ message: 'Format permintaan salah' })),
    });

    const galat = await clientModule
      .register({ phone: '0812', password: 'sandi', name: 'Budi', role: 'CUSTOMER' })
      .catch((err: unknown) => err);

    expect(pesanGalat(galat)).toBe('Format permintaan salah');
    expect(statusGalat(galat)).toBe(400);
  });

  it('register 400 dengan isi bukan JSON memakai pesan umum', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 400,
      ok: false,
      text: () => Promise.resolve('bukan json'),
    });

    const galat = await clientModule
      .register({ phone: '0812', password: 'sandi', name: 'Budi', role: 'CUSTOMER' })
      .catch((err: unknown) => err);

    expect(pesanGalat(galat)).toBe('Pendaftaran gagal. Coba lagi.');
    expect(statusGalat(galat)).toBe(400);
  });

  it('register 400 dengan message larik tanpa teks memakai pesan umum', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 400,
      ok: false,
      text: () => Promise.resolve(JSON.stringify({ message: [''] })),
    });

    const galat = await clientModule
      .register({ phone: '0812', password: 'sandi', name: 'Budi', role: 'CUSTOMER' })
      .catch((err: unknown) => err);

    expect(pesanGalat(galat)).toBe('Pendaftaran gagal. Coba lagi.');
    expect(statusGalat(galat)).toBe(400);
  });

  it('register 500 memakai pesan umum dengan status 500', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 500,
      ok: false,
      text: () => Promise.resolve('server error'),
    });

    const galat = await clientModule
      .register({ phone: '0812', password: 'sandi', name: 'Budi', role: 'CUSTOMER' })
      .catch((err: unknown) => err);

    expect(galat).toBeInstanceOf(clientModule.RegisterError);
    expect(pesanGalat(galat)).toBe('Pendaftaran gagal. Coba lagi.');
    expect(statusGalat(galat)).toBe(500);
  });

  it('register sukses mengembalikan jawaban server', async () => {
    const jawaban = {
      token: 'token-1',
      user: { id: 'user-1', role: 'CUSTOMER', name: 'Budi', phone: '0812' },
    };
    mockFetch.mockResolvedValueOnce({
      status: 201,
      ok: true,
      json: () => Promise.resolve(jawaban),
    });

    await expect(
      clientModule.register({ phone: '0812', password: 'sandi', name: 'Budi', role: 'CUSTOMER' }),
    ).resolves.toEqual(jawaban);
  });
});

describe('log tidak memuat token dan isi pesan', () => {
  const originalFetch = globalThis.fetch;
  const TOKEN = 'token-rahasia-0123456789-abcdef';
  const pesan = {
    id: 'pesan-1',
    roomId: 'ruang-1',
    body: 'teks yang dikirim',
    clientCreatedAt: '2026-12-22T00:00:00.000Z',
  };
  const jawaban = {
    ...pesan,
    senderId: 'user-1',
    body: 'teks dari server',
    status: 'SENT',
    serverCreatedAt: '2026-12-22T00:00:01.000Z',
    version: 1,
  };
  let mockFetch: jest.Mock;
  let catatan: string[];

  beforeEach(() => {
    jest.resetModules();
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue(TOKEN),
    }));
    mockFetch = jest.fn().mockResolvedValue({
      status: 201,
      ok: true,
      json: () => Promise.resolve(jawaban),
    });
    globalThis.fetch = mockFetch;
    catatan = [];
    for (const cara of ['log', 'info', 'debug', 'warn', 'error'] as const) {
      jest.spyOn(console, cara).mockImplementation((...isi: unknown[]) => {
        catatan.push(JSON.stringify(isi));
      });
    }
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
    jest.resetModules();
  });

  /** Kirim satu pesan, lalu kembalikan semua yang tercatat di log. */
  async function kirimLaluBacaLog(): Promise<string> {
    const { sendChatMessage } = jest.requireActual<typeof import('./client')>('./client');
    await expect(sendChatMessage(pesan)).resolves.toEqual(jawaban);
    return catatan.join('\n');
  }

  it('token terkirim di header, tetapi awalannya tidak ada di log', async () => {
    const log = await kirimLaluBacaLog();

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/chat/messages'),
      expect.objectContaining({
        body: JSON.stringify(pesan),
        headers: expect.objectContaining({ Authorization: `Bearer ${TOKEN}` }),
      }),
    );
    expect(log).not.toContain(TOKEN.substring(0, 8));
  });

  it('isi pesan yang dikirim tidak ada di log', async () => {
    expect(await kirimLaluBacaLog()).not.toContain(pesan.body);
  });

  it('isi pesan di jawaban server tidak ada di log', async () => {
    expect(await kirimLaluBacaLog()).not.toContain(jawaban.body);
  });
});
