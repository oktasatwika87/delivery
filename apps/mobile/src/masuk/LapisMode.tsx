/**
 * Lapis yang ikut bergeser saat mode layar Masuk berganti.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import type { ModeAdegan } from './tataAdegan';

/** Keadaan mode layar, dipakai semua lapis yang bergeser. */
export interface KeadaanMode {
  /** Mode layar yang sedang dipakai. */
  mode: ModeAdegan;
  /** Kemajuan mode, nol waktu Masuk dan satu waktu Daftar. */
  nilai: SharedValue<number>;
  /** True kalau gerakan dikurangi, jadi letaknya dihitung dari mode. */
  diam: boolean;
}

export interface LapisModeProps {
  /** Keadaan mode layar. */
  keadaan: KeadaanMode;
  /** Seberapa jauh lapis ini bergeser waktu mode Daftar. */
  geserDaftar: number;
  /** Penanda lapis untuk tes. */
  testID?: string;
  /** Isi lapis. */
  children: React.ReactNode;
}

/**
 * Lapis dunia atau jalan yang bergeser mengikuti mode layar.
 *
 * Kalau gerakan dikurangi, letaknya diambil dari mode langsung waktu render,
 * supaya perpindahan mode selesai di frame yang sama dengan form.
 */
export function LapisMode({
  keadaan,
  geserDaftar,
  testID,
  children,
}: LapisModeProps): React.JSX.Element {
  const gayaGerak = useAnimatedStyle(() => ({
    transform: [{ translateY: geserDaftar * keadaan.nilai.value }],
  }));

  const gayaDiam = {
    transform: [{ translateY: keadaan.mode === 'daftar' ? geserDaftar : 0 }],
  };

  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, keadaan.diam ? gayaDiam : gayaGerak]}
    >
      {children}
    </Animated.View>
  );
}
