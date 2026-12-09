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
 *
 * Gambarnya juga bisa digambar terang dan diisi untuk adegan layar Masuk.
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
export const TEBAL_GARIS = 4;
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
/** Badan bagasi, bagian bawah kotak barang. */
const JALUR_BAGASI = 'M18 36 V45 Q18 50 23 50 H43 Q48 50 48 45 V36 Z';
/** Tutup bagasi, bagian atas kotak barang. */
const JALUR_TUTUP = 'M18 36 V33 Q18 28 23 28 H43 Q48 28 48 33 V36 Z';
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
/** Titik putar tutup bagasi, yaitu engselnya di bawah kotak barang. */
const PIVOT_TUTUP = { x: 18, y: 36 };
/**
 * Sisi kotak gambar tutup bagasi dalam satuan viewBox.
 *
 * Tutup menjulur sampai 30 dari engsel, jadi kotaknya harus lebih besar dari
 * sisi kotak lengan supaya bagian yang menjulur tidak keluar dari gambar.
 */
const SISI_TUTUP = 64;
/** Sudut lengan saat lengan sudah turun sepenuhnya. */
export const SUDUT_LENGAN_TURUN = 50;
/** Titik condong gambar, yaitu di bawah roda depan. */
const PIVOT_CONDONG = { x: 124, y: 88 };
/** Titik leher orang, tempat helmnya diputar. */
const TITIK_LEHER = { x: 74, y: 30 };
/** Titik lampu depan motor. */
const TITIK_LAMPU = { x: 116, y: 44.5, r: 3.4 };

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

/** Kotak gambar tutup bagasi yang titik putarnya di tengah. */
function kotakTutup(): string {
  const asal = SISI_TUTUP / 2;
  return `${PIVOT_TUTUP.x - asal} ${PIVOT_TUTUP.y - asal} ${SISI_TUTUP} ${SISI_TUTUP}`;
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
  /**
   * Jarak tempuh roda dalam dp, untuk memutar jari-jari roda.
   *
   * Kalau diberi, jari-jari roda berputar dari jarak ini, bukan dari
   * `geser`. Jadi gambar yang digeser dari luar tidak ikut membuat roda
   * berputar, dan putaran roda tetap jalan saat gambarnya dipegang.
   */
  jarakRoda?: SharedValue<number>;
  /** Kemiringan seluruh gambar dalam derajat, positif condong ke depan. */
  condong?: SharedValue<number>;
  /**
   * Sudut tutup bagasi dalam derajat, nol tertutup, minus 75 terbuka.
   *
   * Kalau diberi, kotak barang digambar sebagai bagasi yang bisa dibuka.
   */
  tutup?: SharedValue<number>;
  /**
   * Seberapa terlihat orang yang duduk di motor, satu tampil, nol hilang.
   *
   * Kalau diberi, orangnya digambar di lapis sendiri supaya motornya tetap
   * tampil saat orangnya menghilang.
   */
  orang?: SharedValue<number>;
  /**
   * Kalau diberi, lengan digambar di depan helm.
   *
   * Berguna untuk lambai yang tangannya ada di belakang helm.
   */
  lenganDiDepan?: boolean;
  /** Warna garis gambar, bawaan warna teks redup tema. */
  warna?: string;
  /** Warna isi kotak barang dan roda, supaya gambar tidak tembus pandang. */
  isi?: string;
  /** Warna isi roda; kalau tidak diberi, roda memakai `isi`. */
  isiRoda?: string;
  /** Warna lampu depan motor, kalau tidak ada lampu tidak digambar. */
  lampuDepan?: string;
  /** Sudut helm dalam derajat, positif searah jarum jam, berporos di leher. */
  kepala?: SharedValue<number>;
  /** Opasitas jari-jari roda, nol sampai satu, nol berarti tidak terlihat. */
  jari?: SharedValue<number>;
}

