/**
 * Tes untuk hook ruang chat.
 *
 * Basis data yang dipakai sungguhan (LokiJS), supaya observe benar-benar
 * memancarkan ulang saat isi baris berubah.
 */

import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Database, appSchema, tableSchema } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { ChatMessageModel } from '../db/models/ChatMessageModel';
import { OrderModel } from '../db/models/OrderModel';
import type { ChatMessageStatus } from '@delivery/shared';

// --- Mock WatermelonDB asli dipakai semua ---
jest.mock('@nozbe/watermelondb', () => {
  const asli = jest.requireActual('@nozbe/watermelondb');
  return { __esModule: true, ...asli };
});

jest.mock('react-native-config', () => ({
  default: { API_BASE_URL: 'http://localhost:3000' },
}));

// --- Mock session: id pengguna bisa ditahan buat tes ---
let tundaUserId: ((id: string | null) => void) | null = null;
let userIdTersedia: string | null = 'user-driver-1';

const mockGetCurrentUserId = jest.fn(
  (): Promise<string | null> =>
    new Promise<string | null>((resolve) => {
      if (userIdTersedia === null) {
        tundaUserId = resolve;
        return;
      }
      resolve(userIdTersedia);
    }),
);
jest.mock('../sync/session', () => ({
  getCurrentUserId: () => mockGetCurrentUserId(),
}));

// --- Mock API client, dipakai jalur kirim lewat cadangan ---
const mockSendChatMessage = jest.fn();
jest.mock('../sync/client', () => ({
  sendChatMessage: (...args: unknown[]) => mockSendChatMessage(...args),
}));

// --- Mock chatSocket ---
interface MockSocketState {
  isConnected: boolean;
  joinRoomCalls: Array<{ roomId: string }>;
  sendMessageCalls: Array<{ id: string; roomId: string; body: string }>;
  onCalls: Array<{ event: string }>;
  unsubscribes: jest.Mock<unknown[], []>[];
  connectImpl: () => Promise<void>;
  fireNewMessage: (message: unknown) => void;
  fireConnect: () => void;
  fireDisconnect: () => void;
  /** False kalau server menolak join_room. */
  joinRoomSuccess: boolean;
  /** False kalau ack send_message tidak pernah datang. */
  sendMessageAck: boolean;
}

const mockSocketState: MockSocketState = {
  isConnected: false,
  joinRoomCalls: [],
  sendMessageCalls: [],
  onCalls: [],
  unsubscribes: [],
  connectImpl: () => Promise.resolve(),
  fireNewMessage: () => {
    /* diisi di bawah */
  },
  fireConnect: () => {
    /* diisi di bawah */
  },
  fireDisconnect: () => {
    /* diisi di bawah */
  },
  joinRoomSuccess: true,
  sendMessageAck: true,
};

const mockNewMessageListeners: Array<(...args: unknown[]) => void> = [];
const mockConnectListeners: Array<(...args: unknown[]) => void> = [];
const mockDisconnectListeners: Array<(...args: unknown[]) => void> = [];

function resetMockSocketState(): void {
  mockSocketState.isConnected = false;
  mockSocketState.joinRoomCalls = [];
  mockSocketState.sendMessageCalls = [];
  mockSocketState.onCalls = [];
  mockSocketState.unsubscribes = [];
  mockSocketState.connectImpl = () => Promise.resolve();
  mockNewMessageListeners.length = 0;
  mockConnectListeners.length = 0;
  mockDisconnectListeners.length = 0;
  tundaUserId = null;
  userIdTersedia = 'user-driver-1';
  mockSocketState.joinRoomSuccess = true;
  mockSocketState.sendMessageAck = true;
}

