/**
 * Kabar sambungan terputus.
 *
 * Socket baru sadar koneksi internet putus sekitar 45 detik kemudian, jadi
 * kabar menunggu dulu sebelum muncul. Kalau jaringan sudah tahu offline,
 * kabar langsung muncul tanpa menunggu.
 */

import { useEffect, useState } from 'react';

import { useAppAktif } from '../customer/useAppAktif';
import { useNetworkStatus } from '../map/useNetworkStatus';

/** Lama socket terputus sebelum kabar muncul, dalam milidetik. */
export const TENGGANG_TERPUTUS_MS = 2000;

/**
 * True kalau pengguna perlu diberi tahu sambungan sudah terputus.
 *
 * Hitungan dimulai ulang setiap kali app aktif lagi, jadi bilah tidak
 * berkedip tiap app dibuka dari latar.
 */
export function useKabarTerputus(tersambung: boolean): boolean {
  const statusJaringan = useNetworkStatus();
  const appAktif = useAppAktif();
  const [terputus, setTerputus] = useState(false);

  useEffect(() => {
    // Jaringan sudah tahu offline, jadi socket yang masih bilang tersambung
    // tidak boleh menunda kabar.
    if (statusJaringan === 'offline') {
      setTerputus(true);
      return;
    }

    if (tersambung) {
      setTerputus(false);
      return;
    }

    // App di latar tidak terlihat, jadi hitungan ditahan dan diulang dari
    // awal waktu app aktif lagi.
    if (!appAktif) {
      return;
    }

    const timer = setTimeout(() => {
      setTerputus(true);
    }, TENGGANG_TERPUTUS_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [appAktif, statusJaringan, tersambung]);

  return terputus;
}
