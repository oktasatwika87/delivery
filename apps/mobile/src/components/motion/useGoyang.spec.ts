/**
 * Tes hook goyang motor.
 *
 * Yang diuji: nilai awal, gerakan naik dan sudut saat aktif, jeda yang
 * diberikan, kembalinya ke diam waktu dimatikan, dan diamnya gerak kalau
 * perangkat meminta mengurangi gerakan.
 */

import { renderHook } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { useGoyang } from './useGoyang';
import { bolakBalikEasing, exitEasing } from './presets';
import { motion } from '../../theme/tokens';

describe('useGoyang', () => {
  it('naik dan sudut mulai dari nol', () => {
    const { result } = renderHook(() => useGoyang(false, 0));

    expect(result.current.naik.value).toBe(0);
    expect(result.current.sudut.value).toBe(0);
  });

  it('saat aktif geraknya diulang dan dimulai setelah jeda yang diberikan', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const delay = jest.spyOn(reanimated, 'withDelay');

    try {
      renderHook(() => useGoyang(true, 300));

      expect(ulang).toHaveBeenCalled();
      expect(delay).toHaveBeenCalledWith(300, expect.anything());
      expect(timing).toHaveBeenCalledWith(
        -1.5,
        expect.objectContaining({ duration: 225, easing: bolakBalikEasing }),
      );
      expect(timing).toHaveBeenCalledWith(
        -2,
        expect.objectContaining({ duration: 225, easing: bolakBalikEasing }),
      );
      expect(timing).toHaveBeenCalledWith(
        1.5,
        expect.objectContaining({ duration: 225, easing: bolakBalikEasing }),
      );
    } finally {
      timing.mockRestore();
      ulang.mockRestore();
      delay.mockRestore();
    }
  });

  it('tiap seperempat siklus punya durasi yang sama', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      renderHook(() => useGoyang(true, 0));

      const durasi = timing.mock.calls.map((panggil) => panggil[1]?.duration);
      expect(durasi).toHaveLength(10);
      expect(durasi[0]).toBeCloseTo(0);
      expect(durasi[5]).toBeCloseTo(0);
      for (let i = 1; i < 5; i += 1) {
        expect(durasi[i]).toBeCloseTo(225);
        expect(durasi[i + 5]).toBeCloseTo(225);
      }
    } finally {
      timing.mockRestore();
    }
  });

  it('saat dimatikan naik dan sudut kembali ke nol', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { rerender } = renderHook(
        ({ aktif }) => useGoyang(aktif, 0),
        { initialProps: { aktif: true } },
      );
      timing.mockClear();

      rerender({ aktif: false });

      expect(timing).toHaveBeenCalledWith(
        0,
        expect.objectContaining({ duration: motion.duration.exit, easing: exitEasing }),
      );
    } finally {
      timing.mockRestore();
    }
  });

  it('kalau perangkat minta mengurangi gerak tidak ada yang bergerak', () => {
    const kurangi = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result } = renderHook(() => useGoyang(true, 0));

      expect(timing).not.toHaveBeenCalled();
      expect(result.current.naik.value).toBe(0);
      expect(result.current.sudut.value).toBe(0);
    } finally {
      timing.mockRestore();
      kurangi.mockRestore();
    }
  });

  it('animasi dibatalkan waktu hook dibongkar', () => {
    const batal = jest.spyOn(reanimated, 'cancelAnimation');

    try {
      const { unmount } = renderHook(() => useGoyang(true, 0));
      unmount();

      expect(batal).toHaveBeenCalled();
    } finally {
      batal.mockRestore();
    }
  });
});
