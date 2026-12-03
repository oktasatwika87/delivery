/**
 * Tes beranda customer.
 *
 * Data order dibuat di database Loki sungguhan, karena kolomnya dibaca lewat
 * _getRaw. Kueri dan observabelnya ditiru, jadi tes bisa mengatur isi layar
 * dan memeriksa argumen kuerinya.
 */

import React from 'react';
import { FlatList } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Subject } from 'rxjs';
import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import logger from '@nozbe/watermelondb/utils/common/logger';

import { schema } from '../db/schema';
import { OrderModel } from '../db/models/OrderModel';
import { ScreenFrame } from '../components/ScreenFrame';
import { ThemeProvider, TEMA_CUSTOMER } from '../theme/ThemeProvider';
import { CustomerHomeScreen } from './CustomerHomeScreen';

// mock-prefix wajib karena diakses dari jest.mock factory (hoisting).
const mockQWhere = jest.fn((kolom: string, nilai: unknown) => ({
  __type: 'where',
  kolom,
  nilai,
}));
const mockQSortBy = jest.fn((kolom: string, arah: unknown) => ({
  __type: 'sortBy',
  kolom,
  arah,
}));

jest.mock('@nozbe/watermelondb', () => {
  const asli = jest.requireActual<typeof import('@nozbe/watermelondb')>(
    '@nozbe/watermelondb',
  );
  return {
    ...asli,
    Q: {
      where: (kolom: string, nilai: unknown) => mockQWhere(kolom, nilai),
      sortBy: (kolom: string, arah: unknown) => mockQSortBy(kolom, arah),
      desc: 'desc',
    },
  };
});

// Database yang dipakai kueri ditiru, jadi kueri tidak menyentuh database
// Loki. Baris ordernya tetap baris sungguhan.
const mockObserveWithColumns = jest.fn(() => ordersSubject);
const mockQuery = jest.fn(() => ({ observeWithColumns: mockObserveWithColumns }));
const mockDatabaseGet = jest.fn(() => ({ query: mockQuery }));
const mockDatabase = { get: mockDatabaseGet };

jest.mock('@nozbe/watermelondb/react', () => {
  const react = jest.requireActual<typeof import('react')>('react');
  return {
    withDatabase: (Component: React.ComponentType<Record<string, unknown>>) =>
      (props: Record<string, unknown>) =>
        react.createElement(Component, { ...props, database: mockDatabase }),
    withObservables: (
      triggerProps: string[],
      getObs: (
        props: Record<string, unknown>,
      ) => Record<
        string,
        { subscribe: (cb: (v: unknown) => void) => { unsubscribe: () => void } }
      >,
    ): ((
      Base: React.ComponentType<Record<string, unknown>>,
    ) => React.ComponentType<Record<string, unknown>>) => {
      return (
        Base: React.ComponentType<Record<string, unknown>>,
      ): React.ComponentType<Record<string, unknown>> => {
        function HOCWrapper(props: Record<string, unknown>): React.JSX.Element {
          const [obsValues, setObsValues] = react.useState<Record<string, unknown>>(
            {},
          );
          const triggerKey = triggerProps
            .map((p) => String(props[p]))
            .join('|');
          react.useEffect(() => {
            const observables = getObs(props);
            const subs: Array<{ unsubscribe: () => void }> = [];
            for (const [key, value] of Object.entries(observables)) {
              if (value && typeof value.subscribe === 'function') {
                const sub = value.subscribe((v: unknown) => {
                  setObsValues((prev) => ({ ...prev, [key]: v }));
                });
                subs.push(sub);
              }
            }
            return () => {
              for (const s of subs) s.unsubscribe();
            };
          }, [triggerKey]);
          return react.createElement(Base, { ...props, ...obsValues });
        }
        HOCWrapper.displayName = 'WithObservablesHOC';
        return HOCWrapper;
      };
    },
  };
});

// Pengaman data order yang dikirim ke layar.
const ordersSubject = new Subject<OrderModel[]>();

