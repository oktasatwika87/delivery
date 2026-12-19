/**
 * Gerak masuk dari bawah yang digerakkan sendiri.
 *
 * Gerak masuk bawaan reanimated tidak terlihat di iOS, jadi lapisan yang
 * masuk digerakkan dari sini. Opacity naik dari nol ke satu, sambil naik
 * 25 dp ke posisi akhir.
 */

import { useEffect } from 'react';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '../../theme/tokens';
import { standardEasing } from './presets';

/** Jarak awal dari posisi akhir, sama dengan jarak gerak masuk bawaan. */
const JARAK_AWAL = 25;

/**
 * Gaya lapisan yang masuk dari bawah.
 *
 * Waktu aktif berubah jadi true, lapisan naik dari bawah sambil pudar.
 * Waktu aktif berubah jadi false, lapisan kembali ke keadaan awal tanpa
 * jalan. Kalau kurangiGerak aktif, lapisan langsung ke keadaan akhir.
 */
export function useMasukDariBawah(aktif: boolean, kurangiGerak: boolean) {
  const opasitas = useSharedValue(0);
  const naik = useSharedValue(JARAK_AWAL);

  const gaya = useAnimatedStyle(() => ({
    opacity: opasitas.value,
    transform: [{ translateY: naik.value }],
  }));

  useEffect(() => {
    if (!aktif) {
      // Isi belum ada, jadi lapisan kembali ke keadaan awal tanpa jalan.
      opasitas.value = 0;
      naik.value = JARAK_AWAL;
      return;
    }
    if (kurangiGerak) {
      opasitas.value = 1;
      naik.value = 0;
      return;
    }
    opasitas.value = withTiming(1, {
      duration: motion.duration.enter,
      easing: standardEasing,
    });
    naik.value = withTiming(0, {
      duration: motion.duration.enter,
      easing: standardEasing,
    });
  }, [aktif, kurangiGerak, opasitas, naik]);

  return gaya;
}
