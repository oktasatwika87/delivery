/**
 * Stempel lunas.
 *
 * Stempel menandai pembayaran tunai sudah diterima. Ukuran besar dipakai di
 * struk rincian, ukuran kecil dipakai di kartu ringkas di lembar status
 * order.
 */

import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, type LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import type { AnimatedStyle } from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { fontFamily, radius, space, stroke } from '../theme/tokens';
import { SUDUT_DIAM_STEMPEL } from './motion/presets';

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

/**
 * Jarak kotak margin stempel ke nominal atau pil di kanannya, dalam dp.
 */
export const JARAK_STEMPEL = space[2];

export interface StempelProps {
  /** Besar untuk struk, kecil untuk kartu ringkas. */
  ukuran: 'besar' | 'kecil';
  /** Jam bayar, hanya untuk stempel besar. Null: tanpa baris jam. */
  jam?: string | null;
  /** Gaya stempel, biasanya dari useStempel. */
  gaya: AnimatedStyle;
}

/** Ukuran stempel sebelum diputar, dalam dp. */
interface UkuranStempel {
  /** Lebar stempel sebelum diputar. */
  lebar: number;
  /** Tinggi stempel sebelum diputar. */
  tinggi: number;
}

/**
 * Lebar kotak luar stempel yang diputar ke sudut diamnya.
 *
 * Persegi panjang yang diputar butuh tempat lebih lebar dari ukuran aslinya,
 * jadi hasilnya dipakai untuk memberi ruang miring.
 */
export function lebarSesudahPutar(lebar: number, tinggi: number): number {
  const sudut = (Math.abs(SUDUT_DIAM_STEMPEL) * Math.PI) / 180;
  return lebar * Math.cos(sudut) + tinggi * Math.sin(sudut);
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
  const [kotak, setKotak] = useState<UkuranStempel>({ lebar: 0, tinggi: 0 });

  // Margin yang berubah memicu onLayout lagi dengan ukuran yang sama.
  // Ukuran lama dikembalikan, jadi tidak ada gambar ulang.
  const ukur = useCallback((peristiwa: LayoutChangeEvent) => {
    const { width, height } = peristiwa.nativeEvent.layout;
    setKotak((sebelumnya) =>
      sebelumnya.lebar === width && sebelumnya.tinggi === height
        ? sebelumnya
        : { lebar: width, tinggi: height },
    );
  }, []);

  // Stempel miring, jadi kotak luarnya lebih lebar dari ukuran aslinya.
  // Selisihnya dibagi ke kiri dan kanan, jadi pemanggil cukup memberi jarak
  // tanpa perlu tahu sudutnya.
  const ruangMiring =
    (lebarSesudahPutar(kotak.lebar, kotak.tinggi) - kotak.lebar) / 2;

  return (
    <Animated.View
      testID={besar ? 'stempel-besar' : 'stempel-kecil'}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={ukur}
      style={[
        styles.kolom,
        besar ? styles.besar : styles.kecil,
        {
          borderColor: colors.info,
          backgroundColor: colors.infoWash,
        },
        { marginHorizontal: ruangMiring },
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
