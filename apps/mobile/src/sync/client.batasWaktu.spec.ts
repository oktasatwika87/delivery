/**
 * Aturan yang sama untuk semua permintaan berbatas waktu di client.ts:
 * alamat dan isinya, batas 8 detik, 401, galat jaringan, dan jawaban 500.
 */

type Klien = typeof import('./client');

/** Cara satu fungsi berakhir kalau permintaannya gagal. */
type Akhir = 'melempar' | 'hasil kosong' | 'diam';

interface Kasus {
  nama: string;
  panggil: (klien: Klien) => Promise<unknown>;
  alamat: string;
  metode?: string;
  isi?: unknown;
  habisWaktu: Akhir;
  /** Galat 500 berjenis ApiError yang membawa status dan code. */
  apiError: boolean;
  /** Awal pesan galat 500 yang ditulis sendiri. Galatnya tidak membawa code. */
  pesanGagal?: string;
}

const DASAR = 'http://localhost:3000';

const PESAN = {
  id: 'p-1',
  roomId: 'o-1',
  body: 'halo',
  clientCreatedAt: '2026-12-24T00:00:00.000Z',
};

const ORDER_BARU = {
  id: '7b0c3f52-4c0e-4d8e-9a55-2f1f6f0f7a01',
  items: [{ productId: 'item-1', name: 'Nasi', quantity: 1, unitPriceCents: 15000 }],
  deliveryAddress: {
    recipientName: 'Budi',
    phone: '081234567890',
    street: 'Jl. Merdeka No. 1',
    city: 'Denpasar',
    postalCode: '80111',
  },
};

const KASUS: Kasus[] = [
  {
    nama: 'pushBatch',
    panggil: (k) => k.pushBatch({ deviceId: 'hp-1', userId: 'u-1', sinceCursor: null, records: [] }),
    alamat: '/sync/push',
    metode: 'POST',
    isi: { deviceId: 'hp-1', userId: 'u-1', sinceCursor: null, records: [] },
    habisWaktu: 'hasil kosong',
    apiError: false,
  },
  {
    nama: 'pullBatch',
    panggil: (k) => k.pullBatch('hp-1', 'kursor', ['o-1']),
    alamat: '/sync/pull?deviceId=hp-1&since=kursor&heldOrderIds=o-1',
    habisWaktu: 'hasil kosong',
    apiError: false,
  },
  {
    nama: 'fetchAvailableOrders',
    panggil: (k) => k.fetchAvailableOrders(20),
    alamat: '/orders/available?take=20',
    habisWaktu: 'melempar',
    apiError: false,
  },
  {
    nama: 'getOrderById',
    panggil: (k) => k.getOrderById('o-1'),
    alamat: '/orders/o-1',
    habisWaktu: 'melempar',
    apiError: false,
  },
  {
    nama: 'rejectOrder',
    panggil: (k) => k.rejectOrder('o-1', 3),
    alamat: '/orders/o-1/reject',
    metode: 'POST',
    isi: { version: 3 },
    habisWaktu: 'melempar',
    apiError: true,
  },
  {
    nama: 'cancelOrder',
    panggil: (k) => k.cancelOrder('o-1', 3, 'ban bocor'),
    alamat: '/orders/o-1/cancel',
    metode: 'POST',
    isi: { version: 3, reason: 'ban bocor' },
    habisWaktu: 'melempar',
    apiError: true,
  },
  {
    nama: 'acceptOrder',
    panggil: (k) => k.acceptOrder('o-1', 3),
    alamat: '/orders/o-1/accept',
    metode: 'POST',
    isi: { version: 3 },
    habisWaktu: 'melempar',
    apiError: true,
  },
  {
    nama: 'requestNewDriver',
    panggil: (k) => k.requestNewDriver('o-1', 3),
    alamat: '/orders/o-1/request-new-driver',
    metode: 'POST',
    isi: { version: 3 },
    habisWaktu: 'melempar',
    apiError: true,
  },
  {
    nama: 'collectCodOrder',
    panggil: (k) => k.collectCodOrder('o-1', 5000, 'cod:kunci'),
    alamat: '/payments/o-1/collect-cod',
    metode: 'POST',
    isi: { amountCents: 5000, idempotencyKey: 'cod:kunci' },
    habisWaktu: 'melempar',
    apiError: true,
  },
  {
    nama: 'flagOrphanedCod',
    panggil: (k) => k.flagOrphanedCod('o-1', 5000, 'cod:kunci'),
    alamat: '/payments/o-1/flag-orphaned',
    metode: 'POST',
    isi: { amountCents: 5000, idempotencyKey: 'cod:kunci' },
    habisWaktu: 'diam',
    apiError: false,
  },
  {
    nama: 'updateOrderStatus',
    panggil: (k) => k.updateOrderStatus('o-1', 'DELIVERED', 3),
    alamat: '/orders/o-1/status',
    metode: 'PATCH',
    isi: { status: 'DELIVERED', version: 3 },
    habisWaktu: 'melempar',
    apiError: true,
  },
  {
    nama: 'sendChatMessage',
    panggil: (k) => k.sendChatMessage(PESAN),
    alamat: '/chat/messages',
    metode: 'POST',
    isi: PESAN,
    habisWaktu: 'melempar',
    apiError: true,
  },
  {
    nama: 'createOrder',
    panggil: (k) => k.createOrder(ORDER_BARU),
    alamat: '/orders',
    metode: 'POST',
    isi: ORDER_BARU,
    habisWaktu: 'melempar',
    apiError: true,
    pesanGagal: 'Gagal membuat order: 500',
  },
];

