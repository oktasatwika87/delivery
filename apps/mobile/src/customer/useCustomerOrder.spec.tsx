/**
 * Tes hook data layar status order untuk customer.
 *
 * Socket dan HTTP client ditiru supaya bisa memicu kejadian dan mengatur
 * jawaban server tanpa jaringan. Jam dimatikan supaya jeda 60 detik bisa
 * dicoba tanpa menunggu.
 */

import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import type {
  Order,
  OrderAcceptedPayload,
  OrderCancelledPayload,
  OrderCodCollectedPayload,
  OrderRejectedPayload,
  OrderStatusUpdatedPayload,
} from '@delivery/shared';

import { AMBIL_ULANG_MS, useCustomerOrder } from './useCustomerOrder';
import { UnauthorizedError, ApiError } from '../sync/client';
import type { HasilCariDriverLain } from './customerTrackView';

var mockAcceptedSubscribers: Array<(p: OrderAcceptedPayload) => void> = [];
var mockRejectedSubscribers: Array<(p: OrderRejectedPayload) => void> = [];
var mockCancelledSubscribers: Array<(p: OrderCancelledPayload) => void> = [];
var mockCodSubscribers: Array<(p: OrderCodCollectedPayload) => void> = [];
var mockStatusSubscribers: Array<(p: OrderStatusUpdatedPayload) => void> = [];
var mockConnectSubscribers: Array<() => void> = [];
var mockDisconnectSubscribers: Array<() => void> = [];

jest.mock('../sync/ordersSocket', () => ({
  ordersSocket: {
    isConnected: true,
    onOrderAccepted: (cb: (p: OrderAcceptedPayload) => void): (() => void) => {
      mockAcceptedSubscribers.push(cb);
      return () => {
        mockAcceptedSubscribers = mockAcceptedSubscribers.filter((s) => s !== cb);
      };
    },
    onOrderRejected: (cb: (p: OrderRejectedPayload) => void): (() => void) => {
      mockRejectedSubscribers.push(cb);
      return () => {
        mockRejectedSubscribers = mockRejectedSubscribers.filter((s) => s !== cb);
      };
    },
    onOrderCancelled: (cb: (p: OrderCancelledPayload) => void): (() => void) => {
      mockCancelledSubscribers.push(cb);
      return () => {
        mockCancelledSubscribers = mockCancelledSubscribers.filter((s) => s !== cb);
      };
    },
    onOrderCodCollected: (cb: (p: OrderCodCollectedPayload) => void): (() => void) => {
      mockCodSubscribers.push(cb);
      return () => {
        mockCodSubscribers = mockCodSubscribers.filter((s) => s !== cb);
      };
    },
    onOrderStatusUpdated: (cb: (p: OrderStatusUpdatedPayload) => void): (() => void) => {
      mockStatusSubscribers.push(cb);
      return () => {
        mockStatusSubscribers = mockStatusSubscribers.filter((s) => s !== cb);
      };
    },
    on: (event: string, cb: () => void): (() => void) => {
      if (event === 'connect') mockConnectSubscribers.push(cb);
      if (event === 'disconnect') mockDisconnectSubscribers.push(cb);
      return () => {
        mockConnectSubscribers = mockConnectSubscribers.filter((s) => s !== cb);
        mockDisconnectSubscribers = mockDisconnectSubscribers.filter((s) => s !== cb);
      };
    },
  },
}));

const mockGetOrderById = jest.fn<Promise<Order>, [string]>();
const mockRequestNewDriver = jest.fn<Promise<Order>, [string, number]>();

/** Lama socket harus putus terus sebelum status terputus ditampilkan. */
const TENGGANG = 2000;

jest.mock('../sync/client', () => {
  // requireActual supaya class UnauthorizedError tetap sama dengan yang
  // dilempar hook, jadi instanceof di hook benar.
  const actual = jest.requireActual('../sync/client') as typeof import('../sync/client');
  return {
    ...actual,
    getOrderById: (id: string): Promise<Order> => mockGetOrderById(id),
    requestNewDriver: (id: string, version: number): Promise<Order> =>
      mockRequestNewDriver(id, version),
  };
});

const ORDER: Order = {
  id: 'order-1',
  customerId: 'customer-1',
  status: 'PENDING',
  items: [],
  deliveryAddress: {
    recipientName: 'Budi',
    phone: '081234567890',
    street: 'Jl. Merdeka No. 1',
    city: 'Jakarta',
    postalCode: '10110',
  },
  totalCents: 25000,
  currency: 'IDR',
  version: 1,
  createdAt: '2026-08-30T00:00:00.000Z',
  updatedAt: '2026-08-30T00:00:00.000Z',
};

