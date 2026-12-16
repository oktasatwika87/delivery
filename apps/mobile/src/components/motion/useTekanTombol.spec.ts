/**
 * Tes hook gerak tombol.
 *
 * Yang diuji: sisa fase masuk sapu, gerak tombol saat ditekan, dan gerak
 * setelah tombol dilepas.
 */

import { act, renderHook } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { sisaFaseMasuk, useTekanTombol } from './useTekanTombol';
import { motion } from '../../theme/tokens';

describe('sisaFaseMasuk', () => {
  it('sisa fase masuk dikurangi dari durasi masuk', () => {
    expect(sisaFaseMasuk(0, 140)).toBe(140);
    expect(sisaFaseMasuk(50, 140)).toBe(90);
  });

  it('sisa fase masuk tidak pernah negatif', () => {
    expect(sisaFaseMasuk(140, 140)).toBe(0);
    expect(sisaFaseMasuk(300, 140)).toBe(0);
  });
});

describe('useTekanTombol', () => {
  it('sapu tidak terlihat sebelum tombol diukur', () => {
    const { result } = renderHook(() => useTekanTombol(true));

    expect(result.current.gayaSapu).toMatchObject({ opacity: 0 });
  });

  it('sapu diam di luar tombol saat tombol belum ditekan', () => {
    const { result, rerender } = renderHook(() => useTekanTombol(true));

    act(() => {
      result.current.aturLebar(200);
    });
    rerender(undefined);

    expect(result.current.gayaSapu).toMatchObject({
      opacity: 0,
      transform: [{ translateX: -200 }],
    });
  });

  it('tombol mengecil dan turun saat ditekan', () => {
    const { result, rerender } = renderHook(() => useTekanTombol(true));

    act(() => {
      result.current.aturLebar(200);
    });
    act(() => {
      result.current.onPressIn();
    });
    rerender(undefined);

    expect(result.current.gayaTombol).toMatchObject({
      transform: [{ translateY: motion.pressDrop }, { scale: motion.pressScale }],
    });
  });

  it('sapu masuk dari kiri ke tombol saat ditekan', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result } = renderHook(() => useTekanTombol(true));

      act(() => {
        result.current.aturLebar(200);
      });
      timing.mockClear();
      act(() => {
        result.current.onPressIn();
      });

      expect(timing).toHaveBeenCalledWith(
        0,
        expect.objectContaining({ duration: motion.duration.sapuMasuk }),
      );
      expect(timing).toHaveBeenCalledWith(
        motion.pressScale,
        expect.objectContaining({ duration: motion.duration.press }),
      );
    } finally {
      timing.mockRestore();
    }
  });

  it('sesudah ditekan sapu menutupi tombol dan kelihatan', () => {
    const { result, rerender } = renderHook(() => useTekanTombol(true));

    act(() => {
      result.current.aturLebar(200);
    });
    act(() => {
      result.current.onPressIn();
    });
    rerender(undefined);

    expect(result.current.gayaSapu).toMatchObject({
      opacity: 1,
      transform: [{ translateX: 0 }],
    });
  });

  it('setelah dilepas skala memantul dengan tiga potongan waktu', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result } = renderHook(() => useTekanTombol(true));

      act(() => {
        result.current.aturLebar(200);
      });
      act(() => {
        result.current.onPressIn();
      });
      timing.mockClear();
      act(() => {
        result.current.onPressOut();
      });

      expect(timing).toHaveBeenCalledWith(1.025, expect.objectContaining({ duration: 189 }));
      expect(timing).toHaveBeenCalledWith(0.993, expect.objectContaining({ duration: 126 }));
      expect(timing).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 105 }));
    } finally {
      timing.mockRestore();
    }
  });

  it('setelah dilepas sapu keluar ke kanan lalu kembali ke kiri', () => {
    const { result, rerender } = renderHook(() => useTekanTombol(true));

    act(() => {
      result.current.aturLebar(200);
    });
    act(() => {
      result.current.onPressIn();
    });
    act(() => {
      result.current.onPressOut();
    });
    rerender(undefined);

    expect(result.current.gayaSapu).toMatchObject({
      opacity: 0,
      transform: [{ translateX: -200 }],
    });
    expect(result.current.gayaTombol).toMatchObject({
      transform: [{ translateY: 0 }, { scale: 1 }],
    });
  });

  it('sapu keluar memakai durasi keluar dan kurva keluar', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { result } = renderHook(() => useTekanTombol(true));

      act(() => {
        result.current.aturLebar(200);
      });
      act(() => {
        result.current.onPressIn();
      });
      timing.mockClear();
      act(() => {
        result.current.onPressOut();
      });

      expect(timing).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ duration: motion.duration.sapuKeluar }),
      );
      expect(timing).toHaveBeenCalledWith(
        -1,
        expect.objectContaining({ duration: 0 }),
      );
    } finally {
      timing.mockRestore();
    }
  });

  it('lepas menunggu sisa fase masuk sebelum geraknya jalan', () => {
    const delay = jest.spyOn(reanimated, 'withDelay');

    try {
      const { result } = renderHook(() => useTekanTombol(true));

      act(() => {
        result.current.aturLebar(200);
      });
      act(() => {
        result.current.onPressIn();
      });
      delay.mockClear();
      act(() => {
        result.current.onPressOut();
      });

      expect(delay).toHaveBeenCalled();
      const jeda = delay.mock.calls[0][0] as number;
      expect(jeda).toBeGreaterThanOrEqual(0);
      expect(jeda).toBeLessThanOrEqual(motion.duration.sapuMasuk);
    } finally {
      delay.mockRestore();
    }
  });

  it('tombol yang jadi mati di tengah gerak langsung kembali diam', () => {
    const { result, rerender } = renderHook(
      ({ aktif }) => useTekanTombol(aktif),
      { initialProps: { aktif: true } },
    );

    act(() => {
      result.current.aturLebar(200);
    });
    act(() => {
      result.current.onPressIn();
    });

    rerender({ aktif: false });
    rerender({ aktif: false });

    expect(result.current.gayaTombol).toMatchObject({
      transform: [{ translateY: 0 }, { scale: 1 }],
    });
    expect(result.current.gayaSapu).toMatchObject({
      opacity: 0,
      transform: [{ translateX: -200 }],
    });
  });

  it('tombol yang mati dari awal tidak bergerak', () => {
    const { result, rerender } = renderHook(
      ({ aktif }) => useTekanTombol(aktif),
      { initialProps: { aktif: false } },
    );

    act(() => {
      result.current.aturLebar(200);
    });
    act(() => {
      result.current.onPressIn();
    });
    rerender({ aktif: false });

    expect(result.current.gayaTombol).toMatchObject({
      transform: [{ translateY: 0 }, { scale: 1 }],
    });
  });
});
