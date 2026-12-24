/**
 * Tes menutup banner konflik tersimpan di detail order.
 *
 * Layar asli dipasang di atas database Loki asli, jadi yang diuji termasuk
 * apa yang tersisa di baris order waktu layarnya dibuka lagi. Yang ditiru
 * cuma jaringan, navigasi, dan modul native.
 */

import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { ChatMessageModel } from '../db/models/ChatMessageModel';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel } from '../db/models/PendingActionModel';
import { OrderDetailScreen } from './OrderDetailScreen';

jest.mock('../map/networkMonitor', () => ({
  networkMonitor: {
    getStatus: () => 'online',
    subscribe: () => () => {},
  },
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

const DIUBAH = 1_600_000_000_000;
const TEKS_BATAL = /Pembatalan tidak diproses karena order sudah berubah di server/;
const TEKS_LEPAS = /Order ini sudah tidak ditugaskan ke Anda, biasanya/;
const TEKS_COD = /COD order ini sudah tercatat sebelumnya/;

let db: Database;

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
    modelClasses: [OrderModel, PaymentModel, PendingActionModel, ChatMessageModel],
  });
});

async function isiOrder(kolom: Record<string, unknown> = {}): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
        id: 'order-1',
        _status: 'synced',
        _changed: '',
        customer_id: 'customer-1',
        driver_id: 'driver-1',
        status: 'ASSIGNED',
        items_json: '[]',
        address_json: '{}',
        total_cents: 5000,
        currency: 'IDR',
        server_version: 3,
        failed_sync_attempts: 0,
        last_conflict_reason: 'cancelled-by-server',
        last_conflict_at: Date.now() - 60_000,
        created_at: DIUBAH,
        updated_at: DIUBAH,
        ...kolom,
      }),
    );
  });
}

async function isiAksiCod(status: string): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<PendingActionModel>('pending_actions').prepareCreateFromDirtyRaw({
        id: 'aksi-cod',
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

function ambilOrder(): Promise<OrderModel> {
  return db.get<OrderModel>('orders').find('order-1');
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

// Beri waktu tulisan database dan kiriman ulangnya selesai.
async function tunggu(): Promise<void> {
  await act(async () => {
    await new Promise((selesai) => setTimeout(selesai, 30));
  });
}

test('banner yang ditutup tidak muncul lagi waktu detail dibuka ulang', async () => {
  await isiOrder();
  const layar = await bukaLayar();
  expect(layar.getByText(TEKS_BATAL)).toBeTruthy();

  fireEvent.press(layar.getByLabelText('Tutup'));
  await tunggu();
  expect(layar.queryByText(TEKS_BATAL)).toBeNull();
  layar.unmount();

  const lagi = await bukaLayar();
  expect(lagi.queryByText(TEKS_BATAL)).toBeNull();
});

test('konflik baru tetap tampil walau banner sebelumnya ditutup di layar yang sama', async () => {
  await isiOrder();
  const layar = await bukaLayar();
  fireEvent.press(layar.getByLabelText('Tutup'));
  await tunggu();

  const order = await ambilOrder();
  await db.write(async () => {
    await order.update((r) => {
      r._setRaw('last_conflict_reason', 'cod-already-captured');
      r._setRaw('last_conflict_at', Date.now());
    });
  });
  await tunggu();

  expect(layar.getByText(TEKS_COD)).toBeTruthy();
});

test('menutup banner cuma mengosongkan konfliknya, jam dan tanda sinkron tetap', async () => {
  await isiOrder({ status: 'DELIVERED', last_conflict_reason: 'cod-already-captured' });
  const layar = await bukaLayar();
  fireEvent.press(layar.getByLabelText('Tutup'));
  await tunggu();

  const order = await ambilOrder();
  expect(order._raw).toMatchObject({
    last_conflict_reason: null,
    last_conflict_at: null,
    updated_at: DIUBAH,
    status: 'DELIVERED',
    driver_id: 'driver-1',
    _status: 'synced',
    _changed: '',
  });
});

test('order lepas yang bannernya ditutup ikut hilang dari kotak di layar Order', async () => {
  await isiOrder({ driver_id: null, last_conflict_reason: 'released' });
  const layar = await bukaLayar();
  fireEvent.press(layar.getByLabelText('Tutup'));
  await tunggu();

  expect((await ambilOrder())._getRaw('last_conflict_reason')).toBeNull();
});

test.each(['pending', 'failed', 'orphaned_needs_review'])(
  'order lepas dengan COD %s: banner yang ditutup ikut disimpan, aksi COD-nya tetap',
  async (status) => {
    await isiOrder({ driver_id: null, last_conflict_reason: 'released' });
    await isiAksiCod(status);
    const layar = await bukaLayar();
    expect(layar.getByText(TEKS_LEPAS)).toBeTruthy();
    fireEvent.press(layar.getByLabelText('Tutup'));
    await tunggu();

    expect(layar.queryByText(TEKS_LEPAS)).toBeNull();
    expect((await ambilOrder())._getRaw('last_conflict_reason')).toBeNull();
    expect(await db.get('pending_actions').query().fetchCount()).toBe(1);
  },
);

test('order yang masih dipegang driver tetap disimpan tutupnya walau ada aksi COD', async () => {
  await isiOrder();
  await isiAksiCod('pending');
  const layar = await bukaLayar();
  fireEvent.press(layar.getByLabelText('Tutup'));
  await tunggu();

  expect((await ambilOrder())._getRaw('last_conflict_reason')).toBeNull();
});

test('gagal menyimpan: banner tetap tertutup di layar ini', async () => {
  await isiOrder();
  const layar = await bukaLayar();
  const peringatan = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const tulis = jest.spyOn(db, 'write').mockRejectedValueOnce(new Error('penuh'));
  fireEvent.press(layar.getByLabelText('Tutup'));
  await tunggu();

  expect(tulis).toHaveBeenCalledTimes(1);
  expect(peringatan).toHaveBeenCalledTimes(1);
  expect(layar.queryByText(TEKS_BATAL)).toBeNull();
  peringatan.mockRestore();
});
