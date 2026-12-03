/**
 * Tes status aplikasi aktif.
 *
 * Hook ini cuma memberi tahu aplikasi sedang di depan atau di latar, jadi
 * tesnya cukup memeriksa nilai awal dan perubahan dari kejadian AppState.
 */

import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useAppAktif } from './useAppAktif';

const mockRemove = jest.fn();

/** Pendengar AppState yang terakhir dipasang hook. */
function pendengar(): (status: AppStateStatus) => void {
  const mock = jest.mocked(AppState.addEventListener);
  const panggilan = mock.mock.calls[mock.mock.calls.length - 1];
  if (!panggilan) throw new Error('belum ada pendengar AppState');
  return panggilan[1];
}

beforeEach(() => {
  jest.clearAllMocks();
  AppState.currentState = 'active';
  jest.mocked(AppState.addEventListener).mockReturnValue({ remove: mockRemove });
});

describe('useAppAktif', () => {
  it('awal aplikasi aktif berarti hook bernilai true', () => {
    const { result } = renderHook(() => useAppAktif());
    expect(result.current).toBe(true);
  });

  it('awal aplikasi di latar berarti hook bernilai false', () => {
    AppState.currentState = 'background';
    const { result } = renderHook(() => useAppAktif());
    expect(result.current).toBe(false);
  });

  it('berubah jadi false saat aplikasi masuk latar', () => {
    const { result } = renderHook(() => useAppAktif());
    act(() => {
      pendengar()('background');
    });
    expect(result.current).toBe(false);
  });

  it('berubah jadi false saat aplikasi tidak aktif lagi', () => {
    const { result } = renderHook(() => useAppAktif());
    act(() => {
      pendengar()('inactive');
    });
    expect(result.current).toBe(false);
  });

  it('kembali jadi true saat aplikasi aktif lagi', () => {
    const { result } = renderHook(() => useAppAktif());
    act(() => {
      pendengar()('background');
    });
    act(() => {
      pendengar()('active');
    });
    expect(result.current).toBe(true);
  });

  it('langganan dilepas saat hook dibongkar', () => {
    const { unmount } = renderHook(() => useAppAktif());
    unmount();
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });
});
