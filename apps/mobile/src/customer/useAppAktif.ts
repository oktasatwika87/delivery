/**
 * Status aplikasi aktif.
 *
 * Aplikasi yang sedang di latar tidak perlu ikut bergerak, jadi layar bisa
 * tahu apakah gerakannya masih kelihatan oleh yang memakai HP.
 */

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * True kalau aplikasi sedang di depan.
 *
 * Nilai awalnya mengikuti keadaan aplikasi sekarang, lalu ikut berubah setiap
 * kali sistem memberi tahu keadaan aplikasi berganti.
 */
export function useAppAktif(): boolean {
  const [aktif, setAktif] = useState(() => AppState.currentState === 'active');

  useEffect(() => {
    const langganan = AppState.addEventListener('change', (status) => {
      setAktif(status === 'active');
    });

    return () => {
      langganan.remove();
    };
  }, []);

  return aktif;
}
