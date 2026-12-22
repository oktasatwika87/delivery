/**
 * Tes untuk ChatScreen.
 *
 * join_room dikirim ulang setiap connect, dan tidak ada join_room kalau
 * layar ditutup sebelum chatSocket.connect() resolve.
 *
 * Pola render sama dengan OrderDetailScreen.spec.tsx: withDatabase diganti
 * fungsi yang mengembalikan komponen apa adanya, database lewat prop,
 * tanpa `any`.
 */

import React from 'react';
import { AppState, Platform } from 'react-native';
import { render, waitFor, act, fireEvent } from '@testing-library/react-native';
import { Database, appSchema, tableSchema } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as reanimated from 'react-native-reanimated';

import { ChatMessageModel } from '../db/models/ChatMessageModel';

// --- Mock withDatabase: kembalikan komponen apa adanya ---
// Ditulis langsung di dalam factory karena variabel tingkat modul tidak
// selalu terbaca dengan benar dari jest.mock factory di jest@29 + babel.
// Tipe komponennya ComponentType<object>.
jest.mock('@nozbe/watermelondb/react', () => ({
  withDatabase: (Component: React.ComponentType<object>) => Component,
}));

// --- WatermelonDB asli dipakai semua, termasuk Q dan Model ---
// Model asli dipakai supaya model chat bisa diwarisi, dan tes status pesan
// butuh observe yang benar-benar memancarkan ulang saat kolom status
// berubah.
jest.mock('@nozbe/watermelondb', () => {
  const asli = jest.requireActual('@nozbe/watermelondb');
  return { __esModule: true, ...asli };
});

// --- Tiruan FlatList yang bisa digulir ---
// Tiruan FlatList bersama tidak bisa diperiksa, jadi modul react-native
// ditiru hanya di file ini: isi aslinya disebar, lalu FlatList diganti
// pembungkus forwardRef. Isinya tetap digambar FlatList tiruan yang lama,
// tapi ref-nya memberi scrollToOffset berupa jest.fn.
// Animated.FlatList mengambil FlatList dari modul yang sama, jadi ikut
// terganti.
jest.mock('react-native', () => {
  const RN = jest.requireActual<typeof import('react-native')>('react-native');
  const ReactMod = jest.requireActual<typeof import('react')>('react');
  const mockScrollToOffset = jest.fn();
  const FlatList = ReactMod.forwardRef(
    (props: PropsDaftar, ref: React.Ref<unknown>) => {
      ReactMod.useImperativeHandle(ref, () => ({
        scrollToOffset: mockScrollToOffset,
      }));
      return ReactMod.createElement(RN.FlatList, props);
    },
  );
  FlatList.displayName = 'FlatList';
  return {
    ...RN,
    FlatList,
    mockScrollToOffset,
  };
});

// --- Mock react-native-config ---
jest.mock('react-native-config', () => ({
  default: { API_BASE_URL: 'http://localhost:3000' },
}));

// --- Mock session ---
const mockGetCurrentUserId = jest.fn().mockResolvedValue('user-driver-1');
jest.mock('../sync/session', () => ({
  getCurrentUserId: () => mockGetCurrentUserId(),
}));

// --- Mock API client, dipakai jalur kirim lewat REST ---
const mockSendChatMessage = jest.fn();
jest.mock('../sync/client', () => ({
  sendChatMessage: (...args: unknown[]) => mockSendChatMessage(...args),
}));

// --- Mock sinkronisasi, dipakai tarik data setelah join_room berhasil ---
const mockPullNow = jest.fn().mockResolvedValue(null);
jest.mock('../sync', () => ({
  syncCoordinator: {
    pullNow: () => mockPullNow(),
  },
}));

// --- Mock status jaringan ---
// Layar memakai status ini untuk tahu kalau sambungan sudah putus.
let mockStatusJaringan: 'online' | 'offline' = 'online';
jest.mock('../map/useNetworkStatus', () => ({
  useNetworkStatus: () => mockStatusJaringan,
}));

// --- Mock bilah koneksi ---
// Dipakai layar lain, jadi dicatat supaya tes bisa memastikan layar chat
// tidak memasang bilah itu sendiri.
const mockBilahKoneksi = { dipakai: 0 };
jest.mock('../components/ConnectionBar', () => ({
  ConnectionBar: (): null => {
    mockBilahKoneksi.dipakai += 1;
    return null;
  },
}));

