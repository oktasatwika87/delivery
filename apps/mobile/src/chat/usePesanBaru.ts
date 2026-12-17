/**
 * Pemeriksa baris baru.
 *
 * Baris yang baru masuk daftar boleh bergerak, jadi layar perlu tahu baris
 * mana yang baru. Hook ini menyimpan kumpulan kunci yang sudah dikenal,
 * jadi baris yang dipasang ulang karena digulir tidak bergerak lagi.
 */

import { useCallback, useEffect, useRef } from 'react';

import { useInitialWindow } from '../components/motion/InitialWindow';

/** Pemeriksa apakah satu baris baru belum pernah dilihat. */
export type PemeriksaBarisBaru = (kunciBaru: string) => boolean;

/**
 * Hook pemeriksa baris baru.
 *
 * Kunci yang diberikan adalah semua kunci baris yang sedang ada, atau null
 * kalau datanya belum masuk sama sekali.
 */
export function usePesanBaru(kunci: readonly string[] | null): PemeriksaBarisBaru {
  const dalamJendela = useInitialWindow();
  /** Kunci yang sudah pernah dilihat. */
  const diketahui = useRef<Set<string>>(new Set());
  /** True kalau data pertama sudah pernah masuk, walau datanya kosong. */
  const dataMasuk = useRef(false);

  // Kumpulan kunci diisi sesudah tiap render, jadi baris yang baru dipasang
  // sempat belum dikenal dan bisa bergerak.
  useEffect(() => {
    if (kunci === null) return;
    dataMasuk.current = true;
    kunci.forEach((satu) => {
      diketahui.current.add(satu);
    });
  }, [kunci]);

  return useCallback(
    (kunciBaru: string): boolean => {
      // Isi data pertama tidak bergerak, jadi data pertama harus sudah masuk
      // sebelum ada baris yang dianggap baru.
      if (!dataMasuk.current) return false;
      // Selama jendela awal layar baru dibuka, tidak ada yang bergerak.
      if (dalamJendela) return false;
      return !diketahui.current.has(kunciBaru);
    },
    [dalamJendela],
  );
}