const AKUN_BARU = {
  phone: '081234567890',
  password: 'rahasia12',
  name: 'Budi',
  role: 'DRIVER' as const,
};

/** Tiruan fetch yang tidak pernah menjawab, dan menolak kalau dibatalkan. */
function fetchMenggantung(_alamat: string, opsi: { signal?: AbortSignal }): Promise<never> {
  return new Promise((_selesai, gagal) => {
    opsi.signal?.addEventListener('abort', () => {
      const galat = new Error('dibatalkan');
      galat.name = 'AbortError';
      gagal(galat);
    });
  });
}

describe.each(KASUS)('$nama', (kasus) => {
  const fetchAsli = globalThis.fetch;
  let mockFetch: jest.Mock;
  let klien: Klien;
  let peringatan: jest.SpyInstance;
  let kejadian: jest.Mock;

  beforeEach(() => {
    jest.resetModules();
    jest.useFakeTimers();
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue('token-uji'),
    }));
    mockFetch = jest.fn();
    globalThis.fetch = mockFetch;
    klien = jest.requireActual<Klien>('./client');
    kejadian = jest.fn();
    jest
      .requireActual<typeof import('./syncEvents')>('./syncEvents')
      .syncEvents.on('auth-expired', kejadian);
    peringatan = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    globalThis.fetch = fetchAsli;
    jest.restoreAllMocks();
    jest.resetModules();
  });

  it('sukses: alamat, metode, dan isi benar, pewaktunya dilepas', async () => {
    const jawaban = { ok: 'ya' };
    mockFetch.mockResolvedValue({ status: 200, ok: true, json: () => Promise.resolve(jawaban) });

    const hasil = await kasus.panggil(klien);

    expect(hasil).toEqual(kasus.habisWaktu === 'diam' ? undefined : jawaban);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [alamat, opsi] = mockFetch.mock.calls[0];
    expect(alamat).toBe(`${DASAR}${kasus.alamat}`);
    expect(opsi.method).toBe(kasus.metode);
    expect(opsi.body === undefined ? undefined : JSON.parse(opsi.body)).toEqual(kasus.isi);
    expect(opsi.headers.Authorization).toBe('Bearer token-uji');
    expect(opsi.signal.aborted).toBe(false);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('habis waktu tepat di 8 detik', async () => {
    mockFetch.mockImplementation(fetchMenggantung);

    const akhir = kasus.panggil(klien).then(
      (hasil) => ({ hasil }),
      (galat: Error) => ({ galat: galat.name }),
    );
    await jest.advanceTimersByTimeAsync(7999);
    expect(mockFetch.mock.calls[0][1].signal.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);

    const selesai = await akhir;
    if (kasus.habisWaktu === 'melempar') {
      expect(selesai).toEqual({ galat: 'AbortError' });
    } else if (kasus.nama === 'pushBatch') {
      expect(selesai).toEqual({ hasil: { acks: [], pullDelta: undefined } });
    } else if (kasus.nama === 'pullBatch') {
      expect(selesai).toEqual({
        hasil: { nextCursor: null, records: [], serverTime: expect.any(String) },
      });
    } else {
      expect(selesai).toEqual({ hasil: undefined });
    }
    expect(peringatan).toHaveBeenCalledTimes(1);
    expect(peringatan.mock.calls[0][0]).toContain(`[${kasus.nama}] Request aborted due to 8s timeout`);
  });

  it('401: auth-expired sekali, galatnya UnauthorizedError', async () => {
    mockFetch.mockResolvedValue({ status: 401, ok: false, text: () => Promise.resolve('') });

    const akhir = kasus.panggil(klien);
    if (kasus.habisWaktu === 'diam') {
      await expect(akhir).resolves.toBeUndefined();
    } else {
      await expect(akhir).rejects.toBeInstanceOf(klien.UnauthorizedError);
    }

    expect(kejadian).toHaveBeenCalledTimes(1);
    expect(kejadian).toHaveBeenCalledWith({ source: 'http', token: 'token-uji' });
    expect(jest.getTimerCount()).toBe(0);
  });

  it('galat jaringan diteruskan apa adanya', async () => {
    const galat = new TypeError('Network request failed');
    mockFetch.mockRejectedValue(galat);

    const akhir = kasus.panggil(klien);
    if (kasus.habisWaktu === 'diam') {
      await expect(akhir).resolves.toBeUndefined();
      expect(peringatan).toHaveBeenCalledTimes(1);
    } else {
      await expect(akhir).rejects.toBe(galat);
      expect(peringatan).not.toHaveBeenCalled();
    }
    expect(jest.getTimerCount()).toBe(0);
  });

  it('500: galatnya menyebut nama fungsi dan status', async () => {
    mockFetch.mockResolvedValue({
      status: 500,
      ok: false,
      text: () => Promise.resolve('{"code":"RUSAK"}'),
    });

    const akhir = kasus.panggil(klien);
    if (kasus.habisWaktu === 'diam') {
      await expect(akhir).resolves.toBeUndefined();
      return;
    }
    const galat = await akhir.then(
      () => null,
      (err: unknown) => err,
    );
    expect(galat).toBeInstanceOf(Error);
    expect(String(galat)).toContain(kasus.pesanGagal ?? `${kasus.nama} failed: 500`);
    expect(galat instanceof klien.ApiError).toBe(kasus.apiError);
    if (galat instanceof klien.ApiError) {
      expect(galat.status).toBe(500);
      expect(galat.code).toBe(kasus.pesanGagal === undefined ? 'RUSAK' : undefined);
    }
  });
});