// --- Mock chatSocket ---
// chatSocket itu singleton, jadi dikendalikan penuh supaya tes bisa (a)
// menunggu join_room setelah connect, dan (b) unmount sebelum connect
// resolve. Semua emit join_room dicatat di mockSocketState.joinRoomCalls,
// dan connect bisa ditahan lewat connectImpl untuk tes unmount.
//
// Daftar listener bertipe Array<(...args: unknown[]) => void> supaya tidak
// perlu type cast. Cast dengan nama parameter di tipe fungsi membuat jest
// salah mengira `reason` sebagai variabel luar.
interface MockChatSocketState {
  isConnected: boolean;
  joinRoomCalls: Array<{ roomId: string }>;
  leaveRoomCalls: Array<{ roomId: string }>;
  sendMessageCalls: Array<{ id: string; roomId: string; body: string }>;
  sendMessageSuccess: boolean;
  onCalls: Array<{ event: string }>;
  unsubscribes: jest.Mock<unknown[], []>[];
  connectImpl: () => Promise<void>;
  fireConnect: () => void;
  fireDisconnect: (disconnectReason?: string) => void;
  fireNewMessage: (message: unknown) => void;
}

const mockSocketState: MockChatSocketState = {
  isConnected: false,
  joinRoomCalls: [],
  leaveRoomCalls: [],
  sendMessageCalls: [],
  sendMessageSuccess: true,
  onCalls: [],
  unsubscribes: [],
  connectImpl: () => Promise.resolve(),
  fireConnect: () => {
    /* diisi di bawah */
  },
  fireDisconnect: () => {
    /* diisi di bawah */
  },
  fireNewMessage: () => {
    /* diisi di bawah */
  },
};

const mockUnsubFn = jest.fn();
// Pakai Array<(...args: unknown[]) => void> supaya tidak perlu type cast
// di mock factory. Cast dengan nama parameter di tipe fungsi membuat jest
// salah mengira nama parameter itu sebagai variabel luar.
const mockConnectListeners: Array<(...args: unknown[]) => void> = [];
const mockDisconnectListeners: Array<(...args: unknown[]) => void> = [];
const mockNewMessageListeners: Array<(...args: unknown[]) => void> = [];
const mockConnectErrorListeners: Array<(...args: unknown[]) => void> = [];

// Kosongkan state sebelum require ulang modul (untuk tes yang butuh
// state bersih).
function resetMockSocketState(): void {
  mockSocketState.isConnected = false;
  mockSocketState.joinRoomCalls = [];
  mockSocketState.leaveRoomCalls = [];
  mockSocketState.sendMessageCalls = [];
  mockSocketState.sendMessageSuccess = true;
  mockSocketState.onCalls = [];
  mockSocketState.unsubscribes = [];
  mockSocketState.connectImpl = () => Promise.resolve();
  mockConnectListeners.length = 0;
  mockDisconnectListeners.length = 0;
  mockNewMessageListeners.length = 0;
  mockConnectErrorListeners.length = 0;
  mockUnsubFn.mockClear();
}

