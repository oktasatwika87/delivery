/**
 * Kursor sinkron: disimpan sesudah data tertulis, lalu dipakai di tarikan
 * berikutnya. Memakai database Loki dan modul kursor sungguhan.
 */

import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import type { ChatMessage, SyncPullResponse } from '@delivery/shared';

import { schema } from '../db/schema';
import { ChatMessageModel } from '../db/models/ChatMessageModel';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel } from '../db/models/PendingActionModel';
import type { NetworkStatus } from '../map/networkMonitor';

const mockTarik = jest.fn();
let mockKabariJaringan: (status: NetworkStatus) => Promise<void>;

jest.mock('./client', () => ({
  ...jest.requireActual('./client'),
  pullBatch: (...isi: unknown[]) => mockTarik(...isi),
}));
jest.mock('./device', () => ({ getDeviceId: () => Promise.resolve('hp-1') }));
jest.mock('./session', () => ({ getCurrentUserId: () => Promise.resolve('driver-1') }));
jest.mock('./outbox', () => ({ drainPendingActions: () => Promise.resolve([]) }));
jest.mock('../map/networkMonitor', () => ({
  networkMonitor: {
    getStatus: () => 'offline',
    subscribe: (pendengar: (status: NetworkStatus) => Promise<void>) => {
      mockKabariJaringan = pendengar;
      return () => {};
    },
  },
}));

import { syncCoordinator } from './coordinator';
import { loadCursor, saveCursor } from './cursor';

/** Tarikan berisi satu pesan chat. */
function tarikan(id: string, nextCursor: string): SyncPullResponse {
  const data: ChatMessage = {
    id,
    roomId: 'order-1',
    senderId: 'cust-1',
    body: 'halo',
    status: 'SENT',
    clientCreatedAt: '2026-12-01T00:00:00.000Z',
    version: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  return {
    nextCursor,
    records: [
      {
        entityType: 'chat_message',
        id,
        deleted: false,
        serverVersion: 1,
        serverChangedAt: data.updatedAt,
        data,
      },
    ],
    serverTime: '2026-12-01T00:01:00.000Z',
  };
}

/** Kursor yang dikirim di tiap tarikan, berurutan. */
function kursorTerkirim(): unknown[] {
  return mockTarik.mock.calls.map((isi) => isi[1]);
}

describe('kursor sinkron', () => {
  let db: Database;

  beforeEach(async () => {
    for (const cara of ['log', 'warn'] as const) {
      jest.spyOn(console, cara).mockImplementation(() => {});
    }
    mockTarik.mockReset();
    await saveCursor(null);
    db = new Database({
      adapter: new LokiJSAdapter({
        schema,
        useWebWorker: false,
        useIncrementalIndexedDB: false,
        onSetUpError: (e: Error) => {
          throw e;
        },
      }),
      modelClasses: [OrderModel, PaymentModel, ChatMessageModel, PendingActionModel],
    });
  });

  afterEach(() => {
    syncCoordinator.stop();
    jest.restoreAllMocks();
  });

  async function idTersimpan(): Promise<string[]> {
    const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
    return baris.map((b) => b.id).sort();
  }

  it('tarikan berikutnya melanjutkan dari kursor terakhir', async () => {
    mockTarik
      .mockResolvedValueOnce(tarikan('chat-1', 'kursor-1'))
      .mockResolvedValueOnce(tarikan('chat-2', 'kursor-2'))
      .mockResolvedValueOnce(tarikan('chat-3', 'kursor-3'));

    await syncCoordinator.start(db);
    await syncCoordinator.pullNow();
    await mockKabariJaringan('online');

    expect(kursorTerkirim()).toEqual([null, 'kursor-1', 'kursor-2']);
    expect(await loadCursor()).toBe('kursor-3');
    expect(await idTersimpan()).toEqual(['chat-1', 'chat-2', 'chat-3']);
  });

  it('data gagal ditulis: kursor tidak maju, tarikan berikutnya mengulang', async () => {
    mockTarik
      .mockResolvedValueOnce(tarikan('chat-1', 'kursor-1'))
      .mockResolvedValue(tarikan('chat-2', 'kursor-2'));
    await syncCoordinator.start(db);
    jest.spyOn(db, 'batch').mockRejectedValueOnce(new Error('penyimpanan penuh'));

    await syncCoordinator.pullNow();

    expect(await loadCursor()).toBe('kursor-1');
    expect(await idTersimpan()).toEqual(['chat-1']);

    await syncCoordinator.pullNow();

    expect(kursorTerkirim()).toEqual([null, 'kursor-1', 'kursor-1']);
    expect(await idTersimpan()).toEqual(['chat-1', 'chat-2']);
  });
});
