/**
 * Gambar orang naik motor.
 *
 * Gambar dekoratif di kiri atas lembar konfirmasi. Gambarnya digambar
 * sebagai svg, jadi tidak butuh berkas gambar. Lebarnya bebas, tapi posisi
 * bagian penting gambar tetap bisa dihitung supaya tempatnya tidak bergeser.
 *
 * Gambar dibagi jadi beberapa lapis: badan motor dan orangnya, lengan yang
 * melambai, helm, lalu roda dan jari-jari rodanya. Semua lapis ditumpuk di
 * titik yang sama. Lengan dan kemiringan gambar digerakkan lewat nilai
 * bersama, jadi pemanggil yang mengatur.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { JALUR_CANGKANG, JALUR_KACA, JALUR_PET } from '../theme/Logo';
import { useTheme } from '../theme/ThemeProvider';

/** Area gambar dalam satuan viewBox. */
const VIEW_BOX = '0 -8 160 104';
const LEBAR_VIEW_BOX = 160;
const TINGGI_VIEW_BOX = 104;
/** Jarak paling atas gambar dari titik asal viewBox. */
const ATAS_VIEW_BOX = 8;

/** Tebal garis gambar utama. */
const TEBAL_GARIS = 4;
/** Tebal cangkang helm. */
export const TEBAL_CANGKANG = 13.33;
/** Tebal kaca helm. */
export const TEBAL_KACA = 8;
/** Tebal pet helm. */
export const TEBAL_PET = 20;
/** Tebal jari-jari roda. */
const TEBAL_JARI = 2.5;
/** Bentuk jari-jari roda. */
const JALUR_JARI = 'M0 -9 V9 M-9 0 H9';
/** Ukuran gambar jari-jari roda dalam satuan viewBox. */
const UKURAN_JARI = 24;

/** Tutup kotak barang di belakang orang. */
const JALUR_KOTAK = 'M18 36 H48';
/** Badan motor dan orangnya. */
const JALUR_BADAN =
  'M22 70 C20 58 28 50 42 50 H74 C79 55 78 67 70 72 H100 C104 62 108 48 112 38 M106 36 H122 M112 40 L124 76';
/** Orang yang naik motor. */
const JALUR_ORANG = 'M64 46 L74 22 M74 24 C86 30 98 34 114 36 M64 46 L84 48 L88 70';

/** Lengan atas yang melambai, dari bahu ke siku. */
export const JALUR_LENGAN_ATAS = 'M74 24 L90 12';
/** Lengan bawah yang melambai, dari siku ke tangan. */
export const JALUR_LENGAN_BAWAH = 'M90 12 L94 -4';

/** Posisi kedua roda dalam satuan viewBox. */
const RODA: { x: number; y: number }[] = [
  { x: 40, y: 76 },
  { x: 124, y: 76 },
];

/** Titik putar lengan atas, yaitu bahu orang. */
const PIVOT_LENGAN = { x: 74, y: 24 };
/** Titik putar lengan bawah, yaitu siku orang. */
const PIVOT_TANGAN = { x: 90, y: 12 };
/** Sisi kotak gambar lengan dalam satuan viewBox. */
const SISI_LENGAN = 40;
/** Sudut lengan saat lengan sudah turun sepenuhnya. */
export const SUDUT_LENGAN_TURUN = 50;
/** Titik condong gambar, yaitu di bawah roda depan. */
const PIVOT_CONDONG = { x: 124, y: 88 };

/** Ukuran gambar dan titik penting di dalamnya. */
export interface UkuranRider {
  /** Skala gambar dari satuan viewBox ke dp. */
  skala: number;
  /** Lebar gambar dalam dp. */
  lebar: number;
  /** Tinggi gambar dalam dp. */
  tinggi: number;
  /** Letak dasar roda dalam dp. */
  dasarRodaY: number;
  /** Ujung roda depan dalam dp. */
  ujungRodaDepanX: number;
  /** Jari-jari roda dalam dp. */
  jariJariRoda: number;
}

/**
 * Semua ukuran gambar dihitung dari lebar yang diminta.
 *
 * Semua angka lain mengikuti lebar itu, jadi gambar tetap utuh kalau
 * ukurannya diubah.
 */
export function ukuranRider(lebar: number): UkuranRider {
  const skala = lebar / LEBAR_VIEW_BOX;
  return {
    skala,
    lebar,
    tinggi: TINGGI_VIEW_BOX * skala,
    dasarRodaY: (76 + 12 + ATAS_VIEW_BOX) * skala,
    ujungRodaDepanX: 124 * skala,
    jariJariRoda: 12 * skala,
  };
}