interface LayerBadanProps {
  ukuran: UkuranRider;
  warna: string;
  isi?: string;
  adaTutup: boolean;
  adaOrang: boolean;
}

/**
 * Lapisan badan motor, orangnya, dan kotak barangnya.
 *
 * Kalau bagasinya bisa dibuka, kotak barangnya digambar sebagai bagasi dan
 * sudutnya dipisah ke lapis sendiri. Kalau orangnya bisa pudar, jalur orangnya
 * juga dipisah ke lapis sendiri.
 */
function LayerBadan({
  ukuran,
  warna,
  isi,
  adaTutup,
  adaOrang,
}: LayerBadanProps): React.JSX.Element {
  const isiKotak: React.JSX.Element[] = adaTutup
    ? [<Path key="badan-bagasi" d={JALUR_BAGASI} />]
    : [
        <Rect key="kotak" x={18} y={28} width={30} height={22} rx={5} />,
        <Path key="garis-kotak" d={JALUR_KOTAK} />,
      ];

  const isiGambar: React.JSX.Element[] = [
    ...isiKotak,
    <Path key="badan-motor" d={JALUR_BADAN} />,
  ];
  if (!adaOrang) {
    isiGambar.push(<Path key="orang" d={JALUR_ORANG} />);
  }

  return (
    <Animated.View
      testID="lapisan-badan"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}
    >
      <Svg width={ukuran.lebar} height={ukuran.tinggi} viewBox={VIEW_BOX}>
        {isi && !adaTutup ? (
          <Rect x={18} y={28} width={30} height={22} rx={5} fill={isi} />
        ) : null}
        <G
          fill="none"
          stroke={warna}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {isiGambar}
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
  kepala?: SharedValue<number>;
}

/**
 * Lapisan helm orang yang naik motor.
 *
 * Kalau sudut kepala diberikan, helmnya berputar dari leher orang, jadi helm
 * yang terlempar terlihat dari arah yang benar.
 */
function LayerHelm({
  ukuran,
  warnaCangkang,
  warnaKaca,
  kepala,
}: LayerHelmProps): React.JSX.Element {
  const skala = ukuran.skala;
  // Lapisan diputar dari titik tengahnya, jadi geser ke leher dihitung dari
  // tengah lapisan.
  const geserX = (TITIK_LEHER.x - LEBAR_VIEW_BOX / 2) * skala;
  const geserY = (TITIK_LEHER.y + ATAS_VIEW_BOX - TINGGI_VIEW_BOX / 2) * skala;

  const gaya = useAnimatedStyle(() => ({
    transform: [
      { translateX: geserX },
      { translateY: geserY },
      { rotate: `${kepala ? kepala.value : 0}deg` },
      { translateX: -geserX },
      { translateY: -geserY },
    ],
  }));

  const gambarHelm = (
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
  );

  if (!kepala) {
    return (
      <View
        testID="lapisan-helm"
        style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}
      >
        {gambarHelm}
      </View>
    );
  }

  return (
    <Animated.View
      testID="lapisan-helm"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }, gaya]}
    >
      {gambarHelm}
    </Animated.View>
  );
}

interface LayerLampuDepanProps {
  ukuran: UkuranRider;
  warna: string;
}

/**
 * Lapisan lampu depan motor.
 *
 * Lampunya menempel di badan motor, jadi lapis ini diletakkan di dalam lapis
 * yang ikut badan.
 */
function LayerLampuDepan({ ukuran, warna }: LayerLampuDepanProps): React.JSX.Element {
  return (
    <View
      testID="lapisan-lampu-depan"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}
    >
      <Svg width={ukuran.lebar} height={ukuran.tinggi} viewBox={VIEW_BOX}>
        <Circle cx={TITIK_LAMPU.x} cy={TITIK_LAMPU.y} r={TITIK_LAMPU.r} fill={warna} />
      </Svg>
    </View>
  );
}

interface LayerTutupProps {
  ukuran: UkuranRider;
  tutup: SharedValue<number>;
  warna: string;
}

