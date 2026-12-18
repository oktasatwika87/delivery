/**
 * Tes pembaca kolom baris order.
 *
 * Baris order dibuat di database Loki sungguhan, karena pembaca kolomnya
 * lewat _getRaw.
 */

import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { OrderModel } from '../db/models/OrderModel';
import { readAlamat, readTitik } from './orderRowRead';

// outbox mengimpor '../db' (adapter SQLite) yang gagal dimuat di Jest.
jest.mock('../db', () => ({ database: {} }));

const HARI = 24 * 60 * 60 * 1000;

function buatDatabase(): Database {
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
    modelClasses: [OrderModel],
  });
}

interface IsianOrder {
  id: string;
  /** Nilai mentah kolom address_json. */
  addressJson: unknown;
}

async function seedOrder(db: Database, isi: IsianOrder): Promise<OrderModel> {
  let baris: OrderModel | null = null;
  await db.write(async () => {
    const prepared = db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
      id: isi.id,
      _status: 'synced',
      _changed: '',
      customer_id: 'cust-1',
      driver_id: 'driver-1',
      status: 'ASSIGNED',
      items_json: '[]',
      address_json: isi.addressJson,
      total_cents: 25000,
      currency: 'IDR',
      notes: null,
      server_version: 1,
      deleted_at: null,
      failed_sync_attempts: 0,
      cancelled_by: null,
      cancel_reason: null,
      last_conflict_reason: null,
      last_conflict_at: null,
      created_at: HARI,
      updated_at: HARI,
    });
    await db.batch(prepared);
    baris = await db.get<OrderModel>('orders').find(isi.id);
  });
  if (baris === null) throw new Error('baris order tidak tersimpan');
  return baris;
}

describe('readAlamat', () => {
  let db: Database;

  beforeEach(() => {
    db = buatDatabase();
  });

  it('jalan, kota, dan kode pos terbaca', async () => {
    const baris = await seedOrder(db, {
      id: 'order-lengkap',
      addressJson: JSON.stringify({
        street: 'Jl. Merdeka 10',
        city: 'Bandung',
        postalCode: '40115',
      }),
    });

    expect(readAlamat(baris)).toEqual({
      street: 'Jl. Merdeka 10',
      city: 'Bandung',
      postalCode: '40115',
    });
  });

  it('kode pos yang tidak ada dibaca null', async () => {
    const baris = await seedOrder(db, {
      id: 'order-tanpa-kode-pos',
      addressJson: JSON.stringify({ street: 'Jl. Merdeka 10', city: 'Bandung' }),
    });

    expect(readAlamat(baris)).toEqual({
      street: 'Jl. Merdeka 10',
      city: 'Bandung',
      postalCode: null,
    });
  });

  it('kode pos kosong dibaca null, jalan dan kota tetap terbaca', async () => {
    const baris = await seedOrder(db, {
      id: 'order-kode-pos-kosong',
      addressJson: JSON.stringify({
        street: 'Jl. Merdeka 10',
        city: 'Bandung',
        postalCode: '',
      }),
    });

    expect(readAlamat(baris)).toEqual({
      street: 'Jl. Merdeka 10',
      city: 'Bandung',
      postalCode: null,
    });
  });

  it('json rusak dibaca kosong semua', async () => {
    const baris = await seedOrder(db, {
      id: 'order-json-rusak',
      addressJson: '{bukan json',
    });

    expect(readAlamat(baris)).toEqual({
      street: null,
      city: null,
      postalCode: null,
    });
  });

  it('json berupa angka dibaca kosong semua', async () => {
    const baris = await seedOrder(db, { id: 'order-json-angka', addressJson: '42' });

    expect(readAlamat(baris)).toEqual({
      street: null,
      city: null,
      postalCode: null,
    });
  });

  it('json berupa larik dibaca kosong semua', async () => {
    const baris = await seedOrder(db, {
      id: 'order-json-larik',
      addressJson: '["Jl. Merdeka 10"]',
    });

    expect(readAlamat(baris)).toEqual({
      street: null,
      city: null,
      postalCode: null,
    });
  });

  it('kolom yang bukan string dibaca kosong semua', async () => {
    // Tipe kolom address_json adalah string, jadi nilai angka disimpan kosong
    // dan tidak bisa diurai.
    const baris = await seedOrder(db, { id: 'order-bukan-string', addressJson: 42 });

    expect(readAlamat(baris)).toEqual({
      street: null,
      city: null,
      postalCode: null,
    });
  });
});

describe('readTitik', () => {
  let db: Database;

  beforeEach(() => {
    db = buatDatabase();
  });

  it('koordinat yang benar dibaca jadi lng dan lat', async () => {
    const baris = await seedOrder(db, {
      id: 'order-ada-koordinat',
      addressJson: JSON.stringify({
        street: 'Jl. Merdeka 10',
        coordinates: [106.8, -6.2],
      }),
    });

    expect(readTitik(baris)).toEqual({ lng: 106.8, lat: -6.2 });
  });

  it('alamat tanpa koordinat dibaca null', async () => {
    const baris = await seedOrder(db, {
      id: 'order-tanpa-koordinat',
      addressJson: JSON.stringify({ street: 'Jl. Merdeka 10' }),
    });

    expect(readTitik(baris)).toBeNull();
  });

  it('koordinat yang bukan angka dibaca null', async () => {
    const baris = await seedOrder(db, {
      id: 'order-koordinat-teks',
      addressJson: JSON.stringify({ coordinates: ['106.8', '-6.2'] }),
    });

    expect(readTitik(baris)).toBeNull();
  });

  it('koordinat yang jumlahnya bukan dua dibaca null', async () => {
    const baris = await seedOrder(db, {
      id: 'order-koordinat-tiga-angka',
      addressJson: JSON.stringify({ coordinates: [106.8, -6.2, 12] }),
    });

    expect(readTitik(baris)).toBeNull();
  });

  it('json rusak dibaca null', async () => {
    const baris = await seedOrder(db, {
      id: 'order-json-rusak-titik',
      addressJson: '{bukan json',
    });

    expect(readTitik(baris)).toBeNull();
  });
});