// Status jaringan dipakai layar, jadi ditiru supaya tes tidak bergantung
// pada koneksi mesin.
jest.mock('../map/useNetworkStatus', () => ({
  useNetworkStatus: () => 'online',
}));

// Penyegaran data ditiru, supaya tes bisa memeriksa pemanggil dan nilai
// indikatornya.
const mockTerlihatDipakai: boolean[] = [];
const mockMenyegarkan = { nilai: false };
const mockSegarkan = jest.fn();

jest.mock('./useSegarkanBeranda', () => ({
  useSegarkanBeranda: (terlihat: boolean) => {
    mockTerlihatDipakai.push(terlihat);
    return { menyegarkan: mockMenyegarkan.nilai, segarkan: mockSegarkan };
  },
}));

// Keadaan app aktif ditiru, supaya tes bisa mengatur app di depan atau latar.
let mockAppAktif = true;

jest.mock('./useAppAktif', () => ({
  useAppAktif: () => mockAppAktif,
}));

// Rute di dalam kartu ditiru, jadi tes tidak menggambar rute sungguhan.
const mockRute: { props: Record<string, unknown> | null } = { props: null };

jest.mock('../components/TrackRoute', () => ({
  TrackRoute: (props: Record<string, unknown>) => {
    mockRute.props = props;
    return null;
  },
}));

// Ayunan helm ditiru, jadi tes bisa memeriksa waktu ayunan dimulai.
const mockAyunkan = jest.fn();
const mockSudut = { value: 0 };

jest.mock('../components/motion/useAyunHelm', () => ({
  useAyunHelm: () => ({
    sudut: mockSudut,
    ayunkan: (jeda: number) => mockAyunkan(jeda),
  }),
}));

// Logo ditiru, jadi sudut ayunan yang diterima kepala bisa diperiksa.
let mockLogoAyun: unknown = undefined;

jest.mock('../theme/Logo', () => {
  const asli = jest.requireActual<typeof import('../theme/Logo')>(
    '../theme/Logo',
  );
  const mockReact = jest.requireActual<typeof import('react')>('react');
  const mockTampilan = jest.requireActual<typeof import('react-native')>(
    'react-native',
  );
  return {
    ...asli,
    Logo: (props: { height?: number; ayun?: unknown }) => {
      mockLogoAyun = props.ayun;
      return mockReact.createElement(mockTampilan.View, {
        accessible: true,
        accessibilityLabel: 'M Delivery',
      });
    },
  };
});

// Ilustrasi layar kosong ditiru, jadi jeda gambar garis birunya bisa dicek.
const mockIlustrasi: { props: { jeda?: number } | null } = { props: null };

jest.mock('../components/IlustrasiKirim', () => ({
  IlustrasiKirim: (props: { jeda?: number }) => {
    mockIlustrasi.props = props;
    return null;
  },
}));

// Baris daftar ditiru, jadi jeda masuk tiap baris bisa diperiksa.
const mockJedaBaris: Array<{ id: string; index: number; delay?: number }> = [];

jest.mock('../components/motion/listEnter', () => {
  const asli = jest.requireActual<typeof import('../components/motion/listEnter')>(
    '../components/motion/listEnter',
  );
  const mockReact = jest.requireActual<typeof import('react')>('react');
  return {
    ...asli,
    ListEnterRow: (props: {
      tracker: {
        decide: (
          id: string,
          index: number,
          awal: boolean,
        ) => { delay?: number };
      };
      id: string;
      index: number;
      children: React.ReactNode;
    }) => {
      const keputusan = props.tracker.decide(props.id, props.index, false);
      mockJedaBaris.push({
        id: props.id,
        index: props.index,
        delay: keputusan.delay,
      });
      return mockReact.createElement(mockReact.Fragment, null, props.children);
    },
  };
});

// Pengguna yang sedang login ditiru.
const mockGetCurrentUserId = jest.fn();