jest.mock('../sync/socket', () => ({
  chatSocket: {
    get isConnected(): boolean {
      return mockSocketState.isConnected;
    },
    connect: () => mockSocketState.connectImpl(),
    on: (event: string, cb: (...args: unknown[]) => void): (() => void) => {
      mockSocketState.onCalls.push({ event });
      if (event === 'connect') {
        mockConnectListeners.push(cb);
      } else if (event === 'disconnect') {
        mockDisconnectListeners.push(cb);
      } else if (event === 'new_message') {
        mockNewMessageListeners.push(cb);
      } else if (event === 'connect_error') {
        mockConnectErrorListeners.push(cb);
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
        if (ack) ack({ success: true });
      } else if (event === 'leave_room') {
        mockSocketState.leaveRoomCalls.push({ roomId: payload.roomId });
      } else if (event === 'send_message') {
        const id = payload.id ?? '';
        mockSocketState.sendMessageCalls.push({
          id,
          roomId: payload.roomId,
          body: payload.body ?? '',
        });
        if (ack) {
          ack({
            success: mockSocketState.sendMessageSuccess,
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

// Isi fungsi fire* setelah mock dibuat, supaya bisa memanggil semua
// listener yang terdaftar.
mockSocketState.fireConnect = (): void => {
  mockConnectListeners.forEach((cb) => cb());
};
mockSocketState.fireDisconnect = (disconnectReason = 'transport close'): void => {
  mockDisconnectListeners.forEach((cb) => cb(disconnectReason));
};
mockSocketState.fireNewMessage = (message: unknown): void => {
  mockNewMessageListeners.forEach((cb) => cb(message));
};

// --- Import setelah semua mock ---
import {
  ChatScreen,
  GERAK_KELUAR_KOSONG,
  GERAK_MASUK_HARI,
  GERAK_MASUK_LAWAN,
  GERAK_MASUK_SENDIRI,
} from './ChatScreen';

/** Props daftar pesan, dipakai pembungkus FlatList tiruan. */
type PropsDaftar = React.ComponentProps<
  typeof import('react-native').FlatList
>;

/** Catatan panggilan scrollToOffset waktu layar mengirim pesan. */
const mockScrollToOffset = jest.requireMock<{
  mockScrollToOffset: jest.Mock<
    void,
    [{ offset: number; animated?: boolean }]
  >;
}>('react-native').mockScrollToOffset;

const mockInsets = jest.mocked(useSafeAreaInsets);

// --- Database WatermelonDB sungguhan untuk tes status pesan ---
// Tes label dan penanda kirim butuh observe yang benar-benar memancarkan
// ulang saat kolom status berubah, jadi dipakai database in-memory LokiJS
// dengan model chat yang asli.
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
        { name: 'deleted_at', type: 'number' },
        { name: 'failed_sync_attempts', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),
  ],
});

function buatDatabase(): Database {
  const adapter = new LokiJSAdapter({
    schema: schemaChat,
    useWebWorker: false,
    useIncrementalIndexedDB: true,
    dbName: 'tes-chat',
  });
  return new Database({ adapter, modelClasses: [ChatMessageModel] });
}

/** Simpan satu pesan ke database tiruan. */
async function simpanPesan(
  db: Database,
  isi: string,
  pengirim: string,
  waktuMs: number,
  status: 'SENT' | 'PENDING_SEND' = 'SENT',
): Promise<void> {
  await db.write(async () => {
    await db.get<ChatMessageModel>('chat_messages').create((m) => {
      m.roomId = 'room-abc';
      m.senderId = pengirim;
      m.body = isi;
      m.status = status;
      m.clientCreatedAt = waktuMs;
      m.serverVersion = 1;
    });
  });
}

describe('ChatScreen', () => {
  let db: Database;

  beforeEach(() => {
    jest.clearAllMocks();
    resetMockSocketState();
    mockStatusJaringan = 'online';
    mockBilahKoneksi.dipakai = 0;
    mockInsets.mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
    db = buatDatabase();
  });

  function renderLayar(onBack = jest.fn()) {
    return render(
      <ChatScreen
        database={db}
        roomId="room-abc"
        lawan="Customer"
        onBack={onBack}
      />,
    );
  }

  test('connect kedua setelah join pertama mengirim join_room lagi', async () => {
    renderLayar();

    // Tunggu sampai setupSocket selesai: connect() resolve dan join_room
    // pertama terkirim.
    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls.length).toBe(1);
      expect(mockSocketState.joinRoomCalls[0]).toEqual({ roomId: 'room-abc' });
    });

    // Simulasi socket disconnect lalu connect lagi.
    await act(async () => {
      mockSocketState.fireDisconnect('transport close');
    });
    await act(async () => {
      mockSocketState.fireConnect();
    });

    // join_room HARUS terkirim lagi (1 dari awal + 1 dari reconnect = 2).
    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls.length).toBe(2);
    });
    expect(mockSocketState.joinRoomCalls[1]).toEqual({ roomId: 'room-abc' });
  });

  test('unmount sebelum connect() resolve berarti tidak ada join_room sama sekali', async () => {
    // Persiapan: connect() tidak langsung resolve, pakai deferred yang
    // dikendalikan tes supaya unmount bisa terjadi sebelum connect selesai.
    let resolveConnect: (() => void) | null = null;
    mockSocketState.connectImpl = () =>
      new Promise<void>((resolve) => {
        resolveConnect = resolve;
      });

    const { unmount } = renderLayar();

    // Beri waktu supaya effect jalan dan tertahan di await chatSocket.connect().
    // connect masih belum resolve.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    // unmount SEBELUM connect resolve.
    unmount();

    // Sekarang connect resolve dan setupSocket yang tertahan jalan lagi.
    await act(async () => {
      if (resolveConnect) resolveConnect();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    // join_room tidak boleh terkirim sama sekali.
    expect(mockSocketState.joinRoomCalls.length).toBe(0);
  });

  test('socket sudah tersambung saat layar dibuka: bilah terputus tidak tampil', async () => {
    // Socket chat bisa sudah tersambung sebelum layar ini dibuka, jadi event
    // connect tidak datang lagi untuk layar ini.
    mockSocketState.isConnected = true;

    const { queryByText } = renderLayar();

    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls.length).toBe(1);
    });

    expect(queryByText(/Koneksi real-time terputus/)).toBeNull();
  });

  test('socket sudah tersambung lalu putus: bilah terputus tampil', async () => {
    mockSocketState.isConnected = true;

    const { findByText } = renderLayar();

    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls.length).toBe(1);
    });

    await act(async () => {
      mockSocketState.isConnected = false;
      mockSocketState.fireDisconnect('transport close');
    });

    // Kabar menunggu dulu, jadi bilah baru muncul setelah tenggangnya.
    const bilah = await findByText(
      /Koneksi real-time terputus/,
      {},
      { timeout: 5000 },
    );
    expect(bilah).toBeTruthy();
  });

  test('status PENDING_SEND lalu SENT: label terkirim tampil tanpa unmount', async () => {
    const { findByLabelText } = renderLayar();

    // Pesan dibuat dengan status PENDING_SEND.
    await act(async () => {
      await simpanPesan(db, 'halo', 'user-driver-1', Date.now(), 'PENDING_SEND');
    });

    expect(await findByLabelText(/^Anda, \d\d\.\d\d, belum terkirim: halo$/)).toBeTruthy();

    // Status diubah ke SENT lewat database.write, layar tidak ditutup.
    const baris = await db.get<ChatMessageModel>('chat_messages').query().fetch();
    await act(async () => {
      await db.write(async () => {
        await baris[0].update((m) => {
          m.status = 'SENT';
        });
      });
    });

    expect(await findByLabelText(/^Anda, \d\d\.\d\d, terkirim: halo$/)).toBeTruthy();
  });

  test('layar kosong diganti daftar begitu pesan pertama masuk', async () => {
    const { getByTestId, queryByTestId, findByText } = renderLayar();

    expect(await findByText('Belum ada pesan.')).toBeTruthy();
    expect(getByTestId('chat-kosong')).toBeTruthy();

    await act(async () => {
      await simpanPesan(db, 'halo', 'user-driver-1', Date.now());
    });

    expect(await findByText('halo')).toBeTruthy();
    expect(queryByTestId('chat-kosong')).toBeNull();
  });

  test('urutan baris: pesan terbaru di atas baris yang lebih lama', async () => {
    const { getAllByText, findByText } = renderLayar();

    await act(async () => {
      await simpanPesan(db, 'halo', 'user-customer-9', Date.now() - 7200000);
      await simpanPesan(db, 'dunia', 'user-driver-1', Date.now());
    });

    expect(await findByText('dunia')).toBeTruthy();

    const urutan = getAllByText(/halo|dunia/).map((el) => String(el.props.children));
    expect(urutan).toEqual(['dunia', 'halo']);
  });

  test('nomor order tampil di kepala layar', async () => {
    const { getByText } = renderLayar();

    expect(getByText('#ROOM-ABC')).toBeTruthy();
  });

  test('tombol kembali menutup layar', () => {
    const onBack = jest.fn();
    const { getByLabelText } = renderLayar(onBack);

    fireEvent.press(getByLabelText('Kembali'));

    expect(onBack).toHaveBeenCalled();
  });

  test('layar chat tidak memasang bilah koneksi', () => {
    renderLayar();

    expect(mockBilahKoneksi.dipakai).toBe(0);
  });

  test('jarak papan ketik memakai inset bawah', () => {
    mockInsets.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });

    const { getByTestId } = renderLayar();

    expect(getByTestId('chat-layar').props.keyboardVerticalOffset).toBe(-24);
  });

  test('perilaku papan ketik di iOS memakai padding', () => {
    const ganti = jest.replaceProperty(Platform, 'OS', 'ios');

    const { getByTestId } = renderLayar();

    expect(getByTestId('chat-layar').props.behavior).toBe('padding');

    ganti.restore();
  });

  test('perilaku papan ketik di Android tidak memakai padding', () => {
    const { getByTestId } = renderLayar();

    expect(getByTestId('chat-layar').props.behavior).toBeUndefined();
  });
});

