/**
 * Pin tujuan rute.
 *
 * Pin digambar sendiri dari SVG supaya warnanya ikut tema dan ujungnya
 * bisa ditancapkan tepat di titik tujuan.
 */

import React from 'react';
import { Circle, Path, Svg } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';

/** Jangkar pin, dipakai buat taruh ujung pin tepat di titik tujuan. */
export const JANGKAR_PIN = { x: 0.5, y: 41 / 44 };

/** Bentuk badan pin, ujungnya di titik paling bawah. */
const BADAN_PIN =
  'M16 41 C9 32 2 25 2 16 C2 8 8.3 2 16 2 C23.7 2 30 8 30 16 C30 25 23 32 16 41 Z';

export function PinTujuan(): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <Svg
      width={32}
      height={44}
      viewBox="0 0 32 44"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path
        d={BADAN_PIN}
        fill={colors.mapPin}
        stroke={colors.mapPinLine}
        strokeWidth={2.5}
      />
      <Circle cx={16} cy={16} r={4.5} fill={colors.mapPinLine} />
    </Svg>
  );
}
