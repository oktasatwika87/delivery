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
} from 'react-native-reanimated';

import { ayunEasing, deretTitik } from './presets';
import { motion } from '../../theme/tokens';

/** Titik waktu ayunan dalam persen dari durasi ayun, beserta sudutnya. */
interface Titik {
  persen: number;
  nilai: number;
}

/**
 * Titik waktu ayunan helm.
 *
 * Sudut pertama dibuang seketika, jadi helm langsung bergeser ke satu sisi
 * lalu berbalik pelan-pelan sampai diam di tengah.
 */
const TITIK_AYUN: Titik[] = [
  { persen: 0, nilai: -22 },
  { persen: 24, nilai: 14 },
  { persen: 46, nilai: -8 },
  { persen: 66, nilai: 4 },
  { persen: 84, nilai: -1.5 },
  { persen: 100, nilai: 0 },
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

      sudut.value = withDelay(
        jeda,
        deretTitik(TITIK_AYUN, motion.duration.ayunHelm, ayunEasing),
      );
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
