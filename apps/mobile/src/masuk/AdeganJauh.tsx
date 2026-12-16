/**
 * Adegan motor datang dari kejauhan untuk layar Masuk.
 *
 * Isinya jalan yang menyempit ke titik hilang, lorong di sisi jalan, garis
 * tengahnya, lampu motor yang membesar, lalu kilat waktu motornya lewat
 * kamera. Semua warnanya dari warnaAdegan, jadi tidak ikut berubah kalau
 * token tema berubah.
 */

import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { deretTitik } from '../components/motion/presets';
import { useTheme } from '../theme/ThemeProvider';
import {
  ADEGAN_JAUH,
  TITIK_KILAT_SKALA,
  TITIK_KILAT_TAMPAK,
  kurvaLampu,
  kurvaPudar,
} from './jadwalAdegan';
import { jalanJauh } from './tataAdegan';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Ukuran kotak tiap kelompok lorong. */
const UKURAN_LORONG = 160;
/** Tebal garis lorong. */
const TINGGI_LORONG = 1.5;
/** Lebar garis tengah jalan. */
const LEBAR_GARIS_TENGAH = 4;
/** Panjang garis tengah jalan. */
const PANJANG_GARIS_TENGAH = 12;
/** Lebar gambar lampu motor. */
const LEBAR_LAMPU = 680;
/** Tinggi gambar lampu motor. */
const TINGGI_LAMPU = 160;
/** Ukuran kotak kilat. */
const UKURAN_KILAT = 240;

/**
 * Fase satu bagian adegan.
 *
 * Dihitung dari waktu adegan dan awal bagian itu, jadi tiap bagian punya
 * posisinya sendiri dalam satu siklus.
 */
export function fasaAdegan(waktu: number, awal: number, siklus: number): number {
  'worklet';
  return ((waktu + awal) % siklus) / siklus;
}

/**
 * Maju ke kamera.
 *
 * Pelan di kejauhan lalu makin cepat waktu dekat kamera. Ditulis sebagai
 * hitungan biasa supaya bisa dipakai di worklet untuk garis yang mulai di
 * tengah siklus.
 */
export function majuKeKamera(t: number): number {
  'worklet';
  const k = t * t;
  return 0.5 * (k + k * k * k * k);
}