/**
 * Ukuran gambar bawaan dan titik penting di dalamnya.
 *
 * Dipakai komponen lain untuk menaruh gambar tepat.
 */
export const UKURAN_RIDER = ukuranRider(122);

/**
 * Seberapa terlihat lengan yang melambai.
 *
 * Lengan menghilang kalau sudah turun penuh, jadi lengan yang biasa ke setang
 * kelihatan lagi.
 */
export function opasitasLengan(sudut: number): number {
  'worklet';
  const sisa = 1 - sudut / SUDUT_LENGAN_TURUN;
  return Math.min(1, Math.max(0, sisa));
}

/**
 * Titik condong gambar dalam satuan viewBox.
 *
 * Kalau gambar dicerminkan, titik condong ikut dicerminkan supaya condongnya
 * tetap di bagian roda depan.
 */
export function pivotCondong(arah: number): { x: number; y: number } {
  'worklet';
  return {
    x: arah < 0 ? LEBAR_VIEW_BOX - PIVOT_CONDONG.x : PIVOT_CONDONG.x,
    y: PIVOT_CONDONG.y,
  };
}

/** Sudut condong di layar, dibalik kalau gambarnya dicerminkan. */
export function sudutCondong(sudut: number, arah: number): number {
  'worklet';
  return arah < 0 ? -sudut : sudut;
}

/**
 * Sudut putaran roda dalam derajat.
 *
 * Pergeseran gambar dibagi jari-jari roda jadi radian putaran, lalu diubah
 * jadi derajat. Kalau gambar dicerminkan, putaran yang sama terlihat terbalik,
 * jadi tandanya dibalik supaya roda di layar selalu berputar searah jalannya.
 */
export function sudutRoda(geser: number, arah: number, jariJariRoda: number): number {
  'worklet';
  const sudut = (geser / jariJariRoda) * (180 / Math.PI);
  return arah < 0 ? -sudut : sudut;
}

/** Kotak gambar lengan yang titik putarnya di tengah. */
function kotakLengan(pivot: { x: number; y: number }): string {
  const asal = SISI_LENGAN / 2;
  return `${pivot.x - asal} ${pivot.y - asal} ${SISI_LENGAN} ${SISI_LENGAN}`;
}

export interface RiderArtProps {
  /** Pergeseran gambar dari posisi diam, positif ke kanan. */
  geser?: SharedValue<number>;
  /** Arah hadap gambar: 1 ke kanan, -1 ke kiri. */
  arah?: SharedValue<number>;
  /** Lebar gambar dalam dp. */
  lebar?: number;
  /** Sudut lengan atas dalam derajat, nol terangkat, 50 sudah turun. */
  lengan?: SharedValue<number>;
  /** Sudut lengan bawah dalam derajat. */
  tangan?: SharedValue<number>;
  /**
   * Pergeseran badan dalam satuan viewBox, negatif ke atas.
   *
   * Yang bergeser adalah badan, lengan, dan helm, karena ketiganya
   * menempel di badan orang.
   */
  badan?: SharedValue<number>;
  /** Kemiringan seluruh gambar dalam derajat, positif condong ke depan. */
  condong?: SharedValue<number>;
}

interface LayerBadanProps {
  ukuran: UkuranRider;
  warna: string;
}

/** Lapisan badan motor, orangnya, dan kotak barangnya. */
function LayerBadan({ ukuran, warna }: LayerBadanProps): React.JSX.Element {
  return (
    <Animated.View
      testID="lapisan-badan"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}
    >
      <Svg width={ukuran.lebar} height={ukuran.tinggi} viewBox={VIEW_BOX}>
        <G
          fill="none"
          stroke={warna}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Rect x={18} y={28} width={30} height={22} rx={5} />
          <Path d={JALUR_KOTAK} />
          <Path d={JALUR_BADAN} />
          <Path d={JALUR_ORANG} />
        </G>
      </Svg>
    </Animated.View>
  );
}

interface LayerLenganProps {
  ukuran: UkuranRider;
  lengan: SharedValue<number>;
  tangan: SharedValue<number>;
  warna: string;
}

/**
 * Lapisan lengan yang melambai.
 *
 * Lengan atas berputar dari bahu, dan lengan bawah berputar dari siku.
 * Lengan bawah ada di dalam lengan atas, jadi ikut berputar kalau lengan
 * atas bergerak.
 */
