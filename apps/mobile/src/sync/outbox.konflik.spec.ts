/**
 * Tes catatan konflik dari outbox dan jam order.
 *
 * Outbox dan ringkasan hari ini asli, di atas database Loki asli. Yang ditiru
 * cuma jawaban server. Ringkasan membaca updated_at sebagai jam order
 * selesai, jadi mencatat konflik tidak boleh mengubah jam itu.
 */

import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel } from '../db/models/PendingActionModel';
import { deriveDaySummary } from '../screens/daySummary';
import { ApiError, cancelOrder, collectCodOrder, updateOrderStatus } from './client';
import { syncCoordinator } from './coordinator';
import { drainPendingActions } from './outbox';

jest.mock('../db', () => ({ database: {} })); // adapter SQLite tidak bisa dimuat di Jest.
jest.mock('./session', () => ({ getCurrentUserId: jest.fn().mockResolvedValue('driver-1') }));
jest.mock('./coordinator', () => ({
  syncCoordinator: { pullNow: jest.fn().mockResolvedValue(null) },
}));
jest.mock('./client', () => ({
  ...jest.requireActual('./client'),
  cancelOrder: jest.fn(),
  collectCodOrder: jest.fn(),
  updateOrderStatus: jest.fn(),
}));

const KEMARIN = Date.now() - 24 * 60 * 60 * 1000;

let db: Database;

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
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

afterEach(() => {
  jest.restoreAllMocks();
});

async function isi(status: string, jenis: string, payload: object): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
        id: 'order-1',
        _status: 'synced',
        _changed: '',
        driver_id: 'driver-1',
        status,
        total_cents: 5000,
        server_version: 5,
        created_at: KEMARIN,
        updated_at: KEMARIN,
      }),
      db.get<PendingActionModel>('pending_actions').prepareCreateFromDirtyRaw({
        id: 'aksi-1',
        _status: 'synced',
        _changed: '',
        action_type: jenis,
        target_order_id: 'order-1',
        expected_version: 3,
        idempotency_key: 'kunci-1',
        payload_json: JSON.stringify(payload),
        status: 'pending',
        created_at: KEMARIN,
        updated_at: KEMARIN,
      }),
    );
  });
}

async function selesaiHariIni(): Promise<number> {
  const orders = await db.get<OrderModel>('orders').query().fetch();
  const milikSaya = orders.filter((o) => o._getRaw('driver_id') === 'driver-1');
  const aksi = await db.get<PendingActionModel>('pending_actions').query().fetch();
  return deriveDaySummary(milikSaya, [], aksi, Date.now()).doneCount;
}

test.each([
  ['collect_cod', { amountCents: 5000 }, 'COD_ALREADY_CAPTURED', 'cod-already-captured'],
  ['cancel', {}, 'COD_ALREADY_CAPTURED', 'cancel-cod-captured'],
  ['cancel', {}, 'VERSION_CONFLICT', 'cancelled-by-server'],
])(
  'aksi %s %j dibalas %s: order yang selesai kemarin tidak terhitung hari ini',
  async (jenis, payload, kode, alasan) => {
    await isi('DELIVERED', jenis, payload);
    const galat = new ApiError('bentrok', 409, kode);
    jest.mocked(collectCodOrder).mockRejectedValue(galat);
    jest.mocked(cancelOrder).mockRejectedValue(galat);
    expect(await selesaiHariIni()).toBe(0);

    const mulai = Date.now();
    await drainPendingActions(db);

    const order = await db.get<OrderModel>('orders').find('order-1');
    expect(order._raw).toMatchObject({
      last_conflict_reason: alasan,
      driver_id: 'driver-1',
      updated_at: KEMARIN,
      _status: 'synced',
      _changed: '',
    });
    expect(order._getRaw('last_conflict_at')).toBeGreaterThanOrEqual(mulai);
    expect(await db.get('pending_actions').query().fetchCount()).toBe(0);
    expect(await selesaiHariIni()).toBe(0);
  },
);

test('pembatalan yang ditolak karena order sudah berubah: data order ditarik ulang', async () => {
  await isi('PREPARING', 'cancel', {});
  jest.mocked(cancelOrder).mockRejectedValue(new ApiError('bentrok', 409, 'VERSION_CONFLICT'));
  const tarik = jest.mocked(syncCoordinator.pullNow);
  tarik.mockClear();

  await drainPendingActions(db);

  expect(tarik).toHaveBeenCalledTimes(1);
});

test('order yang pindah ke driver lain dilepas tanpa mengubah jamnya', async () => {
  await isi('PREPARING', 'update_status', { status: 'OUT_FOR_DELIVERY' });
  jest.mocked(updateOrderStatus).mockRejectedValue(new ApiError('pindah', 409, 'ORDER_REASSIGNED'));

  await drainPendingActions(db);

  expect((await db.get<OrderModel>('orders').find('order-1'))._raw).toMatchObject({
    last_conflict_reason: 'reassigned',
    driver_id: null,
    updated_at: KEMARIN,
    _status: 'synced',
    _changed: '',
  });
});
