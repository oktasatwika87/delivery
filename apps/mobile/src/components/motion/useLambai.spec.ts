/**
 * Tes hook gerak lambai.
 *
 * Yang diuji: posisi diam, gerakan lengan waktu aktif, dan kembalinya ke
 * posisi diam waktu dimatikan.
 */

import { renderHook } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { useLambai } from './useLambai';
import { bolakBalikEasing } from './presets';
import { motion } from '../../theme/tokens';

describe('useLambai', () => {
  it('saat tidak aktif lengan dan tangan diam di posisi awal', () => {
    const { result } = renderHook(() => useLambai(false));

    expect(result.current.lengan.value).toBe(50);
    expect(result.current.tangan.value).toBe(0);
    expect(result.current.badan.value).toBe(0);
  });

  it('kalau perangkat minta mengurangi gerak lengan tidak bergerak', () => {
    const kurangi = jest
      .spyOn(reanimated, 'useReducedMotion')
      .mockReturnValue(true);

    try {
      const { result } = renderHook(() => useLambai(true));

      expect(result.current.lengan.value).toBe(50);
      expect(result.current.tangan.value).toBe(0);
      expect(result.current.badan.value).toBe(0);
    } finally {
      kurangi.mockRestore();
    }
  });

  it('lengan naik turun dan tangan melambai saat aktif', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const ulang = jest.spyOn(reanimated, 'withRepeat');

    try {
      renderHook(() => useLambai(true));

      expect(ulang).toHaveBeenCalled();
      expect(timing).toHaveBeenCalledWith(
        0,
        expect.objectContaining({
          duration: 240,
          easing: bolakBalikEasing,
        }),
      );
      expect(timing).toHaveBeenCalledWith(
        50,
        expect.objectContaining({ duration: 240 }),
      );
      expect(timing).toHaveBeenCalledWith(
        -24,
        expect.objectContaining({ duration: 192 }),
      );
      expect(timing).toHaveBeenCalledWith(
        -1,
        expect.objectContaining({ duration: motion.duration.anggukBadan / 2 }),
      );
    } finally {
      timing.mockRestore();
      ulang.mockRestore();
    }
  });

  it('bawaannya lambaian tanpa batas', () => {
    const ulang = jest.spyOn(reanimated, 'withRepeat');

    try {
      renderHook(() => useLambai(true));

      expect(ulang).toHaveBeenCalledWith(expect.anything(), -1, false);
    } finally {
      ulang.mockRestore();
    }
  });

  it('kalau batanya diisi lambaian dibatasi jumlahnya', () => {
    const ulang = jest.spyOn(reanimated, 'withRepeat');

    try {
      renderHook(() => useLambai(true, 2));

      expect(ulang).toHaveBeenCalledWith(expect.anything(), 2, false);
      expect(ulang).toHaveBeenCalledWith(
        expect.anything(),
        Math.round((2 * motion.duration.lambai) / motion.duration.anggukBadan),
        false,
      );
    } finally {
      ulang.mockRestore();
    }
  });

  it('kalau batanya diisi lengan dan tangan berhenti di posisi awal', () => {
    const { result } = renderHook(() => useLambai(true, 2));

    expect(result.current.lengan.value).toBe(50);
    expect(result.current.tangan.value).toBe(0);
    expect(result.current.badan.value).toBe(0);
  });

  it('saat dimatikan lengan dan tangan kembali ke posisi awal', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { rerender } = renderHook(
        ({ aktif }) => useLambai(aktif),
        { initialProps: { aktif: true } },
      );
      timing.mockClear();

      rerender({ aktif: false });

      expect(timing).toHaveBeenCalledWith(
        50,
        expect.objectContaining({ duration: motion.duration.exit }),
      );
      expect(timing).toHaveBeenCalledWith(
        0,
        expect.objectContaining({ duration: motion.duration.exit }),
      );
    } finally {
      timing.mockRestore();
    }
  });
});
