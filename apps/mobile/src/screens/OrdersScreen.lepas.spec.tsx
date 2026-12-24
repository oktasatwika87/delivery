/**
 * Tes kotak order lepas di layar Order, untuk order yang uang COD-nya belum
 * beres.
 *
 * Layar asli dengan pengamatan database asli, di atas Loki. Yang ditiru cuma
 * jaringan, navigasi, dan modul native.
 */

import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Database } from '@nozbe/watermelondb';
import { DatabaseProvider } from '@nozbe/watermelondb/react';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel } from '../db/models/PendingActionModel';
import { OrdersScreen } from './OrdersScreen';

const mockBukaLayar = jest.fn();

jest.mock('../db', () => ({ database: {} })); // adapter SQLite tidak bisa dimuat di Jest.
jest.mock('../sync/session', () => ({
  getCurrentUserId: jest.fn().mockResolvedValue('driver-1'),
}));
jest.mock('../sync/client', () => ({
  ...jest.requireActual('../sync/client'),
  fetchAvailableOrders: jest.fn().mockResolvedValue({ items: [], hasMore: false }),
}));
jest.mock('../sync/ordersSocket', () => ({
  ordersSocket: {
    onOrderAvailable: () => () => {},
    onOrderUnavailable: () => () => {},
    on: () => () => {},
  },
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockBukaLayar }),
}));
jest.mock('../map/routing', () => ({ GraphHopperRoutingProvider: jest.fn() }));
jest.mock('../map/location', () => ({
  locationService: {
    getLastKnown: jest.fn().mockResolvedValue(null),
    subscribe: jest.fn().mockResolvedValue(() => {}),
  },
}));
jest.mock('../map/networkMonitor', () => ({
  networkMonitor: { getStatus: () => 'online', subscribe: () => () => {} },
}));

const SEJAM = 60 * 60 * 1000;
const DUA_HARI = 48 * SEJAM;
const JUDUL = 'Order sudah tidak ditugaskan ke Anda';
const TANDA_UANG = 'COD belum beres';

let db: Database;

beforeEach(() => {
  mockBukaLayar.mockClear();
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
});

async function isiOrderLepas(id: string, kolom: Record<string, unknown> = {}): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
        id,
        _status: 'synced',
        _changed: '',
        driver_id: null,
        status: 'OUT_FOR_DELIVERY',
        total_cents: 5000,
        currency: 'IDR',
        server_version: 3,
        last_conflict_reason: 'released',
        last_conflict_at: Date.now() - SEJAM,
        ...kolom,
      }),
    );
  });
}

async function isiAksi(orderId: string, status: string, jenis = 'collect_cod'): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<PendingActionModel>('pending_actions').prepareCreateFromDirtyRaw({
        id: `aksi-${orderId}`,
        _status: 'synced',
        _changed: '',
        action_type: jenis,
        target_order_id: orderId,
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

async function bukaOrderSaya() {
  const layar = render(
    <DatabaseProvider database={db}>
      <OrdersScreen onLogout={() => {}} />
    </DatabaseProvider>,
  );
  await waitFor(() => expect(layar.getByText('Order Saya')).toBeTruthy());
  fireEvent.press(layar.getByText('Order Saya'));
  await tunggu();
  return layar;
}

describe.each(['pending', 'failed', 'orphaned_needs_review'])('COD %s', (status) => {
  test('Tutup tidak menghilangkan order yang uangnya belum beres', async () => {
    await isiOrderLepas('aaaa1111');
    await isiAksi('aaaa1111', status);
    await isiOrderLepas('bbbb2222');
    const layar = await bukaOrderSaya();
    expect(layar.getByText('Order #BBBB2222')).toBeTruthy();

    fireEvent.press(layar.getByText('Tutup'));
    await tunggu();

    expect(layar.queryByText('Order #BBBB2222')).toBeNull();
    fireEvent.press(layar.getByText('Order #AAAA1111'));
    expect(mockBukaLayar).toHaveBeenCalledWith('OrderDetail', { orderId: 'aaaa1111' });
  });

  test('order tetap ada sesudah lewat 24 jam', async () => {
    await isiOrderLepas('aaaa1111', { last_conflict_at: Date.now() - DUA_HARI });
    await isiAksi('aaaa1111', status);
    const layar = await bukaOrderSaya();

    expect(layar.getByText('Order #AAAA1111')).toBeTruthy();
    expect(layar.getByText(TANDA_UANG)).toBeTruthy();
  });

  test('order yang konfliknya sudah pernah ditutup muncul lagi', async () => {
    await isiOrderLepas('aaaa1111', { last_conflict_reason: null, last_conflict_at: null });
    await isiAksi('aaaa1111', status);
    const layar = await bukaOrderSaya();

    expect(layar.getByText('Order #AAAA1111')).toBeTruthy();
  });
});

test('tombol Tutup tidak tampil kalau semua order di kotak uangnya belum beres', async () => {
  await isiOrderLepas('aaaa1111');
  await isiAksi('aaaa1111', 'failed');
  const layar = await bukaOrderSaya();

  expect(layar.getByText(JUDUL)).toBeTruthy();
  expect(layar.queryByText('Tutup')).toBeNull();
});

test('order masuk kotak dan keluar lagi mengikuti aksi COD-nya', async () => {
  await isiOrderLepas('aaaa1111', { last_conflict_at: Date.now() - DUA_HARI });
  const layar = await bukaOrderSaya();
  expect(layar.queryByText(JUDUL)).toBeNull();

  await isiAksi('aaaa1111', 'failed');
  await tunggu();
  expect(layar.getByText('Order #AAAA1111')).toBeTruthy();

  await db.write(async () => {
    const aksi = await db.get<PendingActionModel>('pending_actions').find('aksi-aaaa1111');
    await aksi.destroyPermanently();
  });
  await tunggu();
  expect(layar.queryByText(JUDUL)).toBeNull();
});

test('order lepas tanpa aksi COD tetap hilang sesudah 24 jam', async () => {
  await isiOrderLepas('aaaa1111', { last_conflict_at: Date.now() - DUA_HARI });
  await isiAksi('aaaa1111', 'failed', 'cancel');
  const layar = await bukaOrderSaya();

  expect(layar.queryByText(JUDUL)).toBeNull();
});

test('order yang masih dipegang driver tidak masuk kotak walau COD-nya gagal', async () => {
  await isiOrderLepas('aaaa1111', {
    driver_id: 'driver-1',
    last_conflict_reason: null,
    last_conflict_at: null,
  });
  await isiAksi('aaaa1111', 'failed');
  const layar = await bukaOrderSaya();

  expect(layar.queryByText(JUDUL)).toBeNull();
});

test('aksi selain COD tidak memasukkan order ke kotak', async () => {
  await isiOrderLepas('aaaa1111', { last_conflict_reason: 'cancelled-by-server' });
  await isiAksi('aaaa1111', 'failed', 'cancel');
  const layar = await bukaOrderSaya();

  expect(layar.queryByText(JUDUL)).toBeNull();
});

test('order yang sudah dihapus tidak masuk kotak walau COD-nya gagal', async () => {
  await isiOrderLepas('aaaa1111', { deleted_at: Date.now() });
  await isiAksi('aaaa1111', 'failed');
  const layar = await bukaOrderSaya();

  expect(layar.queryByText(JUDUL)).toBeNull();
});
