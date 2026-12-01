/**
 * Gerak goyang motor.
 *
 * Hook ini cuma memberi nilai naik dan sudut. Pemanggil yang menentukan kapan
 * goyangan jalan dan kapan berhenti, karena cuma pemanggil yang tahu layar
 * sedang menampilkan apa.
 */

import { useEffect } from 'react';
import {
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import {
  bolakBalikEasing,
  deretTitik,
  exitEasing,
  GOYANG_NAIK,
  GOYANG_SUDUT,
  KONFIGURASI_GERAK,
} from './presets';
import { motion } from '../../theme/tokens';

export function useGoyang(aktif: boolean, jeda: number) {
  const naik = useSharedValue(0);
  const sudut = useSharedValue(0);
  const kurangiGerak = useReducedMotion();

  useEffect(() => {
    if (!aktif) {
      // Goyang berhenti pelan: motor kembali ke posisi diam.
      cancelAnimation(naik);
      cancelAnimation(sudut);
      naik.value = withTiming(0, {
        duration: motion.duration.exit,
        easing: exitEasing,
        ...KONFIGURASI_GERAK,
      });
      sudut.value = withTiming(0, {
        duration: motion.duration.exit,
        easing: exitEasing,
        ...KONFIGURASI_GERAK,
      });
      return;
    }

    if (kurangiGerak) {
      // Perangkat meminta mengurangi gerakan, jadi motornya diam saja.
      cancelAnimation(naik);
      cancelAnimation(sudut);
      naik.value = 0;
      sudut.value = 0;
      return;
    }

    naik.value = withDelay(
      jeda,
      withRepeat(
        deretTitik(GOYANG_NAIK, motion.duration.goyang, bolakBalikEasing, KONFIGURASI_GERAK),
        -1,
        false,
      ),
    );
    sudut.value = withDelay(
      jeda,
      withRepeat(
        deretTitik(GOYANG_SUDUT, motion.duration.goyang, bolakBalikEasing, KONFIGURASI_GERAK),
        -1,
        false,
      ),
    );

    return () => {
      cancelAnimation(naik);
      cancelAnimation(sudut);
    };
  }, [aktif, jeda, kurangiGerak, naik, sudut]);

  return { naik, sudut };
}
