/**
 * Tes hook titik antar.
 *
 * Hook ini memakai alur GPS yang dipakai layar buat order: minta izin, pakai
 * posisi terakhir kalau ada, lalu berlangganan posisi baru.
 */

import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useTitikAntar } from './useTitikAntar';
import type { PermissionStatus } from '../map/location';

/** Bentuk posisi yang dibaca hook dari layanan lokasi. */
interface PosisiMentah {
  coords: { latitude: number; longitude: number };
  timestamp: number;
}

/** Pendengar posisi yang diberikan ke layanan lokasi. */
type PendengarPosisi = (posisi: PosisiMentah) => void;

const mockRequestPermission = jest.fn<Promise<PermissionStatus>, []>();
const mockGetLastKnown = jest.fn<Promise<PosisiMentah | null>, []>();
const mockSubscribe = jest.fn<Promise<() => void>, [PendengarPosisi]>();
const mockLepas = jest.fn<void, []>();

/** Penuntas izin yang ditunda, buat tes yang memeriksa fase lama ditahan. */
const penuntasIzin: Array<(status: PermissionStatus) => void> = [];

/** Penuntas langganan yang ditunda, buat tes yang membongkar layar duluan. */
const penuntasLangganan: Array<(lepas: () => void) => void> = [];

jest.mock('../map/location', () => ({
  locationService: {
    requestPermission: () => mockRequestPermission(),
    getLastKnown: () => mockGetLastKnown(),
    subscribe: (pendengar: PendengarPosisi) => mockSubscribe(pendengar),
    hasPermission: () => true,
    setMinDisplacement: () => {},
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  penuntasIzin.length = 0;
  penuntasLangganan.length = 0;
  mockRequestPermission.mockResolvedValue('granted');
  mockGetLastKnown.mockResolvedValue({
    coords: { latitude: -8.65, longitude: 115.2167 },
    timestamp: 1000,
  });
  mockSubscribe.mockResolvedValue(mockLepas);
});

describe('useTitikAntar', () => {
  it('izin diberikan dan ada posisi terakhir, posisi langsung terisi', async () => {
    const { result } = renderHook(() => useTitikAntar());

    await waitFor(() => {
      expect(result.current.posisi).toEqual({ lat: -8.65, lng: 115.2167 });
    });

    expect(result.current.fase).toBe('granted');
  });

  it('tanpa posisi terakhir, posisi diambil dari langganan', async () => {
    mockGetLastKnown.mockResolvedValue(null);

    const { result } = renderHook(() => useTitikAntar());

    await waitFor(() => {
      expect(mockSubscribe).toHaveBeenCalledTimes(1);
    });

    expect(result.current.posisi).toBeNull();

    const pendengar = mockSubscribe.mock.calls[0][0];
    await act(async () => {
      pendengar({ coords: { latitude: -8.65, longitude: 115.2167 }, timestamp: 1000 });
    });

    expect(result.current.posisi).toEqual({ lat: -8.65, lng: 115.2167 });
  });

  it('izin ditolak berarti tidak berlangganan posisi', async () => {
    mockRequestPermission.mockResolvedValue('denied');

    const { result } = renderHook(() => useTitikAntar());

    await waitFor(() => {
      expect(result.current.fase).toBe('denied');
    });

    expect(mockSubscribe).not.toHaveBeenCalled();
    expect(result.current.posisi).toBeNull();
  });

  it('coba lagi mengulang dari awal dan fase lama ditahan sampai hasil baru', async () => {
    mockRequestPermission.mockResolvedValueOnce('denied');
    mockRequestPermission.mockImplementationOnce(
      () =>
        new Promise<PermissionStatus>((selesai) => {
          penuntasIzin.push(selesai);
        }),
    );

    const { result } = renderHook(() => useTitikAntar());

    await waitFor(() => {
      expect(result.current.fase).toBe('denied');
    });

    act(() => {
      result.current.cobaLagi();
    });

    // Fase lama masih ditahan sampai izin yang baru dijawab.
    expect(result.current.fase).toBe('denied');
    expect(result.current.posisi).toBeNull();

    await act(async () => {
      penuntasIzin[0]('granted');
    });

    expect(result.current.fase).toBe('granted');
    expect(mockRequestPermission).toHaveBeenCalledTimes(2);
  });

  it('coba lagi setelah izin ditolak berakhir dengan berlangganan posisi', async () => {
    mockRequestPermission.mockResolvedValueOnce('denied');
    mockRequestPermission.mockResolvedValueOnce('granted');
    mockGetLastKnown.mockResolvedValueOnce(null);

    const { result } = renderHook(() => useTitikAntar());

    await waitFor(() => {
      expect(result.current.fase).toBe('denied');
    });

    expect(mockSubscribe).not.toHaveBeenCalled();

    act(() => {
      result.current.cobaLagi();
    });

    await waitFor(() => {
      expect(mockSubscribe).toHaveBeenCalledTimes(1);
    });

    expect(result.current.fase).toBe('granted');
  });

  it('dibongkar melepas langganan posisi', async () => {
    const { unmount } = renderHook(() => useTitikAntar());

    await waitFor(() => {
      expect(mockSubscribe).toHaveBeenCalledTimes(1);
    });

    unmount();

    expect(mockLepas).toHaveBeenCalledTimes(1);
  });

  it('dibongkar sebelum langganan selesai tetap melepas langganan', async () => {
    mockSubscribe.mockImplementationOnce(
      () =>
        new Promise<() => void>((selesai) => {
          penuntasLangganan.push(selesai);
        }),
    );

    const { unmount } = renderHook(() => useTitikAntar());

    await waitFor(() => {
      expect(mockSubscribe).toHaveBeenCalledTimes(1);
    });

    unmount();

    await act(async () => {
      penuntasLangganan[0](mockLepas);
    });

    expect(mockLepas).toHaveBeenCalledTimes(1);
  });
});
