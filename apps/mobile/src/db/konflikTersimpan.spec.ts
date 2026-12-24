/**
 * Tes tutupKonflikTersimpan di database Loki asli.
 */

import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { tutupKonflikTersimpan } from './konflikTersimpan';
import { OrderModel } from './models/OrderModel';
import { schema } from './schema';

const WAKTU_KONFLIK = 1_700_000_000_000;
const DIUBAH = 1_600_000_000_000;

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
    modelClasses: [OrderModel],
  });
});

async function isiOrder(id: string, kolom: Record<string, unknown> = {}): Promise<OrderModel> {
  await db.write(async () => {
    await db.batch(
      db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
        id,
        _status: 'synced',
        _changed: '',
        status: 'ASSIGNED',
        last_conflict_reason: 'cancelled-by-server',
        last_conflict_at: WAKTU_KONFLIK,
        updated_at: DIUBAH,
        ...kolom,
      }),
    );
  });
  return db.get<OrderModel>('orders').find(id);
}

test('mengosongkan konflik order itu saja', async () => {
  const order = await isiOrder('order-1');
  const lain = await isiOrder('order-2');

  await tutupKonflikTersimpan(db, 'order-1', WAKTU_KONFLIK);

  expect(order._raw).toMatchObject({
    last_conflict_reason: null,
    last_conflict_at: null,
    updated_at: DIUBAH,
    _status: 'synced',
    _changed: '',
  });
  expect(lain._getRaw('last_conflict_reason')).toBe('cancelled-by-server');
});

test('konflik yang lebih baru dari banner yang ditutup dibiarkan', async () => {
  const order = await isiOrder('order-1', {
    last_conflict_reason: 'released',
    last_conflict_at: WAKTU_KONFLIK + 1,
  });

  await tutupKonflikTersimpan(db, 'order-1', WAKTU_KONFLIK);

  expect(order._getRaw('last_conflict_reason')).toBe('released');
  expect(order._getRaw('last_conflict_at')).toBe(WAKTU_KONFLIK + 1);
});

test('baris yang memang kotor tetap kotor dengan daftar kolom yang sama', async () => {
  const order = await isiOrder('order-1', { _status: 'updated', _changed: 'notes' });

  await tutupKonflikTersimpan(db, 'order-1', WAKTU_KONFLIK);

  expect(order._getRaw('last_conflict_reason')).toBeNull();
  expect(order._raw._status).toBe('updated');
  expect(order._raw._changed).toBe('notes');
});

test('order yang barisnya sudah tidak ada dilewati', async () => {
  await expect(tutupKonflikTersimpan(db, 'tidak-ada', WAKTU_KONFLIK)).resolves.toBeUndefined();
});