jest.mock('../sync/session', () => ({
  getCurrentUserId: () => mockGetCurrentUserId(),
}));

const MENIT = 60 * 1000;
const JAM = 60 * MENIT;
/** Waktu dasar tes, supaya lama order bisa dihitung dari satu titik. */
const SEKARANG = Date.now();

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

interface IsianBaris {
  id: string;
  status: string;
  totalCents?: number;
  currency?: string;
  dibuatMs?: number;
  diubahMs?: number;
  street?: string;
  city?: string;
  postalCode?: string;
}

let db: Database;

beforeAll(() => {
  // Log Loki hanya berisik, jadi dimatikan supaya keluaran tes tetap enak
  // dibaca.
  logger.silence();
  db = buatDatabase();
});

async function seedBaris(isi: IsianBaris): Promise<OrderModel> {
  let baris: OrderModel | null = null;
  const dibuat = isi.dibuatMs ?? SEKARANG - JAM;
  const diubah = isi.diubahMs ?? dibuat;
  await db.write(async () => {
    const prepared = db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
      id: isi.id,
      _status: 'synced',
      _changed: '',
      customer_id: 'user-1',
      driver_id: null,
      status: isi.status,
      items_json: '[]',
      address_json: JSON.stringify({
        street: isi.street ?? null,
        city: isi.city ?? null,
        postalCode: isi.postalCode ?? null,
      }),
      total_cents: isi.totalCents ?? 50000,
      currency: isi.currency ?? 'IDR',
      notes: null,
      server_version: 1,
      deleted_at: null,
      failed_sync_attempts: 0,
      cancelled_by: null,
      cancel_reason: null,
      last_conflict_reason: null,
      last_conflict_at: null,
      created_at: dibuat,
      updated_at: diubah,
    });
    await db.batch(prepared);
    baris = await db.get<OrderModel>('orders').find(isi.id);
  });
  if (baris === null) throw new Error('baris order tidak tersimpan');
  return baris;
}

/**
 * Render beranda.
 *
 * Pembacaan userId selesai asynchronous, jadi ditunggu di dalam act supaya
 * tidak bumping peringatan act.
 */
