/**
 * Jeda giliran gelembung pesan.
 *
 * Beberapa pesan yang dikirim bersamaan tidak terkirim sekaligus, jadi
 * gelembungnya terisi satu per satu. Hook ini menahan perubahan keadaan
 * dari menunggu ke terkirim, lalu melepas tahanannya setelah jeda giliran.
 */

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import type { KeadaanPesan } from './barisChat';

/** Jeda tiap nomor antre, dalam milidetik. */
export const JEDA_ANTRE_MS = 150;

/** Batas jeda antre, dalam milidetik. */
export const JEDA_ANTRE_MAKS_MS = 600;

/**
 * Jeda giliran untuk nomor antre tertentu.
 *
 * Nomor antre nol tidak ditahan, jadi pesan pertama langsung terisi.
 */
export function jedaAntrian(urutanAntre: number): number {
  return Math.min(urutanAntre * JEDA_ANTRE_MS, JEDA_ANTRE_MAKS_MS);
}

/** Tahanan jeda giliran yang sedang berjalan. */
interface Tahanan {
  /** Lama tahanan, dalam milidetik. */
  jedaMs: number;
}

/**
 * Keadaan pesan yang ditampilkan, dengan jeda giliran.
 *
 * Keadaan diteruskan apa adanya, kecuali dari menunggu ke terkirim. Waktu
 * berubah, keadaan itu ditahan sebentar supaya beberapa pesan yang terkirim
 * bersamaan terisi bergantian.
 */
export function useKeadaanBergilir(
  keadaan: KeadaanPesan,
  urutanAntre: number,
): KeadaanPesan {
  const kurangiGerak = useReducedMotion();
  const [tahan, setTahan] = useState<Tahanan | null>(null);
  /** Keadaan sebelumnya, dipakai untuk tahu keadaan berubah atau tidak. */
  const [keadaanSebelum, setKeadaanSebelum] = useState<KeadaanPesan>(keadaan);
  /** Nomor antre terakhir, dipakai untuk menghitung jeda giliran. */
  const [antreSebelum, setAntreSebelum] = useState(urutanAntre);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Tahanannya diputuskan waktu render, jadi tidak ada satu gambar pun yang
  // sempat menampilkan terkirim sebelum pesannya ditahan.
  const baruTerkirim = keadaan === 'terkirim' && keadaanSebelum === 'menunggu';

  if (baruTerkirim) {
    const jedaMs = kurangiGerak ? 0 : jedaAntrian(antreSebelum);
    setTahan(jedaMs > 0 ? { jedaMs } : null);
    setKeadaanSebelum(keadaan);
  } else {
    // Keadaan selain terkirim tidak perlu ditahan.
    if (keadaan !== 'terkirim' && tahan !== null) {
      setTahan(null);
    }
    if (keadaanSebelum !== keadaan) {
      setKeadaanSebelum(keadaan);
    }
  }

  if (antreSebelum !== urutanAntre) {
    setAntreSebelum(urutanAntre);
  }

  // Efek hanya memasang dan membersihkan timer.
  useEffect(() => {
    if (tahan === null) return undefined;

    timer.current = setTimeout(() => {
      timer.current = null;
      setTahan(null);
    }, tahan.jedaMs);

    return () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [tahan]);

  return tahan === null ? keadaan : 'menunggu';
}
