/**
 * Awal hari ini, ikut berganti lewat tengah malam.
 *
 * Label "Hari ini" dan "Kemarin" dihitung dari tanggal sekarang. Tanpa hook
 * ini, chat yang dibiarkan terbuka sampai lewat tengah malam tetap memakai
 * label lama sampai ada pesan baru.
 */

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Tengah malam waktu lokal, digeser sekian hari dari waktu yang diberikan. */
function tengahMalam(ms: number, geserHari: number): number {
  const waktu = new Date(ms);
  return new Date(
    waktu.getFullYear(),
    waktu.getMonth(),
    waktu.getDate() + geserHari,
  ).getTime();
}

/** Waktu tengah malam hari ini, dalam milidetik. */
export function useAwalHari(): number {
  const [awalHari, setAwalHari] = useState(() => tengahMalam(Date.now(), 0));

  useEffect(() => {
    let pewaktu: ReturnType<typeof setTimeout> | undefined;

    const periksa = (): void => {
      clearTimeout(pewaktu);
      const sekarang = Date.now();
      setAwalHari(tengahMalam(sekarang, 0));
      pewaktu = setTimeout(periksa, tengahMalam(sekarang, 1) - sekarang);
    };

    periksa();

    // Pewaktu berhenti selama aplikasi di latar, jadi harinya diperiksa lagi
    // waktu aplikasi dibuka.
    const langganan = AppState.addEventListener('change', (status) => {
      if (status === 'active') periksa();
    });

    return () => {
      clearTimeout(pewaktu);
      langganan.remove();
    };
  }, []);

  return awalHari;
}