async function renderBeranda(
  terlihat = true,
): Promise<ReturnType<typeof render> & { mockNavigate: jest.Mock; onLogout: jest.Mock }> {
  const mockNavigate = jest.fn();
  const onLogout = jest.fn();
  const tampilan = render(
    <ThemeProvider name={TEMA_CUSTOMER}>
      <CustomerHomeScreen
        onLogout={onLogout}
        navigation={{ navigate: mockNavigate }}
        terlihat={terlihat}
      />
    </ThemeProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  return { ...tampilan, mockNavigate, onLogout };
}

/** Render beranda lalu kirim data order ke layar. */
async function renderDengan(
  baris: OrderModel[],
  terlihat = true,
): Promise<ReturnType<typeof render> & { mockNavigate: jest.Mock; onLogout: jest.Mock }> {
  const hasil = await renderBeranda(terlihat);
  await waitFor(() => {
    expect(mockQuery).toHaveBeenCalled();
  });
  await act(async () => {
    ordersSubject.next(baris);
  });
  return hasil;
}

beforeEach(() => {
  mockQWhere.mockClear();
  mockQSortBy.mockClear();
  mockObserveWithColumns.mockClear();
  mockQuery.mockClear();
  mockDatabaseGet.mockClear();
  mockSegarkan.mockClear();
  mockTerlihatDipakai.length = 0;
  mockMenyegarkan.nilai = false;
  mockAppAktif = true;
  mockRute.props = null;
  mockAyunkan.mockClear();
  mockLogoAyun = undefined;
  mockIlustrasi.props = null;
  mockJedaBaris.length = 0;
  mockGetCurrentUserId.mockReset();
  mockGetCurrentUserId.mockResolvedValue('user-1');
});

/**
 * Jeda masuk tiap baris, diambil dari pemakaian pertama saja.
 *
 * Baris daftar dirender ulang setiap data berubah, jadi catatannya bisa
 * berisi baris yang sama berkali-kali.
 */
function jedaPertama(): Array<{ id: string; index: number; delay?: number }> {
  const hasil: Array<{ id: string; index: number; delay?: number }> = [];
  const sudah = new Set<string>();
  for (const baris of mockJedaBaris) {
    if (sudah.has(baris.id)) continue;
    sudah.add(baris.id);
    hasil.push(baris);
  }
  return hasil;
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('CustomerHomeScreen', () => {
  it('(a) kueri memakai customer_id, deleted_at null, dan urut created_at desc', async () => {
    await renderBeranda();

    await waitFor(() => {
      expect(mockQuery).toHaveBeenCalledTimes(1);
    });

    expect(mockQWhere).toHaveBeenCalledWith('customer_id', 'user-1');
    expect(mockQWhere).toHaveBeenCalledWith('deleted_at', null);
    expect(mockQSortBy).toHaveBeenCalledWith('created_at', 'desc');
    expect(mockQuery).toHaveBeenCalledWith(
      expect.objectContaining({ __type: 'where', kolom: 'customer_id' }),
      expect.objectContaining({ __type: 'where', kolom: 'deleted_at', nilai: null }),
      expect.objectContaining({ __type: 'sortBy', kolom: 'created_at' }),
    );
  });

  it('(b) baris daftar menampilkan nomor pendek, label status, dan total Rp', async () => {
    const baris = await seedBaris({
      id: 'order-abcdef1234567890',
      status: 'DELIVERED',
      totalCents: 50000,
      dibuatMs: SEKARANG - 2 * JAM,
      diubahMs: SEKARANG - 2 * JAM,
    });

    const { queryByText } = await renderDengan([baris]);

    expect(queryByText(/#ORDER-AB/)).not.toBeNull();
    expect(queryByText('Terkirim')).not.toBeNull();
    expect(queryByText('Rp 50.000')).not.toBeNull();
  });

  it('(c) observeWithColumns dipanggil dengan kolom status, total_cents, updated_at', async () => {
    await renderDengan([]);

    expect(mockObserveWithColumns).toHaveBeenCalledWith([
      'status',
      'total_cents',
      'updated_at',
    ]);
  });

  it('(c) baris termutasi memperbarui label status', async () => {
    const aktif = await seedBaris({
      id: 'orderaktif0001',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });
    const selesai = await seedBaris({
      id: 'orderselesai001',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 2 * JAM,
      diubahMs: SEKARANG - 2 * JAM,
    });

    const { queryByText } = await renderDengan([aktif, selesai]);

    expect(queryByText('Terkirim')).not.toBeNull();

    await db.write(async () => {
      await selesai.update((m) => {
        m.status = 'CANCELLED';
      });
    });
    await act(async () => {
      ordersSubject.next([aktif, selesai]);
    });

    await waitFor(() => {
      expect(queryByText('Dibatalkan')).not.toBeNull();
    });
    expect(queryByText('Terkirim')).toBeNull();
  });

  it('(d) ketuk baris daftar dan kartu aktif membuka status order', async () => {
    const aktif = await seedBaris({
      id: 'orderaktif0002',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });
    const selesai = await seedBaris({
      id: 'orderselesai002',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 2 * JAM,
      diubahMs: SEKARANG - 2 * JAM,
    });

    const { mockNavigate, queryByLabelText, queryByText } = await renderDengan([
      aktif,
      selesai,
    ]);

    fireEvent.press(queryByText(/Order #ORDERSE/));
    expect(mockNavigate).toHaveBeenCalledWith('OrderTracking', {
      orderId: 'orderselesai002',
    });

    fireEvent.press(
      queryByLabelText('Order aktif, Mencari driver. Buka status order'),
    );
    expect(mockNavigate).toHaveBeenCalledWith('OrderTracking', {
      orderId: 'orderaktif0002',
    });
  });

  it('(e) daftar kosong menampilkan Belum ada order dan kalimat body', async () => {
    const { queryByText } = await renderDengan([]);

    expect(queryByText('Belum ada order')).not.toBeNull();
    expect(
      queryByText('Buat order pertama Anda. Bayar tunai saat barang sampai.'),
    ).not.toBeNull();
    expect(queryByText('Belum ada order.')).toBeNull();
  });

  it('(f) userId kosong tidak menjalankan kueri', async () => {
    mockGetCurrentUserId.mockResolvedValue(null);

    const { queryByText } = await renderBeranda();

    await waitFor(() => {
      expect(queryByText('Belum ada order')).not.toBeNull();
    });
    expect(mockQuery).not.toHaveBeenCalled();
    expect(mockQWhere).not.toHaveBeenCalled();
    expect(mockQSortBy).not.toHaveBeenCalled();
  });

  it('(g) tombol Keluar di kepala memanggil onLogout', async () => {
    const { onLogout, queryByLabelText, queryByText } = await renderBeranda();

    fireEvent.press(queryByLabelText('Keluar'));

    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(queryByText('Logout')).toBeNull();
  });

  it('(h) tombol Buat Order Baru membuka layar order baru', async () => {
    const { mockNavigate, queryByText } = await renderDengan([]);

    fireEvent.press(queryByText('Buat Order Baru'));

    expect(mockNavigate).toHaveBeenCalledWith('OrderCreate');
  });

  it('(i) 15 order tetap punya tombol Keluar dan Buat Order Baru', async () => {
    const baris = [];
    for (let i = 0; i < 15; i++) {
      baris.push(
        await seedBaris({
          id: `orderdaftar${String(i).padStart(3, '0')}`,
          status: 'DELIVERED',
          dibuatMs: SEKARANG - (i + 1) * MENIT,
          diubahMs: SEKARANG - (i + 1) * MENIT,
        }),
      );
    }

    const { queryByText } = await renderDengan(baris);

    expect(queryByText('Keluar')).not.toBeNull();
    expect(queryByText('Buat Order Baru')).not.toBeNull();
  });

  it('kartu aktif memakai order aktif terbaru, order aktif lain dikelompokkan', async () => {
    const aktifBaru = await seedBaris({
      id: 'aktifbaru0001',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });
    const aktifLama = await seedBaris({
      id: 'aktiflama0002',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - 5 * MENIT,
      diubahMs: SEKARANG - 5 * MENIT,
    });
    const selesai = await seedBaris({
      id: 'selesai000003',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 2 * MENIT,
      diubahMs: SEKARANG - 2 * MENIT,
    });

    const { getAllByText, queryByLabelText, queryByText } = await renderDengan([
      aktifBaru,
      aktifLama,
      selesai,
    ]);

    expect(
      queryByLabelText('Order aktif, Mencari driver. Buka status order'),
    ).not.toBeNull();
    expect(queryByText('Order aktif lainnya')).not.toBeNull();
    expect(queryByText('Order sebelumnya')).not.toBeNull();

    const urutan = getAllByText(/Order #/).map((el) => String(el.props.children));
    expect(urutan[0]).toContain('AKTIFBAR');
    expect(urutan[1]).toContain('AKTIFLAM');
    expect(urutan[2]).toContain('SELESAI0');
  });

  it('order terkirim 14 menit lalu jadi kartu utama', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(SEKARANG);

    const baris = await seedBaris({
      id: 'orderbaru000001',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 20 * MENIT,
      diubahMs: SEKARANG - 14 * MENIT,
    });

    const { queryByLabelText } = await renderDengan([baris]);

    expect(queryByLabelText('Order aktif, Terkirim. Buka status order')).not.toBeNull();
  });

  it('order terkirim 16 menit lalu pindah ke daftar sebelumnya', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(SEKARANG);

    const baris = await seedBaris({
      id: 'orderlamanya0002',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 20 * MENIT,
      diubahMs: SEKARANG - 16 * MENIT,
    });

    const { queryByLabelText, queryByText } = await renderDengan([baris]);

    expect(queryByLabelText(/Order aktif,/)).toBeNull();
    expect(queryByText('Order sebelumnya')).not.toBeNull();
    expect(queryByText(/#ORDERLAM/)).not.toBeNull();
  });

  it('kartu tanpa order lain menampilkan kalimat selesai, bukan layar kosong', async () => {
    const aktif = await seedBaris({
      id: 'orderaktifcccc03',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });

    const { queryByText } = await renderDengan([aktif]);

    expect(queryByText('Order yang sudah selesai akan tampil di sini.')).not.toBeNull();
    expect(queryByText('Belum ada order')).toBeNull();
  });

  it('selama memuat kepala dan tombol order baru tetap tampil', async () => {
    mockGetCurrentUserId.mockReturnValue(new Promise<string | null>(() => {}));

    const { queryByText } = await renderBeranda();

    expect(queryByText('Order saya')).not.toBeNull();
    expect(queryByText('Buat Order Baru')).not.toBeNull();
    expect(queryByText('Belum ada order')).toBeNull();
    expect(
      queryByText('Order yang sudah selesai akan tampil di sini.'),
    ).toBeNull();
  });

  it('penyegaran data memakai status terlihat dari layar', async () => {
    const hasil = await renderBeranda(false);

    expect(mockTerlihatDipakai).toContain(false);

    const daftar = hasil.UNSAFE_getByType(FlatList);
    const refresh = daftar.props.refreshControl;
    expect(refresh.props.refreshing).toBe(false);

    await act(async () => {
      refresh.props.onRefresh();
    });
    expect(mockSegarkan).toHaveBeenCalledTimes(1);

    mockMenyegarkan.nilai = true;
    hasil.rerender(
      <ThemeProvider name={TEMA_CUSTOMER}>
        <CustomerHomeScreen
          onLogout={jest.fn()}
          navigation={{ navigate: jest.fn() }}
          terlihat={false}
        />
      </ThemeProvider>,
    );

    const daftarBaru = hasil.UNSAFE_getByType(FlatList);
    expect(daftarBaru.props.refreshControl.props.refreshing).toBe(true);
  });

  it('kota dan kode pos tampil sebagai satu baris', async () => {
    const baris = await seedBaris({
      id: 'orderalamat0001',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 2 * JAM,
      diubahMs: SEKARANG - 2 * JAM,
      street: 'Jl. Merdeka 10',
      city: 'Denpasar',
      postalCode: '80111',
    });

    const { queryByText } = await renderDengan([baris]);

    expect(queryByText('Denpasar 80111')).not.toBeNull();
  });

  it('ayunan helm cuma sekali saat layar dipasang', async () => {
    const hasil = await renderBeranda();

    expect(mockAyunkan).toHaveBeenCalledTimes(1);
    expect(mockAyunkan).toHaveBeenCalledWith(120);

    const baris = await seedBaris({
      id: 'orderayun0001',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 2 * JAM,
      diubahMs: SEKARANG - 2 * JAM,
    });

    await act(async () => {
      ordersSubject.next([baris]);
    });

    expect(mockAyunkan).toHaveBeenCalledTimes(1);

    hasil.rerender(
      <ThemeProvider name={TEMA_CUSTOMER}>
        <CustomerHomeScreen
          onLogout={jest.fn()}
          navigation={{ navigate: jest.fn() }}
          terlihat
        />
      </ThemeProvider>,
    );

    expect(mockAyunkan).toHaveBeenCalledTimes(1);
  });

  it('sudut ayunan diteruskan ke logo di kepala', async () => {
    await renderBeranda();

    expect(mockLogoAyun).toBe(mockSudut);
  });

  it('goyang hanya untuk langkah tiga saat terlihat dan app aktif', async () => {
    const perjalanan = await seedBaris({
      id: 'orderjalan0001',
      status: 'OUT_FOR_DELIVERY',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });

    await renderDengan([perjalanan]);

    expect(mockRute.props?.langkah).toBe(3);
    expect(mockRute.props?.goyang).toBe(true);
    expect(mockRute.props?.denyut).toBe(true);
  });

  it('goyang dan denyut mati saat layar tidak terlihat', async () => {
    const perjalanan = await seedBaris({
      id: 'orderjalan0002',
      status: 'OUT_FOR_DELIVERY',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });

    await renderDengan([perjalanan], false);

    expect(mockRute.props?.goyang).toBe(false);
    expect(mockRute.props?.denyut).toBe(false);
  });

  it('goyang dan denyut mati saat app di latar', async () => {
    mockAppAktif = false;

    const perjalanan = await seedBaris({
      id: 'orderjalan0003',
      status: 'OUT_FOR_DELIVERY',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });

    await renderDengan([perjalanan]);

    expect(mockRute.props?.goyang).toBe(false);
    expect(mockRute.props?.denyut).toBe(false);
  });

  it('goyang mati untuk langkah selain tiga, denyut tetap hidup', async () => {
    const mencari = await seedBaris({
      id: 'ordercari00001',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });

    await renderDengan([mencari]);

    expect(mockRute.props?.goyang).toBe(false);
    expect(mockRute.props?.denyut).toBe(true);
  });

  it('kartu aktif punya gerak masuk dan gerak keluar', async () => {
    const aktif = await seedBaris({
      id: 'orderkartu0001',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });

    const hasil = await renderDengan([aktif]);

    const kartu = hasil.getByTestId('kartu-aktif');
    expect(kartu.props.entering).toBeDefined();
    expect(kartu.props.exiting).toBeDefined();
  });

  it('ganti order aktif memasang kartu baru', async () => {
    const lama = await seedBaris({
      id: 'orderlama00001',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - 5 * MENIT,
      diubahMs: SEKARANG - 5 * MENIT,
    });

    const hasil = await renderDengan([lama]);
    const kartuLama = hasil.getByTestId('kartu-aktif');

    const baru = await seedBaris({
      id: 'orderbaru00001',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });

    await act(async () => {
      ordersSubject.next([baru, lama]);
    });

    const kartuBaru = hasil.getByTestId('kartu-aktif');
    expect(kartuBaru).not.toBe(kartuLama);
  });

  it('bilah bawah diberi jeda naik', async () => {
    const hasil = await renderBeranda();

    const kerangka = hasil.UNSAFE_getByType(ScreenFrame);
    expect(kerangka.props.jedaNaikBilahBawah).toBe(200);
  });

  it('baris daftar masuk berurutan dan judul ikut dihitung', async () => {
    const aktif = await seedBaris({
      id: 'orderaktif0111',
      status: 'ASSIGNED',
      dibuatMs: SEKARANG - MENIT,
      diubahMs: SEKARANG - MENIT,
    });
    const selesaiSatu = await seedBaris({
      id: 'orderlist0001',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 3 * MENIT,
      diubahMs: SEKARANG - 3 * MENIT,
    });
    const selesaiDua = await seedBaris({
      id: 'orderlist0002',
      status: 'DELIVERED',
      dibuatMs: SEKARANG - 2 * MENIT,
      diubahMs: SEKARANG - 2 * MENIT,
    });

    await renderDengan([aktif, selesaiSatu, selesaiDua]);

    const jeda = jedaPertama();
    expect(jeda).toHaveLength(3);
    expect(jeda[0].id).toBe('judul-sebelumnya');
    expect(jeda[0].delay).toBe(260);
    expect(jeda[1].delay).toBe(310);
    expect(jeda[2].delay).toBe(360);
  });

  it('ilustrasi layar kosong diberi jeda gambar', async () => {
    await renderDengan([]);

    expect(mockIlustrasi.props?.jeda).toBe(260);
  });
});
