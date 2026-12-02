/**
 * Gerak stempel lunas.
 *
 * Stempel muncul saat pembayaran tunai diterima. Kalau sudah lunas waktu
 * komponen dipasang, stempel langsung tampil tanpa gerak. Kalau lunasnya
 * baru diketahui belakangan, stempel jatuh dengan rem ke kertas. Stempel
 * jatuh hanya sekali, waktu statusnya berubah jadi lunas.
 */

import { useEffect, useRef } from 'react';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
} from 'react-native-reanimated';
import type { AnimatedStyle } from 'react-native-reanimated';

import { useInitialWindow } from './InitialWindow';
import {
  deretTitik,
  standardEasing,
  SUDUT_DIAM_STEMPEL,
  TITIK_STEMPEL_OPASITAS,
  TITIK_STEMPEL_SKALA,
  TITIK_STEMPEL_SUDUT,
  titikDentum,
} from './presets';
import { motion } from '../../theme/tokens';

/**
 * Jeda stempel mulai muncul.
 *
 * Stempel menunggu kotak tunai berganti dulu, jadi tidak muncul bareng
 * dengan payment yang baru diterima.
 */
const JEDA_STEMPEL = 300;
/**
 * Jeda kertas terdorong.
 *
 * Kertas terdorong saat stempel menyentuh kertas.
 */
const JEDA_DENTUM = 520;

/** Keadaan akhir stempel, dipakai kalau stempel tidak perlu jatuh. */
const AKHIR = { opasitas: 1, skala: 1, sudut: SUDUT_DIAM_STEMPEL };
/** Keadaan awal stempel, dipakai kalau lunasnya belum diketahui. */
const AWAL = { opasitas: 0, skala: 1.8, sudut: -18 };

/**
 * Gerak stempel lunas dan dentum kertas.
 *
 * Nilai yang dihitung di sini cuma dipakai di UI thread lewat gaya, jadi
 * tidak ada fungsi bernama yang dipanggil dari dalam useAnimatedStyle.
 */
export function useStempel(lunas: boolean, jarakDentum: number): {
  gayaStempel: AnimatedStyle;
  gayaDentum: AnimatedStyle;
} {
  const dalamJendela = useInitialWindow();
  const kurangiGerak = useReducedMotion();
  const lunasSebelumnya = useRef(lunas);

  const opasitas = useSharedValue(
    lunasSebelumnya.current ? AKHIR.opasitas : AWAL.opasitas,
  );
  const skala = useSharedValue(lunasSebelumnya.current ? AKHIR.skala : AWAL.skala);
  const sudut = useSharedValue(
    lunasSebelumnya.current ? AKHIR.sudut : AWAL.sudut,
  );
  const dentum = useSharedValue(0);

  useEffect(() => {
    const jadiLunas = lunas && !lunasSebelumnya.current;
    lunasSebelumnya.current = lunas;

    if (!lunas) return;

    // Yang baru jadi lunas saja yang jatuh. Kalau sudah lunas sejak awal,
    // atau geraknya dikurangi, nilai langsung ke keadaan akhir.
    if (!jadiLunas || dalamJendela || kurangiGerak) {
      opasitas.value = AKHIR.opasitas;
      skala.value = AKHIR.skala;
      sudut.value = AKHIR.sudut;
      dentum.value = 0;
      return;
    }

    opasitas.value = withDelay(
      JEDA_STEMPEL,
      deretTitik(TITIK_STEMPEL_OPASITAS, motion.duration.stempel, standardEasing),
    );
    skala.value = withDelay(
      JEDA_STEMPEL,
      deretTitik(TITIK_STEMPEL_SKALA, motion.duration.stempel, standardEasing),
    );
    sudut.value = withDelay(
      JEDA_STEMPEL,
      deretTitik(TITIK_STEMPEL_SUDUT, motion.duration.stempel, standardEasing),
    );
    dentum.value = withDelay(
      JEDA_DENTUM,
      deretTitik(titikDentum(jarakDentum), motion.duration.dentum, standardEasing),
    );
  }, [
    lunas,
    dalamJendela,
    kurangiGerak,
    jarakDentum,
    opasitas,
    skala,
    sudut,
    dentum,
  ]);

  const gayaStempel = useAnimatedStyle(() => ({
    opacity: opasitas.value,
    transform: [{ rotate: `${sudut.value}deg` }, { scale: skala.value }],
  }));

  const gayaDentum = useAnimatedStyle(() => ({
    transform: [{ translateY: dentum.value }],
  }));

  return { gayaStempel, gayaDentum };
}
