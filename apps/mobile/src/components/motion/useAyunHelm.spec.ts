/**
 * Tes hook ayunan helm logo.
 *
 * Yang diuji: posisi sudut awal, urutan ayunan, jeda mulai, dan pembatalan
 * animasi waktu hook dibongkar.
 */

import { renderHook } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { useAyunHelm } from './useAyunHelm';
import { ayunEasing } from './presets';

describe('useAyunHelm', () => {
  it('sudut ayunan mulai dari nol', () => {
    const { result } = renderHook(() => useAyunHelm());

    expect(result.current.sudut.value).toBe(0);
  });

  it('ayunan berbalik dari kiri ke kanan lalu kembali diam', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result } = renderHook(() => useAyunHelm());
      result.current.ayunkan();

      expect(timing).toHaveBeenCalledWith(
        -22,
        expect.objectContaining({ duration: 0, easing: ayunEasing }),
      );
      expect(timing).toHaveBeenCalledWith(
        14,
        expect.objectContaining({ duration: 240, easing: ayunEasing }),
      );
      expect(timing).toHaveBeenCalledWith(
        -8,
        expect.objectContaining({ duration: 220, easing: ayunEasing }),
      );
      expect(timing).toHaveBeenCalledWith(
        4,
        expect.objectContaining({ duration: 200, easing: ayunEasing }),
      );
      expect(timing).toHaveBeenCalledWith(
        -1.5,
        expect.objectContaining({ duration: 180, easing: ayunEasing }),
      );
      expect(timing).toHaveBeenCalledWith(
        0,
        expect.objectContaining({ duration: 160, easing: ayunEasing }),
      );
    } finally {
      timing.mockRestore();
    }
  });

  it('ayunan dimulai setelah jeda yang diberikan', () => {
    const delay = jest.spyOn(reanimated, 'withDelay');

    try {
      const { result } = renderHook(() => useAyunHelm());
      result.current.ayunkan(300);

      expect(delay).toHaveBeenCalledWith(300, expect.anything());
    } finally {
      delay.mockRestore();
    }
  });

  it('kalau perangkat minta mengurangi gerak helm tidak berayun', () => {
    const kurangi = jest
      .spyOn(reanimated, 'useReducedMotion')
      .mockReturnValue(true);
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result } = renderHook(() => useAyunHelm());
      result.current.ayunkan();

      expect(timing).not.toHaveBeenCalled();
      expect(result.current.sudut.value).toBe(0);
    } finally {
      timing.mockRestore();
      kurangi.mockRestore();
    }
  });

  it('animasi dibatalkan waktu hook dibongkar', () => {
    const batal = jest.spyOn(reanimated, 'cancelAnimation');

    try {
      const { unmount } = renderHook(() => useAyunHelm());
      unmount();

      expect(batal).toHaveBeenCalled();
    } finally {
      batal.mockRestore();
    }
  });
});
