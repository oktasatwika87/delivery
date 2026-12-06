/**
 * Gambar sosok driver yang turun dari motor.
 *
 * Gambarnya dekoratif, jadi disembunyikan dari pembaca layar. Sosoknya bisa
 * digambar dari samping atau dari depan, tergantung adegan yang dimainkan.
 *
 * Semua titik gambar dihitung sekali di dalam satu nilai turunan, lalu
 * tiap bagian gambar hanya membaca titik yang sudah dihitung itu.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  type DerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import {
  TEBAL_CANGKANG,
  TEBAL_GARIS,
  TEBAL_KACA,
  TEBAL_PET,
  ukuranRider,
} from './RiderArt';
import {
  titikSosok,
  type AdeganDriver,
  type KeadaanSosok,
  type Titik,
  type TitikSosok,
} from './gerakSosok';
import { JALUR_CANGKANG, JALUR_KACA, JALUR_PET } from '../theme/Logo';
import { useTheme } from '../theme/ThemeProvider';

/** Jarak paling atas gambar dari titik asal viewBox. */
const ATAS_VIEW_BOX = 8;

/** Panjang dasar tiap garis, dalam satuan viewBox. */
const DASAR_GARIS = {
  'kaki-jauh': 38,
  'lengan-atas-jauh': 12,
  'lengan-bawah-jauh': 12,
  'badan-samping': 26,
  'kaki-dekat': 38,
  'lengan-atas-dekat': 12,
  'lengan-bawah-dekat': 12,
  'kaki-kiri': 38,
  'kaki-kanan': 38,
  'badan-depan': 24,
  'lengan-bawah-kiri': 12,
  'lengan-atas-kiri': 12,
  'lengan-atas-kanan': 12,
  'lengan-bawah-kanan': 12,
} as const;

/** Macam garis yang digambar. */
type BentukGaris = keyof typeof DASAR_GARIS;

/** Sisi kotak gambar kepala, dalam satuan viewBox. */
const SISI_KEPALA = 20;
/** Sisi kotak gambar helm, dalam satuan viewBox. */
const SISI_HELM = 72;
/** Sisi kotak gambar uang, dalam satuan viewBox. */
const SISI_UANG = 32;
/** Sisi kotak gambar debu, dalam satuan viewBox. */
const SISI_DEBU = 24;
/** Sisi kotak gambar helm dari depan, dalam satuan viewBox. */
const SISI_HELM_DEPAN = 48;
/** Sisi kotak gambar tanda kesal, dalam satuan viewBox. */
const SISI_URAT = 32;

/** Letak helm di dalam kotak gambarnya. */
const TRANSFORM_HELM = 'translate(12.3 30.2) scale(-.3 .3)';

/** Bentuk kubah helm dilihat dari depan. */
const JALUR_KUBAH = 'M-10 21 V9 C-10 1 -5 -3 0 -3 C5 -3 10 1 10 9 V21 Z';
/** Bentuk kaca helm dilihat dari depan. */
const JALUR_KACA_DEPAN = 'M-6 7 H6 V13 H-6 Z';
/** Bentuk tanda kesal. */
const JALUR_URAT =
  'M-1.5 -6 Q-1.5 -1.5 -6 -1.5 M1.5 -6 Q1.5 -1.5 6 -1.5 ' +
  'M-1.5 6 Q-1.5 1.5 -6 1.5 M1.5 6 Q1.5 1.5 6 1.5';
/** Bentuk debu di bawah kaki. */
const JALUR_DEBU = 'M-6 0 L-10 -3 M6 0 L10 -3';
/** Bentuk tali helm yang dipegang tangan. */
const JALUR_TALI = 'M0 0 L0 5';

/**
 * Dua titik ujung sebuah garis.
 *
 * Dipakai di dalam worklet, jadi fungsi ini juga worklet.
 */
function titikGaris(t: TitikSosok, jenis: BentukGaris): { p: Titik; q: Titik } {
  'worklet';
  if (jenis === 'kaki-jauh') {
    return { p: t.samping.pinggul, q: t.samping.kakiJauh };
  }
  if (jenis === 'kaki-dekat') {
    return { p: t.samping.pinggul, q: t.samping.kakiDekat };
  }
  if (jenis === 'lengan-atas-jauh') {
    return { p: t.samping.bahu, q: t.samping.sikuJauh };
  }
  if (jenis === 'lengan-bawah-jauh') {
    return { p: t.samping.sikuJauh, q: t.samping.tanganJauh };
  }
  if (jenis === 'lengan-atas-dekat') {
    return { p: t.samping.bahu, q: t.samping.sikuDekat };
  }
  if (jenis === 'lengan-bawah-dekat') {
    return { p: t.samping.sikuDekat, q: t.samping.tanganDekat };
  }
  if (jenis === 'badan-samping') {
    return { p: t.samping.pinggul, q: t.samping.bahu };
  }
  if (jenis === 'kaki-kiri') {
    return { p: t.depan.pinggul, q: t.depan.kakiKiri };
  }
  if (jenis === 'kaki-kanan') {
    return { p: t.depan.pinggul, q: t.depan.kakiKanan };
  }
  if (jenis === 'badan-depan') {
    return { p: t.depan.pinggul, q: t.depan.leher };
  }
  if (jenis === 'lengan-bawah-kiri') {
    return { p: t.depan.tanganKiri, q: t.depan.sikuKiri };
  }
  if (jenis === 'lengan-atas-kiri') {
    return { p: t.depan.sikuKiri, q: t.depan.bahu };
  }
  if (jenis === 'lengan-atas-kanan') {
    return { p: t.depan.bahu, q: t.depan.sikuKanan };
  }
  return { p: t.depan.sikuKanan, q: t.depan.tanganKanan };
}