/** Dua titik satu garis lorong, diukur dari titik hilang. */
interface GarisLorong {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Satu garis lorong yang sudah dihitung panjang dan sudutnya. */
interface GarisLorongSiap {
  /** Panjang garis. */
  panjang: number;
  /** Sudut garis dalam derajat. */
  sudut: number;
  /** Letak kiri garis dalam kotak kelompok lorong. */
  left: number;
  /** Letak atas garis dalam kotak kelompok lorong. */
  top: number;
}

/** Titik-titik garis lorong, tiap kelompok tiga garis. */
const TITIK_LORONG: GarisLorong[][] = [
  [
    { x1: -20, y1: -24, x2: -38, y2: -48 },
    { x1: 20, y1: -24, x2: 38, y2: -48 },
    { x1: -40, y1: -18, x2: -76, y2: -38 },
  ],
  [
    { x1: -28, y1: -12, x2: -56, y2: -23 },
    { x1: 28, y1: -12, x2: 56, y2: -23 },
    { x1: 30, y1: 6, x2: 60, y2: 12 },
  ],
  [
    { x1: 0, y1: -30, x2: 0, y2: -60 },
    { x1: -30, y1: 6, x2: -60, y2: 12 },
    { x1: 40, y1: -18, x2: 76, y2: -38 },
  ],
];

/** Menghitung panjang, sudut, dan letak tiap garis lorong. */
function siapkanLorong(): GarisLorongSiap[][] {
  return TITIK_LORONG.map((kelompok) =>
    kelompok.map((garis) => {
      const dx = garis.x2 - garis.x1;
      const dy = garis.y2 - garis.y1;
      const panjang = Math.hypot(dx, dy);
      const tengahX = (garis.x1 + garis.x2) / 2;
      const tengahY = (garis.y1 + garis.y2) / 2;
      return {
        panjang,
        sudut: (Math.atan2(dy, dx) * 180) / Math.PI,
        left: UKURAN_LORONG / 2 + tengahX - panjang / 2,
        top: UKURAN_LORONG / 2 + tengahY - TINGGI_LORONG / 2,
      };
    }),
  );
}

/** Garis lorong yang sudah dihitung, dipakai sekali di tingkat modul. */
const LINI_LORONG = siapkanLorong();

/** Satu kelompok lorong di sisi jalan. */
function Lorong({
  index,
  waktu,
  left,
  top,
}: {
  /** Urutan kelompok lorong. */
  index: number;
  /** Waktu adegan, dalam milidetik. */
  waktu: SharedValue<number>;
  /** Letak kiri kotak kelompok lorong. */
  left: number;
  /** Letak atas kotak kelompok lorong. */
  top: number;
}): React.JSX.Element {
  // Diperbesar dari titik hilang, jadi garisnya memancar ke tepi layar.
  const gaya = useAnimatedStyle(() => {
    const p = fasaAdegan(waktu.value, ADEGAN_JAUH.lorong.awal[index], ADEGAN_JAUH.lorong.siklus);
    const m = majuKeKamera(p);
    const skala = 0.5 + 5.5 * m;
    const opasitas = p < 0.35 ? (0.55 * p) / 0.35 : 0.55 * (1 - (p - 0.35) / 0.65);
    return { opacity: opasitas, transform: [{ scale: skala }] };
  });

  return (
    <Animated.View
      testID={`lorong-${index}`}
      style={[
        {
          position: 'absolute',
          left,
          top,
          width: UKURAN_LORONG,
          height: UKURAN_LORONG,
        },
        gaya,
      ]}
    >
      {LINI_LORONG[index].map((garis, urutan) => (
        // Dibiarkan sebagai View biasa, bukan svg, supaya tetap tajam waktu
        // diperbesar.
        <View
          key={`garis-${urutan}`}
          testID={`lorong-${index}-${urutan}`}
          style={{
            position: 'absolute',
            left: garis.left,
            top: garis.top,
            width: garis.panjang,
            height: TINGGI_LORONG,
            backgroundColor: WARNA_ADEGAN.lorong,
            borderRadius: 0.75,
            transform: [{ rotate: `${garis.sudut}deg` }],
          }}
        />
      ))}
    </Animated.View>
  );
}

/** Satu garis tengah jalan, membesar dari tepi atasnya. */
function GarisTengah({
  index,
  waktu,
  lebar,
  tinggi,
  ufuk,
}: {
  /** Urutan garis tengah. */
  index: number;
  /** Waktu adegan, dalam milidetik. */
  waktu: SharedValue<number>;
  /** Lebar layar. */
  lebar: number;
  /** Tinggi layar. */
  tinggi: number;
  /** Letak titik hilang di layar. */
  ufuk: number;
}): React.JSX.Element {
  const gaya = useAnimatedStyle(() => {
    const p = fasaAdegan(waktu.value, index * ADEGAN_JAUH.garis.selisih, ADEGAN_JAUH.garis.siklus);
    const m = majuKeKamera(p);
    const s = 0.08 + 3.12 * m;
    return {
      opacity: 0.95 * Math.min(p / 0.25, 1),
      transform: [{ translateY: (tinggi - ufuk) * m + 6 * (s - 1) }, { scale: s }],
    };
  });

  return (
    <Animated.View
      testID={`garis-tengah-${index}`}
      style={[
        {
          position: 'absolute',
          left: lebar / 2 - LEBAR_GARIS_TENGAH / 2,
          top: ufuk,
          width: LEBAR_GARIS_TENGAH,
          height: PANJANG_GARIS_TENGAH,
          backgroundColor: WARNA_ADEGAN.garisTengah,
          borderRadius: 2,
        },
        gaya,
      ]}
    />
  );
}

export interface AdeganJauhProps {
  /** Lebar layar. */
  lebar: number;
  /** Tinggi layar. */
  tinggi: number;
  /** Letak titik hilang di layar. */
  ufuk: number;
  /** Kalau belum benar, adegannya diam di keadaan awal. */
  mulai?: boolean;
}

/**
 * Adegan motor yang datang dari kejauhan.
 *
 * Geraknya dimulai sekali waktu `mulai` jadi benar, supaya layar yang belum
 * tergambar tidak melewatkan adegannya.
 */
export function AdeganJauh({
  lebar,
  tinggi,
  ufuk,
  mulai = true,
}: AdeganJauhProps): React.JSX.Element {
  const { colors } = useTheme();

  const tampak = useSharedValue(1);
  const waktu = useSharedValue(0);
  const lampu = useSharedValue(0);
  const lampuTampak = useSharedValue(0);
  const kilatTampak = useSharedValue(0);
  const kilatSkala = useSharedValue(0.4);

  useEffect(() => {
    if (!mulai) {
      return undefined;
    }

    waktu.value = withTiming(ADEGAN_JAUH.habis, {
      duration: ADEGAN_JAUH.habis,
      easing: Easing.linear,
    });
    tampak.value = withDelay(ADEGAN_JAUH.habis, withTiming(0, { duration: 0 }));
    lampu.value = withDelay(
      ADEGAN_JAUH.lampu.jeda,
      withTiming(1, { duration: ADEGAN_JAUH.lampu.durasi, easing: kurvaLampu }),
    );
    lampuTampak.value = withDelay(
      ADEGAN_JAUH.lampu.jeda,
      withTiming(1, { duration: ADEGAN_JAUH.lampuTampak, easing: kurvaPudar }),
    );
    kilatTampak.value = withDelay(
      ADEGAN_JAUH.kilat.jeda,
      deretTitik(TITIK_KILAT_TAMPAK, ADEGAN_JAUH.kilat.durasi, kurvaPudar),
    );
    kilatSkala.value = withDelay(
      ADEGAN_JAUH.kilat.jeda,
      deretTitik(TITIK_KILAT_SKALA, ADEGAN_JAUH.kilat.durasi, kurvaPudar),
    );

    return undefined;
  }, [mulai, tampak, waktu, lampu, lampuTampak, kilatTampak, kilatSkala]);

  const jalan = useMemo(() => jalanJauh(lebar, tinggi, ufuk), [lebar, tinggi, ufuk]);
  const besarKilat = useMemo(
    () => Math.hypot(lebar / 2 + 60, tinggi - (ufuk + 80) + 60) / 120,
    [lebar, tinggi, ufuk],
  );

  const gayaTampak = useAnimatedStyle(() => ({ opacity: tampak.value }));
  const gayaLampu = useAnimatedStyle(() => ({
    opacity: lampuTampak.value,
    transform: [
      { translateY: 80 * lampu.value },
      { scale: (0.06 + 2.54 * lampu.value) / 2 },
    ],
  }));
  const gayaKilat = useAnimatedStyle(() => ({
    opacity: kilatTampak.value,
    transform: [{ scale: kilatSkala.value * besarKilat }],
  }));

  return (
    <View
      testID="adegan-pembuka"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        testID="adegan-jauh"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: WARNA_ADEGAN.latarJauh },
          gayaTampak,
        ]}
      >
        <Svg width={lebar} height={tinggi} viewBox={`0 0 ${lebar} ${tinggi}`}>
          <Defs>
            <RadialGradient
              id="ufuk-jauh"
              cx={lebar / 2}
              cy={ufuk}
              r={240}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset={0} stopColor={WARNA_ADEGAN.cahayaLangit} stopOpacity={0.32} />
              <Stop offset={1} stopColor={WARNA_ADEGAN.cahayaLangit} stopOpacity={0} />
            </RadialGradient>
            <LinearGradient
              id="aspal-jauh"
              x1={0}
              y1={ufuk}
              x2={0}
              y2={tinggi}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset={0} stopColor={WARNA_ADEGAN.aspalJauh} />
              <Stop offset={1} stopColor={WARNA_ADEGAN.aspalDekat} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={lebar} height={tinggi} fill="url(#ufuk-jauh)" />
          <Path d={jalan.aspal} fill="url(#aspal-jauh)" />
          <Path d={jalan.tepi} fill="none" stroke={colors.rail} strokeWidth={2} />
        </Svg>

        {LINI_LORONG.map((_, index) => (
          <Lorong
            key={`lorong-${index}`}
            index={index}
            waktu={waktu}
            left={lebar / 2 - UKURAN_LORONG / 2}
            top={ufuk - UKURAN_LORONG / 2}
          />
        ))}

        {[0, 1, 2, 3, 4].map((index) => (
          <GarisTengah
            key={`garis-tengah-${index}`}
            index={index}
            waktu={waktu}
            lebar={lebar}
            tinggi={tinggi}
            ufuk={ufuk}
          />
        ))}

        {/* Lampunya ikut hilang bersama adegan jauh, kilatnya tidak, karena
            kilat masih menutup pergantian adegannya. */}
        <Animated.View
          testID="lampu-jauh"
          style={[
            {
              position: 'absolute',
              left: lebar / 2 - LEBAR_LAMPU / 2,
              top: ufuk - TINGGI_LAMPU / 2,
              width: LEBAR_LAMPU,
              height: TINGGI_LAMPU,
            },
            gayaLampu,
          ]}
        >
          <Svg width={LEBAR_LAMPU} height={TINGGI_LAMPU} viewBox="-170 -40 340 80">
            {/* Gambarnya dua kali lebih besar dari satuannya, supaya tidak buram
                waktu diperbesar. */}
            <Defs>
              <RadialGradient id="suar-jauh" cx={0} cy={0} r={110} gradientUnits="userSpaceOnUse">
                <Stop offset={0} stopColor={WARNA_ADEGAN.suar} stopOpacity={0.55} />
                <Stop offset={1} stopColor={WARNA_ADEGAN.suarLuar} stopOpacity={0} />
              </RadialGradient>
              <RadialGradient id="lampu-jauh" cx={0} cy={0} r={36} gradientUnits="userSpaceOnUse">
                <Stop offset={0} stopColor={WARNA_ADEGAN.lampuTengah} stopOpacity={1} />
                <Stop offset={0.35} stopColor={WARNA_ADEGAN.lampuJauh} stopOpacity={0.8} />
                <Stop offset={1} stopColor={WARNA_ADEGAN.lampuJauh} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Ellipse cx={0} cy={0} rx={110} ry={40} fill="url(#suar-jauh)" />
            <Ellipse cx={0} cy={0} rx={170} ry={2.2} fill={WARNA_ADEGAN.suar} fillOpacity={0.75} />
            <Ellipse cx={0} cy={0} rx={70} ry={1.2} fill={WARNA_ADEGAN.intiLampu} fillOpacity={0.9} />
            <Circle cx={0} cy={0} r={36} fill="url(#lampu-jauh)" />
            <Circle cx={0} cy={0} r={4.5} fill={WARNA_ADEGAN.intiLampu} />
          </Svg>
        </Animated.View>
      </Animated.View>

      <Animated.View
        testID="kilat"
        style={[
          {
            position: 'absolute',
            left: lebar / 2 - UKURAN_KILAT / 2,
            top: ufuk + 80 - UKURAN_KILAT / 2,
            width: UKURAN_KILAT,
            height: UKURAN_KILAT,
          },
          gayaKilat,
        ]}
      >
        <Svg width={UKURAN_KILAT} height={UKURAN_KILAT} viewBox="-120 -120 240 240">
          {/* Digambar kecil lalu diperbesar, karena gambar svg selebar kilatnya
              memakan memori berkali lipat layar. */}
          <Defs>
            <RadialGradient id="kilat-jauh" cx={0} cy={0} r={120} gradientUnits="userSpaceOnUse">
              <Stop offset={0} stopColor={WARNA_ADEGAN.kilat} stopOpacity={1} />
              <Stop offset={0.2} stopColor={WARNA_ADEGAN.kilatDalam} stopOpacity={1} />
              <Stop offset={0.45} stopColor={WARNA_ADEGAN.kilatTengah} stopOpacity={1} />
              <Stop offset={0.68} stopColor={WARNA_ADEGAN.kilatLuar} stopOpacity={0.35} />
              <Stop offset={1} stopColor={WARNA_ADEGAN.kilatLuar} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={0} cy={0} r={120} fill="url(#kilat-jauh)" />
        </Svg>
      </Animated.View>
    </View>
  );
}
