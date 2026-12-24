/**
 * Laporan COD yatim ke server: dicoba terus sampai diterima, dan hasilnya
 * tercatat di status aksinya. Memakai database Loki dan client.ts sungguhan,
 * yang ditiru cuma fetch.
 */

import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel } from '../db/models/PendingActionModel';
import { drainPendingActions } from './outbox';

jest.mock('./session', () => ({
  getCurrentUserId: () => Promise.resolve('driver-1'),
  getCurrentToken: () => Promise.resolve('token-uji'),
}));
jest.mock('./coordinator', () => ({ syncCoordinator: { pullNow: () => Promise.resolve(null) } }));
jest.mock('../db', () => ({ database: {} })); // adapter SQLite tidak bisa dimuat di Jest.

type Jawaban = () => Promise<unknown>;

const balas = (status: number, isi: object = {}): Jawaban => () =>
  Promise.resolve({
    status,
    ok: status < 400,
    json: () => Promise.resolve(isi),
    text: () => Promise.resolve(JSON.stringify(isi)),
  });
const diterima = balas(201);
const bukanMilik = balas(403, { code: 'ORDER_NOT_ASSIGNED' });
const putus: Jawaban = () => Promise.reject(new TypeError('Network request failed'));
const habisWaktu: Jawaban = () =>
  Promise.reject(Object.assign(new Error('dibatalkan'), { name: 'AbortError' }));

const fetchAsli = globalThis.fetch;
let db: Database;
let jawabCod: Jawaban;
let jawabLaporan: (orderId: string) => Jawaban;
let laporan: Array<{ orderId: string; isi: unknown }>;

beforeEach(() => {
  db = new Database({
    adapter: new LokiJSAdapter({
      schema,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      onSetUpError: (e: Error) => {
        throw e;
      },
    }),
    modelClasses: [OrderModel, PaymentModel, PendingActionModel],
  });
  laporan = [];
  jawabCod = bukanMilik;
  jawabLaporan = () => diterima;
  globalThis.fetch = jest.fn((alamat: string, opsi: { body: string }) => {
    const [, orderId, aksi] = /\/payments\/([^/]+)\/(.+)$/.exec(alamat) ?? [];
    if (aksi !== 'flag-orphaned') return jawabCod();
    laporan.push({ orderId, isi: JSON.parse(opsi.body) });
    return jawabLaporan(orderId)();
  }) as jest.Mock;
  for (const cara of ['log', 'warn', 'error'] as const) {
    jest.spyOn(console, cara).mockImplementation(() => {});
  }
});

afterEach(() => {
  globalThis.fetch = fetchAsli;
  jest.restoreAllMocks();
});

async function isiCod(
  orderId: string,
  status = 'orphaned_needs_review',
  dibuat = 1000,
): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<PendingActionModel>('pending_actions').prepareCreateFromDirtyRaw({
        id: `cod-${orderId}`,
        _status: 'synced',
        _changed: '',
        action_type: 'collect_cod',
        target_order_id: orderId,
        expected_version: 0,
        idempotency_key: `cod:${orderId}`,
        payload_json: '{"amountCents":25000}',
        status,
        created_at: dibuat,
        updated_at: dibuat,
      }),
    );
  });
}

async function statusAksi(): Promise<Record<string, unknown>> {
  const semua = await db.get<PendingActionModel>('pending_actions').query().fetch();
  return Object.fromEntries(
    semua.map((aksi) => [aksi._getRaw('target_order_id'), aksi._getRaw('status')]),
  );
}

it('COD yang baru jadi yatim dilaporkan di putaran yang sama', async () => {
  await isiCod('o-1', 'pending');

  const hasil = await drainPendingActions(db);

  expect(hasil.map((h) => h.status)).toEqual(['orphaned']);
  expect(laporan).toEqual([
    { orderId: 'o-1', isi: { amountCents: 25000, idempotencyKey: 'cod:o-1' } },
  ]);
  expect(await statusAksi()).toEqual({ 'o-1': 'orphaned_reported' });
});

it.each([
  ['jaringan putus', putus],
  ['habis waktu', habisWaktu],
  ['401', balas(401)],
  ['408', balas(408)],
  ['429', balas(429)],
  ['500', balas(500)],
])('laporan gagal karena %s: dikirim lagi sampai diterima, lalu berhenti', async (_nama, gagal) => {
  await isiCod('o-1', 'pending');
  jawabLaporan = () => gagal;
  await drainPendingActions(db);
  await drainPendingActions(db);
  expect(await statusAksi()).toEqual({ 'o-1': 'orphaned_needs_review' });
  expect(laporan).toHaveLength(2);

  jawabLaporan = () => diterima;
  await drainPendingActions(db);
  await drainPendingActions(db);

  expect(await statusAksi()).toEqual({ 'o-1': 'orphaned_reported' });
  expect(laporan).toHaveLength(3);
  // Kuncinya selalu sama, supaya server tahu ini laporan yang sama.
  expect(new Set(laporan.map((l) => JSON.stringify(l.isi))).size).toBe(1);
});

it.each([400, 403, 404, 409])('laporan ditolak %i: dicatat ditolak, tidak dikirim lagi', async (status) => {
  await isiCod('o-1');
  jawabLaporan = () => balas(status);

  await drainPendingActions(db);
  await drainPendingActions(db);

  expect(await statusAksi()).toEqual({ 'o-1': 'orphaned_report_rejected' });
  expect(laporan).toHaveLength(1);
});

it('satu laporan kena 500 atau ditolak: laporan lain tetap dikirim, yang lama dulu', async () => {
  await isiCod('o-3', undefined, 3000);
  await isiCod('o-1', undefined, 1000);
  await isiCod('o-2', undefined, 2000);
  jawabLaporan = (id) => ({ 'o-1': balas(500), 'o-2': balas(404) })[id] ?? diterima;

  await drainPendingActions(db);

  expect(laporan.map((l) => l.orderId)).toEqual(['o-1', 'o-2', 'o-3']);
  expect(await statusAksi()).toEqual({
    'o-1': 'orphaned_needs_review',
    'o-2': 'orphaned_report_rejected',
    'o-3': 'orphaned_reported',
  });
});

it.each([
  ['jaringan putus', putus],
  ['401', balas(401)],
])('laporan pertama gagal karena %s: sisanya menunggu putaran berikutnya', async (_nama, gagal) => {
  await isiCod('o-1');
  await isiCod('o-2');
  jawabLaporan = () => gagal;

  await drainPendingActions(db);

  expect(laporan).toHaveLength(1);
});

it('kiriman aksi berhenti karena jaringan putus: laporan tidak dicoba di putaran itu', async () => {
  await isiCod('o-1');
  await isiCod('o-2', 'pending');
  jawabCod = putus;

  await drainPendingActions(db);

  expect(laporan).toHaveLength(0);
  expect(await statusAksi()).toEqual({ 'o-1': 'orphaned_needs_review', 'o-2': 'pending' });
});
