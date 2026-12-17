/**
 * Ilustrasi peta.
 *
 * Gambar peta dengan jalan dan beberapa titik, buat layar yang belum ada
 * peta tersimpan. Garis birunya digambar sedikit demi sedikit, jadi layar
 * kosong terasa hidup.
 */

import React from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { DrawnStroke } from './motion/DrawnPath';

const LEBAR = 160;
const TINGGI = 120;
const TEBAL_GARIS = 4;
/** Lamanya garis digambar, dalam milidetik. */
const DURASI_GARIS = 240;
/** Jeda tambahan tiap garis, dalam milidetik. */
const JEDA_TAMBAHAN = 160;

/** Jalur jalan dan batas wilayah yang diam, warnanya teks redup. */
export const JALUR_PETA_DIAM =
  'M16 36 L48 24 L84 36 L116 24 V84 L84 96 L48 84 L16 96 Z';
export const JALUR_PETA_JALAN = 'M48 24 V84 M84 36 V96';

/** Jalur yang digambar, warnanya biru info. */
export const JALUR_PETA_TITIK_SATU = 'M138 44 V80';
export const JALUR_PETA_TITIK_DUA = 'M126 70 L138 82 L150 70';
export const JALUR_PETA_TITIK_TIGA = 'M124 98 H152';

/** Panjang tiap garis yang digambar. */
const PANJANG_SATU = 36;
const PANJANG_DUA = 34;
const PANJANG_TIGA = 28;

export interface IlustrasiPetaProps {
  /** Jeda sebelum garis digambar, dalam milidetik. */
  jeda?: number;
}

export function IlustrasiPeta({ jeda = 0 }: IlustrasiPetaProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();

  return (
    // Gambar ini cuma penghias, jadi disembunyikan dari pembaca layar.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={LEBAR} height={TINGGI} viewBox="0 0 160 120" fill="none">
        <Path
          d={JALUR_PETA_DIAM}
          stroke={colors.textMuted}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d={JALUR_PETA_JALAN}
          stroke={colors.textMuted}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <DrawnStroke
          d={JALUR_PETA_TITIK_SATU}
          length={PANJANG_SATU}
          color={colors.info}
          strokeWidth={TEBAL_GARIS}
          delay={jeda}
          duration={DURASI_GARIS}
          animate={!kurangiGerak}
        />
        <DrawnStroke
          d={JALUR_PETA_TITIK_DUA}
          length={PANJANG_DUA}
          color={colors.info}
          strokeWidth={TEBAL_GARIS}
          delay={jeda + JEDA_TAMBAHAN}
          duration={DURASI_GARIS}
          animate={!kurangiGerak}
        />
        <DrawnStroke
          d={JALUR_PETA_TITIK_TIGA}
          length={PANJANG_TIGA}
          color={colors.info}
          strokeWidth={TEBAL_GARIS}
          delay={jeda + JEDA_TAMBAHAN * 2}
          duration={DURASI_GARIS}
          animate={!kurangiGerak}
        />
      </Svg>
    </View>
  );
}
