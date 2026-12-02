/**
 * Stempel lunas.
 *
 * Stempel menandai pembayaran tunai sudah diterima. Ukuran besar dipakai di
 * struk rincian, ukuran kecil dipakai di kartu ringkas di lembar status
 * order.
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import type { AnimatedStyle } from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { fontFamily, radius, stroke } from '../theme/tokens';

/** Sisi huruf LUNAS di stempel besar. */
const UKURAN_BESAR = 16;
/** Tinggi baris huruf LUNAS di stempel besar. */
const TINGGI_BESAR = 20;
/** Jarak antar huruf LUNAS di stempel besar. */
const JARAK_HURUF_BESAR = 2;
/** Sisi huruf LUNAS di stempel kecil. */
const UKURAN_KECIL = 11;
/** Tinggi baris huruf LUNAS di stempel kecil. */
const TINGGI_KECIL = 14;
/** Jarak antar huruf LUNAS di stempel kecil. */
const JARAK_HURUF_KECIL = 1.3;
/** Sisi huruf jam bayar. */
const UKURAN_JAM = 11;
/** Tinggi baris jam bayar. */
const TINGGI_JAM = 14;
/** Jarak antar huruf jam bayar. */
const JARAK_HURUF_JAM = 0.4;
/** Sudut stempel kecil. */
const SUDUT_KECIL = 6;

export interface StempelProps {
  /** Besar untuk struk, kecil untuk kartu ringkas. */
  ukuran: 'besar' | 'kecil';
  /** Jam bayar, hanya untuk stempel besar. Null: tanpa baris jam. */
  jam?: string | null;
  /** Gaya stempel, biasanya dari useStempel. */
  gaya: AnimatedStyle;
}

/**
 * Stempel lunas.
 *
 * Putarannya ikut gaya, jadi stempel diam miring dan tidak perlu putaran
 * tetap di gaya statis.
 */
export function Stempel({ ukuran, jam, gaya }: StempelProps): React.JSX.Element {
  const { colors } = useTheme();
  const besar = ukuran === 'besar';

  return (
    <Animated.View
      testID={besar ? 'stempel-besar' : 'stempel-kecil'}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.kolom,
        besar ? styles.besar : styles.kecil,
        {
          borderColor: colors.info,
          backgroundColor: colors.infoWash,
        },
        gaya,
      ]}
    >
      <Text
        style={[
          styles.teks,
          besar ? styles.teksBesar : styles.teksKecil,
          { color: colors.info },
        ]}
      >
        LUNAS
      </Text>
      {besar && jam ? (
        <Text testID="stempel-jam" style={[styles.jam, { color: colors.info }]}>
          {jam}
        </Text>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  kolom: {
    alignItems: 'center',
  },
  besar: {
    borderWidth: stroke.ring,
    borderRadius: radius.sm,
    paddingTop: 4,
    paddingHorizontal: 10,
    paddingBottom: 3,
  },
  kecil: {
    borderWidth: stroke.pending,
    borderRadius: SUDUT_KECIL,
    paddingVertical: 1,
    paddingHorizontal: 6,
  },
  teks: {
    textAlign: 'center',
  },
  teksBesar: {
    fontSize: UKURAN_BESAR,
    lineHeight: TINGGI_BESAR,
    fontFamily: fontFamily.bold,
    letterSpacing: JARAK_HURUF_BESAR,
  },
  teksKecil: {
    fontSize: UKURAN_KECIL,
    lineHeight: TINGGI_KECIL,
    fontFamily: fontFamily.bold,
    letterSpacing: JARAK_HURUF_KECIL,
  },
  jam: {
    fontSize: UKURAN_JAM,
    lineHeight: TINGGI_JAM,
    fontFamily: fontFamily.semibold,
    letterSpacing: JARAK_HURUF_JAM,
    fontVariant: ['tabular-nums'],
  },
});
