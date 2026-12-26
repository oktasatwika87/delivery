/**
 * Aturan outbox yang berlaku untuk beberapa jenis aksi sekaligus: gangguan
 * sementara, sesi berakhir, aksi lain yang ikut dibuang waktu order lepas, dan
 * isi baris payment dari server. Memakai database Loki sungguhan.
 */

import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import type { Payment } from '@delivery/shared';

import { schema } from '../db/schema';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel, type ActionType } from '../db/models/PendingActionModel';

const mockKirim: Record<ActionType, jest.Mock> = {
  cancel: jest.fn(),
  collect_cod: jest.fn(),
  update_status: jest.fn(),
};

jest.mock('./client', () => ({
  ...jest.requireActual('./client'),
  cancelOrder: (...isi: unknown[]) => mockKirim.cancel(...isi),
  collectCodOrder: (...isi: unknown[]) => mockKirim.collect_cod(...isi),
  updateOrderStatus: (...isi: unknown[]) => mockKirim.update_status(...isi),
  flagOrphanedCod: () => Promise.resolve(),
}));
jest.mock('./session', () => ({ getCurrentUserId: () => Promise.resolve('driver-1') }));
jest.mock('./coordinator', () => ({ syncCoordinator: { pullNow: () => Promise.resolve(null) } }));
jest.mock('../db', () => ({ database: {} })); // adapter SQLite tidak bisa dimuat di Jest.

import { ApiError, UnauthorizedError } from './client';
import { drainPendingActions } from './outbox';

const JENIS: ActionType[] = ['cancel', 'collect_cod', 'update_status'];

const PAYLOAD: Record<ActionType, string> = {
  cancel: '{}',
  collect_cod: '{"amountCents":25000}',
  update_status: '{"status":"OUT_FOR_DELIVERY"}',
};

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
    modelClasses: [OrderModel, PaymentModel, PendingActionModel],
  });
}

