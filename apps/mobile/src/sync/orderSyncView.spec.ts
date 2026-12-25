/**
 * Tes aturan tampilan Order Saya: status yang ditampilkan dan lencana
 * sinkronisasi.
 *
 * Baris pending_actions dibuat di database Loki sungguhan karena fungsi ini
 * membaca kolom lewat _getRaw.
 */

import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { PendingActionModel } from '../db/models/PendingActionModel';
import { deriveOrderSyncView, batasTahanMulaiAntar } from './orderSyncView';

// outbox mengimpor '../db' (adapter SQLite) yang gagal dimuat di Jest.
jest.mock('../db', () => ({ database: {} }));

// Waktu yang dikunci supaya umur aksi basi selalu sama.
const SEKARANG = 1_750_000_000_000;
const SEJAM = 60 * 60 * 1000;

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
    modelClasses: [PendingActionModel],
  });
}

interface IsianAksi {
  id: string;
  actionType: string;
  targetOrderId: string;
  status: string;
  payloadJson?: string;
  createdAt: number;
}

async function seedAksi(db: Database, isi: IsianAksi): Promise<void> {
  await db.write(async () => {
    const prepared = db
      .get<PendingActionModel>('pending_actions')
      .prepareCreateFromDirtyRaw({
        id: isi.id,
        _status: 'synced',
        _changed: '',
        action_type: isi.actionType,
        target_order_id: isi.targetOrderId,
        expected_version: 1,
        idempotency_key: isi.id,
        payload_json: isi.payloadJson ?? '',
        status: isi.status,
        created_at: isi.createdAt,
        updated_at: isi.createdAt,
      });
    await db.batch(prepared);
  });
}

async function ambilAksi(db: Database): Promise<PendingActionModel[]> {
  return db.get<PendingActionModel>('pending_actions').query().fetch();
}