function LayerLengan({
  ukuran,
  lengan,
  tangan,
  warna,
}: LayerLenganProps): React.JSX.Element {
  const skala = ukuran.skala;
  const asalX = PIVOT_LENGAN.x - SISI_LENGAN / 2;
  const asalY = PIVOT_LENGAN.y - SISI_LENGAN / 2;

  const gayaAtas = useAnimatedStyle(() => ({
    transform: [{ rotate: `${lengan.value}deg` }],
    opacity: opasitasLengan(lengan.value),
  }));

  const gayaBawah = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tangan.value}deg` }],
  }));

  return (
    <View
      testID="lapisan-lengan"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}
    >
      <Animated.View
        testID="lengan-atas"
        style={[
          styles.lengan,
          {
            left: (PIVOT_LENGAN.x - SISI_LENGAN / 2) * skala,
            top: (PIVOT_LENGAN.y + ATAS_VIEW_BOX - SISI_LENGAN / 2) * skala,
            width: SISI_LENGAN * skala,
            height: SISI_LENGAN * skala,
          },
          gayaAtas,
        ]}
      >
        <Svg
          width={SISI_LENGAN * skala}
          height={SISI_LENGAN * skala}
          viewBox={kotakLengan(PIVOT_LENGAN)}
        >
          <Path
            d={JALUR_LENGAN_ATAS}
            fill="none"
            stroke={warna}
            strokeWidth={TEBAL_GARIS}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
        <Animated.View
          testID="lengan-bawah"
          style={[
            styles.lengan,
            {
              left: (PIVOT_TANGAN.x - asalX - SISI_LENGAN / 2) * skala,
              top: (PIVOT_TANGAN.y - asalY - SISI_LENGAN / 2) * skala,
              width: SISI_LENGAN * skala,
              height: SISI_LENGAN * skala,
            },
            gayaBawah,
          ]}
        >
          <Svg
            width={SISI_LENGAN * skala}
            height={SISI_LENGAN * skala}
            viewBox={kotakLengan(PIVOT_TANGAN)}
          >
            <Path
              d={JALUR_LENGAN_BAWAH}
              fill="none"
              stroke={warna}
              strokeWidth={TEBAL_GARIS}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

interface LayerHelmProps {
  ukuran: UkuranRider;
  warnaCangkang: string;
  warnaKaca: string;
}

/** Lapisan helm orang yang naik motor. */
function LayerHelm({ ukuran, warnaCangkang, warnaKaca }: LayerHelmProps): React.JSX.Element {
  return (
    <View
      testID="lapisan-helm"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}
    >
      <Svg width={ukuran.lebar} height={ukuran.tinggi} viewBox={VIEW_BOX}>
        <G transform="translate(86 21) scale(-.3 .3)">
          <Path
            d={JALUR_CANGKANG}
            fill={warnaCangkang}
            stroke={warnaCangkang}
            strokeWidth={TEBAL_CANGKANG}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d={JALUR_KACA}
            fill="none"
            stroke={warnaKaca}
            strokeWidth={TEBAL_KACA}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d={JALUR_PET}
            fill="none"
            stroke={warnaCangkang}
            strokeWidth={TEBAL_PET}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
      </Svg>
    </View>
  );
}

interface LayerIkutBadanProps {
  ukuran: UkuranRider;
  warna: string;
  warnaCangkang: string;
  warnaKaca: string;
  badan: SharedValue<number>;
  lengan?: SharedValue<number>;
  tangan: SharedValue<number>;
}

/**
 * Lapisan yang isinya menempel di badan orang.
 *
 * Kepala dan bahu menempel di badan, jadi saat badan bergerak lengan dan
 * helm ikut bergerak juga. Roda berdiri sendiri di tanah, jadi tidak ikut.
 */
function LayerIkutBadan({
  ukuran,
  warna,
  warnaCangkang,
  warnaKaca,
  badan,
  lengan,
  tangan,
}: LayerIkutBadanProps): React.JSX.Element {
  const skala = ukuran.skala;

  const gaya = useAnimatedStyle(() => ({
    transform: [{ translateY: badan.value * skala }],
  }));

  return (
    <Animated.View
      testID="lapisan-ikut-badan"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }, gaya]}
    >
      <LayerBadan ukuran={ukuran} warna={warna} />
      {lengan ? (
        <LayerLengan ukuran={ukuran} lengan={lengan} tangan={tangan} warna={warna} />
      ) : null}
      <LayerHelm ukuran={ukuran} warnaCangkang={warnaCangkang} warnaKaca={warnaKaca} />
    </Animated.View>
  );
}

interface JariRodaProps {
  roda: { x: number; y: number };
  ukuran: UkuranRider;
  geser: SharedValue<number>;
  arah: SharedValue<number>;
  warna: string;
}

/** Satu jari-jari roda, berputar mengikuti pergeseran gambar. */
function JariRoda({ roda, ukuran, geser, arah, warna }: JariRodaProps): React.JSX.Element {
  const skala = ukuran.skala;
  const jariJari = ukuran.jariJariRoda;

  const gaya = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sudutRoda(geser.value, arah.value, jariJari)}deg` }],
  }));

  return (
    <Animated.View
      style={[
        styles.jari,
        {
          left: roda.x * skala - jariJari,
          top: (roda.y + ATAS_VIEW_BOX) * skala - jariJari,
        },
        gaya,
      ]}
    >
      <Svg
        width={UKURAN_JARI * skala}
        height={UKURAN_JARI * skala}
        viewBox="-12 -12 24 24"
      >
        <Path
          d={JALUR_JARI}
          fill="none"
          stroke={warna}
          strokeWidth={TEBAL_JARI}
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}

