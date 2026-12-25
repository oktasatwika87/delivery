/**
 * Unit tests untuk SyncCoordinator: applyPull() dan resolveAcks()
 *
 * Test meng-import class SyncCoordinator langsung dari coordinator.ts
 * dan mem-pass mock Database/Collection agar bisa dipanggil beneran.
 *
 * Mock WatermelonDB behavior:
 * - collection.find() return Model instance dengan method prepareUpdate
 * - prepareUpdate(fn) SIMPAN operation ke batch (deferred)
 * - db.batch() EKSEKUSI semua prepared operations
 *
 * AsyncStorage mock sudah di-handle oleh jest.config.js moduleNameMapper.
 */

// Mock session
jest.mock('./session', () => ({
  getCurrentUserId: jest.fn().mockResolvedValue('test-user-id'),
}));

// Mock device
jest.mock('./device', () => ({
  getDeviceId: jest.fn().mockResolvedValue('test-device-id'),
}));

// Mock syncEvents, define mocks OUTSIDE jest.mock so Jest hoisting works
const emitMock = jest.fn();
const onMock = jest.fn();
const offMock = jest.fn();
const onceMock = jest.fn();
jest.mock('./syncEvents', () => ({
  syncEvents: {
    emit: emitMock,
    on: onMock,
    off: offMock,
    once: onceMock,
  },
}));

// Mock networkMonitor - subscribe dipakai oleh setupNetworkListener.
type NetworkListener = (status: 'online' | 'offline' | 'unknown') => void;
type NetworkStatus = 'online' | 'offline' | 'unknown';
const networkListenerRef: { current: NetworkListener | null } = { current: null };
const getStatusMock: jest.Mock<NetworkStatus, []> = jest.fn(() => 'unknown');
jest.mock('../map/networkMonitor', () => ({
  networkMonitor: {
    getStatus: getStatusMock,
    subscribe: jest.fn((cb: NetworkListener) => {
      networkListenerRef.current = cb;
      return () => {
        if (networkListenerRef.current === cb) networkListenerRef.current = null;
      };
    }),
  },
}));

// Mock outbox - drainPendingActions dipanggil lewat dynamic import di
// coordinator.ts. Mock modul ini SEBELUM SyncCoordinator di-load supaya
// dynamic import dapat versi tiruan.
const drainMock = jest.fn();
jest.mock('./outbox', () => ({
  __esModule: true,
  drainPendingActions: (...args: unknown[]) => drainMock(...args),
}));

import { SyncCoordinator } from './coordinator';
import * as client from './client';

type SyncRecordPull = {
  entityType: string;
  id: string;
  serverVersion: number;
  serverChangedAt: string;
  deleted: boolean;
  data: Record<string, unknown>;
};

type SyncPullResponse = {
  nextCursor: string | null;
  records: SyncRecordPull[];
  serverTime: string;
};

type SyncAck = {
  entityType: string;
  id: string;
  status: 'accepted' | 'conflict' | 'rejected';
  serverVersion?: number;
  serverChangedAt?: string;
  serverData?: Record<string, unknown>;
  reason?: string;
};

type SyncPushResponse = {
  acks: SyncAck[];
};

// ============ Mock WatermelonDB ============

interface MockRow {
  id: string;
  // Mock menulis semua kunci non-reserved langsung ke _raw apa adanya.
  // Mock ini tidak mensimulasikan sanitizedRaw WatermelonDB. Tes membaca
  // kolom snake_case, jadi kalau kode produksi kembali ke camelCase,
  // kolom terbaca undefined dan tes gagal.
  _raw: { _status: string; [key: string]: unknown };
  serverVersion?: number;
  failedSyncAttempts?: number;
  createdAt?: number;
  updatedAt?: number;
  [key: string]: unknown;
}

type MockModel = MockRow & {
  prepareUpdate(fn: (row: MockRow) => void): MockModel;
  prepareDestroyPermanently(): MockModel;
};

type BatchOp = {
  type: 'update' | 'create' | 'destroy';
  row: MockRow;
  fn: (row: MockRow) => void;
};

// Global state per test
const state = {
  records: new Map<string, Map<string, MockRow>>(),
  batchOps: [] as BatchOp[],
};

function resetState() {
  state.records.clear();
  state.batchOps = [];
  for (const name of ['orders', 'payments', 'chat_messages']) {
    state.records.set(name, new Map());
  }
}

// Baca satu kolom JSON dari _raw lalu parse. Melempar kalau nilainya
// bukan string, supaya typo nama kolom gagal cepat dengan pesan jelas.
function readJsonColumn(raw: { [key: string]: unknown }, columnName: string): unknown {
  const value = raw[columnName];
  if (typeof value !== 'string') {
    throw new Error(`Kolom ${columnName} di _raw bukan string: ${typeof value}`);
  }
  return JSON.parse(value);
}

function createMockRow(id: string, initialStatus = 'synced'): MockRow {
  return {
    id,
    serverVersion: 1,
    status: 'PENDING',
    itemsJson: '[]',
    addressJson: '{}',
    totalCents: 0,
    currency: 'IDR',
    notes: null,
    _raw: { _status: initialStatus },
  };
}

function createCollection(name: string) {
  const collectionRecords = state.records.get(name)!;

  return {
    async find(id: string): Promise<MockModel> {
      // Catat id ini supaya tes applyPull bisa memastikan find dipanggil
      // di dalam database.write.
      if (inWrite) findCallsDuringWrite.push(id);
      const record = collectionRecords.get(id);
      if (!record) throw new Error(`Row not found: ${id}`);
      return attachModelMethods(record);
    },
    get(_name: string) {
      return this;
    },
    query() {
      return {
        fetch() {
          // Return rows with model methods attached so prepareUpdate works
          return [...collectionRecords.values()]
            .filter((r) => r._raw._status !== 'synced')
            .map((r) => attachModelMethods(r));
        },
      };
    },
    prepareCreate(fn: (row: MockRow) => void): MockModel {
      const row = createMockRow('temp', 'synced');
      fn(row); // Execute immediately for create
      // Use _raw.id if set, otherwise fall back to the temp id
      const id = (row._raw as any).id ?? row.id as string;
      collectionRecords.set(id, row);
      return attachModelMethods(row);
    },
    // Copy semua kunci non-reserved ke _raw apa adanya. Kunci reserved
    // (id, _status, _changed) dipisah sesuai contract.
    prepareCreateFromDirtyRaw(dirtyRaw: Record<string, unknown>): MockRow {
      const id = dirtyRaw.id as string;
      const rawClone: { _status: string; [key: string]: unknown } = {
        _status: (dirtyRaw._status as string) ?? 'synced',
      };
      for (const [k, v] of Object.entries(dirtyRaw)) {
        if (k === 'id' || k === '_status' || k === '_changed') continue;
        rawClone[k] = v;
      }
      const row: MockRow = {
        id,
        _raw: rawClone,
      };
      collectionRecords.set(id, row);
      return row;
    },
  };
}

