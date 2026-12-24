/**
 * Tes COD yatim di detail order: keterangan sampai mana laporannya, dan tombol
 * untuk menandai uangnya sudah diserahkan.
 *
 * Layar asli di atas database Loki asli. Yang ditiru cuma jaringan, navigasi,
 * dan modul native.
 */

import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel } from '../db/models/PendingActionModel';
import { tandaiCodDiserahkan } from '../sync/outbox';
import { OrderDetailScreen } from './OrderDetailScreen';
import { releasedOrdersQuery } from './ReleasedOrdersNotice';

jest.mock('../map/networkMonitor', () => ({
  networkMonitor: { getStatus: () => 'online', subscribe: () => () => {} },
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() }),
  useRoute: () => ({ params: { orderId: 'order-1' } }),
}));
jest.mock('../sync/session', () => ({
  getCurrentUserId: jest.fn().mockResolvedValue('driver-1'),
  getCurrentToken: jest.fn().mockResolvedValue(null),
}));
jest.mock('../haptics', () => ({ hapticDelivered: jest.fn() }));
jest.mock('../db', () => ({ database: {} })); // adapter SQLite tidak bisa dimuat di Jest.
jest.mock('@nozbe/watermelondb/react', () => ({ withDatabase: (C: unknown) => C }));

let db: Database;

beforeEach(async () => {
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
  await db.write(async () => {
    await db.batch(
      db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
        id: 'order-1',
        _status: 'synced',
        _changed: '',
        driver_id: null,
        status: 'OUT_FOR_DELIVERY',
        items_json: '[]',
        address_json: '{}',
        total_cents: 5000,
        currency: 'IDR',
        server_version: 3,
        last_conflict_reason: 'released',
        last_conflict_at: Date.now() - 60_000,
        created_at: 1_600_000_000_000,
        updated_at: 1_600_000_000_000,
      }),
    );
  });
});

async function isiCod(status: string): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<PendingActionModel>('pending_actions').prepareCreateFromDirtyRaw({
        id: 'aksi-cod',
        _status: 'synced',
        _changed: '',
        action_type: 'collect_cod',
        target_order_id: 'order-1',
        payload_json: '{"amountCents":5000}',
        status,
        created_at: Date.now(),
        updated_at: Date.now(),
      }),
    );
  });
}

// Beri waktu tulisan database dan kiriman ulangnya selesai.
async function tunggu(): Promise<void> {
  await act(async () => {
    await new Promise((selesai) => setTimeout(selesai, 30));
  });
}

async function bukaLayar() {
  const layar = render(
    <OrderDetailScreen
      {...({ database: db } as React.ComponentProps<typeof OrderDetailScreen>)}
    />,
  );
  await waitFor(() => expect(layar.getByTestId('isi-detail')).toBeTruthy());
  await tunggu();
  return layar;
}

test.each([
  ['orphaned_needs_review', /belum sampai ke server dan akan dikirim lagi/],
  ['orphaned_reported', /Laporannya sudah tercatat di server/],
  ['orphaned_report_rejected', /ditolak server, jadi ceritakan kejadiannya ke support/],
])('COD %s: banner menyebut keadaan laporannya', async (status, keterangan) => {
  await isiCod(status);
  const layar = await bukaLayar();

  expect(layar.getByText(/Simpan uangnya dan hubungi support/)).toBeTruthy();
  expect(layar.getByText(keterangan)).toBeTruthy();
});

const TOMBOL = 'Uang sudah diserahkan';
const JAM_ORDER = 1_600_000_000_000;

function sisaAksi(): Promise<number> {
  return db.get('pending_actions').query().fetchCount();
}

/** Id order di kotak order lepas saat ini. */
async function isiKotak(): Promise<string[]> {
  let isi: string[] = [];
  const langganan = releasedOrdersQuery(db).subscribe((baris) => {
    isi = baris.map((order) => order.id);
  });
  await tunggu();
  langganan.unsubscribe();
  return isi;
}