// Penanda kirim di baris pesan
describe('ChatScreen: penanda kirim di baris pesan', () => {
  let db: Database;

  beforeEach(() => {
    jest.clearAllMocks();
    resetMockSocketState();
    mockSocketState.isConnected = false;
    mockStatusJaringan = 'online';
    db = buatDatabase();
  });

  async function kirimPesan(): Promise<void> {
    const { getByTestId } = render(
      <ChatScreen
        database={db}
        roomId="room-abc"
        lawan="Customer"
        onBack={jest.fn()}
      />,
    );
    await waitFor(() => {
      expect(mockSocketState.joinRoomCalls.length).toBe(1);
    });
    await waitFor(() => {
      expect(getByTestId('chat-kosong')).toBeTruthy();
    });
    await act(async () => {
      fireEvent.changeText(getByTestId('chat-ketik'), 'halo');
    });
    await act(async () => {
      fireEvent.press(getByTestId('chat-kirim'));
    });
  }

  async function barisPesan(): Promise<ChatMessageModel[]> {
    return db.get<ChatMessageModel>('chat_messages').query().fetch();
  }

  test('ack socket sukses: baris synced dan changed kosong', async () => {
    mockSocketState.isConnected = true;

    await kirimPesan();

    await waitFor(async () => {
      const baris = await barisPesan();
      expect(baris).toHaveLength(1);
      expect(baris[0]._raw._status).toBe('synced');
      expect(baris[0]._raw._changed).toBe('');
    });
  });

  test('kirim lewat REST sukses: baris synced dan changed kosong', async () => {
    mockSocketState.isConnected = false;
    mockSendChatMessage.mockResolvedValue({ id: 'pesan-rest', version: 5 });

    await kirimPesan();

    await waitFor(async () => {
      const baris = await barisPesan();
      expect(baris).toHaveLength(1);
      expect(baris[0]._raw._status).toBe('synced');
      expect(baris[0]._raw._changed).toBe('');
    });
  });

  test('pesan sendiri dari new_message: baris synced dan changed kosong', async () => {
    mockSocketState.isConnected = false;
    // REST gagal, jadi baris masih PENDING_SEND saat echo new_message datang.
    mockSendChatMessage.mockRejectedValue(new Error('jaringan mati'));

    await kirimPesan();

    await waitFor(() => {
      expect(mockSendChatMessage).toHaveBeenCalledTimes(1);
    });
    const idPesan = String(mockSendChatMessage.mock.calls[0][0].id);

    await act(async () => {
      mockSocketState.fireNewMessage({
        id: idPesan,
        roomId: 'room-abc',
        senderId: 'user-driver-1',
        body: 'halo',
        version: 3,
        clientCreatedAt: new Date().toISOString(),
        serverCreatedAt: new Date().toISOString(),
      });
    });

    await waitFor(async () => {
      const baris = await barisPesan();
      expect(baris).toHaveLength(1);
      expect(baris[0]._raw._status).toBe('synced');
      expect(baris[0]._raw._changed).toBe('');
    });
  });
});