jest.mock('../sync/socket', () => ({
  chatSocket: {
    get isConnected(): boolean {
      return mockSocketState.isConnected;
    },
    connect: () => mockSocketState.connectImpl(),
    on: (event: string, cb: (...args: unknown[]) => void): (() => void) => {
      mockSocketState.onCalls.push({ event });
      if (event === 'new_message') {
        mockNewMessageListeners.push(cb);
      } else if (event === 'connect') {
        mockConnectListeners.push(cb);
      } else if (event === 'disconnect') {
        mockDisconnectListeners.push(cb);
      }
      const unsub = jest.fn();
      mockSocketState.unsubscribes.push(unsub);
      return unsub;
    },
    emitToServer: (
      event: string,
      payload: { roomId: string; id?: string; body?: string },
      ack?: (response: unknown) => void,
    ): void => {
      if (event === 'join_room') {
        mockSocketState.joinRoomCalls.push({ roomId: payload.roomId });
        if (ack) ack({ success: mockSocketState.joinRoomSuccess });
      } else if (event === 'send_message') {
        const id = payload.id ?? '';
        mockSocketState.sendMessageCalls.push({
          id,
          roomId: payload.roomId,
          body: payload.body ?? '',
        });
        if (ack && mockSocketState.sendMessageAck) {
          ack({
            success: true,
            message: {
              id,
              roomId: payload.roomId,
              body: payload.body,
              senderId: 'user-driver-1',
              version: 3,
              clientCreatedAt: new Date().toISOString(),
              serverCreatedAt: new Date().toISOString(),
            },
          });
        }
      }
    },
  },
}));

mockSocketState.fireNewMessage = (message: unknown): void => {
  mockNewMessageListeners.forEach((cb) => cb(message));
};
mockSocketState.fireConnect = (): void => {
  mockConnectListeners.forEach((cb) => cb());
};
mockSocketState.fireDisconnect = (): void => {
  mockDisconnectListeners.forEach((cb) => cb('transport close'));
};

// --- Mock sinkronisasi, buat menarik data setelah join_room berhasil ---
const mockPullNow = jest.fn().mockResolvedValue(null);
jest.mock('../sync', () => ({
  syncCoordinator: {
    pullNow: () => mockPullNow(),
  },
}));

import { useRuangChat } from './useRuangChat';

// --- Database WatermelonDB sungguhan ---
const schemaChat = appSchema({
  version: 1,
  tables: [
    tableSchema({
      name: 'chat_messages',
      columns: [
        { name: 'room_id', type: 'string', isIndexed: true },
        { name: 'sender_id', type: 'string' },
        { name: 'body', type: 'string' },
        { name: 'attachment_json', type: 'string', isOptional: true },
        { name: 'status', type: 'string', isIndexed: true },
        { name: 'client_created_at', type: 'number' },
        { name: 'server_created_at', type: 'number', isOptional: true },
        { name: 'server_version', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
        { name: 'failed_sync_attempts', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),
    // Cukup kolom yang dibaca hook.
    tableSchema({
      name: 'orders',
      columns: [{ name: 'customer_id', type: 'string', isIndexed: true }],
    }),
  ],
});

function buatDatabase(): Database {
  const adapter = new LokiJSAdapter({
    schema: schemaChat,
    useWebWorker: false,
    useIncrementalIndexedDB: true,
    dbName: 'tes-ruang-chat',
  });
  return new Database({ adapter, modelClasses: [ChatMessageModel, OrderModel] });
}

async function simpanPesan(
  db: Database,
  isi: {
    id: string;
    senderId: string;
    body: string;
    status: ChatMessageStatus;
    waktuMs: number;
  },
): Promise<void> {
  await db.write(async () => {
    await db.get<ChatMessageModel>('chat_messages').create((m) => {
      m.roomId = 'room-abc';
      m.senderId = isi.senderId;
      m.body = isi.body;
      m.status = isi.status;
      m.clientCreatedAt = isi.waktuMs;
      m.serverVersion = 0;
    });
  });
}

/** Simpan order yang punya ruang chat ini. */
async function simpanOrder(db: Database, customerId: string): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
        id: 'room-abc',
        _status: 'synced',
        _changed: '',
        customer_id: customerId,
      }),
    );
  });
}