/** Letak dan ukuran kotak gambar, supaya pusatnya ada di pojok kiri atas akar. */
function kotak(sisi: number, skala: number) {
  return {
    left: -(sisi / 2) * skala,
    top: -(sisi / 2) * skala,
    width: sisi * skala,
    height: sisi * skala,
  };
}

/** Kotak gambar yang menutupi kotak induknya persis, tanpa digeser. */
function kotakIsi(sisi: number, skala: number) {
  return {
    left: 0,
    top: 0,
    width: sisi * skala,
    height: sisi * skala,
  };
}

/** Kotak svg yang berpusat di titik asal. */
function kotakSvg(sisi: number): string {
  return `${-sisi / 2} ${-sisi / 2} ${sisi} ${sisi}`;
}

interface GarisProps {
  testID: string;
  titik: DerivedValue<TitikSosok>;
  jenis: BentukGaris;
  skala: number;
  warna: string;
  opasitas: number;
}

/**
 * Satu ruas garis tubuh.
 *
 * Garis digambar tegak dari titik awal, lalu diputar dan diperpanjang supaya
 * ujungnya sampai ke titik akhir.
 */
function Garis({ testID, titik, jenis, skala, warna, opasitas }: GarisProps): React.JSX.Element {
  const dasar = DASAR_GARIS[jenis];
  const sisi = (dasar + TEBAL_GARIS) * 2;

  const gaya = useAnimatedStyle(() => {
    const g = titikGaris(titik.value, jenis);
    const dx = g.q.x - g.p.x;
    const dy = g.q.y - g.p.y;
    const panjang = Math.sqrt(dx * dx + dy * dy);
    const sudut = (Math.atan2(-dx, dy) * 180) / Math.PI;
    return {
      transform: [
        { translateX: g.p.x * skala },
        { translateY: (g.p.y + ATAS_VIEW_BOX) * skala },
        { rotate: `${sudut}deg` },
        { scaleY: panjang / dasar },
      ],
    };
  });

  return (
    <Animated.View
      testID={testID}
      style={[styles.kotak, kotak(sisi, skala), { opacity: opasitas }, gaya]}
    >
      <Svg
        width={sisi * skala}
        height={sisi * skala}
        viewBox={kotakSvg(sisi)}
      >
        <Path
          d={`M0 0 L0 ${dasar}`}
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

interface KepalaProps {
  titik: DerivedValue<TitikSosok>;
  skala: number;
  warna: string;
}

/** Kepala sosok yang dilihat dari samping. */
function Kepala({ titik, skala, warna }: KepalaProps): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    transform: [
      { translateX: titik.value.samping.kepala.x * skala },
      { translateY: (titik.value.samping.kepala.y + ATAS_VIEW_BOX) * skala },
    ],
    opacity: titik.value.samping.tampakKepala,
  }));

  return (
    <Animated.View
      testID="kepala-sosok"
      style={[styles.kotak, kotak(SISI_KEPALA, skala), gaya]}
    >
      <Svg
        width={SISI_KEPALA * skala}
        height={SISI_KEPALA * skala}
        viewBox={kotakSvg(SISI_KEPALA)}
      >
        <Circle
          cx={0}
          cy={0}
          r={7}
          fill="none"
          stroke={warna}
          strokeWidth={TEBAL_GARIS}
        />
      </Svg>
    </Animated.View>
  );
}

interface HelmSampingProps {
  titik: DerivedValue<TitikSosok>;
  skala: number;
  warnaCangkang: string;
  warnaKaca: string;
}

/**
 * Helm yang dilihat dari samping.
 *
 * Helm ini memakai jalur Logo yang sama seperti helm pengendara, cuma digeser
 * supaya puncaknya ada di titik gantung.
 */