function attachModelMethods(row: MockRow): MockModel {
  (row as unknown as MockModel).prepareUpdate = function(fn: (r: MockRow) => void): MockModel {
    // DEFER execution - just store the operation for batch()
    state.batchOps.push({ type: 'update', row, fn });
    return row as MockModel;
  };
  // Tiruan _setRaw meniru WatermelonDB: kalau nilai kolom berubah dan
  // _status bukan 'created', baris ditandai 'updated' dan nama kolom
  // ditambahkan ke _changed.
  (row as MockRow)._setRaw = function(column: string, value: unknown): void {
    if ((row._raw as Record<string, unknown>)[column] === value) return;
    (row._raw as Record<string, unknown>)[column] = value;
    if (row._raw._status !== 'created') {
      row._raw._status = 'updated';
      const changed = row._raw._changed ? String(row._raw._changed).split(',') : [];
      if (!changed.includes(column)) {
        changed.push(column);
        row._raw._changed = changed.join(',');
      }
    }
  };
  // Tiruan _getRaw membaca nilai kolom dari _raw, sama dengan WatermelonDB.
  (row as MockRow)._getRaw = function(column: string): unknown {
    return (row._raw as Record<string, unknown>)[column];
  };
  (row as unknown as MockModel).prepareDestroyPermanently = function(): MockModel {
    for (const [, records] of state.records) {
      if (records.has(row.id)) {
        records.delete(row.id);
        break;
      }
    }
    return row as MockModel;
  };
  return row as MockModel;
}

// Tanda bahwa fungsi di dalam database.write sedang berjalan. Dipakai untuk
// memastikan applyPull memanggil find() di dalam write, bukan di luarnya.
let inWrite = false;
// Daftar id baris yang dicari lewat collection.find selama write berjalan.
// Dikosongkan oleh tes yang memakainya.
const findCallsDuringWrite: string[] = [];

// Database mock, support WatermelonDB write pattern
const mockDb = {
  get(name: string) {
    return createCollection(name);
  },
  async write<T>(fn: () => Promise<T>): Promise<T> {
    const prevInWrite = inWrite;
    inWrite = true;
    try {
      // Perubahan yang disiapkan sebelum write dipanggil diterapkan di sini.
      for (const op of state.batchOps) {
        if (op.type === 'update') {
          op.fn(op.row);
        }
      }
      return await fn();
    } finally {
      inWrite = prevInWrite;
    }
  },
  async batch(..._ops: unknown[]) {
    // Perubahan yang disiapkan di dalam write (seperti di applyPull)
    // diterapkan saat batch dipanggil. Tanpa ini, prepareUpdate di dalam
    // write tidak pernah sampai ke baris.
    for (const op of state.batchOps) {
      if (op.type === 'update') {
        op.fn(op.row);
      }
    }
    state.batchOps = [];
  },
};

// ============ Tests ============