describe('useRuangChat', () => {
  let db: Database;

  beforeEach(async () => {
    jest.clearAllMocks();
    resetMockSocketState();
    db = buatDatabase();
  });

  test('pesan null sebelum id pengguna terbaca', async () => {
    userIdTersedia = null;

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls.length).toBe(1);
    });
    expect(result.current.pesan).toBeNull();

    await act(async () => {
      if (tundaUserId) tundaUserId('user-driver-1');
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(result.current.pesan).not.toBeNull();
    });
  });

  test('pesan sendiri dan pesan lawan dibedakan', async () => {
    await simpanPesan(db, {
      id: 'a',
      senderId: 'user-driver-1',
      body: 'halo',
      status: 'SENT',
      waktuMs: 1000,
    });
    await simpanPesan(db, {
      id: 'b',
      senderId: 'user-customer-9',
      body: 'hai',
      status: 'SENT',
      waktuMs: 2000,
    });

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(result.current.pesan).toHaveLength(2);
    });
    expect(result.current.pesan?.[0].milikSendiri).toBe(true);
    expect(result.current.pesan?.[1].milikSendiri).toBe(false);
  });

  test('di HP driver baru, pesan driver sebelumnya ditandai', async () => {
    await simpanOrder(db, 'user-customer-9');
    await simpanPesan(db, {
      id: 'a',
      senderId: 'user-driver-2',
      body: 'saya di jalan',
      status: 'SENT',
      waktuMs: 1000,
    });
    await simpanPesan(db, {
      id: 'b',
      senderId: 'user-customer-9',
      body: 'baik',
      status: 'SENT',
      waktuMs: 2000,
    });
    await simpanPesan(db, {
      id: 'c',
      senderId: 'user-driver-1',
      body: 'halo',
      status: 'SENT',
      waktuMs: 3000,
    });

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(result.current.pesan).toHaveLength(3);
    });
    expect(
      result.current.pesan?.map((item) => [item.isi, item.dariDriverSebelumnya]),
    ).toEqual([
      ['saya di jalan', true],
      ['baik', false],
      ['halo', false],
    ]);
  });

  test('pesan belum tampil selama customer order belum terbaca', async () => {
    await simpanOrder(db, 'user-customer-9');
    await simpanPesan(db, {
      id: 'a',
      senderId: 'user-driver-2',
      body: 'saya di jalan',
      status: 'SENT',
      waktuMs: 1000,
    });
    const orders = db.get<OrderModel>('orders');
    const order = await orders.find('room-abc');
    let selesaiBaca: ((baris: OrderModel) => void) | null = null;
    jest.spyOn(orders, 'find').mockReturnValue(
      new Promise<OrderModel>((resolve) => {
        selesaiBaca = resolve;
      }),
    );

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(mockPullNow).toHaveBeenCalledTimes(1);
    });
    // Beri waktu pesan dan id pengguna terbaca lebih dulu.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(result.current.pesan).toBeNull();

    await act(async () => {
      selesaiBaca?.(order);
    });
    expect(result.current.pesan?.[0].dariDriverSebelumnya).toBe(true);
  });

  test('di HP customer, pesan driver tidak ditandai', async () => {
    userIdTersedia = 'user-customer-9';
    await simpanOrder(db, 'user-customer-9');
    await simpanPesan(db, {
      id: 'a',
      senderId: 'user-driver-2',
      body: 'saya di jalan',
      status: 'SENT',
      waktuMs: 1000,
    });

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(result.current.pesan).toHaveLength(1);
    });
    expect(result.current.pesan?.[0].dariDriverSebelumnya).toBe(false);
  });

  test('customer order belum diketahui: pesan lawan tidak ditandai', async () => {
    // Baris order bisa belum ada di HP, atau ada dengan customer kosong.
    await simpanPesan(db, {
      id: 'a',
      senderId: 'user-customer-9',
      body: 'hai',
      status: 'SENT',
      waktuMs: 1000,
    });

    const tanpaOrder = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(tanpaOrder.result.current.pesan).toHaveLength(1);
    });
    expect(tanpaOrder.result.current.pesan?.[0].dariDriverSebelumnya).toBe(false);
    tanpaOrder.unmount();

    await simpanOrder(db, '');
    const customerKosong = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(customerKosong.result.current.pesan).toHaveLength(1);
    });
    expect(customerKosong.result.current.pesan?.[0].dariDriverSebelumnya).toBe(false);
  });

  test('ack socket membuat baris synced dengan changed kosong', async () => {
    mockSocketState.isConnected = true;

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(result.current.pesan).not.toBeNull();
    });

    await act(async () => {
      await result.current.kirim('halo');
    });

    const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
    expect(baris).toHaveLength(1);
    expect(baris[0]._raw._status).toBe('synced');
    expect(baris[0]._raw._changed).toBe('');
  });

  test('kirim lewat cadangan membuat baris synced dengan changed kosong', async () => {
    mockSocketState.isConnected = false;
    mockSendChatMessage.mockResolvedValue({ id: 'pesan-cadangan', version: 5 });

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(result.current.pesan).not.toBeNull();
    });

    await act(async () => {
      await result.current.kirim('halo');
    });

    const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
    expect(baris).toHaveLength(1);
    expect(baris[0]._raw._status).toBe('synced');
    expect(baris[0]._raw._changed).toBe('');
  });

  test('kirim lewat cadangan gagal membiarkan pesan tetap menunggu', async () => {
    mockSocketState.isConnected = false;
    mockSendChatMessage.mockRejectedValue(new Error('jaringan mati'));

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(result.current.pesan).not.toBeNull();
    });

    await act(async () => {
      await result.current.kirim('halo');
    });

    const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
    expect(baris).toHaveLength(1);
    expect(baris[0].status).toBe('PENDING_SEND');
    expect(result.current.pesan?.[0].keadaan).toBe('menunggu');
  });

  test('pesan dari new_message membuat baris synced dengan changed kosong', async () => {
    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(result.current.pesan).not.toBeNull();
    });
    await waitFor(() => {
      const ada = mockSocketState.onCalls.some((call) => call.event === 'new_message');
      expect(ada).toBe(true);
    });

    await act(async () => {
      mockSocketState.fireNewMessage({
        id: 'pesan-lawan',
        roomId: 'room-abc',
        senderId: 'user-customer-9',
        body: 'hai',
        version: 3,
        clientCreatedAt: new Date().toISOString(),
        serverCreatedAt: new Date().toISOString(),
      });
    });

    await waitFor(async () => {
      const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
      expect(baris).toHaveLength(1);
      expect(baris[0]._raw._status).toBe('synced');
      expect(baris[0]._raw._changed).toBe('');
    });
  });

  test('pesan dari ruang lain diabaikan', async () => {
    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(result.current.pesan).not.toBeNull();
    });
    await waitFor(() => {
      const ada = mockSocketState.onCalls.some((call) => call.event === 'new_message');
      expect(ada).toBe(true);
    });

    await act(async () => {
      mockSocketState.fireNewMessage({
        id: 'pesan-ruang-lain',
        roomId: 'room-kalau',
        senderId: 'user-customer-9',
        body: 'hai',
        version: 3,
        clientCreatedAt: new Date().toISOString(),
        serverCreatedAt: new Date().toISOString(),
      });
    });

    const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
    expect(baris).toHaveLength(0);
  });

  test('status FAILED dibaca sebagai gagal', async () => {
    await simpanPesan(db, {
      id: 'a',
      senderId: 'user-driver-1',
      body: 'halo',
      status: 'FAILED',
      waktuMs: 1000,
    });

    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(result.current.pesan).toHaveLength(1);
    });
    expect(result.current.pesan?.[0].keadaan).toBe('gagal');
  });

  test('isi kosong tidak membuat baris baru', async () => {
    const { result } = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(result.current.pesan).not.toBeNull();
    });

    await act(async () => {
      await result.current.kirim('   ');
    });

    const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
    expect(baris).toHaveLength(0);
  });

  test('dibongkar melepas semua langganan socket', async () => {
    const { unmount } = renderHook(() => useRuangChat(db, 'room-abc'));
    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls.length).toBe(1);
    });

    const jumlahLangganan = mockSocketState.unsubscribes.length;
    expect(jumlahLangganan).toBeGreaterThan(0);

    unmount();

    mockSocketState.unsubscribes.forEach((unsub) => {
      expect(unsub).toHaveBeenCalled();
    });
  });
});