async function ubahOrder(kolom: Record<string, string | null>): Promise<void> {
  const order = await db.get<OrderModel>('orders').find('order-1');
  await db.write(async () => {
    await order.update((r) => {
      for (const [nama, nilai] of Object.entries(kolom)) r._setRaw(nama, nilai);
    });
  });
}

test.each(['orphaned_reported', 'orphaned_report_rejected'])(
  'COD %s: ditandai diserahkan, catatannya hilang dan ordernya keluar dari kotak',
  async (status) => {
    await isiCod(status);
    const layar = await bukaLayar();
    expect(await isiKotak()).toEqual(['order-1']);

    fireEvent.press(layar.getByLabelText(TOMBOL));
    await tunggu();
    expect(layar.getByText(/^Uang .*5\.000.* sudah diserahkan\?$/)).toBeTruthy();
    expect(await sisaAksi()).toBe(1);

    fireEvent.press(layar.getByLabelText('Ya, sudah'));
    await tunggu();

    expect(await sisaAksi()).toBe(0);
    expect(layar.queryByText(/Simpan uangnya/)).toBeNull();
    expect(await isiKotak()).toEqual([]);
    // Yang berubah cuma catatan konfliknya, jam dan tanda sinkron tetap.
    const order = await db.get<OrderModel>('orders').find('order-1');
    expect(order._raw).toMatchObject({
      last_conflict_reason: null,
      updated_at: JAM_ORDER,
      _status: 'synced',
      _changed: '',
    });
  },
);

test('Tidak di lembar: catatannya tetap ada', async () => {
  await isiCod('orphaned_reported');
  const layar = await bukaLayar();
  fireEvent.press(layar.getByLabelText(TOMBOL));
  await tunggu();
  fireEvent.press(layar.getByLabelText('Tidak'));
  await tunggu();

  expect(await sisaAksi()).toBe(1);
  expect(await isiKotak()).toEqual(['order-1']);
});

test('laporan belum sampai: tombolnya tidak ada, muncul begitu laporannya sampai', async () => {
  await isiCod('orphaned_needs_review');
  const layar = await bukaLayar();
  expect(layar.queryByLabelText(TOMBOL)).toBeNull();

  const aksi = await db.get<PendingActionModel>('pending_actions').find('aksi-cod');
  await db.write(async () => {
    await aksi.update((r) => {
      r._setRaw('status', 'orphaned_reported');
    });
  });
  await tunggu();

  expect(layar.getByLabelText(TOMBOL)).toBeTruthy();
});

test.each(['pending', 'syncing', 'failed', 'orphaned_needs_review'])(
  'aksi COD %s tidak bisa dihapus lewat jalan ini',
  async (status) => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await isiCod(status);
    await tandaiCodDiserahkan('aksi-cod', db);
    expect(await sisaAksi()).toBe(1);
    jest.restoreAllMocks();
  },
);

test('catatan konflik selain order lepas tidak ikut ditutup', async () => {
  await ubahOrder({ driver_id: 'driver-1', last_conflict_reason: 'cancelled-by-server' });
  await isiCod('orphaned_reported');
  await tandaiCodDiserahkan('aksi-cod', db);

  expect(await sisaAksi()).toBe(0);
  const order = await db.get<OrderModel>('orders').find('order-1');
  expect(order._getRaw('last_conflict_reason')).toBe('cancelled-by-server');
});

test('gagal menghapus: driver diberi tahu dan catatannya tetap ada', async () => {
  await isiCod('orphaned_reported');
  const layar = await bukaLayar();
  const galat = jest.spyOn(console, 'error').mockImplementation(() => {});
  const pemberitahuan = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(db, 'write').mockRejectedValue(new Error('disk penuh'));

  fireEvent.press(layar.getByLabelText(TOMBOL));
  await tunggu();
  fireEvent.press(layar.getByLabelText('Ya, sudah'));
  await tunggu();

  expect(galat).toHaveBeenCalled();
  expect(pemberitahuan).toHaveBeenCalledWith('Gagal', 'Catatan COD gagal dihapus. Coba lagi.');
  jest.restoreAllMocks();
  expect(await sisaAksi()).toBe(1);
  expect(layar.getByLabelText(TOMBOL)).toBeTruthy();
});