function HelmSamping({
  titik,
  skala,
  warnaCangkang,
  warnaKaca,
}: HelmSampingProps): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    transform: [
      { translateX: titik.value.samping.gantung.x * skala },
      { translateY: (titik.value.samping.gantung.y + ATAS_VIEW_BOX) * skala },
      { rotate: `${titik.value.samping.putarHelm}deg` },
      { scaleX: titik.value.samping.arah },
    ],
  }));

  const gayaTali = useAnimatedStyle(() => ({
    opacity: titik.value.samping.tampakTali,
  }));

  return (
    <Animated.View
      testID="helm-samping"
      style={[styles.kotak, kotak(SISI_HELM, skala), gaya]}
    >
      <Animated.View
        testID="tali-samping"
        style={[styles.kotak, kotakIsi(SISI_HELM, skala), gayaTali]}
      >
        <Svg
          width={SISI_HELM * skala}
          height={SISI_HELM * skala}
          viewBox={kotakSvg(SISI_HELM)}
        >
          <Path
            d={JALUR_TALI}
            fill="none"
            stroke={warnaCangkang}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
      <Svg
        width={SISI_HELM * skala}
        height={SISI_HELM * skala}
        viewBox={kotakSvg(SISI_HELM)}
      >
        <G transform={TRANSFORM_HELM}>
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
    </Animated.View>
  );
}

interface UangProps {
  testID: string;
  titik: DerivedValue<TitikSosok>;
  skala: number;
  indeks: number;
  warnaUang: string;
  warnaGaris: string;
}

/** Satu lapis uang yang dipegang tangan. */
function Uang({
  testID,
  titik,
  skala,
  indeks,
  warnaUang,
  warnaGaris,
}: UangProps): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    transform: [
      { translateX: titik.value.samping.tanganDekat.x * skala },
      { translateY: (titik.value.samping.tanganDekat.y + ATAS_VIEW_BOX) * skala },
      { rotate: `${titik.value.samping.uang[indeks]}deg` },
      { scale: titik.value.samping.skalaUang },
    ],
  }));

  return (
    <Animated.View
      testID={testID}
      style={[styles.kotak, kotak(SISI_UANG, skala), gaya]}
    >
      <Svg
        width={SISI_UANG * skala}
        height={SISI_UANG * skala}
        viewBox={kotakSvg(SISI_UANG)}
      >
        <Rect
          x={-2.6}
          y={-13}
          width={5.2}
          height={13}
          rx={1}
          fill={warnaUang}
          stroke={warnaGaris}
          strokeWidth={0.9}
        />
      </Svg>
    </Animated.View>
  );
}

interface DebuProps {
  titik: DerivedValue<TitikSosok>;
  skala: number;
  warna: string;
}

/** Debu yang muncul ketika kaki menghentakkan tanah. */
function Debu({ titik, skala, warna }: DebuProps): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    transform: [
      { translateX: titik.value.depan.debu.x * skala },
      { translateY: (titik.value.depan.debu.y + ATAS_VIEW_BOX) * skala },
    ],
    opacity: titik.value.depan.tampakDebu,
  }));

  return (
    <Animated.View
      testID="debu"
      style={[styles.kotak, kotak(SISI_DEBU, skala), gaya]}
    >
      <Svg
        width={SISI_DEBU * skala}
        height={SISI_DEBU * skala}
        viewBox={kotakSvg(SISI_DEBU)}
      >
        <Path
          d={JALUR_DEBU}
          fill="none"
          stroke={warna}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}

interface HelmDepanProps {
  titik: DerivedValue<TitikSosok>;
  skala: number;
  warnaCangkang: string;
  warnaKaca: string;
}

/** Helm yang dilihat dari depan. */
function HelmDepan({ titik, skala, warnaCangkang, warnaKaca }: HelmDepanProps): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    transform: [
      { translateX: titik.value.depan.helm.x * skala },
      { translateY: (titik.value.depan.helm.y + ATAS_VIEW_BOX) * skala },
    ],
  }));

  return (
    <Animated.View
      testID="helm-depan"
      style={[styles.kotak, kotak(SISI_HELM_DEPAN, skala), gaya]}
    >
      <Svg
        width={SISI_HELM_DEPAN * skala}
        height={SISI_HELM_DEPAN * skala}
        viewBox={kotakSvg(SISI_HELM_DEPAN)}
      >
        <Path
          d={JALUR_KUBAH}
          fill={warnaCangkang}
          stroke={warnaCangkang}
          strokeWidth={TEBAL_GARIS}
          strokeLinejoin="round"
        />
        <Path
          d={JALUR_KACA_DEPAN}
          fill="none"
          stroke={warnaKaca}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

interface UratProps {
  titik: DerivedValue<TitikSosok>;
  skala: number;
  warna: string;
}

/** Tanda kesal di samping kepala. */
function Urat({ titik, skala, warna }: UratProps): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    transform: [
      { translateX: titik.value.depan.urat.x * skala },
      { translateY: (titik.value.depan.urat.y + ATAS_VIEW_BOX) * skala },
      { scale: titik.value.depan.skalaUrat },
    ],
  }));

  return (
    <Animated.View
      testID="urat"
      style={[styles.kotak, kotak(SISI_URAT, skala), gaya]}
    >
      <Svg
        width={SISI_URAT * skala}
        height={SISI_URAT * skala}
        viewBox={kotakSvg(SISI_URAT)}
      >
        <Path
          d={JALUR_URAT}
          fill="none"
          stroke={warna}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}

