/**
 * Tes kabar sambungan terputus.
 *
 * Kabar ini memberi tahu pengguna kalau pesan belum bisa terkirim. Socket
 * baru sadar putus cukup lama setelah jaringan benar-benar putus, jadi
 * kabar menunggu dulu.
 */

import { act, renderHook } from '@testing-library/react-native';

import { useKabarTerputus } from './useKabarTerputus';
import type { NetworkStatus } from '../map/networkMonitor';

let mockStatus: NetworkStatus = 'online';
let mockAktif = true;

jest.mock('../map/useNetworkStatus', () => ({
  useNetworkStatus: (): NetworkStatus => mockStatus,
}));

jest.mock('../customer/useAppAktif', () => ({
  useAppAktif: (): boolean => mockAktif,
}));

interface Opsi {
  tersambung: boolean;
}

function renderKabar(tersambung: boolean) {
  return renderHook(
    ({ tersambung: nyambung }: Opsi) => useKabarTerputus(nyambung),
    { initialProps: { tersambung } },
  );
}

beforeEach(() => {
  mockStatus = 'online';
  mockAktif = true;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('kabar sambungan terputus', () => {
  it('jaringan langsung offline berarti kabar muncul seketika', () => {
    mockStatus = 'offline';

    const { result } = renderKabar(true);

    expect(result.current).toBe(true);
  });

  it('jaringan offline tetap memunculkan kabar walau socket mengaku tersambung', () => {
    mockStatus = 'offline';

    const { result } = renderKabar(true);

    expect(result.current).toBe(true);
  });

  it('socket yang putus belum dua detik belum ada kabar', () => {
    const { result } = renderKabar(false);

    expect(result.current).toBe(false);

    act(() => {
      jest.advanceTimersByTime(1999);
    });

    expect(result.current).toBe(false);
  });

  it('socket yang putus dua detik sudah ada kabar', () => {
    const { result } = renderKabar(false);

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(result.current).toBe(true);
  });

  it('socket yang tersambung lagi menghilangkan kabar seketika', () => {
    const { result, rerender } = renderKabar(false);

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(result.current).toBe(true);

    rerender({ tersambung: true });

    expect(result.current).toBe(false);
  });

  it('app ke latar membuat hitungan diulang dari awal', () => {
    const { result, rerender } = renderKabar(false);

    act(() => {
      jest.advanceTimersByTime(1500);
    });

    mockAktif = false;
    rerender({ tersambung: false });

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(result.current).toBe(false);

    mockAktif = true;
    rerender({ tersambung: false });

    act(() => {
      jest.advanceTimersByTime(1999);
    });
    expect(result.current).toBe(false);

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current).toBe(true);
  });
});