/**
 * Lapisan tutup bagasi.
 *
 * Tutup berputar dari engselnya, jadi gambarnya diletakkan di kotak yang titik
 * putarnya di tengah, supaya saat berputar tutupnya tetap menempel di engsel.
 */
function LayerTutup({ ukuran, tutup, warna }: LayerTutupProps): React.JSX.Element {
  const skala = ukuran.skala;

  const gaya = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tutup.value}deg` }],
  }));

  return (
    <Animated.View
      testID="tutup-bagasi"
      style={[
        styles.rotasi,
        {
          left: (PIVOT_TUTUP.x - SISI_TUTUP / 2) * skala,
          top: (PIVOT_TUTUP.y + ATAS_VIEW_BOX - SISI_TUTUP / 2) * skala,
          width: SISI_TUTUP * skala,
          height: SISI_TUTUP * skala,
        },
        gaya,
      ]}
    >
      <Svg
        width={SISI_TUTUP * skala}
        height={SISI_TUTUP * skala}
        viewBox={kotakTutup()}
      >
        <Path
          d={JALUR_TUTUP}
          fill="none"
          stroke={warna}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

interface LayerOrangProps {
  ukuran: UkuranRider;
  warna: string;
  warnaCangkang: string;
  warnaKaca: string;
  orang: SharedValue<number>;
  lengan?: SharedValue<number>;
  tangan: SharedValue<number>;
  lenganDiDepan?: boolean;
  kepala?: SharedValue<number>;
}

/**
 * Lapisan orang yang naik motor.
 *
 * Orangnya dipisah dari motornya supaya opasitasnya bisa diatur sendiri.
 * Lengan dan helmnya ikut di dalam lapis ini, karena keduanya menempel di
 * badan orang.
 */
function LayerOrang({
  ukuran,
  warna,
  warnaCangkang,
  warnaKaca,
  orang,
  lengan,
  tangan,
  lenganDiDepan,
  kepala,
}: LayerOrangProps): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    opacity: orang.value,
  }));

  return (
    <Animated.View
      testID="lapisan-orang"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }, gaya]}
    >
      <Svg width={ukuran.lebar} height={ukuran.tinggi} viewBox={VIEW_BOX}>
        <G
          fill="none"
          stroke={warna}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d={JALUR_ORANG} />
        </G>
      </Svg>
      {lengan && !lenganDiDepan ? (
        <LayerLengan ukuran={ukuran} lengan={lengan} tangan={tangan} warna={warna} />
      ) : null}
      <LayerHelm
        ukuran={ukuran}
        warnaCangkang={warnaCangkang}
        warnaKaca={warnaKaca}
        kepala={kepala}
      />
      {lengan && lenganDiDepan ? (
        <LayerLengan ukuran={ukuran} lengan={lengan} tangan={tangan} warna={warna} />
      ) : null}
    </Animated.View>
  );
}

interface LayerIkutBadanProps {
  ukuran: UkuranRider;
  warna: string;
  warnaCangkang: string;
  warnaKaca: string;
  isi?: string;
  lampuDepan?: string;
  badan: SharedValue<number>;
  lengan?: SharedValue<number>;
  tangan: SharedValue<number>;
  tutup?: SharedValue<number>;
  orang?: SharedValue<number>;
  lenganDiDepan?: boolean;
  kepala?: SharedValue<number>;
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
  isi,
  lampuDepan,
  badan,
  lengan,
  tangan,
  tutup,
  orang,
  lenganDiDepan,
  kepala,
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
      <LayerBadan
        ukuran={ukuran}
        warna={warna}
        isi={isi}
        adaTutup={tutup !== undefined}
        adaOrang={orang !== undefined}
      />
      {tutup ? <LayerTutup ukuran={ukuran} tutup={tutup} warna={warna} /> : null}
      {orang ? (
        <LayerOrang
          ukuran={ukuran}
          warna={warna}
          warnaCangkang={warnaCangkang}
          warnaKaca={warnaKaca}
          orang={orang}
          lengan={lengan}
          tangan={tangan}
          lenganDiDepan={lenganDiDepan}
          kepala={kepala}
        />
      ) : null}
      {!orang && lengan && !lenganDiDepan ? (
        <LayerLengan ukuran={ukuran} lengan={lengan} tangan={tangan} warna={warna} />
      ) : null}
      {!orang ? (
        <LayerHelm
          ukuran={ukuran}
          warnaCangkang={warnaCangkang}
          warnaKaca={warnaKaca}
          kepala={kepala}
        />
      ) : null}
      {lampuDepan ? <LayerLampuDepan ukuran={ukuran} warna={lampuDepan} /> : null}
      {!orang && lengan && lenganDiDepan ? (
        <LayerLengan ukuran={ukuran} lengan={lengan} tangan={tangan} warna={warna} />
      ) : null}
    </Animated.View>
  );
}

interface JariRodaProps {
  roda: { x: number; y: number };
  ukuran: UkuranRider;
  geser: SharedValue<number>;
  arah: SharedValue<number>;
  jarakRoda?: SharedValue<number>;
  warna: string;
  jari?: SharedValue<number>;
}

/**
 * Satu jari-jari roda, berputar mengikuti jarak tempuh roda.
 *
 * Kalau jarak tempuh roda sendiri diberikan, putaran diambil dari sana,
 * jadi pergeseran gambar tidak ikut memutar roda.
 */
function JariRoda({
  roda,
  ukuran,
  geser,
  arah,
  jarakRoda,
  warna,
  jari,
}: JariRodaProps): React.JSX.Element {
  const skala = ukuran.skala;
  const jariJari = ukuran.jariJariRoda;

  const gaya = useAnimatedStyle(() => {
    const jarak = jarakRoda ? jarakRoda.value : geser.value;
    const transform = [{ rotate: `${sudutRoda(jarak, arah.value, jariJari)}deg` }];
    if (jari) {
      return { opacity: jari.value, transform };
    }
    return { transform };
  });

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
  jarakRoda?: SharedValue<number>;
  warna: string;
  isi?: string;
  jari?: SharedValue<number>;
}

/** Lapisan roda dan jari-jari rodanya. */
function LayerRoda({
  ukuran,
  geser,
  arah,
  jarakRoda,
  warna,
  isi,
  jari,
}: LayerRodaProps): React.JSX.Element {
  return (
    <View
      testID="lapisan-roda"
      style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}
    >
      <Svg width={ukuran.lebar} height={ukuran.tinggi} viewBox={VIEW_BOX}>
        {isi
          ? RODA.map((roda) => (
              <Circle key={`roda-isi-${roda.x}`} cx={roda.x} cy={roda.y} r={12} fill={isi} />
            ))
          : null}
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
          jarakRoda={jarakRoda}
          warna={warna}
          jari={jari}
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
  jarakRoda,
  condong,
  tutup,
  orang,
  lenganDiDepan = false,
  warna,
  isi,
  isiRoda,
  lampuDepan,
  kepala,
  jari,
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
  const warnaGaris = warna ?? colors.textMuted;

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
        warna={warnaGaris}
        warnaCangkang={colors.accent}
        warnaKaca={colors.logoVisor}
        isi={isi}
        lampuDepan={lampuDepan}
        badan={nilaiBadan}
        lengan={lengan ? nilaiLengan : undefined}
        tangan={nilaiTangan}
        tutup={tutup}
        orang={orang}
        lenganDiDepan={lenganDiDepan}
        kepala={kepala}
      />
      <LayerRoda
        ukuran={ukuran}
        geser={nilaiGeser}
        arah={nilaiArah}
        jarakRoda={jarakRoda}
        warna={warnaGaris}
        isi={isiRoda ?? isi}
        jari={jari}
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
  rotasi: {
    position: 'absolute',
  },
  jari: {
    position: 'absolute',
  },
});
