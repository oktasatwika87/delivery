/**
 * Ilustrasi layar obrolan.
 *
 * Gambar dua gelembung percakapan untuk layar chat yang belum ada
 * pesannya. Gelembung kedua digambar sedikit demi sedikit, jadi layar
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
/** Panjang lengkung garis yang digambar, dibulatkan ke atas. */
const PANJANG_GARIS = 230;
/** Lamanya garis digambar, dalam milidetik. */
const DURASI_GARIS = 600;

/** Jalur gelembung yang diam, warnanya teks redup. */
export const JALUR_GELEMBUNG_DIAM =
  'M32 10 H80 A14 14 0 0 1 94 24 V36 A14 14 0 0 1 80 50 H36 L18 62 V24 A14 14 0 0 1 32 10 Z';

/** Jalur gelembung yang digambar, warnanya biru info. */
export const JALUR_GELEMBUNG_DIGAMBAR =
  'M80 58 H128 A14 14 0 0 1 142 72 V110 L124 98 H80 A14 14 0 0 1 66 84 V72 A14 14 0 0 1 80 58 Z';

export interface IlustrasiObrolanProps {
  /** Jeda sebelum garis digambar, dalam milidetik. */
  jeda?: number;
}

export function IlustrasiObrolan({
  jeda = 0,
}: IlustrasiObrolanProps): React.JSX.Element {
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
          d={JALUR_GELEMBUNG_DIAM}
          stroke={colors.textMuted}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <DrawnStroke
          d={JALUR_GELEMBUNG_DIGAMBAR}
          length={PANJANG_GARIS}
          color={colors.info}
          strokeWidth={TEBAL_GARIS}
          delay={jeda}
          duration={DURASI_GARIS}
          animate={!kurangiGerak}
        />
      </Svg>
    </View>
  );
}