// Gerak pesan yang baru masuk
describe('ChatScreen: gerak pesan', () => {
  let db: Database;

  beforeEach(() => {
    jest.clearAllMocks();
    resetMockSocketState();
    mockStatusJaringan = 'online';
    mockInsets.mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
    db = buatDatabase();
  });

  function renderLayar() {
    return render(
      <ChatScreen
        database={db}
        roomId="room-abc"
        lawan="Customer"
        onBack={jest.fn()}
      />,
    );
  }

  test('pesan sendiri naik dari kolom ketik', async () => {
    const { findByText, getAllByTestId } = renderLayar();

    // Layar kosong dulu, jadi pesan ini benar-benar pesan baru.
    expect(await findByText('Belum ada pesan.')).toBeTruthy();

    await act(async () => {
      await simpanPesan(db, 'halo', 'user-driver-1', Date.now());
    });

    expect(await findByText('halo')).toBeTruthy();

    const baris = getAllByTestId('baris-masuk');
    expect(baris[0].props.entering).toBe(GERAK_MASUK_SENDIRI);
  });

  test('pesan lawan masuk dari kiri', async () => {
    const { findByText, getAllByTestId } = renderLayar();

    expect(await findByText('Belum ada pesan.')).toBeTruthy();

    await act(async () => {
      await simpanPesan(db, 'halo', 'user-customer-9', Date.now());
    });

    expect(await findByText('halo')).toBeTruthy();

    const baris = getAllByTestId('baris-masuk');
    expect(baris[0].props.entering).toBe(GERAK_MASUK_LAWAN);
  });

  test('baris hari pudar masuk', async () => {
    const { findByText, getAllByTestId } = renderLayar();

    expect(await findByText('Belum ada pesan.')).toBeTruthy();

    await act(async () => {
      await simpanPesan(db, 'halo', 'user-driver-1', Date.now());
    });

    expect(await findByText('halo')).toBeTruthy();

    const baris = getAllByTestId('baris-masuk');
    expect(baris[1].props.entering).toBe(GERAK_MASUK_HARI);
  });

  test('isi data pertama tidak bergerak', async () => {
    // Pesan sudah ada sebelum layar dibuka, jadi ini isi data pertama.
    await simpanPesan(db, 'halo', 'user-driver-1', Date.now());

    const { findByText, getAllByTestId } = renderLayar();

    expect(await findByText('halo')).toBeTruthy();

    const baris = getAllByTestId('baris-masuk');
    expect(baris[0].props.entering).toBeUndefined();
  });

  test('layar kosong keluar dengan pudar', async () => {
    const { findByTestId } = renderLayar();

    const kosong = await findByTestId('chat-kosong');
    expect(kosong.props.exiting).toBe(GERAK_KELUAR_KOSONG);
  });

  test('kirim menggulir daftar ke paling bawah', async () => {
    const { findByText, getByTestId } = renderLayar();

    expect(await findByText('Belum ada pesan.')).toBeTruthy();

    await act(async () => {
      await simpanPesan(db, 'halo', 'user-driver-1', Date.now());
    });
    expect(await findByText('halo')).toBeTruthy();

    await act(async () => {
      fireEvent.changeText(getByTestId('chat-ketik'), 'dunia');
    });
    await act(async () => {
      fireEvent.press(getByTestId('chat-kirim'));
    });

    expect(mockScrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: true });
  });

  test('kurangi gerakan mematikan animasi gulir', async () => {
    const spy = jest
      .spyOn(reanimated, 'useReducedMotion')
      .mockReturnValue(true);

    const { findByText, getByTestId } = renderLayar();

    expect(await findByText('Belum ada pesan.')).toBeTruthy();

    await act(async () => {
      await simpanPesan(db, 'halo', 'user-driver-1', Date.now());
    });
    expect(await findByText('halo')).toBeTruthy();

    await act(async () => {
      fireEvent.changeText(getByTestId('chat-ketik'), 'dunia');
    });
    await act(async () => {
      fireEvent.press(getByTestId('chat-kirim'));
    });

    expect(mockScrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });

    spy.mockRestore();
  });
});

