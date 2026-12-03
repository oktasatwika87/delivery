/**
 * Latar gradasi tegak.
 *
 * Dipakai di kepala layar yang warnanya berubah dari atas ke bawah. Komponen
 * ini tidak mengukur dirinya, jadi ukurannya diambil dari pemanggil.
 */

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { LinearGradient, Rect, Stop } from 'react-native-svg';

/** Id gradasi dibuat unik supaya dua latar tidak saling menimpa. */
let hitunganGradasi = 0;

export interface LatarGradasiProps {
  /** Lebar latar, dalam piksel. */
  lebar: number;
  /** Tinggi latar, dalam piksel. */
  tinggi: number;
  /** Warna di bagian atas. */
  warnaAtas: string;
  /** Warna di bagian bawah. */
  warnaBawah: string;
}

export function LatarGradasi({
  lebar,
  tinggi,
  warnaAtas,
  warnaBawah,
}: LatarGradasiProps): React.JSX.Element {
  const [idGradasi] = useState(() => `gradasi-kepala-${hitunganGradasi++}`);

  return (
    <Svg style={StyleSheet.absoluteFill} width={lebar} height={tinggi}>
      <LinearGradient id={idGradasi} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={warnaAtas} />
        <Stop offset="1" stopColor={warnaBawah} />
      </LinearGradient>
      <Rect x="0" y="0" width={lebar} height={tinggi} fill={`url(#${idGradasi})`} />
    </Svg>
  );
}
