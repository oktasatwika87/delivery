/**
 * Komponen logo M Delivery versi 2.
 *
 * Logo berisi huruf M dan helm bogo yang digantung miring lewat tali di ujung
 * kaki kanan M. Bentuknya digambar sebagai svg, jadi tidak butuh berkas gambar.
 * Lebar selalu dihitung dari tinggi supaya proporsinya tidak berubah kalau
 * ukurannya diganti.
 *
 * Logo dibelah jadi dua lapis: huruf M, lalu tali dan helm yang berayun.
 * Lapisan ayunan berputar dari titik gantung tali, jadi helm tetap menggantung
 * dari tali waktu bergerak.
 *
 * Huruf M-nya bisa digambar sedikit demi sedikit dan helmnya bisa dijatuhkan
 * dari atas untuk pembuka.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { useTheme } from './ThemeProvider';

const VIEW_BOX = '0 0 200 172';
const LEBAR_VIEW_BOX = 200;
const TINGGI_VIEW_BOX = 172;
const TINGGI_BAWAAN = 43;

const JALUR_HURUF_M = 'M20 108 V24 L60 78 L100 24 V108';
export const JALUR_CANGKANG =
  'M0 0 V-60 C0 -74 12 -84 28 -84 C60 -84 82 -58 82 -26 V-10 C82 -4 78 0 72 0 Z';
export const JALUR_KACA = 'M14 -60 V-14 H70';
export const JALUR_PET = 'M6 -70 L-6 -76';
const JALUR_TALI = 'M95 98 C103 90 120 92 118 116';

/**
 * Panjang jalur huruf M.
 *
 * Dua kaki tegaknya masing-masing 84, dua garis miringnya masing-masing akar dari
 * 40 kuadrat ditambah 54 kuadrat. Totalnya sekitar 302,4, dibulatkan ke atas
 * supaya ujungnya tidak tersisa celah.
 */
const PANJANG_M = 303;

/** Jalur huruf M yang bisa digambar sedikit demi sedikit. */
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Tebal garis untuk logo besar dan logo kecil. */
const TEBAL_BESAR = {
  huruf: 14,
  cangkang: 18,
  pet: 28,
  tali: 8,
  kaca: 8,
} as const;

const TEBAL_KECIL = {
  huruf: 16,
  cangkang: 20,
  pet: 30,
  tali: 10,
  kaca: 8,
} as const;

/** Titik gantung tali helm, dalam satuan viewBox. */
const PIVOT_AYUN = { x: 97, y: 96 };
/**
 * Setengah sisi kotak lapisan ayunan, dalam satuan viewBox.
 *
 * Kotaknya dibuat cukup besar supaya tali dan helm tidak pernah terpotong
 * waktu berayun.
 */
const SETENGAH_AYUN = 100;

export interface LogoProps {
  /** Tinggi logo dalam dp, bawaan 43. */
  height?: number;
  /** Sudut ayunan helm dalam derajat, positif searah jam. */
  ayun?: SharedValue<number>;
  /** Seberapa huruf M sudah tergambar, nol belum sampai satu penuh. */
  gambarM?: SharedValue<number>;
  /** Geser vertikal tali dan helm dalam dp, negatif ke atas. */
  helmTurun?: SharedValue<number>;
  /** Opasitas tali dan helm, nol sampai satu. */
  helmTampak?: SharedValue<number>;
}

export function Logo({
  height = TINGGI_BAWAAN,
  ayun,
  gambarM,
  helmTurun,
  helmTampak,
}: LogoProps): React.JSX.Element {
  const { colors } = useTheme();
  const lebar = (height * LEBAR_VIEW_BOX) / TINGGI_VIEW_BOX;
  const tebal = lebar >= 120 ? TEBAL_BESAR : TEBAL_KECIL;
  const skala = height / TINGGI_VIEW_BOX;

  const ayunBawaan = useSharedValue(0);
  const nilaiAyun = ayun ?? ayunBawaan;

  const gayaAyun = useAnimatedStyle(() => {
    const transform = helmTurun
      ? [{ translateY: helmTurun.value }, { rotate: `${nilaiAyun.value}deg` }]
      : [{ rotate: `${nilaiAyun.value}deg` }];
    if (helmTampak) {
      return { transform, opacity: helmTampak.value };
    }
    return { transform };
  });

  const animatedHuruf = useAnimatedProps(() => ({
    strokeDashoffset: gambarM ? PANJANG_M * (1 - gambarM.value) : 0,
  }));

  const sisiAyun = SETENGAH_AYUN * 2 * skala;
  const asalX = (PIVOT_AYUN.x - SETENGAH_AYUN) * skala;
  const asalY = (PIVOT_AYUN.y - SETENGAH_AYUN) * skala;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="M Delivery"
      style={styles.wadah}
    >
      <Svg width={lebar} height={height} viewBox={VIEW_BOX}>
        {gambarM ? (
          <AnimatedPath
            d={JALUR_HURUF_M}
            fill="none"
            stroke={colors.logoM}
            strokeWidth={tebal.huruf}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[PANJANG_M, PANJANG_M]}
            animatedProps={animatedHuruf}
          />
        ) : (
          <Path
            d={JALUR_HURUF_M}
            fill="none"
            stroke={colors.logoM}
            strokeWidth={tebal.huruf}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </Svg>
      <Animated.View
        testID="lapisan-ayun"
        style={[
          styles.lapis,
          {
            left: asalX,
            top: asalY,
            width: sisiAyun,
            height: sisiAyun,
          },
          gayaAyun,
        ]}
      >
        <Svg
          width={sisiAyun}
          height={sisiAyun}
          viewBox={`${PIVOT_AYUN.x - SETENGAH_AYUN} ${PIVOT_AYUN.y - SETENGAH_AYUN} ${SETENGAH_AYUN * 2} ${SETENGAH_AYUN * 2}`}
        >
          <Path
            d={JALUR_TALI}
            fill="none"
            stroke={colors.logoLine}
            strokeWidth={tebal.tali}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <G transform="translate(118 120) rotate(34) scale(.7)">
            <Path
              d={JALUR_CANGKANG}
              fill={colors.logoHelmet}
              stroke={colors.logoLine}
              strokeWidth={tebal.cangkang}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d={JALUR_KACA}
              fill="none"
              stroke={colors.logoVisor}
              strokeWidth={tebal.kaca}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d={JALUR_PET}
              fill="none"
              stroke={colors.logoLine}
              strokeWidth={tebal.pet}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wadah: {
    overflow: 'visible',
  },
  lapis: {
    position: 'absolute',
  },
});