describe('ChatScreen: label hari', () => {
  test('label ikut berganti kalau hari berganti selagi layar terbuka', async () => {
    jest.clearAllMocks();
    resetMockSocketState();
    mockStatusJaringan = 'online';
    mockInsets.mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
    const db = buatDatabase();
    const jam = jest
      .spyOn(Date, 'now')
      .mockReturnValue(new Date(2026, 11, 22, 23, 50).getTime());

    try {
      await simpanPesan(
        db,
        'halo',
        'user-driver-1',
        new Date(2026, 11, 22, 23, 40).getTime(),
      );
      const { findByText, queryByText, getAllByTestId } = render(
        <ChatScreen
          database={db}
          roomId="room-abc"
          lawan="Customer"
          onBack={jest.fn()}
        />,
      );
      expect(await findByText('Hari ini')).toBeTruthy();

      jam.mockReturnValue(new Date(2026, 11, 23, 0, 10).getTime());
      await act(async () => {
        jest
          .mocked(AppState.addEventListener)
          .mock.calls.forEach(([, pendengar]) => pendengar('active'));
      });

      expect(queryByText('Hari ini')).toBeNull();
      expect(await findByText('Kemarin')).toBeTruthy();
      // Hanya labelnya yang berganti, jadi tidak ada baris yang bergerak.
      getAllByTestId('baris-masuk').forEach((baris) => {
        expect(baris.props.entering).toBeUndefined();
      });
    } finally {
      jam.mockRestore();
    }
  });
});
