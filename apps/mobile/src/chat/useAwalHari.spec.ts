/**
 * Tes awal hari yang ikut berganti lewat tengah malam.
 */

import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useAwalHari } from './useAwalHari';

const mockRemove = jest.fn();

/** Pendengar AppState yang terakhir dipasang hook. */
function pendengar(): (status: AppStateStatus) => void {
  const mock = jest.mocked(AppState.addEventListener);
  const panggilan = mock.mock.calls[mock.mock.calls.length - 1];
  if (!panggilan) throw new Error('belum ada pendengar AppState');
  return panggilan[1];
}

const AWAL_22 = new Date(2026, 11, 22).getTime();
const AWAL_23 = new Date(2026, 11, 23).getTime();
const AWAL_24 = new Date(2026, 11, 24).getTime();
const JAM = 60 * 60 * 1000;

describe('useAwalHari', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(AppState.addEventListener).mockReturnValue({ remove: mockRemove });
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 22, 23, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('nilai awalnya tengah malam hari ini', () => {
    const { result } = renderHook(() => useAwalHari());
    expect(result.current).toBe(AWAL_22);
  });

  test('berganti tepat lewat tengah malam, dan lagi di malam berikutnya', () => {
    const { result } = renderHook(() => useAwalHari());

    act(() => {
      jest.advanceTimersByTime(JAM - 1);
    });
    expect(result.current).toBe(AWAL_22);

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current).toBe(AWAL_23);

    act(() => {
      jest.advanceTimersByTime(24 * JAM);
    });
    expect(result.current).toBe(AWAL_24);
  });

  test('kembali dari latar langsung memeriksa hari', () => {
    const { result } = renderHook(() => useAwalHari());

    // Jam maju tanpa pewaktu jalan, seperti waktu aplikasi tidur di latar.
    jest.setSystemTime(new Date(2026, 11, 23, 7, 0));
    act(() => {
      pendengar()('active');
    });

    expect(result.current).toBe(AWAL_23);
    // Pewaktu lama diganti, bukan ditambah.
    expect(jest.getTimerCount()).toBe(1);
  });

  test('pewaktu dan pendengar dilepas saat dibongkar', () => {
    const { unmount } = renderHook(() => useAwalHari());
    unmount();
    expect(jest.getTimerCount()).toBe(0);
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });
});
