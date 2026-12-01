/**
 * Bilah status di bawah AppBar.
 *
 * Bilah ini berisi dua hal: garis yang menunjukkan langkah order yang sedang
 * berjalan, dan badge motor yang turun dari rute ke bar app saat layar
 * digulir.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { motion, size } from '../theme/tokens';
import { useInitialWindow } from '../components/motion/InitialWindow';
import { motorEasing } from '../components/motion/presets';
import { sudutIkonMotor } from '../components/TrackRoute';
import type { KeadaanMotor, LangkahRute } from '../components/TrackRoute';
import {
  fraksiLangkah,
  nilaiGulir,
  posisiMotorBilah,
  xBilah,
  Y_BILAH,
} from './gerakGulir';

/** Tebal garis bilah. */
const TEBAL_GARIS = 3;
/** Jarak garis dari tepi kiri dan kanan bar app. */
const PADDING_SISI = 16;
/** Jarak garis dari tepi bawah bar app. */
const JARAK_BAWAH = 2;
/** Ukuran badge motor, sama dengan motor di rute. */
const UKURAN_BADGE = 36;

export interface GarisBilahProps {
  /** Langkah order sekarang. Null berarti order dibatalkan. */
  langkah: LangkahRute;
  /** Kemajuan garis bilah, dipakai untuk opasitasnya. */
  garis: SharedValue<number>;
}

/**
 * Garis kemajuan langkah di bawah bar app.
 *
 * Garisnya muncul seiring layar digulir, jadi opasitasnya ikut nilai garis.
 * Porsinya bergerak halus kalau langkahnya berubah setelah layar lama terbuka.
 */
export function GarisBilah({
  langkah,
  garis,
}: GarisBilahProps): React.JSX.Element | null {
  const { colors } = useTheme();
  const dalamJendela = useInitialWindow();
  const kurangiGerak = useReducedMotion();
  const fraksi = fraksiLangkah(langkah);
  /** Lebar rel, dipakai menghitung lebar progres. */
  const [lebarRel, setLebarRel] = useState(0);
  /** Porsi rel yang sudah terisi. */
  const terisi = useSharedValue(fraksi ?? 0);

  useEffect(() => {
    if (fraksi === null) return;
    if (dalamJendela || kurangiGerak) {
      terisi.value = fraksi;
      return;
    }
    terisi.value = withTiming(fraksi, {
      duration: motion.duration.motorStep,
      easing: motorEasing,
    });
  }, [dalamJendela, fraksi, kurangiGerak, terisi]);

  const ukur = useCallback((peristiwa: LayoutChangeEvent) => {
    const lebar = peristiwa.nativeEvent.layout.width;
    setLebarRel((sebelumnya) => (sebelumnya === lebar ? sebelumnya : lebar));
  }, []);

  const gayaWadah = useAnimatedStyle(() => ({ opacity: garis.value }));
  const gayaProgres = useAnimatedStyle(
    () => ({ width: lebarRel * terisi.value }),
    [lebarRel],
  );

  // Order yang dibatalkan tidak punya langkah, jadi garisnya tidak dipasang.
  if (fraksi === null) return null;

  return (
    <Animated.View
      testID="wadah-garis-bilah"
      style={[styles.wadah, gayaWadah]}
      onLayout={ukur}
      pointerEvents="none"
    >
      <View style={[styles.garis, styles.rel, { backgroundColor: colors.rail }]} />
      <Animated.View
        testID="progres-bilah"
        style={[
          styles.garis,
          styles.progres,
          { backgroundColor: colors.info },
          gayaProgres,
        ]}
      />
    </Animated.View>
  );
}

export interface MotorBilahProps {
  /** Keadaan motor di rute, dipakai untuk posisinya. */
  keadaan: SharedValue<KeadaanMotor>;
  /** Jarak gulir layar. */
  gulir: SharedValue<number>;
  /** Posisi rute di dalam isi gulir. */
  ruteY: SharedValue<number>;
  /** Jarak gulir sampai keadaan ciut, dipakai menghitung garis. */
  ciut: SharedValue<number>;
  /** Lebar area gulir. */
  lebar: number;
  /** Langkah order sekarang. */
  langkah: LangkahRute;
}

/**
 * Badge motor yang turun dari rute ke bar app.
 *
 * Badge-nya pindah ke bar app seiring garis bilah tumbuh, jadi selama layar
 * belum digulir badge masih di rute.
 */
export function MotorBilah({
  keadaan,
  gulir,
  ruteY,
  ciut,
  lebar,
  langkah,
}: MotorBilahProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();

  const gaya = useAnimatedStyle(
    () => {
      'worklet';
      const nilai = nilaiGulir(gulir.value, kurangiGerak, ruteY.value, ciut.value);
      const fraksi = fraksiLangkah(langkah) ?? 0;
      const rute = {
        x: keadaan.value.x,
        y: ruteY.value + keadaan.value.y - gulir.value,
      };
      const bilah = { x: xBilah(lebar, fraksi), y: Y_BILAH };
      const posisi = posisiMotorBilah(rute, bilah, nilai.garis, kurangiGerak);
      return {
        opacity: nilai.motorBilah,
        transform: [
          { translateX: posisi.x - UKURAN_BADGE / 2 },
          { translateY: posisi.y - UKURAN_BADGE / 2 },
          { scale: posisi.skala },
          { rotate: `${keadaan.value.miring * (1 - nilai.garis)}deg` },
        ],
      };
    },
    [lebar, langkah],
  );

  const gayaIkon = useAnimatedStyle(() => ({
    transform: [
      { translateY: keadaan.value.goyangNaik },
      { rotate: sudutIkonMotor(keadaan.value.angguk, keadaan.value.goyangSudut) },
    ],
  }));

  return (
    <Animated.View
      testID="motor-bilah"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.badge, { backgroundColor: colors.info }, gaya]}
    >
      <Animated.View testID="ikon-motor-bilah" style={gayaIkon}>
        <Icon name="two_wheeler" size={size.iconMd} color={colors.onInfoFill} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wadah: {
    position: 'absolute',
    left: PADDING_SISI,
    right: PADDING_SISI,
    bottom: JARAK_BAWAH,
    height: TEBAL_GARIS,
  },
  garis: {
    height: TEBAL_GARIS,
    borderRadius: TEBAL_GARIS / 2,
  },
  rel: {
    width: '100%',
  },
  progres: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  badge: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: UKURAN_BADGE,
    height: UKURAN_BADGE,
    borderRadius: UKURAN_BADGE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