describe.each([
  {
    nama: 'login',
    panggil: (k: Klien) => k.login('081234567890', 'rahasia12'),
    alamat: '/auth/login',
    isi: { phone: '081234567890', password: 'rahasia12' },
  },
  {
    nama: 'register',
    panggil: (k: Klien) => k.register(AKUN_BARU),
    alamat: '/auth/register',
    isi: AKUN_BARU,
  },
])('$nama', ({ nama, panggil, alamat, isi }) => {
  const fetchAsli = globalThis.fetch;
  let mockFetch: jest.Mock;
  let klien: Klien;
  let peringatan: jest.SpyInstance;

  beforeEach(() => {
    jest.resetModules();
    jest.useFakeTimers();
    // Token lama masih tersimpan, tapi tidak boleh ikut dikirim.
    jest.doMock('./session', () => ({
      getCurrentToken: jest.fn().mockResolvedValue('token-lama'),
    }));
    mockFetch = jest.fn();
    globalThis.fetch = mockFetch;
    klien = jest.requireActual<Klien>('./client');
    peringatan = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    globalThis.fetch = fetchAsli;
    jest.restoreAllMocks();
    jest.resetModules();
  });

  it('sukses: alamat dan isi benar, tanpa token, pewaktunya dilepas', async () => {
    const jawaban = { token: 't', user: {} };
    mockFetch.mockResolvedValue({ status: 200, ok: true, json: () => Promise.resolve(jawaban) });

    await expect(panggil(klien)).resolves.toEqual(jawaban);

    const [tujuan, opsi] = mockFetch.mock.calls[0];
    expect(tujuan).toBe(`${DASAR}${alamat}`);
    expect(JSON.parse(opsi.body)).toEqual(isi);
    expect(opsi.headers.Authorization).toBeUndefined();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('habis waktu tepat di 8 detik, isi kiriman tidak masuk log', async () => {
    mockFetch.mockImplementation(fetchMenggantung);
    let akhir = 'menunggu';
    panggil(klien).then(
      () => { akhir = 'selesai'; },
      (galat: Error) => { akhir = galat.name; },
    );

    await jest.advanceTimersByTimeAsync(7999);
    expect(akhir).toBe('menunggu');
    await jest.advanceTimersByTimeAsync(1);

    expect(akhir).toBe('AbortError');
    expect(peringatan.mock.calls).toEqual([[`[${nama}] Request aborted due to 8s timeout`]]);
  });

  it('401: tidak memancarkan auth-expired', async () => {
    const kejadian = jest.fn();
    jest
      .requireActual<typeof import('./syncEvents')>('./syncEvents')
      .syncEvents.on('auth-expired', kejadian);
    mockFetch.mockResolvedValue({ status: 401, ok: false, text: () => Promise.resolve('') });

    await expect(panggil(klien)).rejects.not.toBeInstanceOf(klien.UnauthorizedError);

    expect(kejadian).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });
});
