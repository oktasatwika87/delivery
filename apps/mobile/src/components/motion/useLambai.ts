/**
 * Gerak lambai orang yang naik motor.
 *
 * Hook ini cuma memberi nilai sudut lengan, tangan, dan badan. Pemanggil yang
 * menentukan kapan gerakan ini jalan dan kapan berhenti, karena cuma
 * pemanggil yang tahu layar sedang menampilkan apa.
 *
 * Jumlah lambaian boleh dibatasi lewat parameter kedua. Bawaannya minus satu
 * berarti tanpa batas, jadi pemanggil lama tidak ikut berubah.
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
import { bolakBalikEasing, deretTitik, exitEasing, KONFIGURASI_GERAK } from './presets';
import { motion } from '../../theme/tokens';

/** Titik waktu gerakan dalam satu siklus, dalam persen dari siklus. */
interface Titik {
  persen: number;
  nilai: number;
}

/** Titik waktu gerakan lengan dalam satu siklus. */
const TITIK_LENGAN: Titik[] = [
  { persen: 0, nilai: SUDUT_LENGAN_TURUN },
  { persen: 10, nilai: 0 },
  { persen: 70, nilai: 0 },
  { persen: 80, nilai: SUDUT_LENGAN_TURUN },
  { persen: 100, nilai: SUDUT_LENGAN_TURUN },
];

/** Titik waktu gerakan tangan dalam satu siklus. */
const TITIK_TANGAN: Titik[] = [
  { persen: 0, nilai: 0 },
  { persen: 12, nilai: 0 },
  { persen: 20, nilai: -24 },
  { persen: 30, nilai: 14 },
  { persen: 40, nilai: -24 },
  { persen: 50, nilai: 14 },
  { persen: 60, nilai: -10 },
  { persen: 68, nilai: 0 },
  { persen: 100, nilai: 0 },
];

export function useLambai(aktif: boolean, kali: number = -1) {
  const lengan = useSharedValue(SUDUT_LENGAN_TURUN);
  const tangan = useSharedValue(0);
  const badan = useSharedValue(0);
  const kurangiGerak = useReducedMotion();

  // Jumlah lambaian lengan dan tangan. Minus satu berarti tanpa batas.
  const batasLengan = kali > 0 ? kali : -1;
  /**
   * Jumlah anggukan badan.
   *
   * Badan mengangguk lebih cepat dari lambaian, jadi jumlah anggukannya
   * dihitung dari lamanya lambaian dibagi lamanya satu anggukan.
   */
  const batasBadan =
    kali > 0
      ? Math.round((kali * motion.duration.lambai) / motion.duration.anggukBadan)
      : -1;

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
      deretTitik(TITIK_LENGAN, motion.duration.lambai, bolakBalikEasing, KONFIGURASI_GERAK),
      batasLengan,
      false,
    );
    tangan.value = withRepeat(
      deretTitik(TITIK_TANGAN, motion.duration.lambai, bolakBalikEasing, KONFIGURASI_GERAK),
      batasLengan,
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
      batasBadan,
      false,
    );

    return () => {
      cancelAnimation(lengan);
      cancelAnimation(tangan);
      cancelAnimation(badan);
    };
  }, [aktif, kurangiGerak, lengan, tangan, badan, batasLengan, batasBadan]);

  return { lengan, tangan, badan };
}