interface LayerRodaProps {
  ukuran: UkuranRider;
  geser: SharedValue<number>;
  arah: SharedValue<number>;
  warna: string;
}

/** Lapisan roda dan jari-jari rodanya. */
function LayerRoda({ ukuran, geser, arah, warna }: LayerRodaProps): React.JSX.Element {
  return (
    <View
      testID="lapisan-roda"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}
    >
      <Svg width={ukuran.lebar} height={ukuran.tinggi} viewBox={VIEW_BOX}>
        <G
          fill="none"
          stroke={warna}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {RODA.map((roda) => (
            <Circle key={`roda-${roda.x}`} cx={roda.x} cy={roda.y} r={12} />
          ))}
        </G>
      </Svg>
      {RODA.map((roda) => (
        <JariRoda
          key={`jari-${roda.x}`}
          roda={roda}
          ukuran={ukuran}
          geser={geser}
          arah={arah}
          warna={warna}
        />
      ))}
    </View>
  );
}

export function RiderArt({
  geser,
  arah,
  lebar = 122,
  lengan,
  tangan,
  badan,
  condong,
}: RiderArtProps = {}): React.JSX.Element {
  const { colors } = useTheme();
  const geserBawaan = useSharedValue(0);
  const arahBawaan = useSharedValue(1);
  const lenganBawaan = useSharedValue(SUDUT_LENGAN_TURUN);
  const tanganBawaan = useSharedValue(0);
  const badanBawaan = useSharedValue(0);
  const condongBawaan = useSharedValue(0);

  const nilaiGeser = geser ?? geserBawaan;
  const nilaiArah = arah ?? arahBawaan;
  const nilaiLengan = lengan ?? lenganBawaan;
  const nilaiTangan = tangan ?? tanganBawaan;
  const nilaiBadan = badan ?? badanBawaan;
  const nilaiCondong = condong ?? condongBawaan;

  const ukuran = ukuranRider(lebar);
  const skala = ukuran.skala;
  const adaCondong = condong !== undefined;

  const gayaGerak = useAnimatedStyle(() => {
    if (!adaCondong) {
      return {
        transform: [{ translateX: nilaiGeser.value }, { scaleX: nilaiArah.value }],
      };
    }

    // Condong diputar dari bawah roda depan, lalu digeser ke kanan supaya
    // perputarannya tetap di titik itu.
    const pivot = pivotCondong(nilaiArah.value);
    const geserX = pivot.x * skala;
    const geserY = (pivot.y + ATAS_VIEW_BOX) * skala;

    return {
      transform: [
        { translateX: nilaiGeser.value },
        { translateX: geserX },
        { translateY: geserY },
        { rotate: `${sudutCondong(nilaiCondong.value, nilaiArah.value)}deg` },
        { translateX: -geserX },
        { translateY: -geserY },
        { scaleX: nilaiArah.value },
      ],
    };
  });

  return (
    <Animated.View
      testID="gambar-motor"
      style={[
        styles.akar,
        { width: ukuran.lebar, height: ukuran.tinggi },
        gayaGerak,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LayerIkutBadan
        ukuran={ukuran}
        warna={colors.textMuted}
        warnaCangkang={colors.accent}
        warnaKaca={colors.logoVisor}
        badan={nilaiBadan}
        lengan={lengan ? nilaiLengan : undefined}
        tangan={nilaiTangan}
      />
      <LayerRoda
        ukuran={ukuran}
        geser={nilaiGeser}
        arah={nilaiArah}
        warna={colors.textMuted}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  akar: {},
  lapisan: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  lengan: {
    position: 'absolute',
  },
  jari: {
    position: 'absolute',
  },
});
