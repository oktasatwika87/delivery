/**
 * Nama M Delivery yang bisa naik dan berkilau.
 *
 * Nama dan topengnya sama-sama teks svg, jadi pita kilau yang melintas tepat
 * di huruf, bukan di kotak kosong.
 */

import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Rect,
  Stop,
  Text as TeksSvg,
} from 'react-native-svg';

import { fontFamily } from '../theme/tokens';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Tinggi nama dalam dp. */
const TINGGI = 34;
/** Garis dasar huruf dalam satuan viewBox. */
const GARIS_DASAR = 26;
/** Ukuran huruf dalam satuan viewBox. */
const UKURAN_HURUF = 28;
/** Seberapa jauh pita kilau berjalan, dari kiri ke kanan. */
const JANGKAUAN_KILAU = 140;
/** Lebar pita kilau. */
const LEBAR_PITA = 72;
/** Kemiringan pita kilau. */
const MIRING = -10;
/** Kenaikan nama dari garis, seratus lima persen tinggi. */
const NAIK_PENUH = 35.7;

/** Props huruf untuk teks svg. */
interface PropsHuruf {
  fontFamily: string;
  fontWeight?: string;
}

/**
 * Huruf svg di iOS: react-native-svg mencari huruf lewat nama keluarga lalu
 * ketebalan, bukan lewat nama berkas seperti di Android.
 */
const HURUF_IOS: PropsHuruf = { fontFamily: 'Plus Jakarta Sans', fontWeight: '700' };
/** Huruf svg di platform lain: react-native-svg memuat berkas hurufnya. */
const HURUF_LAIN: PropsHuruf = { fontFamily: fontFamily.bold };

/** Pita kilau yang bisa digeser. */
const RectAnimasi = Animated.createAnimatedComponent(Rect);

export interface NamaKilauProps {
  /** Lebar nama dalam dp, sama dengan lebar layar. */
  lebar: number;
  /** Seberapa nama sudah naik, nol sampai satu. */
  naik: SharedValue<number>;
  /** Seberapa pita kilau menyapu, nol sampai satu. */
  kilau: SharedValue<number>;
}

/**
 * Nama M Delivery dengan pita kilau.
 *
 * Namanya naik dari belakang garis, lalu pita kilau melintas di hurufnya satu
 * kali setiap adegan.
 */
export function NamaKilau({ lebar, naik, kilau }: NamaKilauProps): React.JSX.Element {
  const huruf: PropsHuruf = Platform.OS === 'ios' ? HURUF_IOS : HURUF_LAIN;

  const gayaNaik = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - naik.value) * NAIK_PENUH }],
  }));

  const propsPita = useAnimatedProps(() => ({
    x: lebar / 2 - JANGKAUAN_KILAU - LEBAR_PITA / 2 + 2 * JANGKAUAN_KILAU * kilau.value,
  }));

  return (
    <View
      testID="nama-kilau"
      accessible
      accessibilityRole="text"
      accessibilityLabel="M Delivery"
      style={[styles.wadah, { width: lebar, height: TINGGI }]}
    >
      <Animated.View
        testID="nama-kilau-naik"
        style={[styles.naik, { width: lebar, height: TINGGI }, gayaNaik]}
      >
        <Svg width={lebar} height={TINGGI} viewBox={`0 0 ${lebar} ${TINGGI}`}>
          <Defs>
            <ClipPath id="klip-nama">
              <TeksSvg
                x={lebar / 2}
                y={GARIS_DASAR}
                {...huruf}
                fontSize={UKURAN_HURUF}
                textAnchor="middle"
              >
                M Delivery
              </TeksSvg>
            </ClipPath>
            <LinearGradient id="pita-kilau" x1={0} y1={0} x2={1} y2={0}>
              <Stop offset={0} stopColor={WARNA_ADEGAN.namaDasar} />
              <Stop offset={0.25} stopColor={WARNA_ADEGAN.kilauPutih} />
              <Stop offset={0.5} stopColor={WARNA_ADEGAN.kilauBiru} />
              <Stop offset={0.75} stopColor={WARNA_ADEGAN.kilauPutih} />
              <Stop offset={1} stopColor={WARNA_ADEGAN.namaDasar} />
            </LinearGradient>
          </Defs>
          <TeksSvg
            x={lebar / 2}
            y={GARIS_DASAR}
            {...huruf}
            fontSize={UKURAN_HURUF}
            textAnchor="middle"
            fill={WARNA_ADEGAN.namaDasar}
          >
            M Delivery
          </TeksSvg>
          <G clipPath="url(#klip-nama)">
            <RectAnimasi
              y={0}
              width={LEBAR_PITA}
              height={TINGGI}
              fill="url(#pita-kilau)"
              transform={`skewX(${MIRING})`}
              animatedProps={propsPita}
            />
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wadah: {
    overflow: 'hidden',
  },
  naik: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
