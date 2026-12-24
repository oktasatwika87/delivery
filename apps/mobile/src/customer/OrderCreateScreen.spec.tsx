/**
 * Tes layar buat order.
 *
 * Yang diuji: isi form dan aturan kolomnya, total yang selalu tampil,
 * pengiriman order ke server, penanganan galat, dan keadaan tombol kirim
 * waktu jaringan tidak ada.
 */

import React from 'react';
import { Alert, ScrollView, StyleSheet, TextInput } from 'react-native';
import {
  act,
  fireEvent,
  render,
  waitFor,
  type RenderResult,
} from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import type { CreateOrderInput, Order } from '@delivery/shared';

import { OrderCreateScreen, type OrderCreateScreenProps } from './OrderCreateScreen';
import { staggerDelay } from '../components/motion/presets';
import { JARAK_BILAH_BAWAH } from '../components/ScreenFrame';
import { space, themes } from '../theme/tokens';
import type { NetworkStatus } from '../map/networkMonitor';

/** Panggilan createOrder yang tercatat. */
const mockCreateOrder = jest.fn<Promise<Order>, [CreateOrderInput]>();
/** Getaran kotak kolom yang tercatat. */
const mockHapticError = jest.fn();
/** Status jaringan yang dipakai layar. */
const mockStatusJaringan: { nilai: NetworkStatus } = { nilai: 'online' };

/** Posisi mentah dari layanan lokasi. */
interface PosisiMentah {
  coords: { latitude: number; longitude: number };
  timestamp: number;
}

/** Pendengar posisi yang dipakai layanan lokasi. */
type PendengarPosisi = (posisi: PosisiMentah) => void;

type IzinLokasi = 'granted' | 'denied' | 'blocked' | 'never_asked';

const mockRequestPermission = jest.fn<Promise<IzinLokasi>, []>();
const mockGetLastKnown = jest.fn<Promise<PosisiMentah | null>, []>();
const mockSubscribe = jest.fn<Promise<() => void>, [PendengarPosisi]>();
const mockLepas = jest.fn<void, []>();

// Berapa kali kotak kolom bergetar karena pengiriman gagal.
var mockJumlahGetar = 0;

// Jeda masuk baris form yang tercatat. Deklarasinya pakai var supaya
// nilainya belum ada waktu factory jest.mock dipanggil.
var mockJedaMasuk: number[] = [];

// Preset gerak ditiru supaya jeda masuk tiap baris bisa dicek.
jest.mock('../components/motion/presets', () => {
  const asli = jest.requireActual<typeof import('../components/motion/presets')>(
    '../components/motion/presets',
  );
  return {
    ...asli,
    enterFromBelow: (jeda = 0) => {
      mockJedaMasuk?.push(jeda);
      return asli.enterFromBelow(jeda);
    },
  };
});

// Nama fungsi dari locationService dipakai hook titik antar.
jest.mock('../map/location', () => ({
  locationService: {
    requestPermission: () => mockRequestPermission(),
    getLastKnown: () => mockGetLastKnown(),
    subscribe: (pendengar: PendengarPosisi) => mockSubscribe(pendengar),
    hasPermission: () => true,
  },
}));

jest.mock('../map/useNetworkStatus', () => ({
  useNetworkStatus: () => mockStatusJaringan.nilai,
}));

jest.mock('../haptics', () => ({
  hapticError: () => mockHapticError(),
}));

jest.mock('../sync/client', () => {
  const actual = jest.requireActual<typeof import('../sync/client')>(
    '../sync/client',
  );
  return {
    ...actual,
    createOrder: (isi: CreateOrderInput) => mockCreateOrder(isi),
  };
});

// Getaran kotak kolom dihitung sendiri, supaya tes bisa menghitung berapa
// kolom yang bergetar waktu pengiriman gagal.
jest.mock('../components/motion/useFieldShake', () => {
  const ReactMod = require('react');
  return {
    useFieldShake: () => {
      const shake = ReactMod.useCallback(() => {
        mockJumlahGetar += 1;
      }, []);
      return { style: { transform: [{ translateX: 0 }] }, shake };
    },
  };
});

