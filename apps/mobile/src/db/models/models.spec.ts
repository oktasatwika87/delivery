/**
 * Tes dekorator model WatermelonDB.
 *
 * Accessor dekorator (@text, @json, @date) ada di prototype kelas model.
 * Kalau kompilasi menulis field kelas sendiri, field instance itu menutupi
 * accessor prototype: getter jadi undefined dan setter tidak menulis ke _raw.
 * Tes ini memastikan accessor tetap dipakai, sama seperti di aplikasi.
 *
 * Database LokiJS di memori dengan skema dan kelas model asli.
 * Jalankan dengan --forceExit (timer simpan otomatis Loki).
 */

import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../schema';
import { watermelonMigrations } from '../migrations';
import { ChatMessageModel } from './ChatMessageModel';
import { OrderModel } from './OrderModel';
import { RouteSnapshotModel } from './RouteSnapshotModel';
import { routeSnapshotService } from '../../map/routeSnapshot';
import type { Route } from '../../map/routing';

// database Loki asli, sinkron, di memori (pola sama dengan spec OrdersScreen)
function buildTestDatabase(): Database {
  const adapter = new LokiJSAdapter({
    schema,
    useWebWorker: false,
    useIncrementalIndexedDB: false,
    onSetUpError: (e: Error) => {
      throw e;
    },
  });
  return new Database({
    adapter,
    modelClasses: [ChatMessageModel, OrderModel, RouteSnapshotModel],
  });
}

describe('dekorator model WatermelonDB', () => {
  let db: Database;

  beforeEach(() => {
    db = buildTestDatabase();
  });

  describe('ChatMessageModel', () => {
    it('kolom yang diisi lewat setter masuk ke _raw dan terbaca lewat getter', async () => {
      let id = '';

      await db.write(async () => {
        const baris = await db.get<ChatMessageModel>('chat_messages').create((m) => {
          m.roomId = 'room-1';
          m.senderId = 'user-1';
          m.body = 'halo';
          m.status = 'PENDING_SEND';
          m.clientCreatedAt = 1_700_000_000_000;
          m.serverVersion = 3;
        });
        id = baris.id;
      });

      const baris = await db.get<ChatMessageModel>('chat_messages').find(id);

      expect(baris.roomId).toBe('room-1');
      expect(baris.senderId).toBe('user-1');
      expect(baris.body).toBe('halo');
      expect(baris.status).toBe('PENDING_SEND');
      expect(baris.status).toBe(baris._getRaw('status'));
      expect(baris._getRaw('room_id')).toBe('room-1');
      expect(baris._getRaw('body')).toBe('halo');

      // accessor ada di prototype, jadi baris sendiri tidak punya field status
      expect(Object.prototype.hasOwnProperty.call(baris, 'status')).toBe(false);
    });

    it('status yang diubah lewat update ikut berubah di _raw', async () => {
      let id = '';

      await db.write(async () => {
        const baris = await db.get<ChatMessageModel>('chat_messages').create((m) => {
          m.roomId = 'room-1';
          m.senderId = 'user-1';
          m.body = 'halo';
          m.status = 'PENDING_SEND';
          m.clientCreatedAt = 1_700_000_000_000;
          m.serverVersion = 3;
        });
        id = baris.id;
      });

      const baris = await db.get<ChatMessageModel>('chat_messages').find(id);
      await db.write(async () => {
        await baris.update((m) => {
          m.status = 'SENT';
        });
      });

      expect(baris._getRaw('status')).toBe('SENT');

      const ulang = await db.get<ChatMessageModel>('chat_messages').find(id);
      expect(ulang._getRaw('status')).toBe('SENT');
      expect(ulang.status).toBe('SENT');
    });
  });

  describe('OrderModel', () => {
    it('itemsJson diisi array lewat setter, tersimpan sebagai teks JSON, dan terbaca lagi sebagai array', async () => {
      const items = [
        { id: 'item-1', name: 'Nasi Goreng', quantity: 2 },
        { id: 'item-2', name: 'Es Teh', quantity: 1 },
      ];
      let id = '';

      await db.write(async () => {
        const baris = await db.get<OrderModel>('orders').create((m) => {
          m.customerId = 'cust-1';
          m.status = 'ASSIGNED';
          m.itemsJson = items;
          m.addressJson = { city: 'Badung' };
          m.totalCents = 33_000;
          m.currency = 'IDR';
          m.serverVersion = 1;
        });
        id = baris.id;
      });

      const baris = await db.get<OrderModel>('orders').find(id);

      expect(baris._getRaw('items_json')).toBe(JSON.stringify(items));
      expect(baris.itemsJson).toEqual(items);
    });

    it('createdAt dibaca sebagai Date yang nilainya sama dengan _raw.created_at', async () => {
      let id = '';

      await db.write(async () => {
        const baris = await db.get<OrderModel>('orders').create((m) => {
          m.customerId = 'cust-1';
          m.status = 'ASSIGNED';
          m.itemsJson = [];
          m.addressJson = { city: 'Badung' };
          m.totalCents = 10_000;
          m.currency = 'IDR';
          m.serverVersion = 1;
        });
        id = baris.id;
      });

      const baris = await db.get<OrderModel>('orders').find(id);

      expect(baris.createdAt).toBeInstanceOf(Date);
      expect(baris.createdAt.getTime()).toBe(baris._getRaw('created_at'));
    });
  });
});