describe('aturan bersama outbox', () => {
  let db: Database;

  beforeEach(async () => {
    db = buatDatabase();
    for (const jenis of JENIS) mockKirim[jenis].mockReset();
    for (const cara of ['log', 'warn', 'error'] as const) {
      jest.spyOn(console, cara).mockImplementation(() => {});
    }
    await db.write(async () => {
      await db.batch(
        db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
          id: 'order-1',
          _status: 'synced',
          _changed: '',
          customer_id: 'cust-1',
          driver_id: 'driver-1',
          status: 'PREPARING',
          items_json: '[]',
          address_json: '{}',
          total_cents: 25000,
          currency: 'IDR',
          server_version: 3,
          failed_sync_attempts: 0,
          created_at: 1,
          updated_at: 1,
        }),
      );
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function seedAksi(
    id: string,
    jenis: ActionType,
    isi: { status?: string; orderId?: string; dibuat?: number; payload?: string } = {},
  ): Promise<void> {
    await db.write(async () => {
      await db.batch(
        db.get<PendingActionModel>('pending_actions').prepareCreateFromDirtyRaw({
          id,
          _status: 'synced',
          _changed: '',
          action_type: jenis,
          target_order_id: isi.orderId ?? 'order-1',
          expected_version: 3,
          idempotency_key: `kunci:${id}`,
          payload_json: isi.payload ?? PAYLOAD[jenis],
          status: isi.status ?? 'pending',
          created_at: isi.dibuat ?? 1000,
          updated_at: isi.dibuat ?? 1000,
        }),
      );
    });
  }

  /** Aksi yang tersisa: id dan statusnya. */
  async function sisaAksi(): Promise<Record<string, unknown>> {
    const semua = await db.get<PendingActionModel>('pending_actions').query().fetch();
    return Object.fromEntries(semua.map((aksi) => [aksi.id, aksi._getRaw('status')]));
  }

  describe.each(JENIS)('%s', (jenis) => {
    it.each([408, 429, 500, 503])('%i: balik pending, antrean lanjut', async (status) => {
      mockKirim[jenis].mockRejectedValue(new ApiError('gagal', status));
      await seedAksi('aksi', jenis);

      const hasil = await drainPendingActions(db);

      expect(hasil).toEqual([{ pendingActionId: 'aksi', status: 'failed', error: 'gagal' }]);
      expect(await sisaAksi()).toEqual({ aksi: 'pending' });
    });

    it('401: balik pending, antrean berhenti', async () => {
      mockKirim[jenis].mockRejectedValue(new UnauthorizedError('sesi berakhir'));
      await seedAksi('aksi', jenis);
      await seedAksi('berikutnya', jenis, { orderId: 'order-2', dibuat: 2000 });

      const hasil = await drainPendingActions(db);

      expect(hasil).toEqual([
        { pendingActionId: 'aksi', status: 'failed', error: 'sesi berakhir', stopDrain: true },
      ]);
      expect(await sisaAksi()).toEqual({ aksi: 'pending', berikutnya: 'pending' });
      expect(mockKirim[jenis]).toHaveBeenCalledTimes(1);
    });

    it('400: gagal, tidak dikirim lagi', async () => {
      mockKirim[jenis].mockRejectedValue(new ApiError('gagal', 400));
      await seedAksi('aksi', jenis);

      await drainPendingActions(db);
      await drainPendingActions(db);

      expect(await sisaAksi()).toEqual({ aksi: 'failed' });
      expect(mockKirim[jenis]).toHaveBeenCalledTimes(1);
    });
  });

  /** Satu aksi gagal tiap jenis, ditambah satu milik order lain. */
  async function seedAksiLain(): Promise<void> {
    for (const jenis of JENIS) {
      await seedAksi(`lain-${jenis}`, jenis, { status: 'failed', dibuat: 2000 });
    }
    await seedAksi('order-lain', 'update_status', {
      status: 'failed',
      orderId: 'order-2',
      dibuat: 2000,
    });
  }

  it.each(['cancel', 'update_status'] as const)(
    '%s ditolak karena order pindah: aksi lain dibuang, COD dan order lain tetap',
    async (jenis) => {
      mockKirim[jenis].mockRejectedValue(new ApiError('pindah', 409, 'ORDER_REASSIGNED'));
      await seedAksi('aksi', jenis);
      await seedAksiLain();

      await drainPendingActions(db);

      expect(await sisaAksi()).toEqual({ 'lain-collect_cod': 'failed', 'order-lain': 'failed' });
    },
  );

  it('COD yatim: aksi lain dibuang, COD dan order lain tetap', async () => {
    mockKirim.collect_cod.mockRejectedValue(new ApiError('bukan', 403, 'ORDER_NOT_ASSIGNED'));
    await seedAksi('aksi', 'collect_cod');
    await seedAksiLain();

    await drainPendingActions(db);

    expect(await sisaAksi()).toEqual({
      aksi: 'orphaned_reported',
      'lain-collect_cod': 'failed',
      'order-lain': 'failed',
    });
  });

  it('update_status untuk order yang tidak ada di HP: gagal, antrean lanjut', async () => {
    mockKirim.update_status.mockResolvedValue({ status: 'OUT_FOR_DELIVERY', version: 4 });
    await seedAksi('tanpa-order', 'update_status', { orderId: 'order-hilang' });
    await seedAksi('berikutnya', 'update_status', { dibuat: 2000 });

    const hasil = await drainPendingActions(db);

    expect(hasil).toEqual([
      { pendingActionId: 'tanpa-order', status: 'failed', error: 'Order not found' },
      { pendingActionId: 'berikutnya', status: 'success' },
    ]);
    expect(await sisaAksi()).toEqual({ 'tanpa-order': 'failed' });
    expect(mockKirim.update_status).toHaveBeenCalledTimes(1);
    expect(mockKirim.update_status).toHaveBeenCalledWith('order-1', 'OUT_FOR_DELIVERY', 3);
  });

  describe('selesai diantar menunggu COD tercatat', () => {
    /** Antrekan Selesai diantar untuk order-1 yang sudah punya satu payment. */
    async function seedSelesai(beda: Record<string, string>): Promise<void> {
      await db.write(async () => {
        await db.batch(
          db.get<PaymentModel>('payments').prepareCreateFromDirtyRaw({
            id: 'pay-1',
            _status: 'synced',
            _changed: '',
            order_id: 'order-1',
            idempotency_key: 'cod:satu',
            method: 'CASH',
            status: 'CAPTURED',
            amount_cents: 25000,
            currency: 'IDR',
            kind: 'PAYMENT',
            server_version: 1,
            created_at: 1,
            updated_at: 1,
            ...beda,
          }),
        );
      });
      await seedAksi('selesai', 'update_status', { payload: '{"status":"DELIVERED"}' });
    }

    it.each([
      ['belum tercatat', { status: 'PENDING' }],
      ['bukan tunai', { method: 'EWALLET' }],
      ['milik order lain', { order_id: 'order-2' }],
    ])('payment %s: tidak dikirim', async (_nama, beda) => {
      await seedSelesai(beda);

      const hasil = await drainPendingActions(db);

      expect(hasil).toEqual([
        { pendingActionId: 'selesai', status: 'waiting', error: 'COD belum tercatat' },
      ]);
      expect(mockKirim.update_status).not.toHaveBeenCalled();
      expect(await sisaAksi()).toEqual({ selesai: 'pending' });
    });

    it('COD order ini sudah tercatat: dikirim', async () => {
      mockKirim.update_status.mockResolvedValue({ status: 'DELIVERED', version: 4 });
      await seedSelesai({});

      await drainPendingActions(db);

      expect(mockKirim.update_status).toHaveBeenCalledWith('order-1', 'DELIVERED', 3);
      expect(await sisaAksi()).toEqual({});
    });
  });

  it.each([
    ['baru', false],
    ['yang sudah ada', true],
  ])('baris payment %s diisi semua kolomnya dari server', async (_nama, sudahAda) => {
    const payment: Payment = {
      id: 'pay-1',
      orderId: 'order-1',
      idempotencyKey: 'cod:satu',
      method: 'CASH',
      status: 'CAPTURED',
      amountCents: 25000,
      currency: 'IDR',
      kind: 'PAYMENT',
      externalRef: 'ref-1',
      version: 4,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
    };
    if (sudahAda) {
      await db.write(async () => {
        await db.batch(
          db.get<PaymentModel>('payments').prepareCreateFromDirtyRaw({
            id: 'pay-1',
            _status: 'synced',
            _changed: '',
            order_id: 'lama',
            status: 'PENDING',
          }),
        );
      });
    }
    mockKirim.collect_cod.mockResolvedValue(payment);
    await seedAksi('aksi', 'collect_cod');

    await drainPendingActions(db);

    const [baris] = await db.get<PaymentModel>('payments').query().fetch();
    expect(baris._raw).toEqual(
      expect.objectContaining({
        id: 'pay-1',
        _status: 'synced',
        _changed: '',
        order_id: 'order-1',
        idempotency_key: 'cod:satu',
        method: 'CASH',
        status: 'CAPTURED',
        amount_cents: 25000,
        currency: 'IDR',
        kind: 'PAYMENT',
        external_ref: 'ref-1',
        server_version: 4,
        created_at: Date.parse(payment.createdAt),
        updated_at: Date.parse(payment.updatedAt),
      }),
    );
    expect(await sisaAksi()).toEqual({});
  });
});
