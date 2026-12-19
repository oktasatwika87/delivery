/**
 * Tes hook gerak masuk dari bawah.
 *
 * Yang diuji: keadaan awal lapisan, gerak masuk yang digerakkan sendiri,
 * keadaan akhir waktu mengurangi gerakan, dan kembalinya ke keadaan awal.
 */

import { renderHook } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { useMasukDariBawah } from './useMasukDariBawah';
import { motion } from '../../theme/tokens';

describe('useMasukDariBawah', () => {
  it('lapisan mulai dari bawah dan transparan', () => {
    const { result } = renderHook(() => useMasukDariBawah(false, false));

    expect(result.current).toMatchObject({
      opacity: 0,
      transform: [{ translateY: 25 }],
    });
  });

  it('isi yang muncul pudar sambil naik dari bawah', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result, rerender } = renderHook(
        ({ aktif }) => useMasukDariBawah(aktif, false),
        { initialProps: { aktif: false } },
      );

      rerender({ aktif: true });
      rerender({ aktif: true });

      expect(result.current).toMatchObject({
        opacity: 1,
        transform: [{ translateY: 0 }],
      });
      expect(timing).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ duration: motion.duration.enter }),
      );
      expect(timing).toHaveBeenCalledWith(
        0,
        expect.objectContaining({ duration: motion.duration.enter }),
      );
    } finally {
      timing.mockRestore();
    }
  });

  it('kurangi gerakan langsung ke keadaan akhir tanpa jalan', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result, rerender } = renderHook(
        ({ aktif }) => useMasukDariBawah(aktif, true),
        { initialProps: { aktif: false } },
      );

      rerender({ aktif: true });
      rerender({ aktif: true });

      expect(result.current).toMatchObject({
        opacity: 1,
        transform: [{ translateY: 0 }],
      });
      expect(timing).not.toHaveBeenCalled();
    } finally {
      timing.mockRestore();
    }
  });

  it('isi yang hilang kembali ke keadaan awal tanpa jalan', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result, rerender } = renderHook(
        ({ aktif }) => useMasukDariBawah(aktif, false),
        { initialProps: { aktif: true } },
      );

      rerender({ aktif: true });
      timing.mockClear();
      rerender({ aktif: false });
      rerender({ aktif: false });

      expect(result.current).toMatchObject({
        opacity: 0,
        transform: [{ translateY: 25 }],
      });
      expect(timing).not.toHaveBeenCalled();
    } finally {
      timing.mockRestore();
    }
  });
});