export interface SosokDriverProps {
  /** Keadaan gerak sosok. */
  keadaan: SharedValue<KeadaanSosok>;
  /** Adegan yang sedang dimainkan. */
  adegan: AdeganDriver;
  /** Lebar gambar dalam dp. */
  lebar?: number;
}

/**
 * Gambar sosok driver sesuai keadaan geraknya.
 *
 * Sosok samping digambar lebih dulu, lalu sosok depan di atasnya
 * kalau adegan memintanya.
 */
export function SosokDriver({
  keadaan,
  adegan,
  lebar = 122,
}: SosokDriverProps): React.JSX.Element {
  const { colors } = useTheme();
  const ukuran = ukuranRider(lebar);
  const skala = ukuran.skala;

  const titik = useDerivedValue(() => titikSosok(adegan, keadaan.value));

  const gayaSamping = useAnimatedStyle(() => ({
    opacity: titik.value.samping.tampak,
  }));

  const gayaDepan = useAnimatedStyle(() => ({
    opacity: titik.value.depan.tampak,
  }));

  return (
    <View
      testID="sosok-driver"
      style={[styles.akar, { width: ukuran.lebar, height: ukuran.tinggi }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        testID="sosok-samping"
        style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }, gayaSamping]}
      >
        <Garis
          testID="garis-kaki-jauh"
          titik={titik}
          jenis="kaki-jauh"
          skala={skala}
          warna={colors.textMuted}
          opasitas={0.5}
        />
        <Garis
          testID="garis-lengan-atas-jauh"
          titik={titik}
          jenis="lengan-atas-jauh"
          skala={skala}
          warna={colors.textMuted}
          opasitas={0.5}
        />
        <Garis
          testID="garis-lengan-bawah-jauh"
          titik={titik}
          jenis="lengan-bawah-jauh"
          skala={skala}
          warna={colors.textMuted}
          opasitas={0.5}
        />
        <Garis
          testID="garis-badan-samping"
          titik={titik}
          jenis="badan-samping"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Kepala titik={titik} skala={skala} warna={colors.textMuted} />
        <Garis
          testID="garis-kaki-dekat"
          titik={titik}
          jenis="kaki-dekat"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Garis
          testID="garis-lengan-atas-dekat"
          titik={titik}
          jenis="lengan-atas-dekat"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Garis
          testID="garis-lengan-bawah-dekat"
          titik={titik}
          jenis="lengan-bawah-dekat"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <HelmSamping
          titik={titik}
          skala={skala}
          warnaCangkang={colors.accent}
          warnaKaca={colors.logoVisor}
        />
        {[0, 1, 2, 3].map((indeks) => (
          <Uang
            key={`uang-${indeks}`}
            testID={`uang-${indeks}`}
            titik={titik}
            skala={skala}
            indeks={indeks}
            warnaUang={colors.info}
            warnaGaris={colors.surface}
          />
        ))}
      </Animated.View>
      <Animated.View
        testID="sosok-depan"
        style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }, gayaDepan]}
      >
        <Garis
          testID="garis-kaki-kiri"
          titik={titik}
          jenis="kaki-kiri"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Garis
          testID="garis-kaki-kanan"
          titik={titik}
          jenis="kaki-kanan"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Garis
          testID="garis-badan-depan"
          titik={titik}
          jenis="badan-depan"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Debu titik={titik} skala={skala} warna={colors.textMuted} />
        <HelmDepan
          titik={titik}
          skala={skala}
          warnaCangkang={colors.accent}
          warnaKaca={colors.logoVisor}
        />
        <Garis
          testID="garis-lengan-bawah-kiri"
          titik={titik}
          jenis="lengan-bawah-kiri"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Garis
          testID="garis-lengan-atas-kiri"
          titik={titik}
          jenis="lengan-atas-kiri"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Garis
          testID="garis-lengan-atas-kanan"
          titik={titik}
          jenis="lengan-atas-kanan"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Garis
          testID="garis-lengan-bawah-kanan"
          titik={titik}
          jenis="lengan-bawah-kanan"
          skala={skala}
          warna={colors.textMuted}
          opasitas={1}
        />
        <Urat titik={titik} skala={skala} warna={colors.danger} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  akar: {},
  lapisan: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  kotak: {
    position: 'absolute',
  },
});