describe('useRuangChat: sambungan dan tarikan data', () => {
  let db: Database;

  beforeEach(async () => {
    jest.clearAllMocks();
    resetMockSocketState();
    db = buatDatabase();
  });

  test('connect gagal lalu connect datang: join_room dikirim dan pesan tersimpan', async () => {
    mockSocketState.connectImpl = () => Promise.reject(new Error('gagal sambung'));

    renderHook(() => useRuangChat(db, 'room-abc'));

    // Pendengar new_message harus aktif walau sambungan belum berhasil.
    await waitFor(() => {
      expect(mockSocketState.onCalls.some((call) => call.event === 'new_message')).toBe(true);
    });

    await act(async () => {
      mockSocketState.fireNewMessage({
        id: 'pesan-lawan',
        roomId: 'room-abc',
        senderId: 'user-customer-9',
        body: 'hai',
        version: 3,
        clientCreatedAt: new Date().toISOString(),
        serverCreatedAt: new Date().toISOString(),
      });
    });

    await waitFor(async () => {
      const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
      expect(baris).toHaveLength(1);
    });

    // Sambungan gagal, jadi belum ada join_room.
    expect(mockSocketState.joinRoomCalls).toHaveLength(0);

    await act(async () => {
      mockSocketState.fireConnect();
    });

    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls).toHaveLength(1);
    });
  });

  test('satu join_room per sambungan: connect untuk sambungan sama tidak mengulang', async () => {
    mockSocketState.isConnected = true;

    renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls).toHaveLength(1);
    });

    await act(async () => {
      mockSocketState.fireConnect();
    });

    expect(mockSocketState.joinRoomCalls).toHaveLength(1);
  });

  test('data ditarik setelah join_room berhasil', async () => {
    renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls).toHaveLength(1);
    });
    await waitFor(() => {
      expect(mockPullNow).toHaveBeenCalledTimes(1);
    });
  });

  test('data ditarik lagi setelah sambung ulang', async () => {
    renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(mockPullNow).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      mockSocketState.fireDisconnect();
    });
    await act(async () => {
      mockSocketState.fireConnect();
    });

    await waitFor(() => {
      expect(mockPullNow).toHaveBeenCalledTimes(2);
    });
  });

  test('data tidak ditarik kalau join_room ditolak', async () => {
    mockSocketState.joinRoomSuccess = false;

    renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls).toHaveLength(1);
    });
    expect(mockPullNow).not.toHaveBeenCalled();
  });

  test('layar ditutup: tidak ada join_room lagi dan tidak ada tarikan data', async () => {
    const { unmount } = renderHook(() => useRuangChat(db, 'room-abc'));

    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls).toHaveLength(1);
    });
    await waitFor(() => {
      expect(mockPullNow).toHaveBeenCalledTimes(1);
    });

    unmount();

    await act(async () => {
      mockSocketState.fireConnect();
    });

    expect(mockSocketState.joinRoomCalls).toHaveLength(1);
    expect(mockPullNow).toHaveBeenCalledTimes(1);
  });

  test('ack yang tidak pernah datang: cadangan dipakai tepat di 8000 milidetik', async () => {
    // Timer palsu dipakai supaya batas 8000 milidetik bisa diuji tepat.
    jest.useFakeTimers({
      doNotFake: ['Date', 'nextTick', 'queueMicrotask', 'setImmediate', 'performance'],
    });

    /** Biarkan promise yang sedang berjalan selesai. */
    async function flushPromise(): Promise<void> {
      for (let i = 0; i < 20; i += 1) {
        await act(async () => {
          jest.advanceTimersByTime(0);
          await Promise.resolve();
        });
      }
    }

    try {
      mockSocketState.isConnected = true;
      mockSocketState.sendMessageAck = false;
      mockSendChatMessage.mockResolvedValue({ id: 'pesan-cadangan', version: 7 });

      const { result } = renderHook(() => useRuangChat(db, 'room-abc'));

      await flushPromise();

      void result.current.kirim('halo');
      await flushPromise();

      expect(mockSocketState.sendMessageCalls).toHaveLength(1);
      expect(mockSendChatMessage).not.toHaveBeenCalled();

      await act(async () => {
        jest.advanceTimersByTime(7999);
      });
      expect(mockSendChatMessage).not.toHaveBeenCalled();

      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(mockSendChatMessage).toHaveBeenCalledTimes(1);

      const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
      expect(baris).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