describe('deriveOrderSyncView', () => {
  let db: Database;

  beforeEach(() => {
    db = buatDatabase();
    jest.spyOn(Date, 'now').mockReturnValue(SEKARANG);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('tanpa aksi: status baris dipakai dan lencana kosong', async () => {
    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.displayStatus).toBe('PREPARING');
    expect(view.syncState).toBeNull();
  });

  it('satu aksi status antre: status target tampil dan lencana menunggu', async () => {
    await seedAksi(db, {
      id: 'pa-antre',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.displayStatus).toBe('DELIVERED');
    expect(view.syncState).toBe('pending');
  });

  it('dua aksi status: yang dibuat paling baru menang', async () => {
    await seedAksi(db, {
      id: 'pa-lama',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"OUT_FOR_DELIVERY"}',
      createdAt: SEKARANG - 1000,
    });
    await seedAksi(db, {
      id: 'pa-baru',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'syncing',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.displayStatus).toBe('DELIVERED');
    expect(view.syncState).toBe('pending');
  });

  it('ada aksi gagal: status baris dipakai dan lencana ditolak server', async () => {
    await seedAksi(db, {
      id: 'pa-gagal',
      actionType: 'cancel',
      targetOrderId: 'order-1',
      status: 'failed',
      createdAt: SEKARANG,
    });
    await seedAksi(db, {
      id: 'pa-antre',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.displayStatus).toBe('PREPARING');
    expect(view.syncState).toBe('failed');
  });

  it.each([
    'orphaned_needs_review',
    'orphaned_reported',
    'orphaned_report_rejected',
  ])('COD yatim (%s): status baris dipakai dan lencana ditolak server', async (status) => {
    await seedAksi(db, {
      id: 'pa-cod-yatim',
      actionType: 'collect_cod',
      targetOrderId: 'order-1',
      status,
      createdAt: SEKARANG,
    });
    await seedAksi(db, {
      id: 'pa-antre',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.displayStatus).toBe('PREPARING');
    expect(view.syncState).toBe('failed');
  });

  it('aksi aktif basi: lencana basi', async () => {
    await seedAksi(db, {
      id: 'pa-basi',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG - SEJAM - 1000,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.syncState).toBe('stale');
  });

  it('umur tepat 60 menit belum basi, lewat 1 milidetik basi', async () => {
    const aksi = {
      actionType: 'collect_cod',
      targetOrderId: 'order-1',
      status: 'pending',
    };
    await seedAksi(db, { ...aksi, id: 'pa-tepat', createdAt: SEKARANG - SEJAM });
    expect(deriveOrderSyncView('PREPARING', await ambilAksi(db)).syncState).toBe('pending');

    await seedAksi(db, { ...aksi, id: 'pa-lewat', createdAt: SEKARANG - SEJAM - 1 });
    expect(deriveOrderSyncView('PREPARING', await ambilAksi(db)).syncState).toBe('stale');
  });

  it('aksi aktif tanpa waktu buat: lencana bukan basi', async () => {
    await seedAksi(db, {
      id: 'pa-tanpa-waktu',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: 0,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.syncState).toBe('pending');
  });

  it('hanya aksi gagal: lencana ditolak server', async () => {
    await seedAksi(db, {
      id: 'pa-gagal',
      actionType: 'cancel',
      targetOrderId: 'order-1',
      status: 'failed',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.displayStatus).toBe('PREPARING');
    expect(view.syncState).toBe('failed');
  });

  it('aksi gagal bersama aksi aktif basi tetap ditolak server', async () => {
    await seedAksi(db, {
      id: 'pa-gagal',
      actionType: 'cancel',
      targetOrderId: 'order-1',
      status: 'failed',
      createdAt: SEKARANG,
    });
    await seedAksi(db, {
      id: 'pa-basi',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG - SEJAM - 1000,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.syncState).toBe('failed');
  });

  it('COD yatim tanpa aksi lain tetap ditolak server', async () => {
    await seedAksi(db, {
      id: 'pa-cod-yatim',
      actionType: 'collect_cod',
      targetOrderId: 'order-1',
      status: 'orphaned_needs_review',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.syncState).toBe('failed');
  });

  it('aksi cancel gagal juga ditolak server', async () => {
    await seedAksi(db, {
      id: 'pa-batal',
      actionType: 'cancel',
      targetOrderId: 'order-1',
      status: 'failed',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('OUT_FOR_DELIVERY', await ambilAksi(db));

    expect(view.displayStatus).toBe('OUT_FOR_DELIVERY');
    expect(view.syncState).toBe('failed');
  });
});

describe('keadaan antrean di deriveOrderSyncView', () => {
  let db: Database;

  beforeEach(() => {
    db = buatDatabase();
    jest.spyOn(Date, 'now').mockReturnValue(SEKARANG);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('tanpa aksi: antrean kosong', async () => {
    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.antrean).toBeNull();
  });

  it('satu aksi pending baru: antrean menunggu', async () => {
    await seedAksi(db, {
      id: 'pa-antre-baru',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.antrean).toBe('pending');
  });

  it('satu aksi syncing basi: antrean basi', async () => {
    await seedAksi(db, {
      id: 'pa-syncing-basi',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'syncing',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG - SEJAM - 1000,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.antrean).toBe('stale');
  });

  it('aksi gagal bersama aksi pending: lencana ditolak server, antrean tetap menunggu', async () => {
    await seedAksi(db, {
      id: 'pa-gagal-antrean',
      actionType: 'cancel',
      targetOrderId: 'order-1',
      status: 'failed',
      createdAt: SEKARANG,
    });
    await seedAksi(db, {
      id: 'pa-antre-bersama-gagal',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.syncState).toBe('failed');
    expect(view.antrean).toBe('pending');
  });

  it('COD yatim saja: lencana ditolak server, antrean kosong', async () => {
    await seedAksi(db, {
      id: 'pa-cod-yatim-saja',
      actionType: 'collect_cod',
      targetOrderId: 'order-1',
      status: 'orphaned_needs_review',
      createdAt: SEKARANG,
    });

    const view = deriveOrderSyncView('PREPARING', await ambilAksi(db));

    expect(view.syncState).toBe('failed');
    expect(view.antrean).toBeNull();
  });
});

describe('batasTahanMulaiAntar', () => {
  let db: Database;

  beforeEach(() => {
    db = buatDatabase();
    jest.spyOn(Date, 'now').mockReturnValue(SEKARANG);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('satu aksi mulai antar pending: batasnya waktu buat ditambah tahan', async () => {
    await seedAksi(db, {
      id: 'pa-mulai-antar',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"OUT_FOR_DELIVERY"}',
      createdAt: 5000,
    });

    expect(batasTahanMulaiAntar(await ambilAksi(db), 1000)).toBe(6000);
  });

  it('satu aksi mulai antar syncing: batasnya sama saja', async () => {
    await seedAksi(db, {
      id: 'pa-mulai-antar-syncing',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'syncing',
      payloadJson: '{"status":"OUT_FOR_DELIVERY"}',
      createdAt: 5000,
    });

    expect(batasTahanMulaiAntar(await ambilAksi(db), 1000)).toBe(6000);
  });

  it('aksi gagal: tidak ada batas', async () => {
    await seedAksi(db, {
      id: 'pa-gagal',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'failed',
      payloadJson: '{"status":"OUT_FOR_DELIVERY"}',
      createdAt: 5000,
    });

    expect(batasTahanMulaiAntar(await ambilAksi(db), 1000)).toBeNull();
  });

  it('target selesai diantar: tidak ada batas', async () => {
    await seedAksi(db, {
      id: 'pa-selesai-antar',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"DELIVERED"}',
      createdAt: 5000,
    });

    expect(batasTahanMulaiAntar(await ambilAksi(db), 1000)).toBeNull();
  });

  it('aksi terima tunai: tidak ada batas', async () => {
    await seedAksi(db, {
      id: 'pa-cod',
      actionType: 'collect_cod',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"amountCents":25000}',
      createdAt: 5000,
    });

    expect(batasTahanMulaiAntar(await ambilAksi(db), 1000)).toBeNull();
  });

  it('dua aksi: tidak ada batas', async () => {
    await seedAksi(db, {
      id: 'pa-mulai-antar',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"OUT_FOR_DELIVERY"}',
      createdAt: 5000,
    });
    await seedAksi(db, {
      id: 'pa-cod',
      actionType: 'collect_cod',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"amountCents":25000}',
      createdAt: 5000,
    });

    expect(batasTahanMulaiAntar(await ambilAksi(db), 1000)).toBeNull();
  });

  it('aksi tanpa waktu buat: tidak ada batas', async () => {
    await seedAksi(db, {
      id: 'pa-tanpa-waktu',
      actionType: 'update_status',
      targetOrderId: 'order-1',
      status: 'pending',
      payloadJson: '{"status":"OUT_FOR_DELIVERY"}',
      createdAt: 0,
    });

    expect(batasTahanMulaiAntar(await ambilAksi(db), 1000)).toBeNull();
  });

  it('tanpa aksi: tidak ada batas', async () => {
    expect(batasTahanMulaiAntar(await ambilAksi(db), 1000)).toBeNull();
  });
});