interface Tertunda<T> {
  janji: Promise<T>;
  selesai: (nilai: T) => void;
}

function tertunda<T>(): Tertunda<T> {
  let selesai: (nilai: T) => void = () => {};
  const janji = new Promise<T>((res) => {
    selesai = res;
  });
  return { janji, selesai };
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function resetSubscribers(): void {
  mockAcceptedSubscribers = [];
  mockRejectedSubscribers = [];
  mockCancelledSubscribers = [];
  mockCodSubscribers = [];
  mockStatusSubscribers = [];
  mockConnectSubscribers = [];
  mockDisconnectSubscribers = [];
}

function triggerAccepted(payload: OrderAcceptedPayload): void {
  mockAcceptedSubscribers.forEach((cb) => cb(payload));
}

function triggerRejected(payload: OrderRejectedPayload): void {
  mockRejectedSubscribers.forEach((cb) => cb(payload));
}

function triggerCancelled(payload: OrderCancelledPayload): void {
  mockCancelledSubscribers.forEach((cb) => cb(payload));
}

function triggerCodCollected(payload: OrderCodCollectedPayload): void {
  mockCodSubscribers.forEach((cb) => cb(payload));
}

function triggerStatusUpdated(payload: OrderStatusUpdatedPayload): void {
  mockStatusSubscribers.forEach((cb) => cb(payload));
}

function triggerConnect(): void {
  mockConnectSubscribers.forEach((cb) => cb());
}

function triggerDisconnect(): void {
  mockDisconnectSubscribers.forEach((cb) => cb());
}

function pendengarAppState(): (status: AppStateStatus) => void {
  const mock = jest.mocked(AppState.addEventListener);
  const pemanggil = mock.mock.calls[mock.mock.calls.length - 1];
  if (!pemanggil) throw new Error('belum ada pendengar AppState');
  return pemanggil[1];
}

/**
 * Skenario minta driver lain yang ditolak server: jalankan hook, minta
 * driver lain, lalu laporkan hasilnya dan berapa kali ambil ulang jalan.
 */
async function mintaDenganGalat(err: unknown): Promise<{
  hasil: HasilCariDriverLain | null;
  jumlahGet: number;
}> {
  mockGetOrderById.mockResolvedValue(ORDER);
  mockRequestNewDriver.mockRejectedValue(err);

  const { result } = renderHook(() => useCustomerOrder('order-1', true));
  await flush();

  const getSebelum = mockGetOrderById.mock.calls.length;

  let hasil: HasilCariDriverLain | null = null;
  await act(async () => {
    hasil = await result.current.mintaDriverLain();
  });
  await flush();

  return { hasil, jumlahGet: mockGetOrderById.mock.calls.length - getSebelum };
}

describe('useCustomerOrder', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    resetSubscribers();
    mockGetOrderById.mockReset();
    mockGetOrderById.mockResolvedValue(ORDER);
    mockRequestNewDriver.mockReset();
    mockRequestNewDriver.mockResolvedValue(ORDER);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('ambil pertama', () => {
    it('selama memuat data belum ada, setelah selesai order tampil', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));

      expect(result.current.memuat).toBe(true);
      expect(result.current.data).toBeNull();

      await flush();

      expect(result.current.memuat).toBe(false);
      expect(result.current.data?.order).toEqual(ORDER);
      expect(result.current.data?.terakhirDiperbarui).toBeGreaterThan(0);
      expect(result.current.asalPerubahan).toBe('awal');
    });

    it('gagal: gagalMemuat true dan memuat selesai', async () => {
      mockGetOrderById.mockRejectedValueOnce(new Error('jaringan mati'));

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      expect(result.current.gagalMemuat).toBe(true);
      expect(result.current.memuat).toBe(false);
      expect(result.current.data).toBeNull();
    });

    it('401: tanpa galat dan memuat tetap true', async () => {
      mockGetOrderById.mockRejectedValueOnce(new UnauthorizedError());

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      expect(result.current.gagalMemuat).toBe(false);
      expect(result.current.memuat).toBe(true);
      expect(result.current.data).toBeNull();
    });

    it('cobaLagi mengulang ambil pertama dengan status memuat', async () => {
      mockGetOrderById.mockRejectedValueOnce(new Error('jaringan mati'));

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();
      expect(result.current.gagalMemuat).toBe(true);

      act(() => {
        result.current.cobaLagi();
      });
      expect(result.current.memuat).toBe(true);

      await flush();

      expect(result.current.gagalMemuat).toBe(false);
      expect(result.current.memuat).toBe(false);
      expect(result.current.data?.order).toEqual(ORDER);
    });
  });

  describe('keadaan aplikasi', () => {
    it('aplikasi di depan berarti app aktif', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      expect(result.current.appAktif).toBe(true);
    });

    it('aplikasi di latar berarti app tidak aktif', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        pendengarAppState()('background');
      });

      expect(result.current.appAktif).toBe(false);
    });

    it('aplikasi kembali aktif berarti app aktif lagi', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        pendengarAppState()('background');
      });
      act(() => {
        pendengarAppState()('active');
      });

      expect(result.current.appAktif).toBe(true);
    });
  });

  describe('perubahan dari socket', () => {
    it('order:accepted mengubah status ke preparing dan mengisi driver', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 2,
        });
      });

      expect(result.current.data?.order.status).toBe('PREPARING');
      expect(result.current.data?.order.driverId).toBe('driver-1');
      expect(result.current.asalPerubahan).toBe('pihak_lain');
    });

    it('order:accepted mengosongkan alasan pembatalan lama', async () => {
      mockGetOrderById.mockResolvedValueOnce({
        ...ORDER,
        cancelReason: 'driver_unreachable',
        cancelledBy: 'customer-1',
      });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 2,
        });
      });

      expect(result.current.data?.order.cancelReason).toBeUndefined();
      expect(result.current.data?.order.cancelledBy).toBeUndefined();
      expect(result.current.data?.order.driverUnreachableSince).toBeUndefined();
    });

    it('order:rejected memakai status dari payload dan mengosongkan driver', async () => {
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, driverId: 'driver-1' });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerRejected({ orderId: 'order-1', status: 'ASSIGNED', version: 3 });
      });

      expect(result.current.data?.order.status).toBe('ASSIGNED');
      expect(result.current.data?.order.driverId).toBeUndefined();
      expect(result.current.asalPerubahan).toBe('pihak_lain');
    });

    it('order:cancelled mengisi cancelReason dan cancelledBy dari driver sebelumnya', async () => {
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, status: 'PREPARING', driverId: 'driver-1' });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerCancelled({
          orderId: 'order-1',
          status: 'ASSIGNED',
          version: 4,
          reason: 'kendaraan mogok',
        });
      });

      expect(result.current.data?.order.status).toBe('ASSIGNED');
      expect(result.current.data?.order.driverId).toBeUndefined();
      expect(result.current.data?.order.cancelReason).toBe('kendaraan mogok');
      expect(result.current.data?.order.cancelledBy).toBe('driver-1');
      expect(result.current.asalPerubahan).toBe('pihak_lain');
    });

    it('order:cancelled dengan alasan driver_unreachable menulis cancelledBy sebagai customer', async () => {
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, status: 'PREPARING', driverId: 'driver-1' });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerCancelled({
          orderId: 'order-1',
          status: 'ASSIGNED',
          version: 4,
          reason: 'driver_unreachable',
        });
      });

      expect(result.current.data?.order.cancelledBy).toBe('customer-1');
      expect(result.current.asalPerubahan).toBe('sendiri');
    });

    it('order:status_updated memakai status dan updatedAt dari payload', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerStatusUpdated({
          orderId: 'order-1',
          status: 'OUT_FOR_DELIVERY',
          version: 2,
          updatedAt: '2026-09-25T12:00:00.000Z',
        });
      });

      expect(result.current.data?.order.status).toBe('OUT_FOR_DELIVERY');
      expect(result.current.data?.order.updatedAt).toBe('2026-09-25T12:00:00.000Z');
    });

    it('order:cod_collected mengisi payment tunai ke order yang tampil', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerCodCollected({
          orderId: 'order-1',
          amountCents: 25000,
          currency: 'IDR',
          collectedAt: '2026-09-02T08:00:00.000Z',
        });
      });

      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
        collectedAt: '2026-09-02T08:00:00.000Z',
      });
    });

    it('jam tunerima dari cod_collected tetap ada setelah jawaban server yang telat', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerCodCollected({
          orderId: 'order-1',
          amountCents: 25000,
          currency: 'IDR',
          collectedAt: '2026-09-02T08:00:00.000Z',
        });
      });
      expect(result.current.data?.order.payment?.collectedAt).toBe(
        '2026-09-02T08:00:00.000Z',
      );

      // Jawaban server yang telat dan tidak membawa payment.
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER });
      act(() => {
        triggerConnect();
      });
      await flush();

      expect(result.current.data?.order.payment?.collectedAt).toBe(
        '2026-09-02T08:00:00.000Z',
      );
    });

    it('order:cod_collected untuk order lain tidak berpengaruh', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerCodCollected({
          orderId: 'order-LAIN',
          amountCents: 25000,
          currency: 'IDR',
          collectedAt: '2026-09-02T08:00:00.000Z',
        });
      });

      expect(result.current.data?.order.payment).toBeUndefined();
    });

    it('tunai diterima tidak dihapus get telat dengan versi sama tanpa payment', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerCodCollected({
          orderId: 'order-1',
          amountCents: 25000,
          currency: 'IDR',
          collectedAt: '2026-09-02T08:00:00.000Z',
        });
      });
      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
        collectedAt: '2026-09-02T08:00:00.000Z',
      });

      // Get yang telat dan tidak membawa payment.
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER });
      act(() => {
        triggerConnect();
      });
      await flush();

      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
        collectedAt: '2026-09-02T08:00:00.000Z',
      });
    });

    it('tunai diterima tidak dihapus kejadian order dari socket', async () => {
      mockGetOrderById.mockResolvedValueOnce({
        ...ORDER,
        status: 'OUT_FOR_DELIVERY',
        version: 1,
      });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerCodCollected({
          orderId: 'order-1',
          amountCents: 25000,
          currency: 'IDR',
          collectedAt: '2026-09-02T08:00:00.000Z',
        });
      });
      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
        collectedAt: '2026-09-02T08:00:00.000Z',
      });

      // Kejadian order dari socket tidak membawa payment.
      act(() => {
        triggerStatusUpdated({
          orderId: 'order-1',
          status: 'OUT_FOR_DELIVERY',
          version: 2,
          updatedAt: '2026-09-25T12:00:00.000Z',
        });
      });

      expect(result.current.data?.order.status).toBe('OUT_FOR_DELIVERY');
      expect(result.current.data?.order.version).toBe(2);
      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
        collectedAt: '2026-09-02T08:00:00.000Z',
      });
    });

    it('tunai diterima dari get tidak dihapus get berikutnya tanpa payment', async () => {
      mockGetOrderById.mockResolvedValueOnce({
        ...ORDER,
        payment: { method: 'CASH', status: 'CAPTURED' },
      });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();
      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
      });

      mockGetOrderById.mockResolvedValueOnce({ ...ORDER });
      act(() => {
        triggerConnect();
      });
      await flush();

      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
      });
    });

    it('payment dari get dipakai untuk order yang tampil', async () => {
      mockGetOrderById.mockResolvedValueOnce({
        ...ORDER,
        payment: { method: 'CASH', status: 'CAPTURED' },
      });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
      });
    });

    it('kejadian untuk order lain diabaikan', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-LAIN',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 9,
        });
      });

      expect(result.current.data?.order.status).toBe('PENDING');
    });

    it('kejadian dengan version sama atau lebih kecil diabaikan', async () => {
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, version: 4 });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 4,
        });
      });
      expect(result.current.data?.order.status).toBe('PENDING');

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-2',
          status: 'PREPARING',
          version: 3,
        });
      });
      expect(result.current.data?.order.status).toBe('PENDING');
    });

    it('kejadian sebelum order pertama tampil memicu satu ambil ulang setelahnya', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 5,
        });
      });

      await flush();

      expect(mockGetOrderById).toHaveBeenCalledTimes(2);
      expect(result.current.data?.order.status).toBe('PENDING');
    });

    it('hasil get yang telat tidak menimpa kejadian socket yang lebih baru', async () => {
      const lambat = tertunda<Order>();

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      mockGetOrderById.mockReturnValueOnce(lambat.janji);
      act(() => {
        triggerConnect();
      });
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 9,
        });
      });
      expect(result.current.data?.order.version).toBe(9);

      await act(async () => {
        lambat.selesai({ ...ORDER, version: 2 });
      });

      expect(result.current.data?.order.version).toBe(9);
    });
  });

  describe('koneksi', () => {
    it('terputus saat socket putus dan hilang setelah ambil ulang berhasil', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();
      expect(result.current.terputus).toBe(false);

      act(() => {
        triggerDisconnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG);
      });
      expect(result.current.terputus).toBe(true);

      act(() => {
        triggerConnect();
      });
      await flush();

      expect(result.current.terputus).toBe(false);
    });

    it('terputus tetap kalau socket putus lagi selama ambil ulang berjalan', async () => {
      const lambat = tertunda<Order>();

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerDisconnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG);
      });
      expect(result.current.terputus).toBe(true);

      mockGetOrderById.mockReturnValueOnce(lambat.janji);
      act(() => {
        triggerConnect();
      });
      await flush();

      act(() => {
        triggerDisconnect();
      });

      await act(async () => {
        lambat.selesai(ORDER);
      });

      expect(result.current.terputus).toBe(true);
    });
  });

  describe('tenggang terputus', () => {
    it('putus sebentar tidak pernah jadi terputus', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerDisconnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG - 100);
      });
      act(() => {
        triggerConnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG);
      });
      await flush();

      expect(result.current.terputus).toBe(false);
    });

    it('tetap putus jadi terputus tepat setelah dua detik', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerDisconnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG - 1);
      });
      expect(result.current.terputus).toBe(false);

      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(result.current.terputus).toBe(true);
    });

    it('putus saat latar lalu aktif dan tersambung lagi tidak jadi terputus', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        pendengarAppState()('background');
      });
      act(() => {
        triggerDisconnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG * 3);
      });
      expect(result.current.terputus).toBe(false);

      act(() => {
        pendengarAppState()('active');
      });
      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      act(() => {
        triggerConnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG);
      });
      await flush();

      expect(result.current.terputus).toBe(false);
    });

    it('putus saat latar jadi terputus dua detik setelah aplikasi aktif', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        pendengarAppState()('background');
      });
      act(() => {
        triggerDisconnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG * 3);
      });
      expect(result.current.terputus).toBe(false);

      act(() => {
        pendengarAppState()('active');
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG - 1);
      });
      expect(result.current.terputus).toBe(false);

      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(result.current.terputus).toBe(true);
    });

    it('pergi ke latar di tengah hitungan, hitungan mulai lagi setelah aktif', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerDisconnect();
      });
      await act(async () => {
        jest.advanceTimersByTime(1500);
      });
      act(() => {
        pendengarAppState()('background');
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG);
      });
      expect(result.current.terputus).toBe(false);

      act(() => {
        pendengarAppState()('active');
      });
      await act(async () => {
        jest.advanceTimersByTime(TENGGANG - 1);
      });
      expect(result.current.terputus).toBe(false);

      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(result.current.terputus).toBe(true);
    });
  });

  describe('ambil ulang berkala', () => {
    it('ambil ulang tiap 60 detik saat order preparing', async () => {
      mockGetOrderById.mockResolvedValue({ ...ORDER, status: 'PREPARING', driverId: 'driver-1' });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();
      expect(mockGetOrderById).toHaveBeenCalledTimes(1);

      await act(async () => {
        jest.advanceTimersByTime(AMBIL_ULANG_MS);
      });

      expect(mockGetOrderById).toHaveBeenCalledTimes(2);
      expect(result.current.data?.order.status).toBe('PREPARING');
    });

    it('tidak jalan sebelum order tampil, galat pertama tetap lewat cobaLagi', async () => {
      mockGetOrderById.mockRejectedValue(new Error('jaringan mati'));

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      expect(result.current.gagalMemuat).toBe(true);
      expect(result.current.data).toBeNull();

      act(() => {
        triggerDisconnect();
      });

      await act(async () => {
        jest.advanceTimersByTime(AMBIL_ULANG_MS * 2);
      });

      expect(mockGetOrderById).toHaveBeenCalledTimes(1);
      expect(result.current.gagalMemuat).toBe(true);
    });

    it('berhenti saat status bukan preparing dan tidak terputus', async () => {
      renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      await act(async () => {
        jest.advanceTimersByTime(AMBIL_ULANG_MS * 2);
      });

      expect(mockGetOrderById).toHaveBeenCalledTimes(1);
    });

    it('berhenti saat layar tidak terlihat', async () => {
      mockGetOrderById.mockResolvedValue({ ...ORDER, status: 'PREPARING', driverId: 'driver-1' });

      renderHook(() => useCustomerOrder('order-1', false));
      await flush();

      await act(async () => {
        jest.advanceTimersByTime(AMBIL_ULANG_MS * 2);
      });

      expect(mockGetOrderById).toHaveBeenCalledTimes(1);
    });

    it('berhenti saat app masuk latar', async () => {
      mockGetOrderById.mockResolvedValue({ ...ORDER, status: 'PREPARING', driverId: 'driver-1' });

      renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        pendengarAppState()('background');
      });

      await act(async () => {
        jest.advanceTimersByTime(AMBIL_ULANG_MS * 2);
      });

      expect(mockGetOrderById).toHaveBeenCalledTimes(1);
    });

    it('app kembali aktif memicu ambil ulang', async () => {
      renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        pendengarAppState()('background');
      });
      act(() => {
        pendengarAppState()('active');
      });
      await flush();

      expect(mockGetOrderById).toHaveBeenCalledTimes(2);
    });
  });

  describe('minta driver lain', () => {
    const JAWABAN: Order = {
      ...ORDER,
      status: 'ASSIGNED',
      version: 2,
      cancelledBy: 'customer-1',
      cancelReason: 'driver_unreachable',
    };

    it('data null: mengembalikan null tanpa memanggil server', async () => {
      mockGetOrderById.mockRejectedValue(new Error('jaringan mati'));

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      let hasil: HasilCariDriverLain | null = null;
      await act(async () => {
        hasil = await result.current.mintaDriverLain();
      });

      expect(hasil).toBeNull();
      expect(mockRequestNewDriver).not.toHaveBeenCalled();
    });

    it('panggilan kedua saat permintaan pertama masih berjalan mengembalikan null', async () => {
      const lambat = tertunda<Order>();

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      mockRequestNewDriver.mockReturnValueOnce(lambat.janji);

      let hasilPertama: HasilCariDriverLain | null = null;
      act(() => {
        void result.current.mintaDriverLain().then((h) => {
          hasilPertama = h;
        });
      });
      expect(result.current.memintaDriverLain).toBe(true);

      let hasilKedua: HasilCariDriverLain | null = null;
      await act(async () => {
        hasilKedua = await result.current.mintaDriverLain();
      });

      expect(hasilKedua).toBeNull();
      expect(mockRequestNewDriver).toHaveBeenCalledTimes(1);

      await act(async () => {
        lambat.selesai(JAWABAN);
      });

      expect(hasilPertama).toBe('berhasil');
      expect(result.current.memintaDriverLain).toBe(false);
    });

    it('sukses: order dari jawaban dipakai dan asal perubahan sendiri', async () => {
      mockRequestNewDriver.mockResolvedValueOnce(JAWABAN);

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      let hasil: HasilCariDriverLain | null = null;
      await act(async () => {
        hasil = await result.current.mintaDriverLain();
      });

      expect(hasil).toBe('berhasil');
      expect(mockRequestNewDriver).toHaveBeenCalledWith('order-1', 1);
      expect(result.current.data?.order).toEqual(JAWABAN);
      expect(result.current.asalPerubahan).toBe('sendiri');
      expect(result.current.data?.terakhirDiperbarui).toBeGreaterThan(0);
      expect(result.current.memintaDriverLain).toBe(false);
    });

    it('orderId berganti selama permintaan berjalan: jawaban untuk order lama tidak dipasang', async () => {
      const lambat = tertunda<Order>();
      mockRequestNewDriver.mockReturnValueOnce(lambat.janji);

      const { result, rerender } = renderHook(
        ({ id }: { id: string }) => useCustomerOrder(id, true),
        { initialProps: { id: 'order-1' } },
      );
      await flush();

      let hasil: HasilCariDriverLain | null = null;
      act(() => {
        void result.current.mintaDriverLain().then((h) => {
          hasil = h;
        });
      });

      mockGetOrderById.mockResolvedValue({ ...ORDER, id: 'order-2' });
      rerender({ id: 'order-2' });
      await flush();

      await act(async () => {
        lambat.selesai(JAWABAN);
      });

      expect(hasil).toBe('berhasil');
      expect(result.current.data?.order.id).toBe('order-2');
      expect(result.current.asalPerubahan).toBe('awal');
    });

    it('jawaban dengan version lebih kecil dari yang tampil tidak mengubah asal perubahan', async () => {
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, version: 2 });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 3,
        });
      });
      expect(result.current.asalPerubahan).toBe('pihak_lain');

      mockRequestNewDriver.mockResolvedValueOnce({ ...ORDER, version: 2 });

      let hasil: HasilCariDriverLain | null = null;
      await act(async () => {
        hasil = await result.current.mintaDriverLain();
      });

      expect(hasil).toBe('berhasil');
      expect(result.current.asalPerubahan).toBe('pihak_lain');
      expect(result.current.data?.order.version).toBe(3);
    });

    it('409 dengan kode driver masih tersambung: driver_tersambung dan ambil ulang jalan', async () => {
      const { hasil, jumlahGet } = await mintaDenganGalat(
        new ApiError('ditolak', 409, 'DRIVER_STILL_REACHABLE'),
      );

      expect(hasil).toBe('driver_tersambung');
      expect(jumlahGet).toBe(1);
    });

    it('409 dengan kode order tidak bisa dialihkan: tidak_bisa_dialihkan dan ambil ulang jalan', async () => {
      const { hasil, jumlahGet } = await mintaDenganGalat(
        new ApiError('ditolak', 409, 'ORDER_NOT_RELEASABLE'),
      );

      expect(hasil).toBe('tidak_bisa_dialihkan');
      expect(jumlahGet).toBe(1);
    });

    it('409 dengan kode order berubah: order_berubah dan ambil ulang jalan', async () => {
      const { hasil, jumlahGet } = await mintaDenganGalat(
        new ApiError('ditolak', 409, 'VERSION_CONFLICT'),
      );

      expect(hasil).toBe('order_berubah');
      expect(jumlahGet).toBe(1);
    });

    it('409 dengan kode lain: gagal dan ambil ulang tetap jalan', async () => {
      const { hasil, jumlahGet } = await mintaDenganGalat(
        new ApiError('ditolak', 409, 'KODE_LAIN'),
      );

      expect(hasil).toBe('gagal');
      expect(jumlahGet).toBe(1);
    });

    it('401: sesi berakhir dan tidak ada ambil ulang', async () => {
      const { hasil, jumlahGet } = await mintaDenganGalat(new UnauthorizedError());

      expect(hasil).toBe('sesi_berakhir');
      expect(jumlahGet).toBe(0);
    });

    it('galat jaringan: gagal dan tidak ada ambil ulang', async () => {
      const { hasil, jumlahGet } = await mintaDenganGalat(new Error('jaringan mati'));

      expect(hasil).toBe('gagal');
      expect(jumlahGet).toBe(0);
    });

    it('order cancelled gema sesudah sukses tidak mengubah apa pun', async () => {
      mockRequestNewDriver.mockResolvedValueOnce(JAWABAN);

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      let hasil: HasilCariDriverLain | null = null;
      await act(async () => {
        hasil = await result.current.mintaDriverLain();
      });
      expect(hasil).toBe('berhasil');

      const waktuSebelum = result.current.data?.terakhirDiperbarui;

      await act(async () => {
        jest.advanceTimersByTime(5_000);
      });

      act(() => {
        triggerCancelled({
          orderId: 'order-1',
          status: 'ASSIGNED',
          version: 2,
          reason: 'driver_unreachable',
        });
      });

      expect(result.current.data?.order).toEqual(JAWABAN);
      expect(result.current.data?.terakhirDiperbarui).toBe(waktuSebelum);
    });
  });

  describe('asal perubahan', () => {
    it('awal sesudah get pertama', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      expect(result.current.asalPerubahan).toBe('awal');
    });

    it('pihak lain sesudah kejadian socket', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 2,
        });
      });

      expect(result.current.asalPerubahan).toBe('pihak_lain');
    });

    it('pihak lain sesudah ambil ulang yang menaikkan version', async () => {
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, version: 2 });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();
      expect(result.current.asalPerubahan).toBe('awal');

      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, version: 3 });
      act(() => {
        triggerConnect();
      });
      await flush();

      expect(result.current.asalPerubahan).toBe('pihak_lain');
      expect(result.current.data?.order.version).toBe(3);
    });

    it('tidak berubah sesudah ambil ulang dengan version sama', async () => {
      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, version: 2 });

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 3,
        });
      });
      expect(result.current.asalPerubahan).toBe('pihak_lain');

      mockGetOrderById.mockResolvedValueOnce({ ...ORDER, version: 3 });
      act(() => {
        triggerConnect();
      });
      await flush();

      expect(result.current.asalPerubahan).toBe('pihak_lain');
      expect(result.current.data?.order.version).toBe(3);
    });

    it('tidak berubah setelah cod_collected', async () => {
      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      const asalSebelum = result.current.asalPerubahan;
      expect(asalSebelum).toBe('awal');

      act(() => {
        triggerCodCollected({
          orderId: 'order-1',
          amountCents: 25000,
          currency: 'IDR',
          collectedAt: '2026-09-02T08:00:00.000Z',
        });
      });

      expect(result.current.asalPerubahan).toBe(asalSebelum);
      expect(result.current.data?.order.payment).toEqual({
        method: 'CASH',
        status: 'CAPTURED',
        collectedAt: '2026-09-02T08:00:00.000Z',
      });
    });

    it('sendiri dari order cancelled yang datang sebelum jawaban http', async () => {
      mockGetOrderById.mockResolvedValueOnce({
        ...ORDER,
        status: 'PREPARING',
        driverId: 'driver-1',
        version: 2,
      });
      const lambat = tertunda<Order>();
      mockRequestNewDriver.mockReturnValueOnce(lambat.janji);

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        void result.current.mintaDriverLain();
      });

      act(() => {
        triggerCancelled({
          orderId: 'order-1',
          status: 'ASSIGNED',
          version: 3,
          reason: 'driver_unreachable',
        });
      });

      expect(result.current.asalPerubahan).toBe('sendiri');
    });

    it('sendiri dari perubahan yang melepas driver saat permintaan berjalan', async () => {
      mockGetOrderById.mockResolvedValueOnce({
        ...ORDER,
        status: 'PREPARING',
        driverId: 'driver-1',
        version: 2,
      });
      const lambat = tertunda<Order>();
      mockRequestNewDriver.mockReturnValueOnce(lambat.janji);

      const { result } = renderHook(() => useCustomerOrder('order-1', true));
      await flush();

      act(() => {
        void result.current.mintaDriverLain();
      });

      act(() => {
        triggerRejected({
          orderId: 'order-1',
          status: 'ASSIGNED',
          version: 3,
        });
      });

      expect(result.current.asalPerubahan).toBe('sendiri');
    });

    it('status dan asal perubahannya berganti dalam satu pembaruan', async () => {
      const pasangan: Array<[string, string]> = [];

      renderHook(() => {
        const nilai = useCustomerOrder('order-1', true);
        pasangan.push([nilai.data?.order.status ?? 'kosong', nilai.asalPerubahan]);
        return nilai;
      });
      await flush();

      act(() => {
        triggerAccepted({
          orderId: 'order-1',
          driverId: 'driver-1',
          status: 'PREPARING',
          version: 2,
        });
      });

      for (let i = 1; i < pasangan.length; i += 1) {
        const [status, asal] = pasangan[i];
        const [statusSebelum, asalSebelum] = pasangan[i - 1];
        if (status === 'kosong' || statusSebelum === 'kosong') continue;
        if (status !== statusSebelum) {
          expect(asal).not.toBe(asalSebelum);
        }
      }
    });
  });

  describe('pelepasan', () => {
    it('dilepas: langganan dilepas dan jawaban yang telat diabaikan', async () => {
      const lambat = tertunda<Order>();
      mockGetOrderById.mockReturnValueOnce(lambat.janji);

      const { result, unmount } = renderHook(() => useCustomerOrder('order-1', true));

      expect(mockAcceptedSubscribers.length).toBe(1);

      unmount();

      expect(mockAcceptedSubscribers.length).toBe(0);
      expect(mockConnectSubscribers.length).toBe(0);

      await act(async () => {
        lambat.selesai(ORDER);
      });

      expect(result.current.data).toBeNull();
    });

    it('orderId berganti: data lama dibuang dan jawaban telat dari order lama diabaikan', async () => {
      const lambat = tertunda<Order>();
      mockGetOrderById
        .mockReturnValueOnce(lambat.janji)
        .mockResolvedValueOnce({ ...ORDER, id: 'order-2' });

      const { result, rerender } = renderHook(
        ({ id }: { id: string }) => useCustomerOrder(id, true),
        { initialProps: { id: 'order-1' } },
      );

      rerender({ id: 'order-2' });
      await flush();

      expect(result.current.data?.order.id).toBe('order-2');

      await act(async () => {
        lambat.selesai({ ...ORDER, id: 'order-1' });
      });

      expect(result.current.data?.order.id).toBe('order-2');
    });
  });
});
