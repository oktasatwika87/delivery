/**
 * Gerak lambai orang yang naik motor.
 *
 * Hook ini cuma memberi nilai sudut lengan, tangan, dan badan. Pemanggil yang
 * menentukan kapan gerakan ini jalan dan kapan berhenti, karena cuma
 * pemanggil yang tahu layar sedang menampilkan apa.
 */

import { useEffect } from 'react';
import {
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { SUDUT_LENGAN_TURUN } from '../RiderArt';
import { bolakBalikEasing, exitEasing, KONFIGURASI_GERAK } from './presets';
import { motion } from '../../theme/tokens';

/** Titik waktu gerakan dalam satu siklus, dalam persen dari siklus. */
interface Titik {
  persen: number;
  sudut: number;
}

/** Titik waktu gerakan lengan dalam satu siklus. */
const TITIK_LENGAN: Titik[] = [
  { persen: 0, sudut: SUDUT_LENGAN_TURUN },
  { persen: 10, sudut: 0 },
  { persen: 70, sudut: 0 },
  { persen: 80, sudut: SUDUT_LENGAN_TURUN },
  { persen: 100, sudut: SUDUT_LENGAN_TURUN },
];

/** Titik waktu gerakan tangan dalam satu siklus. */
const TITIK_TANGAN: Titik[] = [
  { persen: 0, sudut: 0 },
  { persen: 12, sudut: 0 },
  { persen: 20, sudut: -24 },
  { persen: 30, sudut: 14 },
  { persen: 40, sudut: -24 },
  { persen: 50, sudut: 14 },
  { persen: 60, sudut: -10 },
  { persen: 68, sudut: 0 },
  { persen: 100, sudut: 0 },
];

/**
 * Deretan gerakan dari titik waktu yang diberikan.
 *
 * Setiap bagian memakai kurva bolak balik, jadi gerakan mulai dan selesai
 * pelan.
 */
function gerakan(titik: Titik[], durasiSiklus: number): number {
  const bagian = titik.slice(1).map((akhir, index) => {
    const awal = titik[index];
    return withTiming(akhir.sudut, {
      duration: ((akhir.persen - awal.persen) * durasiSiklus) / 100,
      easing: bolakBalikEasing,
      ...KONFIGURASI_GERAK,
    });
  });
  return withSequence(...bagian);
}

export function useLambai(aktif: boolean) {
  const lengan = useSharedValue(SUDUT_LENGAN_TURUN);
  const tangan = useSharedValue(0);
  const badan = useSharedValue(0);
  const kurangiGerak = useReducedMotion();

  useEffect(() => {
    if (!aktif) {
      // Gerakan berhenti pelan: lengan turun lagi, tangan dan badan diam.
      cancelAnimation(lengan);
      cancelAnimation(tangan);
      cancelAnimation(badan);
      lengan.value = withTiming(SUDUT_LENGAN_TURUN, {
        duration: motion.duration.exit,
        easing: exitEasing,
        ...KONFIGURASI_GERAK,
      });
      tangan.value = withTiming(0, {
        duration: motion.duration.exit,
        easing: exitEasing,
        ...KONFIGURASI_GERAK,
      });
      badan.value = withTiming(0, {
        duration: motion.duration.exit,
        easing: exitEasing,
        ...KONFIGURASI_GERAK,
      });
      return;
    }

    if (kurangiGerak) {
      // Perangkat meminta mengurangi gerakan, jadi tidak ada yang bergerak.
      cancelAnimation(lengan);
      cancelAnimation(tangan);
      cancelAnimation(badan);
      lengan.value = SUDUT_LENGAN_TURUN;
      tangan.value = 0;
      badan.value = 0;
      return;
    }

    lengan.value = withRepeat(
      gerakan(TITIK_LENGAN, motion.duration.lambai),
      -1,
      false,
    );
    tangan.value = withRepeat(
      gerakan(TITIK_TANGAN, motion.duration.lambai),
      -1,
      false,
    );
    badan.value = withRepeat(
      withSequence(
        withTiming(-1, {
          duration: motion.duration.anggukBadan / 2,
          easing: bolakBalikEasing,
          ...KONFIGURASI_GERAK,
        }),
        withTiming(0, {
          duration: motion.duration.anggukBadan / 2,
          easing: bolakBalikEasing,
          ...KONFIGURASI_GERAK,
        }),
      ),
      -1,
      false,
    );

    return () => {
      cancelAnimation(lengan);
      cancelAnimation(tangan);
      cancelAnimation(badan);
    };
  }, [aktif, kurangiGerak, lengan, tangan, badan]);

  return { lengan, tangan, badan };
}