describe('route_snapshots menyimpan jarak dan waktu', () => {
  let db: Database;

  const asal = { lat: -8.65, lng: 115.2167 };
  const tujuan = { lat: -8.67, lng: 115.23 };

  function ruteTanpaAngka(): Route {
    return {
      origin: asal,
      destination: tujuan,
      geometry: [
        [asal.lng, asal.lat],
        [tujuan.lng, tujuan.lat],
      ],
    };
  }

  beforeEach(() => {
    db = buildTestDatabase();
  });

  it('simpanan rute menyimpan jarak dan waktu', async () => {
    const rute = ruteTanpaAngka();
    rute.distanceMeters = 4200;
    rute.durationSeconds = 720;

    await routeSnapshotService.insertFromRoute(db, rute);

    const baris = await db.get<RouteSnapshotModel>('route_snapshots').query().fetch();
    expect(baris).toHaveLength(1);
    expect(baris[0]._getRaw('distance_meters')).toBe(4200);
    expect(baris[0]._getRaw('duration_seconds')).toBe(720);
  });

  it('simpanan rute tanpa angka menyimpan jarak dan waktu kosong', async () => {
    await routeSnapshotService.insertFromRoute(db, ruteTanpaAngka());

    const baris = await db.get<RouteSnapshotModel>('route_snapshots').query().fetch();
    expect(baris).toHaveLength(1);
    expect(baris[0]._getRaw('distance_meters')).toBeNull();
    expect(baris[0]._getRaw('duration_seconds')).toBeNull();
  });
});

describe('skema dan migrasi route_snapshots', () => {
  it('versi skema sama dengan langkah migrasi terakhir', () => {
    const semua = watermelonMigrations.sortedMigrations;
    const langkahTerakhir = semua[semua.length - 1];

    expect(langkahTerakhir.toVersion).toBe(schema.version);
    expect(schema.version).toBe(9);
  });

  it('migrasi terakhir menambah kolom jarak dan waktu ke route_snapshots', () => {
    const semua = watermelonMigrations.sortedMigrations;
    const langkahTerakhir = semua[semua.length - 1];

    for (const langkah of langkahTerakhir.steps) {
      if (langkah.type === 'add_columns') {
        expect(langkah.table).toBe('route_snapshots');
        expect(langkah.columns.map((kolom) => kolom.name)).toEqual([
          'distance_meters',
          'duration_seconds',
        ]);
        expect(langkah.columns.every((kolom) => kolom.type === 'number')).toBe(true);
        expect(langkah.columns.every((kolom) => kolom.isOptional === true)).toBe(true);
      }
    }
  });

  it('skema versi 9 punya kolom jarak dan waktu di route_snapshots', () => {
    const tabel = schema.tables.route_snapshots;
    const kolom = tabel.columnArray.filter(
      (satu) => satu.name === 'distance_meters' || satu.name === 'duration_seconds',
    );

    expect(kolom.map((satu) => satu.name)).toEqual(['distance_meters', 'duration_seconds']);
    expect(kolom.every((satu) => satu.type === 'number')).toBe(true);
    expect(kolom.every((satu) => satu.isOptional === true)).toBe(true);
  });
});
