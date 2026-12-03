/**
 * Ilustrasi layar kosong.
 *
 * Gambar paket dan rumah untuk layar yang belum ada isinya. Garis birunya
 * digambar sedikit demi sedikit, jadi layar kosong terasa hidup.
 */

import React from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { DrawnStroke } from './motion/DrawnPath';

const LEBAR = 160;
const TINGGI = 120;
const TEBAL_GARIS = 4;
/** Panjang lengkung garis biru, dibulatkan ke atas. */
const PANJANG_GARIS_BIRU = 52;
/** Jalur gambar rumah, dipakai juga di adegan jalan. */
export const JALUR_RUMAH = 'M116 98 V72 L133 58 L150 72 V98 Z M127 98 V86 H139 V98';

export interface IlustrasiKirimProps {
  /** Jeda sebelum garis biru digambar, dalam milidetik. */
  jeda?: number;
}

export function IlustrasiKirim({
  jeda = 0,
}: IlustrasiKirimProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();

  return (
    // Gambar ini cuma penghias, jadi disembunyikan dari pembaca layar.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={LEBAR} height={TINGGI} viewBox="0 0 160 120" fill="none">
        <Rect
          x={14}
          y={62}
          width={40}
          height={36}
          rx={4}
          stroke={colors.textMuted}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M14 74 H54 M34 62 V74"
          stroke={colors.textMuted}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d={JALUR_RUMAH}
          stroke={colors.textMuted}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <DrawnStroke
          d="M62 82 C84 82 92 66 110 66"
          length={PANJANG_GARIS_BIRU}
          color={colors.info}
          strokeWidth={TEBAL_GARIS}
          delay={jeda}
          animate={!kurangiGerak}
        />
      </Svg>
    </View>
  );
}
