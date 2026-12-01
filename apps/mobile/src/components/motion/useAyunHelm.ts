/**
 * Gerak ayunan helm logo.
 *
 * Hook ini cuma memberi nilai sudut ayunan helm. Pemanggil yang menentukan
 * kapan ayunan dimulai, karena cuma pemanggil yang tahu layar sedang
 * menampilkan apa.
 */

import { useCallback, useEffect } from 'react';
import {
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ayunEasing } from './presets';
import { motion } from '../../theme/tokens';

/** Titik waktu ayunan dalam persen dari durasi ayun, beserta sudutnya. */
interface Titik {
  persen: number;
  sudut: number;
}

/**
 * Titik waktu ayunan helm.
 *
 * Sudut pertama dibuang seketika, jadi helm langsung bergeser ke satu sisi
 * lalu berbalik pelan-pelan sampai diam di tengah.
 */
const TITIK_AYUN: Titik[] = [
  { persen: 0, sudut: -22 },
  { persen: 24, sudut: 14 },
  { persen: 46, sudut: -8 },
  { persen: 66, sudut: 4 },
  { persen: 84, sudut: -1.5 },
  { persen: 100, sudut: 0 },
];

export function useAyunHelm() {
  const sudut = useSharedValue(0);
  const kurangiGerak = useReducedMotion();

  const ayunkan = useCallback(
    (jeda: number = 0) => {
      // Perangkat meminta mengurangi gerakan, jadi helmnya diam saja.
      if (kurangiGerak) {
        return;
      }

      cancelAnimation(sudut);

      const bagian = TITIK_AYUN.map((titik, index) => {
        const durasi =
          index === 0
            ? 0
            : ((titik.persen - TITIK_AYUN[index - 1].persen) *
                motion.duration.ayunHelm) /
              100;
        return withTiming(titik.sudut, { duration: durasi, easing: ayunEasing });
      });

      sudut.value = withDelay(jeda, withSequence(...bagian));
    },
    [kurangiGerak, sudut],
  );

  useEffect(
    () => () => {
      cancelAnimation(sudut);
    },
    [sudut],
  );

  return { sudut, ayunkan };
}