/** Jawaban server yang dipakai saat order berhasil. */
const ORDER: Order = {
  id: 'order-123',
  customerId: 'user-1',
  status: 'PENDING',
  items: [],
  deliveryAddress: {
    recipientName: 'Budi Santoso',
    phone: '081234567890',
    street: 'Jl. Merdeka No. 1',
    city: 'Jakarta',
    postalCode: '10110',
  },
  totalCents: 50000,
  currency: 'IDR',
  createdAt: '2026-08-30T00:00:00Z',
  updatedAt: '2026-08-30T00:00:00Z',
  version: 1,
};

/** Penuntas order yang sedang dikirim. */
const penuntas: Array<(order: Order) => void> = [];

interface HasilRender {
  pohon: RenderResult;
  onBack: jest.Mock<void, []>;
  onSukses: jest.Mock<void, [string]>;
}

/** Render layar buat order dengan props bawaan. */
function renderLayar(props: Partial<OrderCreateScreenProps> = {}): HasilRender {
  const onBack = jest.fn<void, []>();
  const onSukses = jest.fn<void, [string]>();
  const pohon = render(
    <OrderCreateScreen onBack={onBack} onCreateSuccess={onSukses} {...props} />,
  );
  return { pohon, onBack, onSukses };
}

/** Isi semua kolom dengan isi yang benar. */
function isiForm(pohon: RenderResult): void {
  fireEvent.changeText(pohon.getByTestId('order-nama'), 'Budi Santoso');
  fireEvent.changeText(pohon.getByTestId('order-hp'), '081234567890');
  fireEvent.changeText(pohon.getByTestId('order-alamat'), 'Jl. Merdeka No. 1');
  fireEvent.changeText(pohon.getByTestId('order-kota'), 'Jakarta');
  fireEvent.changeText(pohon.getByTestId('order-kode-pos'), '10110');
  fireEvent.changeText(pohon.getByTestId('order-barang'), 'Nasi Goreng');
  fireEvent.changeText(pohon.getByTestId('order-jumlah'), '2');
  fireEvent.changeText(pohon.getByTestId('order-harga'), '25000');
}

/** Tunggu sampai titik antar punya posisi. */
async function tungguPosisi(pohon: RenderResult): Promise<void> {
  await waitFor(() => {
    expect(pohon.getByText('-8.65000, 115.21670')).toBeTruthy();
  });
}

/** Buat createOrder menggantung, supaya layar sedang mengirim. */
function tahanOrder(): void {
  mockCreateOrder.mockImplementationOnce(
    () =>
      new Promise<Order>((selesai) => {
        penuntas.push(selesai);
      }),
  );
}

