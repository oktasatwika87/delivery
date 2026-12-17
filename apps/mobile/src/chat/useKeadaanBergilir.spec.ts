/**
 * Tes jeda giliran gelembung pesan.
 *
 * Beberapa pesan yang dikirim bersamaan terkirim satu per satu, jadi
 * gelembungnya terisi bergantian, bukan bareng.
 */

import { useEffect } from 'react';
import { act, renderHook } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import type { KeadaanPesan } from './barisChat';
import { useKeadaanBergilir } from './useKeadaanBergilir';

interface Opsi {
  keadaan: KeadaanPesan;
  urutanAntre: number;
}

/** Semua nilai yang dikembalikan hook, dicatat setelah render selesai. */
const rekaman: KeadaanPesan[] = [];

function renderGilir(awal: Opsi) {
  return renderHook(
    ({ keadaan, urutanAntre }: Opsi) => useKeadaanBergilir(keadaan, urutanAntre),
    { initialProps: awal },
  );
}

/**
 * Hook yang direkam setelah render selesai.
 *
 * Nilai hook dicatat di dalam efek, jadi yang tercatat adalah nilai yang
 * benar-benar dipakai layar, bukan nilai yang sempat muncul sebentar.
 */
function renderGilirRekam(awal: Opsi) {
  return renderHook(
    ({ keadaan, urutanAntre }: Opsi) => {
      const nilai = useKeadaanBergilir(keadaan, urutanAntre);
      useEffect(() => {
        rekaman.push(nilai);
      });
      return nilai;
    },
    { initialProps: awal },
  );
}

beforeEach(() => {
  rekaman.length = 0;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('jeda giliran gelembung pesan', () => {
  it('keadaan selain menunggu ke terkirim diteruskan apa adanya', () => {
    const terkirim = renderGilir({ keadaan: 'terkirim', urutanAntre: 0 });
    expect(terkirim.result.current).toBe('terkirim');

    const gagal = renderGilir({ keadaan: 'gagal', urutanAntre: 0 });
    expect(gagal.result.current).toBe('gagal');

    const menunggu = renderGilir({ keadaan: 'menunggu', urutanAntre: 3 });
    expect(menunggu.result.current).toBe('menunggu');
  });

  it('dari menunggu ke terkirim ditahan sesuai nomor antre', () => {
    const hook = renderGilir({ keadaan: 'menunggu', urutanAntre: 1 });

    hook.rerender({ keadaan: 'terkirim', urutanAntre: 0 });
    expect(hook.result.current).toBe('menunggu');

    act(() => {
      jest.advanceTimersByTime(149);
    });
    expect(hook.result.current).toBe('menunggu');

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(hook.result.current).toBe('terkirim');
  });

  it('giliran nol tidak ditahan', () => {
    const hook = renderGilir({ keadaan: 'menunggu', urutanAntre: 0 });

    hook.rerender({ keadaan: 'terkirim', urutanAntre: 0 });
    expect(hook.result.current).toBe('terkirim');
  });

  it('giliran dua ditahan tiga ratus milidetik', () => {
    const hook = renderGilir({ keadaan: 'menunggu', urutanAntre: 2 });

    hook.rerender({ keadaan: 'terkirim', urutanAntre: 0 });
    expect(hook.result.current).toBe('menunggu');

    act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(hook.result.current).toBe('menunggu');

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(hook.result.current).toBe('terkirim');
  });

  it('giliran besar dibatasi enam ratus milidetik', () => {
    const hook = renderGilir({ keadaan: 'menunggu', urutanAntre: 9 });

    hook.rerender({ keadaan: 'terkirim', urutanAntre: 0 });

    act(() => {
      jest.advanceTimersByTime(599);
    });
    expect(hook.result.current).toBe('menunggu');

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(hook.result.current).toBe('terkirim');
  });

  it('dengan kurangi gerakan tidak ditahan', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);

    const hook = renderGilir({ keadaan: 'menunggu', urutanAntre: 2 });

    hook.rerender({ keadaan: 'terkirim', urutanAntre: 0 });
    expect(hook.result.current).toBe('terkirim');
  });

  it('dari menunggu ke terkirim tidak pernah menampilkan terkirim sebelum jeda selesai', () => {
    const hook = renderGilirRekam({ keadaan: 'menunggu', urutanAntre: 2 });
    rekaman.length = 0;

    hook.rerender({ keadaan: 'terkirim', urutanAntre: 0 });

    expect(rekaman).not.toContain('terkirim');

    act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(rekaman).not.toContain('terkirim');

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(rekaman).toContain('terkirim');
  });

  it('dibongkar sebelum giliran tidak meninggalkan timer', () => {
    const hook = renderGilir({ keadaan: 'menunggu', urutanAntre: 2 });

    hook.rerender({ keadaan: 'terkirim', urutanAntre: 0 });
    expect(jest.getTimerCount()).toBe(1);

    hook.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});
