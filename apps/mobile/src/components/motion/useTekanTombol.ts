/**
 * Gerak tombol saat ditekan.
 *
 * Tombol yang ditekan punya dua gerak sekaligus. Lapisan sapu menyapu dari
 * kiri ke kanan di atas isi tombol, dan tombolnya sendiri mengecil lalu
 * turun sedikit. Waktu tombol dilepas, skalanya memantul sekali dan sapu
 * keluar ke kanan.
 *
 * Gerak memakai perilaku bawaan reanimated, jadi kalau perangkat meminta
 * mengurangi gerakan, geraknya langsung selesai.
 */

import { useCallback, useEffect, useRef } from 'react';
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../../theme/tokens';
import { KONFIGURASI_GERAK, exitEasing, standardEasing } from './presets';

/** Skala paling besar saat tombol memantul setelah dilepas. */
const SKALA_PANTUL = 1.025;
/** Skala terkecil saat tombol memantul setelah dilepas. */
const SKALA_PANTUL_KECIL = 0.993;

/** Porsi waktu dari motion.duration.release untuk tiap potongan pantulan. */
const PORSI_PANTUL = [0.45, 0.3, 0.25];

/** Durasi tiap potongan pantulan, dihitung dari durasi lepas. */
const DURASI_PANTUL = PORSI_PANTUL.map(
  (porsi) => Math.round(motion.duration.release * porsi),
);

/**
 * Sisa waktu fase masuk sapu setelah tombol dilepas.
 *
 * Sapu yang baru selesai masuk harus kehilangan sisa geraknya dulu sebelum
 * mulai keluar, jadi sapu tidak berhenti di tengah jalan.
 */
export function sisaFaseMasuk(lamaDitekan: number, durasiMasuk: number): number {
  return Math.max(0, durasiMasuk - lamaDitekan);
}

export function useTekanTombol(aktif: boolean) {
  const skala = useSharedValue(1);
  const turun = useSharedValue(0);
  /** Posisi sapu tanpa satuan: -1 diam di kiri, 0 menutupi tombol, 1 keluar di kanan. */
  const sapu = useSharedValue(-1);
  /** Lebar tombol, dipakai menggeser sapu. */
  const lebar = useSharedValue(0);
  /** Waktu tombol ditekan, untuk tahu berapa lama tombol ditahan. */
  const ditekanPada = useRef(0);

  const gayaTombol = useAnimatedStyle(() => ({
    transform: [{ translateY: turun.value }, { scale: skala.value }],
  }));

  // Lapisan sapu dipasang sejak awal dan tidak terlihat waktu diam, karena
  // nilai yang berubah bersamaan dengan pemasangan bisa tidak diterapkan.
  const gayaSapu = useAnimatedStyle(() => ({
    opacity: sapu.value <= -1 || sapu.value >= 1 ? 0 : 1,
    transform: [{ translateX: sapu.value * lebar.value }],
  }));

  /** Lebar tombol diketahui dari pengukuran, sapu butuh lebar itu. */
  const aturLebar = useCallback(
    (lebarBaru: number) => {
      lebar.value = lebarBaru;
    },
    [lebar],
  );

  const onPressIn = useCallback(() => {
    if (!aktif) return;
    ditekanPada.current = Date.now();

    cancelAnimation(sapu);
    cancelAnimation(skala);
    cancelAnimation(turun);

    // Sapu selalu mulai lagi dari kiri, walau sapu yang lama masih keluar.
    sapu.value = -1;
    sapu.value = withTiming(0, {
      duration: motion.duration.sapuMasuk,
      easing: standardEasing,
      ...KONFIGURASI_GERAK,
    });
    skala.value = withTiming(motion.pressScale, {
      duration: motion.duration.press,
      easing: standardEasing,
      ...KONFIGURASI_GERAK,
    });
    turun.value = withTiming(motion.pressDrop, {
      duration: motion.duration.press,
      easing: standardEasing,
      ...KONFIGURASI_GERAK,
    });
  }, [aktif, sapu, skala, turun]);

  const onPressOut = useCallback(() => {
    if (!aktif) return;

    const lamaDitekan = Date.now() - ditekanPada.current;
    const sisa = sisaFaseMasuk(lamaDitekan, motion.duration.sapuMasuk);

    cancelAnimation(sapu);
    cancelAnimation(skala);
    cancelAnimation(turun);

    // Sapu keluar ke kanan, lalu diam-diam kembali ke kiri supaya siap
    // dipakai lagi di tekan berikutnya.
    sapu.value = withDelay(
      sisa,
      withSequence(
        withTiming(1, {
          duration: motion.duration.sapuKeluar,
          easing: exitEasing,
          ...KONFIGURASI_GERAK,
        }),
        withTiming(-1, {
          duration: 0,
          easing: exitEasing,
          ...KONFIGURASI_GERAK,
        }),
      ),
    );

    // Skala memantul sekali: naik sedikit, turun sedikit, lalu kembali normal.
    skala.value = withDelay(
      sisa,
      withSequence(
        withTiming(SKALA_PANTUL, {
          duration: DURASI_PANTUL[0],
          easing: standardEasing,
          ...KONFIGURASI_GERAK,
        }),
        withTiming(SKALA_PANTUL_KECIL, {
          duration: DURASI_PANTUL[1],
          easing: standardEasing,
          ...KONFIGURASI_GERAK,
        }),
        withTiming(1, {
          duration: DURASI_PANTUL[2],
          easing: standardEasing,
          ...KONFIGURASI_GERAK,
        }),
      ),
    );

    // Turunnya tombol kembali ke normal di potongan pantulan yang pertama.
    turun.value = withDelay(
      sisa,
      withTiming(0, {
        duration: DURASI_PANTUL[0],
        easing: standardEasing,
        ...KONFIGURASI_GERAK,
      }),
    );
  }, [aktif, sapu, skala, turun]);

  // Tombol yang jadi mati di tengah gerak langsung kembali diam.
  useEffect(() => {
    if (aktif) return;
    cancelAnimation(sapu);
    cancelAnimation(skala);
    cancelAnimation(turun);
    skala.value = 1;
    turun.value = 0;
    sapu.value = -1;
  }, [aktif, sapu, skala, turun]);

  return {
    gayaTombol,
    gayaSapu,
    aturLebar,
    onPressIn,
    onPressOut,
  };
}