/** Tunggu sampai alur izin lokasi selesai, semuanya di dalam act. */
async function tungguLokasi(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

/** Catat letak sebuah baris form, supaya layar tahu ke mana harus menggulir. */
function catatLetak(pohon: RenderResult, baris: number, y: number): void {
  fireEvent(pohon.getByTestId(`baris-form-${baris}`), 'layout', {
    nativeEvent: { layout: { x: 0, y, width: 320, height: 80 } },
  });
}

/** Warna tepi kotak sebuah kolom. */
function warnaTepi(pohon: RenderResult, testID: string): unknown {
  const kotak = pohon.getByTestId(testID).parent?.parent;
  const gaya = StyleSheet.flatten(kotak?.props.style);
  return gaya?.borderColor;
}

/** Teks tombol kirim. */
function tekanKirim(pohon: RenderResult): void {
  fireEvent.press(pohon.getByTestId('order-kirim'));
}

describe('OrderCreateScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockJumlahGetar = 0;
    mockJedaMasuk.length = 0;
    penuntas.length = 0;
    mockStatusJaringan.nilai = 'online';
    mockCreateOrder.mockReset();
    mockCreateOrder.mockResolvedValue(ORDER);
    mockRequestPermission.mockReset();
    mockRequestPermission.mockResolvedValue('granted');
    mockGetLastKnown.mockReset();
    mockGetLastKnown.mockResolvedValue({
      coords: { latitude: -8.65, longitude: 115.2167 },
      timestamp: 1000,
    });
    mockSubscribe.mockReset();
    mockSubscribe.mockResolvedValue(mockLepas);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('layar tampil: judul layar, dua judul bagian, dan semua kolom isian', async () => {
    const { pohon } = renderLayar();

    expect(pohon.getByText('Buat order')).toBeTruthy();
    expect(pohon.getByText('Penerima')).toBeTruthy();
    expect(pohon.getByText('Barang')).toBeTruthy();
    expect(pohon.getByTestId('gulir-form')).toBeTruthy();
    expect(pohon.getByTestId('baris-total')).toBeTruthy();
    expect(pohon.getByTestId('order-kirim')).toBeTruthy();
    expect(pohon.getByTestId('order-nama')).toBeTruthy();
    expect(pohon.getByTestId('order-hp')).toBeTruthy();
    expect(pohon.getByTestId('order-alamat')).toBeTruthy();
    expect(pohon.getByTestId('order-kota')).toBeTruthy();
    expect(pohon.getByTestId('order-kode-pos')).toBeTruthy();
    expect(pohon.getByTestId('order-barang')).toBeTruthy();
    expect(pohon.getByTestId('order-jumlah')).toBeTruthy();
    expect(pohon.getByTestId('order-harga')).toBeTruthy();
    expect(pohon.getByTestId('order-catatan')).toBeTruthy();

    await tungguLokasi();
  });

  it('kirim kosong: galat kolom tampil dan order tidak dibuat', async () => {
    const { pohon } = renderLayar();

    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Nama penerima wajib diisi')).toBeTruthy();
    });
    expect(pohon.getByText('Nomor HP wajib diisi')).toBeTruthy();
    expect(pohon.getByText('Alamat wajib diisi')).toBeTruthy();
    expect(pohon.getByText('Kota wajib diisi')).toBeTruthy();
    expect(pohon.getByText('Kode pos wajib diisi')).toBeTruthy();
    expect(pohon.getByText('Nama barang wajib diisi')).toBeTruthy();
    expect(pohon.getByText('Harga satuan harus lebih dari 0')).toBeTruthy();
    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('jumlah 0: galat jumlah tampil dan order tidak dibuat', async () => {
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    fireEvent.changeText(pohon.getByTestId('order-jumlah'), '0');
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Jumlah harus lebih dari 0')).toBeTruthy();
    });
    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('harga 0: galat harga tampil dan order tidak dibuat', async () => {
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    fireEvent.changeText(pohon.getByTestId('order-harga'), '0');
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Harga satuan harus lebih dari 0')).toBeTruthy();
    });
    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('jumlah negatif diubah jadi lima dan terkirim sebagai lima', async () => {
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    fireEvent.changeText(pohon.getByTestId('order-jumlah'), '-5');

    expect(pohon.getByTestId('order-jumlah').props.value).toBe('5');

    tekanKirim(pohon);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });
    expect(mockCreateOrder.mock.calls[0][0].items[0].quantity).toBe(5);
  });

  it('isi lengkap: order dibuat dengan isi, jumlah, harga, dan koordinat yang benar', async () => {
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });

    const isi = mockCreateOrder.mock.calls[0][0];
    expect(isi.items).toHaveLength(1);
    expect(isi.items[0].name).toBe('Nasi Goreng');
    expect(isi.items[0].quantity).toBe(2);
    expect(isi.items[0].unitPriceCents).toBe(25000);
    expect(isi.deliveryAddress.recipientName).toBe('Budi Santoso');
    expect(isi.deliveryAddress.phone).toBe('081234567890');
    expect(isi.deliveryAddress.street).toBe('Jl. Merdeka No. 1');
    expect(isi.deliveryAddress.city).toBe('Jakarta');
    expect(isi.deliveryAddress.postalCode).toBe('10110');
    // Koordinat ikut dikirim dengan urutan [lng, lat].
    expect(isi.deliveryAddress.coordinates).toEqual([115.2167, -8.65]);
  });

  it('harga tampil bertitik tapi terkirim tanpa titik', async () => {
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);

    expect(pohon.getByTestId('order-harga').props.value).toBe('25.000');

    tekanKirim(pohon);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });
    expect(mockCreateOrder.mock.calls[0][0].items[0].unitPriceCents).toBe(25000);
  });

  it('sukses: centang muncul lalu pindah ke status order setelah 520 ms', async () => {
    const { pohon, onSukses } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);

    jest.useFakeTimers();
    tekanKirim(pohon);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });

    await act(async () => {
      await jest.advanceTimersByTimeAsync(519);
    });
    expect(onSukses).not.toHaveBeenCalled();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(1);
    });
    expect(onSukses).toHaveBeenCalledTimes(1);
    expect(onSukses).toHaveBeenCalledWith('order-123');
  });

  it('sukses: layar dibongkar sebelum waktunya tidak memanggil onCreateSuccess', async () => {
    const { pohon, onSukses } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);

    jest.useFakeTimers();
    tekanKirim(pohon);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    pohon.unmount();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(600);
    });
    expect(onSukses).not.toHaveBeenCalled();
  });

  it('sukses: ketukan kirim sesudah berhasil tidak membuat order kedua', async () => {
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);

    jest.useFakeTimers();
    tekanKirim(pohon);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });

    tekanKirim(pohon);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(600);
    });

    expect(mockCreateOrder).toHaveBeenCalledTimes(1);
  });

  it('sukses: tidak ada dialog, Alert tidak pernah dipanggil', async () => {
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);

    jest.useFakeTimers();
    tekanKirim(pohon);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(600);
    });

    expect(jest.mocked(Alert.alert)).not.toHaveBeenCalled();
  });

  it('kirim gagal: banner tampil dan isian tetap', async () => {
    mockCreateOrder.mockRejectedValueOnce(new Error('jaringan putus'));
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Gagal terhubung ke server')).toBeTruthy();
    });
    expect(pohon.getByTestId('order-nama').props.value).toBe('Budi Santoso');
  });

  it('sesi berakhir: banner minta masuk lagi', async () => {
    const { UnauthorizedError } = jest.requireActual<
      typeof import('../sync/client')
    >('../sync/client');
    mockCreateOrder.mockRejectedValueOnce(new UnauthorizedError());
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Sesi berakhir')).toBeTruthy();
    });
    expect(pohon.getByText('Silakan masuk lagi.')).toBeTruthy();
  });

  it('order ditolak server: banner minta periksa isian', async () => {
    const { ApiError } = jest.requireActual<typeof import('../sync/client')>(
      '../sync/client',
    );
    mockCreateOrder.mockRejectedValueOnce(new ApiError('ditolak', 400));
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Order ditolak server')).toBeTruthy();
    });
    expect(pohon.getByText('Periksa isinya, lalu coba lagi.')).toBeTruthy();
  });

  it('server bermasalah: banner minta coba lagi sebentar lagi', async () => {
    const { ApiError } = jest.requireActual<typeof import('../sync/client')>(
      '../sync/client',
    );
    mockCreateOrder.mockRejectedValueOnce(new ApiError('rusak', 500));
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Gagal membuat order')).toBeTruthy();
    });
    expect(
      pohon.getByText('Server sedang bermasalah. Coba lagi sebentar lagi.'),
    ).toBeTruthy();
  });

  describe('jawaban pertama tidak sampai', () => {
    /** Order tersimpan dengan isi yang sama dengan sebuah kiriman. */
    const simpan = (isi: CreateOrderInput): Order => ({
      ...ORDER,
      id: isi.id ?? '',
      items: isi.items.map((barang) => ({ ...barang, id: 'b-1' })),
      deliveryAddress: isi.deliveryAddress,
      notes: isi.notes,
    });

    /** Kirim sekali tanpa jawaban, padahal ordernya sudah masuk di server. */
    async function kirimTanpaJawaban(): Promise<HasilRender> {
      const galat = Object.assign(new Error('dibatalkan'), { name: 'AbortError' });
      mockCreateOrder
        .mockRejectedValueOnce(galat)
        .mockImplementation(() => Promise.resolve(simpan(mockCreateOrder.mock.calls[0][0])));
      const hasil = renderLayar();
      await tungguPosisi(hasil.pohon);
      isiForm(hasil.pohon);
      tekanKirim(hasil.pohon);
      await waitFor(() => {
        expect(hasil.pohon.getByText('Gagal terhubung ke server')).toBeTruthy();
      });
      return hasil;
    }

    it('banner menyuruh kirim lagi dan menjamin ordernya tidak dobel', async () => {
      const { pohon } = await kirimTanpaJawaban();

      expect(
        pohon.getByText(
          'Coba kirim lagi. Kalau ordernya ternyata sudah masuk, tidak akan dibuat dua kali.',
        ),
      ).toBeTruthy();
    });

    it('kirim lagi memakai id yang sama lalu pindah ke status order', async () => {
      const { pohon, onSukses } = await kirimTanpaJawaban();

      tekanKirim(pohon);

      await waitFor(() => {
        expect(onSukses).toHaveBeenCalledTimes(1);
      });
      const [pertama, kedua] = mockCreateOrder.mock.calls.map(([isi]) => isi.id);
      expect(pertama).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(kedua).toBe(pertama);
      expect(onSukses).toHaveBeenCalledWith(pertama);
    });

    it('isian diubah dulu: pengguna diberi tahu perubahannya tidak ikut, tidak langsung pindah', async () => {
      const { pohon, onSukses } = await kirimTanpaJawaban();

      fireEvent.changeText(pohon.getByTestId('order-jumlah'), '3');
      tekanKirim(pohon);

      await waitFor(() => {
        expect(pohon.getByText('Order sebelumnya sudah masuk')).toBeTruthy();
      });
      expect(mockCreateOrder.mock.calls[1][0].id).toBe(mockCreateOrder.mock.calls[0][0].id);
      expect(onSukses).not.toHaveBeenCalled();

      fireEvent.press(pohon.getByText('Lihat order'));

      expect(onSukses).toHaveBeenCalledTimes(1);
      expect(onSukses).toHaveBeenCalledWith(mockCreateOrder.mock.calls[0][0].id);
    });

    it('layar yang dibuka lagi memakai id baru', async () => {
      const { pohon } = await kirimTanpaJawaban();
      pohon.unmount();

      const lagi = renderLayar();
      await tungguPosisi(lagi.pohon);
      isiForm(lagi.pohon);
      tekanKirim(lagi.pohon);

      await waitFor(() => {
        expect(mockCreateOrder).toHaveBeenCalledTimes(2);
      });
      expect(mockCreateOrder.mock.calls[1][0].id).not.toBe(mockCreateOrder.mock.calls[0][0].id);
    });
  });

  it('banner hilang waktu isian diubah', async () => {
    mockCreateOrder.mockRejectedValueOnce(new Error('jaringan putus'));
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Gagal terhubung ke server')).toBeTruthy();
    });

    fireEvent.changeText(pohon.getByTestId('order-nama'), 'Budi');

    expect(pohon.queryByText('Gagal terhubung ke server')).toBeNull();
  });

  it('ketuk dua kali hanya membuat satu order', async () => {
    tahanOrder();
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      penuntas[0]?.(ORDER);
    });
  });

  it('izin ditolak: kirim menampilkan galat titik antar dan order tidak dibuat', async () => {
    mockRequestPermission.mockResolvedValue('denied');
    const { pohon } = renderLayar();

    await waitFor(() => {
      expect(pohon.getByText('Izin lokasi ditolak')).toBeTruthy();
    });

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Titik antar belum didapat.')).toBeTruthy();
    });
    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('posisi dari langganan dipakai untuk koordinat', async () => {
    mockGetLastKnown.mockResolvedValue(null);
    let pendengar: PendengarPosisi | null = null;
    mockSubscribe.mockImplementation((dengar: PendengarPosisi) => {
      pendengar = dengar;
      return Promise.resolve(mockLepas);
    });

    const { pohon } = renderLayar();

    await waitFor(() => {
      expect(mockSubscribe).toHaveBeenCalled();
    });

    await act(async () => {
      pendengar?.({
        coords: { latitude: -8.65, longitude: 115.2167 },
        timestamp: 1000,
      });
    });

    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });
    expect(mockCreateOrder.mock.calls[0][0].deliveryAddress.coordinates).toEqual([
      115.2167, -8.65,
    ]);
  });

  it('dibongkar saat mengirim tidak memunculkan apa pun', async () => {
    tahanOrder();
    const { pohon, onSukses } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });

    pohon.unmount();

    await act(async () => {
      penuntas[0]?.(ORDER);
    });

    expect(jest.mocked(Alert.alert)).not.toHaveBeenCalled();
    expect(onSukses).not.toHaveBeenCalled();
  });

  it('menutup layar melepas langganan posisi', async () => {
    const { pohon } = renderLayar();

    await waitFor(() => {
      expect(mockSubscribe).toHaveBeenCalled();
    });

    pohon.unmount();

    await waitFor(() => {
      expect(mockLepas).toHaveBeenCalled();
    });
  });

  it('coba lagi mengulang permintaan izin', async () => {
    mockRequestPermission.mockResolvedValueOnce('denied');
    mockRequestPermission.mockResolvedValueOnce('granted');
    const { pohon } = renderLayar();

    await waitFor(() => {
      expect(pohon.getByText('Izin lokasi ditolak')).toBeTruthy();
    });

    expect(mockSubscribe).not.toHaveBeenCalled();

    fireEvent.press(pohon.getByText('Coba lagi'));

    await waitFor(() => {
      expect(mockSubscribe).toHaveBeenCalled();
    });
  });

  it('galat titik antar hilang begitu posisi didapat', async () => {
    mockGetLastKnown.mockResolvedValue(null);
    let pendengar: PendengarPosisi | null = null;
    mockSubscribe.mockImplementation((dengar: PendengarPosisi) => {
      pendengar = dengar;
      return Promise.resolve(mockLepas);
    });

    const { pohon } = renderLayar();

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Titik antar belum didapat.')).toBeTruthy();
    });
    expect(mockCreateOrder).not.toHaveBeenCalled();

    await act(async () => {
      pendengar?.({
        coords: { latitude: -8.65, longitude: 115.2167 },
        timestamp: 1000,
      });
    });

    expect(pohon.queryByText('Titik antar belum didapat.')).toBeNull();
  });

  it('galat titik antar muncul bersama galat kolom lain', async () => {
    mockRequestPermission.mockResolvedValue('denied');
    const { pohon } = renderLayar();

    await waitFor(() => {
      expect(pohon.getByText('Izin lokasi ditolak')).toBeTruthy();
    });

    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Nama penerima wajib diisi')).toBeTruthy();
    });
    expect(pohon.getByText('Titik antar belum didapat.')).toBeTruthy();
  });

  it('total berubah mengikuti jumlah dan harga', async () => {
    const { pohon } = renderLayar();

    expect(pohon.getByText('Rp 0')).toBeTruthy();

    isiForm(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Rp 50.000')).toBeTruthy();
    });

    fireEvent.changeText(pohon.getByTestId('order-jumlah'), '3');

    await waitFor(() => {
      expect(pohon.getByText('Rp 75.000')).toBeTruthy();
    });
  });

  it('bilah bawah: pembungkus baris total punya jarak yang sama dengan jarak bilah', async () => {
    const { pohon } = renderLayar();

    // Pembungkus langsung berarti induk pertama yang tipenya string, bukan
    // leluhur lain yang kebetulan punya gap.
    let pembungkus = pohon.getByTestId('baris-total').parent;
    while (pembungkus !== null && typeof pembungkus.type !== 'string') {
      pembungkus = pembungkus.parent;
    }
    const gaya = StyleSheet.flatten(pembungkus?.props.style);

    expect(gaya?.gap).toBe(JARAK_BILAH_BAWAH);

    await tungguLokasi();
  });

  it('hanya kolom catatan yang punya contoh isi', async () => {
    const { pohon } = renderLayar();

    const adaContoh = pohon
      .UNSAFE_getAllByType(TextInput)
      .filter((kolom) => kolom.props.placeholder !== undefined);

    expect(adaContoh).toHaveLength(1);
    expect(adaContoh[0].props.placeholder).toBe('Contoh: titip di pos satpam');

    await tungguLokasi();
  });

  it('offline: tombol kirim mati dengan baris bantu dan order tidak dibuat', async () => {
    mockStatusJaringan.nilai = 'offline';
    const { pohon } = renderLayar();

    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    expect(
      pohon.getByText('Butuh koneksi internet untuk membuat order'),
    ).toBeTruthy();
    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('unknown: tombol kirim mati dengan baris bantu dan order tidak dibuat', async () => {
    mockStatusJaringan.nilai = 'unknown';
    const { pohon } = renderLayar();

    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    expect(
      pohon.getByText('Butuh koneksi internet untuk membuat order'),
    ).toBeTruthy();
    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('Tutup tidak jalan selama mengirim', async () => {
    tahanOrder();
    const { pohon, onBack } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    tekanKirim(pohon);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });

    fireEvent.press(pohon.getByLabelText('Tutup'));

    expect(onBack).not.toHaveBeenCalled();

    await act(async () => {
      penuntas[0]?.(ORDER);
    });
  });

  it('galat kolom membuat kolom bergetar', async () => {
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    tekanKirim(pohon);

    await waitFor(() => {
      expect(pohon.getByText('Nama penerima wajib diisi')).toBeTruthy();
    });
    expect(mockJumlahGetar).toBe(7);
  });

  it('pindah kolom lewat tombol papan ketik', async () => {
    const { pohon } = renderLayar();

    expect(warnaTepi(pohon, 'order-hp')).not.toBe(themes.gelap.focus);

    fireEvent(pohon.getByTestId('order-nama'), 'submitEditing');

    expect(warnaTepi(pohon, 'order-hp')).toBe(themes.gelap.focus);

    fireEvent(pohon.getByTestId('order-kota'), 'submitEditing');

    expect(warnaTepi(pohon, 'order-kode-pos')).toBe(themes.gelap.focus);
    // Tiruan TextInput tidak memblur kolom sebelumnya, jadi fokus lama
    // tidak ikut hilang di tes.

    await tungguLokasi();
  });

  it('baris form masuk berurutan: jeda baris pertama dan terakhir', async () => {
    renderLayar();

    expect(mockJedaMasuk).toContain(200);
    expect(mockJedaMasuk).toContain(200 + staggerDelay(9));

    await tungguLokasi();
  });

  it('kirim gagal: layar menggulir ke baris kode pos', async () => {
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    fireEvent.changeText(pohon.getByTestId('order-kode-pos'), '');
    catatLetak(pohon, 4, 520);

    tekanKirim(pohon);

    expect(spyGulir).toHaveBeenCalledWith({ y: 520 - space[4], animated: true });
  });

  it('kirim gagal: layar menggulir ke baris harga', async () => {
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    fireEvent.changeText(pohon.getByTestId('order-harga'), '');
    catatLetak(pohon, 8, 1200);

    tekanKirim(pohon);

    expect(spyGulir).toHaveBeenCalledWith({ y: 1200 - space[4], animated: true });
  });

  it('kirim gagal: layar menggulir ke baris titik antar', async () => {
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    mockGetLastKnown.mockResolvedValue(null);

    const { pohon } = renderLayar();

    isiForm(pohon);
    catatLetak(pohon, 5, 700);

    tekanKirim(pohon);

    expect(spyGulir).toHaveBeenCalledWith({ y: 700 - space[4], animated: true });

    await tungguLokasi();
  });

  it('kirim gagal: layar menggulir ke baris paling atas dari beberapa galat', async () => {
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    catatLetak(pohon, 1, 120);
    catatLetak(pohon, 8, 1200);

    tekanKirim(pohon);

    expect(spyGulir).toHaveBeenCalledWith({ y: 120 - space[4], animated: true });
  });

  it('kirim gagal tanpa letak baris: layar tidak menggulir', async () => {
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    fireEvent.changeText(pohon.getByTestId('order-kode-pos'), '');

    tekanKirim(pohon);

    expect(spyGulir).not.toHaveBeenCalled();
  });

  it('kurangi gerakan: layar menggulir tanpa animasi', async () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    fireEvent.changeText(pohon.getByTestId('order-kode-pos'), '');
    catatLetak(pohon, 4, 520);

    tekanKirim(pohon);

    expect(spyGulir).toHaveBeenCalledWith({ y: 520 - space[4], animated: false });
  });

  it('kirim yang lolos pemeriksaan: layar tidak menggulir', async () => {
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const { pohon } = renderLayar();
    await tungguPosisi(pohon);

    isiForm(pohon);
    catatLetak(pohon, 1, 120);

    tekanKirim(pohon);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });
    expect(spyGulir).not.toHaveBeenCalled();
  });
});