describe('SyncCoordinator', () => {
  let coordinator: SyncCoordinator;

  beforeEach(() => {
    resetState();
    coordinator = new SyncCoordinator();
  });

  describe('applyPull()', () => {
    test('dengan record baru order dari server -> row lokal ter-create dengan field order, _status synced', async () => {
      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-2',
        records: [
          {
            entityType: 'order',
            id: 'order-new-1',
            serverVersion: 1,
            serverChangedAt: new Date().toISOString(),
            deleted: false,
            data: {
              customerId: 'cust-1',
              driverId: null,
              status: 'CONFIRMED',
              items: [{ id: 'item-1', name: 'Nasi Goreng', priceCents: 25000, quantity: 1 }],
              deliveryAddress: { street: 'Jl Sudirman No. 1', city: 'Jakarta' },
              totalCents: 25000,
              currency: 'IDR',
              notes: 'Pedesin',
            },
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // Verifikasi: row ter-create di collection orders dengan semua field order.
      // Baca dari _raw (snake_case) sesuai pola outbox.spec.ts - mock
      // menulis kolom snake_case langsung ke _raw, dan production code
      // buildRawRowForCreate juga pakai snake_case (lihat coordinator.ts).
      const records = state.records.get('orders');
      const created = records?.get('order-new-1');
      expect(created).toBeDefined();
      expect(created!._raw.server_version).toBe(1);
      expect(created!._raw.customer_id).toBe('cust-1');
      expect(created!._raw.driver_id).toBeNull();
      expect(created!._raw.status).toBe('CONFIRMED');
      // JSON columns - items & deliveryAddress di-serialize via JSON.stringify
      // di buildRawRowForCreate.
      expect(readJsonColumn(created!._raw, 'items_json')).toEqual([
        { id: 'item-1', name: 'Nasi Goreng', priceCents: 25000, quantity: 1 },
      ]);
      expect(readJsonColumn(created!._raw, 'address_json')).toEqual({
        street: 'Jl Sudirman No. 1',
        city: 'Jakarta',
      });
      expect(created!._raw.total_cents).toBe(25000);
      expect(created!._raw.currency).toBe('IDR');
      expect(created!._raw.notes).toBe('Pedesin');
      // cancelled_by/cancel_reason absent dari pull data -> fallback null
      // (buildRawRowForCreate order branch: orderData.cancelledBy ?? null).
      expect(created!._raw.cancelled_by).toBeNull();
      expect(created!._raw.cancel_reason).toBeNull();
      // created_at dan updated_at terisi (bukan 0).
      expect(typeof created!._raw.created_at).toBe('number');
      expect(created!._raw.created_at).toBeGreaterThan(0);
      expect(typeof created!._raw.updated_at).toBe('number');
      expect(created!._raw.updated_at).toBeGreaterThan(0);
      expect(created!._raw._status).toBe('synced');
    });

    test('dengan record baru payment dari server -> row lokal ter-create dengan field payment, _status synced', async () => {
      // Coverage sebelum refactor: HANYA order create-path yang punya test.
      // Sekarang payment create-path juga punya coverage, verify field mapping
      // (idempotencyKey, amountCents, kind, dll) + _status synced.
      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-3',
        records: [
          {
            entityType: 'payment',
            id: 'payment-new-1',
            serverVersion: 1,
            serverChangedAt: new Date().toISOString(),
            deleted: false,
            data: {
              orderId: 'order-1',
              idempotencyKey: 'cod:abc-123-uuid',
              method: 'CASH',
              status: 'CAPTURED',
              amountCents: 50000,
              currency: 'IDR',
              kind: 'PAYMENT',
              externalRef: null,
            },
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // Verifikasi: row ter-create di collection payments dengan field payment
      const records = state.records.get('payments');
      const created = records?.get('payment-new-1');
      expect(created).toBeDefined();
      expect(created!._raw.server_version).toBe(1);
      expect(created!._raw.order_id).toBe('order-1');
      expect(created!._raw.idempotency_key).toBe('cod:abc-123-uuid');
      expect(created!._raw.method).toBe('CASH');
      expect(created!._raw.status).toBe('CAPTURED');
      expect(created!._raw.amount_cents).toBe(50000);
      expect(created!._raw.currency).toBe('IDR');
      expect(created!._raw.kind).toBe('PAYMENT');
      expect(created!._raw.external_ref).toBeNull();
      // created_at/updated_at di-set eksplisit oleh buildRawRowForCreate.
      expect(typeof created!._raw.created_at).toBe('number');
      expect(created!._raw.created_at).toBeGreaterThan(0);
      expect(typeof created!._raw.updated_at).toBe('number');
      expect(created!._raw.updated_at).toBeGreaterThan(0);
      expect(created!._raw._status).toBe('synced');
    });

    test('dengan record baru chat_message dari server -> row lokal ter-create dengan field chat, _status synced', async () => {
      // Coverage sebelum refactor: HANYA order create-path yang punya test.
      // Sekarang chat_message create-path juga punya coverage, verify field
      // mapping (roomId, senderId, body, attachment, timestamp conversion).
      const clientCreatedAtIso = '2026-09-04T10:00:00.000Z';
      const serverCreatedAtIso = '2026-09-04T10:00:01.000Z';

      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-4',
        records: [
          {
            entityType: 'chat_message',
            id: 'chat-new-1',
            serverVersion: 1,
            serverChangedAt: new Date().toISOString(),
            deleted: false,
            data: {
              roomId: 'room-1',
              senderId: 'user-1',
              body: 'Hello world',
              attachment: null,
              status: 'SENT',
              clientCreatedAt: clientCreatedAtIso,
              serverCreatedAt: serverCreatedAtIso,
            },
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // Verifikasi: row ter-create di collection chat_messages dengan field chat
      const records = state.records.get('chat_messages');
      const created = records?.get('chat-new-1');
      expect(created).toBeDefined();
      expect(created!._raw.server_version).toBe(1);
      expect(created!._raw.room_id).toBe('room-1');
      expect(created!._raw.sender_id).toBe('user-1');
      expect(created!._raw.body).toBe('Hello world');
      // attachment_json null karena payload null di source.
      expect(created!._raw.attachment_json).toBeNull();
      expect(created!._raw.status).toBe('SENT');
      // Timestamp fields harus di-convert dari ISO string ke number (epoch ms)
      // oleh buildRawRowForCreate.
      expect(typeof created!._raw.client_created_at).toBe('number');
      expect(created!._raw.client_created_at).toBe(new Date(clientCreatedAtIso).getTime());
      expect(typeof created!._raw.server_created_at).toBe('number');
      expect(created!._raw.server_created_at).toBe(new Date(serverCreatedAtIso).getTime());
      expect(typeof created!._raw.created_at).toBe('number');
      expect(created!._raw.created_at).toBeGreaterThan(0);
      expect(typeof created!._raw.updated_at).toBe('number');
      expect(created!._raw.updated_at).toBeGreaterThan(0);
      expect(created!._raw._status).toBe('synced');
    });

    test('dengan record existing di server -> row lokal ter-update dengan _status synced', async () => {
      // Setup: ada row lokal existing
      const existingRow = createMockRow('order-existing-1', 'updated');
      existingRow.status = 'PENDING';
      existingRow.totalCents = 20000;
      state.records.get('orders')!.set('order-existing-1', existingRow);

      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-2',
        records: [
          {
            entityType: 'order',
            id: 'order-existing-1',
            serverVersion: 5,
            serverChangedAt: new Date().toISOString(),
            deleted: false,
            data: {
              customerId: 'cust-1',
              driverId: 'driver-1',
              status: 'CONFIRMED',
              items: [{ id: 'item-1', name: 'Nasi Goreng', priceCents: 25000, quantity: 2 }],
              deliveryAddress: { street: 'Jl Sudirman No. 1', city: 'Jakarta' },
              totalCents: 50000,
              currency: 'IDR',
              notes: null,
            },
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // Verifikasi: row ter-update
      const updated = state.records.get('orders')!.get('order-existing-1');
      expect(updated).toBeDefined();
      expect(updated!.serverVersion).toBe(5);
      expect(updated!.status).toBe('CONFIRMED');
      expect(updated!.totalCents).toBe(50000);
      expect(updated!._raw._status).toBe('synced');
    });

    // Waktu ubah order ikut dari server, bukan waktu simpan lokal, soalnya
    // ringkasan hari ini memakainya sebagai waktu order selesai.
    test('order baru dari server: updated_at ikut waktu server', async () => {
      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-updated-at',
        records: [
          {
            entityType: 'order',
            id: 'order-updated-at-1',
            serverVersion: 1,
            serverChangedAt: '2026-01-20T10:00:00.000Z',
            deleted: false,
            data: {
              customerId: 'cust-1',
              driverId: null,
              status: 'CONFIRMED',
              items: [],
              deliveryAddress: {},
              totalCents: 25000,
              currency: 'IDR',
              notes: null,
              updatedAt: '2026-01-20T10:00:00.000Z',
            },
          },
        ],
        serverTime: '2026-01-20T10:00:00.000Z',
      };

      // @ts-expect-error metode privat dipanggil langsung untuk tes
      await coordinator.applyPull(pullResponse, mockDb);

      const created = state.records.get('orders')!.get('order-updated-at-1')!;
      expect(created._raw.updated_at).toBe(Date.parse('2026-01-20T10:00:00.000Z'));
    });

    test('order yang sudah ada diperbarui: updated_at ikut waktu server', async () => {
      const existingRow = createMockRow('order-updated-at-2', 'updated');
      existingRow._raw.server_version = 2;
      state.records.get('orders')!.set('order-updated-at-2', existingRow);

      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-updated-at-2',
        records: [
          {
            entityType: 'order',
            id: 'order-updated-at-2',
            serverVersion: 5,
            serverChangedAt: '2026-02-01T08:00:00.000Z',
            deleted: false,
            data: {
              customerId: 'cust-1',
              driverId: 'driver-1',
              status: 'DELIVERED',
              items: [],
              deliveryAddress: {},
              totalCents: 25000,
              currency: 'IDR',
              notes: null,
              updatedAt: '2026-02-01T08:00:00.000Z',
            },
          },
        ],
        serverTime: '2026-02-01T08:00:00.000Z',
      };

      // @ts-expect-error metode privat dipanggil langsung untuk tes
      await coordinator.applyPull(pullResponse, mockDb);

      const updated = state.records.get('orders')!.get('order-updated-at-2')!;
      expect(updated._raw.updated_at).toBe(Date.parse('2026-02-01T08:00:00.000Z'));
    });

    test('order baru dengan updatedAt kosong: updated_at waktu simpan lokal', async () => {
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
      try {
        const pullResponse: SyncPullResponse = {
          nextCursor: 'cursor-updated-at-3',
          records: [
            {
              entityType: 'order',
              id: 'order-updated-at-3',
              serverVersion: 1,
              serverChangedAt: '2026-01-20T10:00:00.000Z',
              deleted: false,
              data: {
                customerId: 'cust-1',
                driverId: null,
                status: 'CONFIRMED',
                items: [],
                deliveryAddress: {},
                totalCents: 25000,
                currency: 'IDR',
                notes: null,
                updatedAt: '',
              },
            },
          ],
          serverTime: '2026-01-20T10:00:00.000Z',
        };

        // @ts-expect-error metode privat dipanggil langsung untuk tes
        await coordinator.applyPull(pullResponse, mockDb);

        const created = state.records.get('orders')!.get('order-updated-at-3')!;
        expect(created._raw.updated_at).toBe(1_800_000_000_000);
      } finally {
        nowSpy.mockRestore();
      }
    });

    test('payment baru dari pull: updated_at tetap waktu simpan lokal', async () => {
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
      try {
        const pullResponse: SyncPullResponse = {
          nextCursor: 'cursor-updated-at-payment',
          records: [
            {
              entityType: 'payment',
              id: 'payment-updated-at-1',
              serverVersion: 1,
              serverChangedAt: '2026-01-20T10:00:00.000Z',
              deleted: false,
              data: {
                orderId: 'order-1',
                idempotencyKey: 'cod:abc-123-uuid',
                method: 'CASH',
                status: 'CAPTURED',
                amountCents: 50000,
                currency: 'IDR',
                kind: 'PAYMENT',
                externalRef: null,
                updatedAt: '2026-01-20T10:00:00.000Z',
              },
            },
          ],
          serverTime: '2026-01-20T10:00:00.000Z',
        };

        // @ts-expect-error metode privat dipanggil langsung untuk tes
        await coordinator.applyPull(pullResponse, mockDb);

        const created = state.records.get('payments')!.get('payment-updated-at-1')!;
        expect(created._raw.updated_at).toBe(1_800_000_000_000);
      } finally {
        nowSpy.mockRestore();
      }
    });

    test('dengan record deleted -> row di-mark deleted_at dengan _status synced', async () => {
      // Setup: ada row lokal existing
      const existingRow = createMockRow('order-to-delete', 'updated');
      state.records.get('orders')!.set('order-to-delete', existingRow);

      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-2',
        records: [
          {
            entityType: 'order',
            id: 'order-to-delete',
            serverVersion: 3,
            serverChangedAt: new Date().toISOString(),
            deleted: true,
            data: {},
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // Verifikasi: row ter-mark deleted
      const deleted = state.records.get('orders')!.get('order-to-delete');
      expect(deleted).toBeDefined();
      expect(deleted!.serverVersion).toBe(3);
      expect((deleted as Record<string, unknown>).deletedAt).toBeDefined();
      expect(deleted!._raw._status).toBe('synced');
    });

    // applyPull tidak boleh menurunkan versi order lokal. Outbox menulis
    // server_version dari respons aksi yang sukses (misalnya update_status),
    // lalu pull yang datanya diambil lebih dulu membawa versi lama. Tanpa
    // penjaga, versi lokal turun dan aksi status berikutnya ditolak
    // VERSION_CONFLICT.
    test('order lokal versi 5, pull membawa versi 4: baris tidak ditimpa', async () => {
      const existingRow = createMockRow('order-stale-pull', 'updated');
      existingRow._raw.server_version = 5; // versi lokal lebih besar dari pull
      existingRow.status = 'OUT_FOR_DELIVERY';
      state.records.get('orders')!.set('order-stale-pull', existingRow);

      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-2',
        records: [
          {
            entityType: 'order',
            id: 'order-stale-pull',
            serverVersion: 4,
            serverChangedAt: new Date().toISOString(),
            deleted: false,
            data: {
              customerId: 'cust-1',
              driverId: 'driver-1',
              status: 'PREPARING',
              items: [],
              deliveryAddress: {},
              totalCents: 10000,
              currency: 'IDR',
              notes: null,
            },
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // Baris lokal tidak ditimpa: status tetap OUT_FOR_DELIVERY, dan
      // server_version lokal tetap 5 (tidak diturunkan ke 4).
      const row = state.records.get('orders')!.get('order-stale-pull')!;
      expect(row.status).toBe('OUT_FOR_DELIVERY');
      expect(row._raw.server_version).toBe(5);
    });

    test('order lokal versi 4, pull versi 5: baris diperbarui (kasus normal)', async () => {
      const existingRow = createMockRow('order-fresh-pull', 'updated');
      existingRow._raw.server_version = 4; // versi lokal lebih kecil dari pull
      existingRow.status = 'OUT_FOR_DELIVERY';
      state.records.get('orders')!.set('order-fresh-pull', existingRow);

      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-2',
        records: [
          {
            entityType: 'order',
            id: 'order-fresh-pull',
            serverVersion: 5,
            serverChangedAt: new Date().toISOString(),
            deleted: false,
            data: {
              customerId: 'cust-1',
              driverId: 'driver-1',
              status: 'DELIVERED',
              items: [],
              deliveryAddress: {},
              totalCents: 10000,
              currency: 'IDR',
              notes: null,
            },
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // Baris lokal ditimpa: status dari pull, dan serverVersion lokal
      // menjadi versi pull. applyServerDataToLocalRow menulis ke
      // row.serverVersion; baris tiruan tidak punya @field, jadi nilainya
      // tidak masuk ke _raw.server_version.
      const row = state.records.get('orders')!.get('order-fresh-pull')!;
      expect(row.status).toBe('DELIVERED');
      expect(row.serverVersion).toBe(5);
    });

    // applyPull harus membaca baris yang sudah ada dengan find() di dalam
    // database.write, bukan di luarnya. Tanpa ini, tulisan outbox yang
    // masuk di antara baca dan tulis (misalnya setelah await find())
    // tertimpa data pull yang diambil lebih dulu.
    test('find untuk baris yang sudah ada dipanggil saat database.write sedang berjalan', async () => {
      const existingRow = createMockRow('order-inwrite', 'synced');
      existingRow._raw.server_version = 1;
      state.records.get('orders')!.set('order-inwrite', existingRow);

      findCallsDuringWrite.length = 0;

      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-2',
        records: [
          {
            entityType: 'order',
            id: 'order-inwrite',
            serverVersion: 2,
            serverChangedAt: new Date().toISOString(),
            deleted: false,
            data: {
              customerId: 'cust-1',
              driverId: null,
              status: 'PREPARING',
              items: [],
              deliveryAddress: {},
              totalCents: 10000,
              currency: 'IDR',
              notes: null,
            },
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // find dipanggil di dalam database.write.
      expect(findCallsDuringWrite).toContain('order-inwrite');
    });
  });

  describe('resolveAcks()', () => {
    test('accept dengan chat_message entity -> _status synced + domain status SENT', async () => {
      // Setup: chat_message row dengan status pending_send
      const chatRow = createMockRow('chat-accepted-1', 'created');
      chatRow.serverVersion = 0;
      chatRow.status = 'pending_send';
      chatRow.body = 'Test message';
      chatRow.roomId = 'room-1';
      chatRow.senderId = 'user-1';
      chatRow.clientCreatedAt = Date.now();
      state.records.get('chat_messages')!.set('chat-accepted-1', chatRow);

      const acks: SyncPushResponse['acks'] = [
        {
          entityType: 'chat_message',
          id: 'chat-accepted-1',
          status: 'accepted',
          serverVersion: 1,
          serverChangedAt: new Date().toISOString(),
        },
      ];

      // @ts-expect-error - accessing private method for testing
      await coordinator.resolveAcks(acks, mockDb);

      // Verifikasi
      const updated = state.records.get('chat_messages')!.get('chat-accepted-1');
      expect(updated).toBeDefined();
      expect(updated!.serverVersion).toBe(1);
      expect(updated!._raw._status).toBe('synced');
      // C3 fix: domain status flip ke SENT setelah accepted
      // Ini yang fix bug 'mengirim...' stuck, sync path sekarang benar flip status
      expect((updated as any).status).toBe('SENT');
    });

    test('conflict dengan chat_message entity -> _status synced', async () => {
      // Setup: chat_message row
      const chatRow = createMockRow('chat-1', 'updated');
      chatRow.serverVersion = 1;
      chatRow.body = 'Old message';
      chatRow.status = 'sent';
      state.records.get('chat_messages')!.set('chat-1', chatRow);

      const acks: SyncPushResponse['acks'] = [
        {
          entityType: 'chat_message',
          id: 'chat-1',
          status: 'conflict',
          serverVersion: 7,
          serverChangedAt: new Date().toISOString(),
          serverData: {
            roomId: 'room-1',
            senderId: 'user-1',
            body: 'New message from server',
            status: 'delivered',
          },
        },
      ];

      // @ts-expect-error - accessing private method for testing
      await coordinator.resolveAcks(acks, mockDb);

      // Verifikasi
      const overwritten = state.records.get('chat_messages')!.get('chat-1');
      expect(overwritten).toBeDefined();
      expect(overwritten!.serverVersion).toBe(7);
      expect((overwritten as Record<string, unknown>).body).toBe('New message from server');
      expect((overwritten as Record<string, unknown>).status).toBe('delivered');
      expect(overwritten!._raw._status).toBe('synced');
    });
  });

  describe('dirty record tracking', () => {
    test('record tidak dianggap dirty setelah applyPull', async () => {
      const pullResponse: SyncPullResponse = {
        nextCursor: 'cursor-2',
        records: [
          {
            entityType: 'order',
            id: 'order-clean-1',
            serverVersion: 1,
            serverChangedAt: new Date().toISOString(),
            deleted: false,
            data: {
              customerId: 'cust-1',
              driverId: null,
              status: 'CONFIRMED',
              items: [],
              deliveryAddress: {},
              totalCents: 10000,
              currency: 'IDR',
              notes: null,
            },
          },
        ],
        serverTime: new Date().toISOString(),
      };

      // @ts-expect-error - accessing private method for testing
      await coordinator.applyPull(pullResponse, mockDb);

      // Simulasi collectDirty: query records dengan _status !== 'synced'
      const records = state.records.get('orders');
      const dirtyRecords = [...(records ?? new Map()).values()].filter(
        (r) => r._raw._status !== 'synced',
      );
      expect(dirtyRecords).toHaveLength(0);
    });
  });

  describe('localRowToSyncRecord, op classification', () => {
    const now = Date.now();

    test('record dengan _raw._status="created" menghasilkan op="create" dan baseVersion=null', async () => {
      // Arrange: buat mock row dengan _raw._status='created' (simulasi pesan baru offline)
      const newRow = createMockRow('chat-new-offline', 'created');
      newRow.serverVersion = 0;
      newRow.failedSyncAttempts = 0;
      // localRowToSyncRecord membaca createdAt/updatedAt untuk data payload
      newRow.createdAt = now;
      newRow.updatedAt = now;
      newRow.clientCreatedAt = now;
      newRow.roomId = 'room-1';
      newRow.senderId = 'user-1';
      newRow.body = 'test message';
      newRow.attachmentJson = undefined;
      newRow.status = 'pending_send';

      // @ts-expect-error - accessing private method for testing
      const record = coordinator.localRowToSyncRecord(newRow);

      // Assert: harus dikirim sebagai CREATE, bukan UPDATE
      expect(record.op).toBe('create');
      expect(record.baseVersion).toBeNull();
      expect(record.id).toBe('chat-new-offline');
    });

    test.each([
      ['updated', 'update'],
      ['deleted', 'delete'],
    ])('record dengan _raw._status="%s" menghasilkan op="%s" dan baseVersion=serverVersion', (status, op) => {
      const row = createMockRow('chat-lama', status);
      Object.assign(row, {
        serverVersion: 3,
        createdAt: now,
        updatedAt: now,
        clientCreatedAt: now,
        roomId: 'room-1',
        senderId: 'user-1',
        body: 'pesan',
        status: 'SENT',
      });

      // @ts-expect-error - accessing private method for testing
      const record = coordinator.localRowToSyncRecord(row);

      expect(record.op).toBe(op);
      expect(record.baseVersion).toBe(3);
    });
  });

  describe('retry cap, resolveAcks rejected handling', () => {
    test('rejected ack increment failedSyncAttempts', async () => {
      const pendingRow = createMockRow('chat-retry-1', 'created');
      pendingRow.serverVersion = 0;
      pendingRow.failedSyncAttempts = 0;
      pendingRow.createdAt = Date.now();
      pendingRow.updatedAt = Date.now();
      pendingRow.clientCreatedAt = Date.now();
      pendingRow.roomId = 'room-1';
      pendingRow.senderId = 'user-1';
      pendingRow.body = 'test';
      pendingRow.status = 'PENDING';
      state.records.get('chat_messages')!.set('chat-retry-1', pendingRow);

      const acks: SyncPushResponse['acks'] = [
        {
          entityType: 'chat_message',
          id: 'chat-retry-1',
          status: 'rejected',
          reason: 'Entity not found',
        },
      ];

      // @ts-expect-error - accessing private method for testing
      await coordinator.resolveAcks(acks, mockDb);

      // Verifikasi failedSyncAttempts naik
      const updatedRow = state.records.get('chat_messages')!.get('chat-retry-1')!;
      expect(updatedRow.failedSyncAttempts).toBe(1);
      // Status domain tidak berubah ke FAILED sebelum cap (MAX=5)
      expect((updatedRow as any).status).not.toBe('FAILED');
    });

    test('chat_message domain status menjadi FAILED setelah MAX_SYNC_ATTEMPTS rejections', async () => {
      const row = createMockRow('chat-perma-fail', 'created');
      row.serverVersion = 0;
      row.failedSyncAttempts = 4; // satu lagi akan mentrigger cap
      (row as any).status = 'pending_send';
      state.records.get('chat_messages')!.set('chat-perma-fail', row);

      const acks: SyncPushResponse['acks'] = [
        {
          entityType: 'chat_message',
          id: 'chat-perma-fail',
          status: 'rejected',
          reason: 'Server validation error',
        },
      ];

      // @ts-expect-error - accessing private method for testing
      await coordinator.resolveAcks(acks, mockDb);

      const updatedRow = state.records.get('chat_messages')!.get('chat-perma-fail')!;
      expect(updatedRow.failedSyncAttempts).toBe(5);
      expect((updatedRow as any).status).toBe('FAILED');
    });

    test('ack untuk pesan yang tidak ada di HP dilewati, ack sesudahnya tetap diproses', async () => {
      const row = createMockRow('chat-ada', 'created');
      state.records.get('chat_messages')!.set('chat-ada', row);
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const acks: SyncPushResponse['acks'] = ['chat-hilang', 'chat-ada'].map((id) => ({
        entityType: 'chat_message',
        id,
        status: 'accepted',
        serverVersion: 1,
        serverChangedAt: new Date().toISOString(),
      }));

      // @ts-expect-error - accessing private method for testing
      await coordinator.resolveAcks(acks, mockDb);
      warn.mockRestore();

      expect(row.status).toBe('SENT');
      expect(row._raw._status).toBe('synced');
    });

    test('record accepted setelah sebelumnya failed tidak di-count ulang (serverVersion naik)', async () => {
      // Record yang accepted akan punya serverVersion > 0, tapi collectDirty
      // tetap mengirim sebagai 'update' jika _status='updated', itu benar.
      // Yang penting: resolveAcks accepted TIDAK increment failedSyncAttempts.
      const row = createMockRow('chat-recovered', 'updated');
      row.serverVersion = 0;
      row.failedSyncAttempts = 2;
      (row as any).status = 'pending_send';
      state.records.get('chat_messages')!.set('chat-recovered', row);

      const acks: SyncPushResponse['acks'] = [
        {
          entityType: 'chat_message',
          id: 'chat-recovered',
          status: 'accepted',
          serverVersion: 5,
          serverChangedAt: new Date().toISOString(),
        },
      ];

      // @ts-expect-error - accessing private method for testing
      await coordinator.resolveAcks(acks, mockDb);

      // accepted TIDAK increment counter
      const updatedRow = state.records.get('chat_messages')!.get('chat-recovered')!;
      expect(updatedRow.failedSyncAttempts).toBe(2); // tidak berubah
      expect(updatedRow._raw._status).toBe('synced');
    });
  });

  describe('flushNow: push habis waktu', () => {
    let pushSpy: jest.SpiedFunction<typeof client.pushBatch>;

    beforeEach(() => {
      // pushBatch membalas acks kosong saat request dibatalkan setelah 8 detik.
      pushSpy = jest.spyOn(client, 'pushBatch').mockResolvedValue({ acks: [], pullDelta: undefined });
      // @ts-expect-error - akses field private untuk tes
      coordinator.db = mockDb;
    });

    afterEach(() => {
      pushSpy.mockRestore();
    });

    function seedChat(id: string, failedSyncAttempts: number): void {
      const row = createMockRow(id, 'created');
      row.serverVersion = 0;
      row.failedSyncAttempts = failedSyncAttempts;
      row.status = 'pending_send';
      row.roomId = 'room-1';
      row.senderId = 'user-1';
      row.body = 'test';
      row.clientCreatedAt = Date.now();
      row.createdAt = Date.now();
      row.updatedAt = Date.now();
      state.records.get('chat_messages')!.set(id, row);
    }

    test('push habis waktu tidak menaikkan failedSyncAttempts', async () => {
      seedChat('chat-timeout-1', 0);

      await coordinator.flushNow();

      const updatedRow = state.records.get('chat_messages')!.get('chat-timeout-1')!;
      expect(pushSpy).toHaveBeenCalledTimes(1);
      expect(updatedRow.failedSyncAttempts).toBe(0);
    });

    test('pesan chat yang sudah ditolak lima kali tidak dikirim lagi', async () => {
      seedChat('chat-batas', 5);

      expect(await coordinator.flushNow()).toBeNull();

      expect(pushSpy).not.toHaveBeenCalled();
      expect(state.records.get('chat_messages')!.get('chat-batas')!._raw._status).toBe('created');
    });

    test('push habis waktu tidak menandai pesan chat FAILED', async () => {
      seedChat('chat-timeout-fail', 4);

      const result = await coordinator.flushNow();

      const updatedRow = state.records.get('chat_messages')!.get('chat-timeout-fail')!;
      expect(pushSpy).toHaveBeenCalledTimes(1);
      expect(updatedRow.failedSyncAttempts).toBe(4);
      expect(updatedRow.status).toBe('pending_send');
      expect(result).toBeNull();
    });

    test('pesan chat tetap dikirim setelah enam kali push habis waktu', async () => {
      seedChat('chat-timeout-ulang', 0);

      for (let i = 0; i < 7; i++) {
        await coordinator.flushNow();
      }

      expect(pushSpy).toHaveBeenCalledTimes(7);
      expect(pushSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          records: [expect.objectContaining({ id: 'chat-timeout-ulang' })],
        }),
      );
    });
  });

  // drain outbox setiap status jadi 'online', termasuk transisi
  // 'unknown' -> 'online' saat app dibuka.
  describe('setupNetworkListener: drain outbox setiap perpindahan ke online', () => {
    let coordinator: SyncCoordinator;
    let pullSpy: jest.SpiedFunction<typeof client.pullBatch>;
    const { networkMonitor } = require('../map/networkMonitor');

    beforeEach(() => {
      drainMock.mockReset();
      drainMock.mockResolvedValue([]);
      networkListenerRef.current = null;
      jest.mocked(networkMonitor.getStatus).mockReturnValue('unknown');
      pullSpy = jest.spyOn(client, 'pullBatch').mockResolvedValue({ nextCursor: null, records: [], serverTime: '' });
      coordinator = new SyncCoordinator();
      // Putaran sinkron berhenti kalau db kosong, jadi db diisi dulu.
      // @ts-expect-error - akses field private untuk tes
      coordinator.db = mockDb;
    });

    afterEach(() => {
      pullSpy.mockRestore();
    });

    // Pasang listener sekali, lalu fire beberapa transisi untuk simulasi
    // rangkaian event dari networkMonitor dalam satu siklus hidup
    // coordinator. setupNetworkListener dipanggil di awal; transisi
    // berikutnya dipanggil via listener yang sudah terpasang.
    async function setupAndFire(...statuses: Array<'online' | 'offline' | 'unknown'>): Promise<void> {
      // @ts-expect-error - accessing private method for testing
      await coordinator.setupNetworkListener();
      const listener = networkListenerRef.current;
      if (!listener) throw new Error('Listener tidak terpasang');
      for (const status of statuses) {
        // Status sudah berubah sebelum pendengar dipanggil, sama seperti aslinya.
        jest.mocked(networkMonitor.getStatus).mockReturnValue(status);
        await listener(status);
      }
    }

    test("'unknown' -> 'online' memanggil drain", async () => {
      await setupAndFire('online');
      expect(drainMock).toHaveBeenCalledTimes(1);
    });

    test("'offline' -> 'online' memanggil drain", async () => {
      await setupAndFire('offline', 'online');
      // 'unknown' -> 'offline' tidak drain, 'offline' -> 'online' drain
      expect(drainMock).toHaveBeenCalledTimes(1);
    });

    test("'online' -> 'online' tidak memanggil drain (cek periodik, bukan transisi)", async () => {
      // Transisi pertama: 'unknown' -> 'online' (drain 1x)
      await setupAndFire('online', 'online');
      // Hanya satu drain (dari transisi pertama)
      expect(drainMock).toHaveBeenCalledTimes(1);
    });
  });

  // Sambung ulang dan sinkron berkala memakai putaran yang sama: outbox,
  // baris kotor, lalu tarik data.
  describe('putaran sinkron waktu jaringan tersambung lagi', () => {
    const { networkMonitor } = require('../map/networkMonitor');
    let pushSpy: jest.SpiedFunction<typeof client.pushBatch>;
    let pullSpy: jest.SpiedFunction<typeof client.pullBatch>;
    const tarikanKosong = { nextCursor: null, records: [], serverTime: '' };

    beforeEach(async () => {
      drainMock.mockReset();
      drainMock.mockResolvedValue([]);
      // Acks kosong berarti habis waktu, jadi pesannya tetap kotor dan
      // kiriman dobel kelihatan.
      pushSpy = jest.spyOn(client, 'pushBatch').mockResolvedValue({ acks: [], pullDelta: undefined });
      pullSpy = jest.spyOn(client, 'pullBatch').mockResolvedValue(tarikanKosong);
      jest.mocked(networkMonitor.getStatus).mockReturnValue('unknown');
      // @ts-expect-error - akses field private untuk tes
      coordinator.db = mockDb;
      // @ts-expect-error - akses method private untuk tes
      await coordinator.setupNetworkListener();

      const pesan = createMockRow('chat-kotor', 'created');
      pesan.clientCreatedAt = Date.now();
      pesan.createdAt = Date.now();
      pesan.updatedAt = Date.now();
      state.records.get('chat_messages')!.set(pesan.id, pesan);
    });

    afterEach(() => {
      coordinator.stop();
      pushSpy.mockRestore();
      pullSpy.mockRestore();
    });

    /** Ubah status jaringan. Hasilnya selesai waktu pendengarnya selesai. */
    function jaringan(status: NetworkStatus): unknown {
      jest.mocked(networkMonitor.getStatus).mockReturnValue(status);
      const pendengar = networkListenerRef.current;
      if (!pendengar) throw new Error('Pendengar tidak terpasang');
      return pendengar(status);
    }

    /** Janji yang diselesaikan dari luar, untuk menahan satu langkah. */
    function tahan<T>(): { janji: Promise<T>; lepas: (nilai: T) => void } {
      let lepas: (nilai: T) => void = () => {};
      const janji = new Promise<T>((selesai) => {
        lepas = selesai;
      });
      return { janji, lepas };
    }

    /** Beri giliran ke semua langkah yang tidak sedang ditahan. */
    const beriGiliran = (): Promise<void> => new Promise((selesai) => setImmediate(selesai));

    function tik(): Promise<void> {
      // @ts-expect-error - akses method private untuk tes
      return coordinator.syncTick();
    }

    test.each<[string, NetworkStatus[]]>([
      ['offline lalu online', ['offline', 'online']],
      ['offline, unknown, lalu online', ['offline', 'unknown', 'online']],
    ])('%s: outbox dikirim, pesan kotor dikirim, lalu data ditarik', async (_nama, urutan) => {
      const langkah: string[] = [];
      drainMock.mockImplementation(async () => {
        langkah.push('outbox');
        return [];
      });
      pushSpy.mockImplementation(async () => {
        langkah.push('kirim');
        return { acks: [], pullDelta: undefined };
      });
      pullSpy.mockImplementation(async () => {
        langkah.push('tarik');
        return tarikanKosong;
      });

      for (const status of urutan) await jaringan(status);

      expect(langkah).toEqual(['outbox', 'kirim', 'tarik']);
    });

    test('jaringan putus waktu outbox masih dikirim: sambungan berikutnya tetap diproses', async () => {
      const outbox = tahan<never[]>();
      drainMock.mockReturnValueOnce(outbox.janji);
      const pertama = jaringan('online');
      await beriGiliran();
      await jaringan('offline');
      outbox.lepas([]);
      await pertama;

      await jaringan('online');

      expect(drainMock).toHaveBeenCalledTimes(2);
    });

    test('sinkron berkala dilewati selama putaran masih jalan, lalu jalan lagi', async () => {
      const outbox = tahan<never[]>();
      drainMock.mockReturnValueOnce(outbox.janji);
      const pertama = jaringan('online');
      await beriGiliran();

      await tik();
      expect(drainMock).toHaveBeenCalledTimes(1);
      expect(pushSpy).not.toHaveBeenCalled();

      outbox.lepas([]);
      await pertama;
      await tik();
      expect(drainMock).toHaveBeenCalledTimes(2);
    });

    test('tarikan lama masih menggantung: sambung ulang tidak menunggunya', async () => {
      const tarikan = tahan<typeof tarikanKosong>();
      pullSpy.mockReturnValueOnce(tarikan.janji);
      await jaringan('offline');
      const lama = tik();
      await beriGiliran();
      expect(pullSpy).toHaveBeenCalledTimes(1);

      await jaringan('online');

      expect(drainMock).toHaveBeenCalledTimes(1);
      expect(pullSpy).toHaveBeenCalledTimes(2);
      tarikan.lepas(tarikanKosong);
      await lama;
    });

    test('putaran lama tertahan di outbox: tidak ikut mengirim pesan yang sama', async () => {
      const outbox = tahan<never[]>();
      drainMock.mockReturnValueOnce(outbox.janji);
      const lama = jaringan('online');
      await beriGiliran();
      await jaringan('offline');
      await jaringan('online');

      outbox.lepas([]);
      await lama;

      expect(pushSpy).toHaveBeenCalledTimes(1);
      expect(pullSpy).toHaveBeenCalledTimes(1);
    });

    test('putaran lama tertahan di kiriman pesan: tidak ikut menarik data', async () => {
      const kiriman = tahan<{ acks: never[] }>();
      pushSpy.mockReturnValueOnce(kiriman.janji);
      await jaringan('offline');
      const lama = tik();
      await beriGiliran();
      await jaringan('online');

      kiriman.lepas({ acks: [] });
      await lama;

      expect(pullSpy).toHaveBeenCalledTimes(1);
    });

    test('putaran lama selesai duluan: sinkron berkala tetap menunggu putaran baru', async () => {
      const outboxLama = tahan<never[]>();
      const outboxBaru = tahan<never[]>();
      drainMock.mockReturnValueOnce(outboxLama.janji).mockReturnValueOnce(outboxBaru.janji);
      const lama = jaringan('online');
      await beriGiliran();
      await jaringan('offline');
      const baru = jaringan('online');
      await beriGiliran();
      outboxLama.lepas([]);
      await lama;

      await tik();

      expect(drainMock).toHaveBeenCalledTimes(2);
      outboxBaru.lepas([]);
      await baru;
    });

    test('stop() di tengah putaran: putaran lama berhenti, sesi berikutnya tidak menunggunya', async () => {
      const outbox = tahan<never[]>();
      drainMock.mockReturnValueOnce(outbox.janji);
      const lama = jaringan('online');
      await beriGiliran();
      coordinator.stop();
      // @ts-expect-error - mockDb hanya berisi bagian yang dipakai coordinator
      await coordinator.start(mockDb);
      // Sesi baru mengirim pesannya sendiri, jadi hitungannya mulai dari nol lagi.
      pushSpy.mockClear();

      const sebelumTik = drainMock.mock.calls.length;
      const sesudahStop = tahan<never[]>();
      drainMock.mockReturnValueOnce(sesudahStop.janji);
      const baru = tik();
      await beriGiliran();
      expect(drainMock).toHaveBeenCalledTimes(sebelumTik + 1);

      outbox.lepas([]);
      await lama;
      expect(pushSpy).not.toHaveBeenCalled();
      sesudahStop.lepas([]);
      await baru;
    });

    describe('sesi dimulai', () => {
      function mulai(status: NetworkStatus): Promise<void> {
        jest.mocked(networkMonitor.getStatus).mockReturnValue(status);
        // @ts-expect-error - mockDb hanya berisi bagian yang dipakai coordinator
        return coordinator.start(mockDb);
      }

      test('sudah online: outbox dan pesan kotor langsung dikirim, data ditarik sekali', async () => {
        await mulai('online');

        expect(drainMock).toHaveBeenCalledTimes(1);
        expect(pushSpy).toHaveBeenCalledTimes(1);
        expect(pullSpy).toHaveBeenCalledTimes(1);
        expect(pullSpy).toHaveBeenCalledWith(expect.anything(), null, []);
      });

      test('sudah online: tarikan awal tidak menunggu outbox', async () => {
        const outbox = tahan<never[]>();
        drainMock.mockReturnValueOnce(outbox.janji);
        const sesi = mulai('online');
        await beriGiliran();

        expect(drainMock).toHaveBeenCalledTimes(1);
        expect(pullSpy).toHaveBeenCalledTimes(1);
        outbox.lepas([]);
        await sesi;
      });

      test('sudah online: kiriman tidak menunggu tarikan awal', async () => {
        const tarikan = tahan<typeof tarikanKosong>();
        pullSpy.mockReturnValueOnce(tarikan.janji);
        const sesi = mulai('online');
        await beriGiliran();

        expect(drainMock).toHaveBeenCalledTimes(1);
        expect(pushSpy).toHaveBeenCalledTimes(1);
        tarikan.lepas(tarikanKosong);
        await sesi;
      });

      test('sudah online: sinkron berkala dilewati selama kiriman awal belum selesai', async () => {
        const outbox = tahan<never[]>();
        drainMock.mockReturnValueOnce(outbox.janji);
        const sesi = mulai('online');
        await beriGiliran();

        await tik();

        expect(drainMock).toHaveBeenCalledTimes(1);
        expect(pushSpy).not.toHaveBeenCalled();
        outbox.lepas([]);
        await sesi;
      });

      test('start() dipanggil lagi waktu masih jalan: tidak mengirim ulang', async () => {
        await mulai('online');
        await mulai('online');
        await beriGiliran();

        expect(drainMock).toHaveBeenCalledTimes(1);
        expect(pushSpy).toHaveBeenCalledTimes(1);
      });

      test.each<NetworkStatus>(['unknown', 'offline'])(
        'status masih %s: kiriman menunggu status jadi online',
        async (status) => {
          await mulai(status);
          expect(drainMock).not.toHaveBeenCalled();
          expect(pushSpy).not.toHaveBeenCalled();

          await jaringan('online');
          expect(drainMock).toHaveBeenCalledTimes(1);
          expect(pushSpy).toHaveBeenCalledTimes(1);
        },
      );
    });
  });

  // Selama online, syncTick mengirim outbox di tiap sinkron berkala, supaya
  // aksi yang gagal karena gangguan sementara dicoba lagi tanpa menunggu
  // koneksi putus lalu tersambung. drainMock sama dengan yang dipakai tes
  // setupNetworkListener di atas.
  describe('syncTick: outbox dikirim tiap sinkron berkala', () => {
    const { networkMonitor } = require('../map/networkMonitor');

    beforeEach(() => {
      drainMock.mockReset();
      drainMock.mockResolvedValue([]);
      jest.mocked(networkMonitor.getStatus).mockReset();
    });

    test('memanggil drainPendingActions saat online', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('online');
      // syncTick berhenti kalau db kosong, jadi db diisi dulu.
      // @ts-expect-error - akses field private untuk tes
      coordinator.db = mockDb;
      // @ts-expect-error - akses method private untuk tes
      await coordinator.syncTick();
      expect(drainMock).toHaveBeenCalledTimes(1);
    });

    test('tidak memanggil drainPendingActions saat offline', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      // @ts-expect-error - akses field private untuk tes
      coordinator.db = mockDb;
      // @ts-expect-error - akses method private untuk tes
      await coordinator.syncTick();
      expect(drainMock).not.toHaveBeenCalled();
    });
  });
});
