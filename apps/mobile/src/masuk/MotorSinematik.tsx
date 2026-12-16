/**
 * Motor sinematik untuk layar Masuk.
 *
 * Motor datang dari kanan ngebut lalu rem keras, jadi gerakannya punya
 * beberapa lapis: garis laju di belakang, bayangan di bawah, sorot lampu
 * depan, gambar motor, kabur di roda, lampu rem, percikan, dan debu.
 */

import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { WithTimingConfig } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import { RiderArt, ukuranRider } from '../components/RiderArt';
import {
  deretTitik,
  exitEasing,
  standardEasing,
  type TitikWaktu,
} from '../components/motion/presets';
import {
  GANTI_MODE,
  MOMEN_PEMBUKA,
  MOTOR_DATANG,
  SUKSES_MASUK,
  TITIK_ANGKAT,
  TITIK_ASAP_SEBAR,
  TITIK_ASAP_TAMPAK,
  TITIK_DEBU_SEBAR,
  TITIK_DEBU_TAMPAK,
  TITIK_JARI,
  TITIK_KEPALA,
  TITIK_LAJU,
  TITIK_PERCIK_SKALA,
  TITIK_PERCIK_TAMPAK,
  TITIK_REM,
  TITIK_SOROT_SKALA,
  TITIK_SOROT_TAMPAK,
  TITIK_TUKIK,
  kurvaLesat,
  kurvaPudar,
  kurvaRem,
} from './jadwalAdegan';
import { ATAS_MOTOR, LEBAR_MOTOR } from './tataAdegan';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Skala gambar motor dari satuan viewBox ke dp. */
const SKALA = ukuranRider(LEBAR_MOTOR).skala;
/** Jarak paling atas gambar dari titik asal viewBox. */
const ATAS_VIEW_BOX = 8;
/** Tinggi gambar motor di layar. */
const TINGGI_MOTOR = ukuranRider(LEBAR_MOTOR).tinggi;
/** Titik poros tukik, yaitu titik bawah roda depan. */
const POROS_TUKIK = { x: 116.25, y: 90 };
/** Titik poros angkat ban depan, yaitu titik bawah roda belakang. */
const POROS_ANGKAT = { x: 37.5, y: 90 };
/** Titik asal bulatan asap di belakang motor, dalam satuan viewBox. */
const ASAP = { x: 14, y: 72, r: 3.5 };
/** Seberapa jauh asap terdorong ke belakang, dalam satuan viewBox. */
const ASAP_BELAKANG = { x: 18, y: 8 };
/** Titik pusat cakram kabur di roda, diukur dari kiri atas gambar motor. */
const PUSAT_KABUR = [
  { x: 37.5, y: 78.75 },
  { x: 116.25, y: 78.75 },
];
/** Jari-jari cakram kabur. */
const JARI_KABUR = 9.5 * SKALA;
/** Garis laju di belakang motor. */
const GARIS_LAJU = [
  { d: 'M-4 16 H-90', tebal: 2.5, opasitas: 0.8 },
  { d: 'M0 34 H-120', tebal: 2, opasitas: 0.55 },
  { d: 'M4 50 H-140', tebal: 3, opasitas: 0.7 },
  { d: 'M14 66 H-80', tebal: 2, opasitas: 0.6 },
  { d: 'M26 84 H-60', tebal: 2, opasitas: 0.5 },
];

/** Kotak gambar efek motor dalam satuan viewBox gambar motor. */
interface Kotak {
  x: number;
  y: number;
  lebar: number;
  tinggi: number;
}

/** Kotak garis laju. */
const KOTAK_LAJU: Kotak = { x: -146, y: 10, lebar: 176, tinggi: 80 };
/** Kotak bayangan motor. */
const KOTAK_BAYANGAN: Kotak = { x: 22, y: 85.5, lebar: 120, tinggi: 7 };
/** Kotak sorot lampu depan. */
const KOTAK_SOROT: Kotak = { x: 116, y: 8, lebar: 158, tinggi: 88 };
/** Kotak lampu rem. */
const KOTAK_REM: Kotak = { x: -7, y: 16, lebar: 48, tinggi: 48 };
/** Kotak percikan di bawah roda. */
const KOTAK_PERCIK: Kotak = { x: 98, y: 62, lebar: 52, tinggi: 52 };

/** Satu butir debu yang terlempar dari roda. */
interface ButirDebu {
  x: number;
  y: number;
  r: number;
  dx: number;
  dy: number;
}

/** Butir debu di belakang roda, dalam satuan viewBox gambar motor. */
const BUTIR_DEBU: ButirDebu[] = [
  { x: 128, y: 86, r: 5, dx: 22, dy: -14 },
  { x: 120, y: 87, r: 3.6, dx: 10, dy: -22 },
  { x: 136, y: 85, r: 4.2, dx: 30, dy: -8 },
  { x: 130, y: 88, r: 3, dx: 16, dy: -4 },
  { x: 122, y: 84, r: 4, dx: 4, dy: -16 },
  { x: 44, y: 87, r: 4.6, dx: -18, dy: -14 },
  { x: 36, y: 86, r: 3.6, dx: -28, dy: -8 },
  { x: 50, y: 87, r: 3.2, dx: -10, dy: -20 },
  { x: 40, y: 88, r: 4, dx: -22, dy: -2 },
  { x: 46, y: 84, r: 3, dx: -4, dy: -12 },
];

/** Nilai bersama yang dipakai motor sinematik. */
export interface NilaiMotor {
  /** Geser motor dalam dp. */
  geser: SharedValue<number>;
  /** Opasitas jari-jari roda. */
  jari: SharedValue<number>;
  /** Opasitas garis laju dan kabur. */
  laju: SharedValue<number>;
  /** Skala sorot lampu depan. */
  sorotSkala: SharedValue<number>;
  /** Opasitas sorot lampu depan. */
  sorotTampak: SharedValue<number>;
  /** Opasitas lampu rem. */
  rem: SharedValue<number>;
  /** Sudut tukik motor dalam derajat. */
  tukik: SharedValue<number>;
  /** Sudut kepala helm dalam derajat. */
  kepala: SharedValue<number>;
  /** Opasitas percikan di bawah roda. */
  percikTampak: SharedValue<number>;
  /** Skala percikan di bawah roda. */
  percikSkala: SharedValue<number>;
  /** Opasitas debu, ganjil lalu genap. */
  debuTampak: SharedValue<number>[];
  /** Sebaran debu, ganjil lalu genap. */
  debuSebar: SharedValue<number>[];
  /** Sudut ban depan yang terangkat, dalam derajat. */
  angkat: SharedValue<number>;
  /** Opasitas asap di belakang motor. */
  asapTampak: SharedValue<number>;
  /** Sebaran asap di belakang motor. */
  asapSebar: SharedValue<number>;
  /** Getaran mesin motor, dalam dp, negatif ke atas. */
  mesin: SharedValue<number>;
}

/**
 * Menggerakkan satu nilai dari titik waktu yang diberikan.
 *
 * Titik pertama jadi lompatan seketika, jadi geraknya langsung mulai dari
 * nilai titik itu, lalu sisanya jalan sesuai deret titik.
 */
function dariTitik(
  titik: TitikWaktu[],
  jeda: number,
  durasi: number,
  kurva: NonNullable<WithTimingConfig['easing']>,
): number {
  return withSequence(
    withTiming(titik[0].nilai, { duration: 0 }),
    withDelay(jeda, deretTitik(titik, durasi, kurva)),
  );
}

/** Gaya kotak gambar efek, dihitung dari satuan viewBox gambar motor. */
function gayaKotak(kotak: Kotak) {
  return {
    position: 'absolute' as const,
    left: kotak.x * SKALA,
    top: (kotak.y + ATAS_VIEW_BOX) * SKALA,
    width: kotak.lebar * SKALA,
    height: kotak.tinggi * SKALA,
  };
}

/** ViewBox svg untuk kotak gambar efek. */
function kotakSvg(kotak: Kotak): string {
  return `${kotak.x} ${kotak.y} ${kotak.lebar} ${kotak.tinggi}`;
}

/**
 * Nilai dan gerakan motor sinematik.
 *
 * Nilai diam motornya sudah di tempat, jadi datang dan taruh yang mengubahnya.
 */
export function useMotorSinematik(geserAwal: number): {
  nilai: NilaiMotor;
  datang: (jeda: number, geserDatang: number) => void;
  taruh: (geser: number) => void;
  pergi: (geserPergi: number) => void;
  melesat: (geserLesat: number) => void;
  nyalakan: () => void;
} {
  const geser = useSharedValue(geserAwal);
  const jari = useSharedValue(1);
  const laju = useSharedValue(0);
  const sorotSkala = useSharedValue(1);
  const sorotTampak = useSharedValue(1);
  const rem = useSharedValue(0);
  const tukik = useSharedValue(0);
  const kepala = useSharedValue(0);
  const percikTampak = useSharedValue(0);
  const percikSkala = useSharedValue(1);
  const debuTampakGanjil = useSharedValue(0);
  const debuTampakGenap = useSharedValue(0);
  const debuSebarGanjil = useSharedValue(0);
  const debuSebarGenap = useSharedValue(0);
  const angkat = useSharedValue(0);
  const asapTampak = useSharedValue(0);
  const asapSebar = useSharedValue(0);
  const mesin = useSharedValue(0);

  const debuTampak = useMemo(
    () => [debuTampakGanjil, debuTampakGenap],
    [debuTampakGanjil, debuTampakGenap],
  );
  const debuSebar = useMemo(
    () => [debuSebarGanjil, debuSebarGenap],
    [debuSebarGanjil, debuSebarGenap],
  );

  const nilai = useMemo(
    () => ({
      geser,
      jari,
      laju,
      sorotSkala,
      sorotTampak,
      rem,
      tukik,
      kepala,
      percikTampak,
      percikSkala,
      debuTampak,
      debuSebar,
      angkat,
      asapTampak,
      asapSebar,
      mesin,
    }),
    [
      geser,
      jari,
      laju,
      sorotSkala,
      sorotTampak,
      rem,
      tukik,
      kepala,
      percikTampak,
      percikSkala,
      debuTampak,
      debuSebar,
      angkat,
      asapTampak,
      asapSebar,
      mesin,
    ],
  );

  const datang = useCallback(
    (jeda: number, geserDatang: number) => {
      const lajuDurasi = Math.round(MOTOR_DATANG.durasi * MOTOR_DATANG.bagianLaju);
      const remDurasi = MOTOR_DATANG.durasi - lajuDurasi;

      geser.value = withSequence(
        withTiming(geserDatang, { duration: 0 }),
        withDelay(
          jeda,
          withSequence(
            withTiming(MOTOR_DATANG.geserLaju, {
              duration: lajuDurasi,
              easing: Easing.linear,
            }),
            withTiming(0, { duration: remDurasi, easing: kurvaRem }),
          ),
        ),
      );
      jari.value = dariTitik(TITIK_JARI, jeda, MOTOR_DATANG.durasi, Easing.linear);
      laju.value = dariTitik(TITIK_LAJU, jeda, MOTOR_DATANG.durasi, Easing.linear);
      sorotSkala.value = dariTitik(
        TITIK_SOROT_SKALA,
        jeda,
        MOTOR_DATANG.sorot,
        Easing.linear,
      );
      sorotTampak.value = dariTitik(
        TITIK_SOROT_TAMPAK,
        jeda,
        MOTOR_DATANG.sorot,
        Easing.linear,
      );
      kepala.value = dariTitik(TITIK_KEPALA, jeda, MOTOR_DATANG.kepala, Easing.linear);
      rem.value = dariTitik(
        TITIK_REM,
        jeda + MOTOR_DATANG.rem.jeda,
        MOTOR_DATANG.rem.durasi,
        Easing.linear,
      );
      tukik.value = dariTitik(
        TITIK_TUKIK,
        jeda + MOTOR_DATANG.tukik.jeda,
        MOTOR_DATANG.tukik.durasi,
        Easing.linear,
      );
      percikTampak.value = dariTitik(
        TITIK_PERCIK_TAMPAK,
        jeda + MOTOR_DATANG.percik.jeda,
        MOTOR_DATANG.percik.durasi,
        kurvaPudar,
      );
      percikSkala.value = dariTitik(
        TITIK_PERCIK_SKALA,
        jeda + MOTOR_DATANG.percik.jeda,
        MOTOR_DATANG.percik.durasi,
        kurvaPudar,
      );
      debuTampakGanjil.value = dariTitik(
        TITIK_DEBU_TAMPAK,
        jeda + MOTOR_DATANG.debuGanjil.jeda,
        MOTOR_DATANG.debuGanjil.durasi,
        standardEasing,
      );
      debuSebarGanjil.value = dariTitik(
        TITIK_DEBU_SEBAR,
        jeda + MOTOR_DATANG.debuGanjil.jeda,
        MOTOR_DATANG.debuGanjil.durasi,
        standardEasing,
      );
      debuTampakGenap.value = dariTitik(
        TITIK_DEBU_TAMPAK,
        jeda + MOTOR_DATANG.debuGenap.jeda,
        MOTOR_DATANG.debuGenap.durasi,
        standardEasing,
      );
      debuSebarGenap.value = dariTitik(
        TITIK_DEBU_SEBAR,
        jeda + MOTOR_DATANG.debuGenap.jeda,
        MOTOR_DATANG.debuGenap.durasi,
        standardEasing,
      );
    },
    [
      geser,
      jari,
      laju,
      sorotSkala,
      sorotTampak,
      kepala,
      rem,
      tukik,
      percikTampak,
      percikSkala,
      debuTampakGanjil,
      debuSebarGanjil,
      debuTampakGenap,
      debuSebarGenap,
    ],
  );

  /**
   * Menyalakan mesin motor.
   *
   * Jumlah ulangannya dibatasi, jadi tidak perlu dihentikan waktu layar Masuk
   * dibangun.
   */
  const nyalakan = useCallback(() => {
    mesin.value = withDelay(
      MOMEN_PEMBUKA.mesin.jeda,
      withRepeat(
        withTiming(MOMEN_PEMBUKA.mesin.naik, {
          duration: MOMEN_PEMBUKA.mesin.durasi,
          easing: Easing.linear,
        }),
        MOMEN_PEMBUKA.mesin.kali,
        true,
      ),
    );
    asapTampak.value = withDelay(
      MOMEN_PEMBUKA.asap.jeda,
      withRepeat(
        deretTitik(TITIK_ASAP_TAMPAK, MOMEN_PEMBUKA.asap.durasi, kurvaPudar),
        MOMEN_PEMBUKA.asap.kali,
        false,
      ),
    );
    asapSebar.value = withDelay(
      MOMEN_PEMBUKA.asap.jeda,
      withRepeat(
        deretTitik(TITIK_ASAP_SEBAR, MOMEN_PEMBUKA.asap.durasi, kurvaPudar),
        MOMEN_PEMBUKA.asap.kali,
        false,
      ),
    );
  }, [mesin, asapTampak, asapSebar]);

  const taruh = useCallback(
    (geserBaru: number) => {
      [
        geser,
        jari,
        laju,
        sorotSkala,
        sorotTampak,
        rem,
        tukik,
        kepala,
        percikTampak,
        percikSkala,
        debuTampakGanjil,
        debuTampakGenap,
        debuSebarGanjil,
        debuSebarGenap,
        angkat,
        asapTampak,
        asapSebar,
        mesin,
      ].forEach((satu) => cancelAnimation(satu));

      geser.value = geserBaru;
      jari.value = 1;
      laju.value = 0;
      sorotSkala.value = 1;
      sorotTampak.value = 1;
      rem.value = 0;
      tukik.value = 0;
      kepala.value = 0;
      percikTampak.value = 0;
      percikSkala.value = 1;
      debuTampakGanjil.value = 0;
      debuTampakGenap.value = 0;
      debuSebarGanjil.value = 0;
      debuSebarGenap.value = 0;
      angkat.value = 0;
      asapTampak.value = 0;
      asapSebar.value = 0;
      mesin.value = 0;
    },
    [
      geser,
      jari,
      laju,
      sorotSkala,
      sorotTampak,
      rem,
      tukik,
      kepala,
      percikTampak,
      percikSkala,
      debuTampakGanjil,
      debuTampakGenap,
      debuSebarGanjil,
      debuSebarGenap,
      angkat,
      asapTampak,
      asapSebar,
      mesin,
    ],
  );

  /**
   * Motor pergi ke kanan.
   *
   * Orang bisa menekan Daftar waktu motor masih datang, jadi sisa geraknya
   * tidak boleh dilompatkan, tapi pelan-pelan dihilangkan.
   */
  const pergi = useCallback(
    (geserPergi: number) => {
      geser.value = withTiming(geserPergi, {
        duration: GANTI_MODE.motorPergi,
        easing: exitEasing,
      });

      const tenang = GANTI_MODE.motorTenang;
      jari.value = withTiming(1, { duration: tenang, easing: kurvaPudar });
      laju.value = withTiming(0, { duration: tenang, easing: kurvaPudar });
      sorotSkala.value = withTiming(1, { duration: tenang, easing: kurvaPudar });
      sorotTampak.value = withTiming(1, { duration: tenang, easing: kurvaPudar });
      rem.value = withTiming(0, { duration: tenang, easing: kurvaPudar });
      tukik.value = withTiming(0, { duration: tenang, easing: kurvaPudar });
      kepala.value = withTiming(0, { duration: tenang, easing: kurvaPudar });
      percikTampak.value = withTiming(0, { duration: tenang, easing: kurvaPudar });
      debuTampakGanjil.value = withTiming(0, { duration: tenang, easing: kurvaPudar });
      debuTampakGenap.value = withTiming(0, { duration: tenang, easing: kurvaPudar });
    },
    [
      geser,
      jari,
      laju,
      sorotSkala,
      sorotTampak,
      rem,
      tukik,
      kepala,
      percikTampak,
      debuTampakGanjil,
      debuTampakGenap,
    ],
  );

  /** Motor melesat ke kanan: ban depan terangkat dan asap tertinggal di belakang. */
  const melesat = useCallback(
    (geserLesat: number) => {
      sorotSkala.value = withDelay(
        SUKSES_MASUK.sorot.jeda,
        withTiming(SUKSES_MASUK.sorot.skala, {
          duration: SUKSES_MASUK.sorot.durasi,
          easing: kurvaPudar,
        }),
      );
      angkat.value = withDelay(
        SUKSES_MASUK.angkat.jeda,
        deretTitik(TITIK_ANGKAT, SUKSES_MASUK.angkat.durasi, standardEasing),
      );
      asapTampak.value = dariTitik(
        TITIK_ASAP_TAMPAK,
        SUKSES_MASUK.asap.jeda,
        SUKSES_MASUK.asap.durasi,
        kurvaPudar,
      );
      asapSebar.value = dariTitik(
        TITIK_ASAP_SEBAR,
        SUKSES_MASUK.asap.jeda,
        SUKSES_MASUK.asap.durasi,
        kurvaPudar,
      );
      geser.value = withDelay(
        SUKSES_MASUK.motor.jeda,
        withTiming(geserLesat, {
          duration: SUKSES_MASUK.motor.durasi,
          easing: kurvaLesat,
        }),
      );
      laju.value = withDelay(
        SUKSES_MASUK.laju.jeda,
        withTiming(1, { duration: SUKSES_MASUK.laju.durasi, easing: Easing.linear }),
      );
      jari.value = withDelay(
        SUKSES_MASUK.laju.jeda,
        withTiming(0.15, { duration: SUKSES_MASUK.laju.durasi, easing: Easing.linear }),
      );
    },
    [geser, jari, laju, sorotSkala, angkat, asapTampak, asapSebar],
  );

  return useMemo(
    () => ({ nilai, datang, taruh, pergi, melesat, nyalakan }),
    [nilai, datang, taruh, pergi, melesat, nyalakan],
  );
}

export interface MotorSinematikProps {
  /** Nilai dan gerakan motor. */
  nilai: NilaiMotor;
  /** Letak kiri motor di layar. */
  kiri: number;
  /** Sudut lengan atas dalam derajat. */
  lengan?: SharedValue<number>;
  /** Sudut lengan bawah dalam derajat. */
  tangan?: SharedValue<number>;
  /** Pergeseran badan dalam satuan viewBox. */
  badan?: SharedValue<number>;
}

/**
 * Motor sinematik.
 *
 * Gambar motornya digeser dari luar, jadi roda tetap berputar dari jarak
 * geraknya sendiri. Tukiknya berporos di bawah roda depan, dan ban depannya
 * bisa terangkat dari titik bawah roda belakang.
 */
export function MotorSinematik({
  nilai,
  kiri,
  lengan,
  tangan,
  badan,
}: MotorSinematikProps): React.JSX.Element {
  const geserX = POROS_TUKIK.x - LEBAR_MOTOR / 2;
  const geserY = POROS_TUKIK.y - TINGGI_MOTOR / 2;
  const angkatX = POROS_ANGKAT.x - LEBAR_MOTOR / 2;
  const angkatY = POROS_ANGKAT.y - TINGGI_MOTOR / 2;

  const gayaGeser = useAnimatedStyle(() => ({
    transform: [{ translateX: nilai.geser.value }],
  }));
  const gayaTukik = useAnimatedStyle(() => ({
    transform: [
      { translateX: geserX },
      { translateY: geserY },
      { rotate: `${nilai.tukik.value}deg` },
      { translateX: -geserX },
      { translateY: -geserY },
    ],
  }));
  const gayaAngkat = useAnimatedStyle(() => ({
    transform: [
      { translateX: angkatX },
      { translateY: angkatY },
      { rotate: `${nilai.angkat.value}deg` },
      { translateX: -angkatX },
      { translateY: -angkatY },
    ],
  }));
  const gayaAsap = useAnimatedStyle(() => ({
    opacity: nilai.asapTampak.value,
    transform: [
      // Geser motor dikurangkan lagi supaya asapnya tertinggal di tempat
      // motor berangkat.
      { translateX: -ASAP_BELAKANG.x * SKALA * nilai.asapSebar.value - nilai.geser.value },
      { translateY: -ASAP_BELAKANG.y * SKALA * nilai.asapSebar.value },
      { scale: 0.6 + 1.6 * nilai.asapSebar.value },
    ],
  }));
  const gayaLaju = useAnimatedStyle(() => ({ opacity: nilai.laju.value }));
  const gayaSorot = useAnimatedStyle(() => ({
    opacity: nilai.sorotTampak.value,
    transform: [
      { translateX: -KOTAK_SOROT.lebar * SKALA * 0.5 },
      { scaleX: nilai.sorotSkala.value },
      { translateX: KOTAK_SOROT.lebar * SKALA * 0.5 },
    ],
  }));
  const gayaKabur = useAnimatedStyle(() => ({ opacity: nilai.laju.value }));
  const gayaRem = useAnimatedStyle(() => ({ opacity: nilai.rem.value }));
  const gayaPercik = useAnimatedStyle(() => ({
    opacity: nilai.percikTampak.value,
    transform: [{ scale: nilai.percikSkala.value }],
  }));
  // Seluruh gambarnya ikut bergetar, karena 0,7 dp di roda tidak kelihatan dan
  // badan sudah dipakai gerak lambai.
  const gayaMesin = useAnimatedStyle(() => ({
    transform: [{ translateY: nilai.mesin.value }],
  }));

  return (
    <Animated.View
      testID="motor-sinematik"
      style={[
        styles.akar,
        { left: kiri, top: ATAS_MOTOR, width: LEBAR_MOTOR, height: TINGGI_MOTOR },
        gayaGeser,
      ]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        testID="motor-asap"
        style={[
          {
            position: 'absolute',
            left: ASAP.x * SKALA - ASAP.r * SKALA,
            top: (ASAP.y + ATAS_VIEW_BOX) * SKALA - ASAP.r * SKALA,
            width: ASAP.r * SKALA * 2,
            height: ASAP.r * SKALA * 2,
            borderRadius: ASAP.r * SKALA,
            backgroundColor: WARNA_ADEGAN.asap,
          },
          gayaAsap,
        ]}
      />

      <Animated.View testID="motor-angkat" style={[StyleSheet.absoluteFill, gayaAngkat]}>
        <Animated.View testID="motor-tukik" style={[StyleSheet.absoluteFill, gayaTukik]}>
          <Animated.View testID="motor-laju" style={[gayaKotak(KOTAK_LAJU), gayaLaju]}>
            <Svg
              width={KOTAK_LAJU.lebar * SKALA}
              height={KOTAK_LAJU.tinggi * SKALA}
              viewBox={kotakSvg(KOTAK_LAJU)}
            >
              {GARIS_LAJU.map((garis) => (
                <Path
                  key={garis.d}
                  d={garis.d}
                  fill="none"
                  stroke={WARNA_ADEGAN.garisLaju}
                  strokeWidth={garis.tebal}
                  strokeOpacity={garis.opasitas}
                  strokeLinecap="round"
                />
              ))}
            </Svg>
          </Animated.View>

          <View testID="motor-bayangan" style={gayaKotak(KOTAK_BAYANGAN)}>
            <Svg
              width={KOTAK_BAYANGAN.lebar * SKALA}
              height={KOTAK_BAYANGAN.tinggi * SKALA}
              viewBox={kotakSvg(KOTAK_BAYANGAN)}
            >
              <Ellipse
                cx={82}
                cy={89}
                rx={60}
                ry={3.5}
                fill={WARNA_ADEGAN.bayangan}
                opacity={0.55}
              />
            </Svg>
          </View>

          <Animated.View testID="motor-sorot" style={[gayaKotak(KOTAK_SOROT), gayaSorot]}>
            <Svg
              width={KOTAK_SOROT.lebar * SKALA}
              height={KOTAK_SOROT.tinggi * SKALA}
              viewBox={kotakSvg(KOTAK_SOROT)}
            >
              <Defs>
                <LinearGradient
                  id="sorot-motor"
                  x1={116}
                  y1={0}
                  x2={272}
                  y2={0}
                  gradientUnits="userSpaceOnUse"
                >
                  <Stop offset={0} stopColor={WARNA_ADEGAN.sorot} stopOpacity={0.6} />
                  <Stop offset={1} stopColor={WARNA_ADEGAN.sorot} stopOpacity={0} />
                </LinearGradient>
                <RadialGradient
                  id="genangan-motor"
                  cx={200}
                  cy={89}
                  r={60}
                  gradientUnits="userSpaceOnUse"
                >
                  <Stop offset={0} stopColor={WARNA_ADEGAN.sorot} stopOpacity={0.32} />
                  <Stop offset={1} stopColor={WARNA_ADEGAN.sorot} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Path d="M116 41 L272 10 L272 90 L116 48 Z" fill="url(#sorot-motor)" />
              <Ellipse cx={200} cy={89} rx={64} ry={6} fill="url(#genangan-motor)" />
            </Svg>
          </Animated.View>

          <Animated.View testID="motor-mesin" style={gayaMesin}>
            <RiderArt
              lebar={LEBAR_MOTOR}
              warna={WARNA_ADEGAN.garisMotor}
              isi={WARNA_ADEGAN.isiKotak}
              isiRoda={WARNA_ADEGAN.isiRoda}
              lampuDepan={WARNA_ADEGAN.lampuDepan}
              jarakRoda={nilai.geser}
              kepala={nilai.kepala}
              jari={nilai.jari}
              lengan={lengan}
              tangan={tangan}
              badan={badan}
            />
          </Animated.View>

          <Animated.View testID="motor-kabur" style={[StyleSheet.absoluteFill, gayaKabur]}>
            {PUSAT_KABUR.map((pusat) => (
              <View
                key={pusat.x}
                style={{
                  position: 'absolute',
                  left: pusat.x - JARI_KABUR,
                  top: pusat.y - JARI_KABUR,
                  width: JARI_KABUR * 2,
                  height: JARI_KABUR * 2,
                  borderRadius: JARI_KABUR,
                  backgroundColor: WARNA_ADEGAN.kabur,
                  opacity: 0.25,
                }}
              />
            ))}
          </Animated.View>

          <Animated.View testID="motor-lampu-rem" style={[gayaKotak(KOTAK_REM), gayaRem]}>
            <Svg
              width={KOTAK_REM.lebar * SKALA}
              height={KOTAK_REM.tinggi * SKALA}
              viewBox={kotakSvg(KOTAK_REM)}
            >
              <Defs>
                <RadialGradient
                  id="rem-motor"
                  cx={17}
                  cy={40}
                  r={24}
                  gradientUnits="userSpaceOnUse"
                >
                  <Stop offset={0} stopColor={WARNA_ADEGAN.lampuRem} stopOpacity={0.9} />
                  <Stop offset={1} stopColor={WARNA_ADEGAN.lampuRem} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={17} cy={40} r={24} fill="url(#rem-motor)" />
              <Circle cx={17} cy={40} r={2.6} fill={WARNA_ADEGAN.titikRem} />
            </Svg>
          </Animated.View>

          <Animated.View testID="motor-percik" style={[gayaKotak(KOTAK_PERCIK), gayaPercik]}>
            <Svg
              width={KOTAK_PERCIK.lebar * SKALA}
              height={KOTAK_PERCIK.tinggi * SKALA}
              viewBox={kotakSvg(KOTAK_PERCIK)}
            >
              <Defs>
                <RadialGradient
                  id="percik-motor"
                  cx={124}
                  cy={88}
                  r={26}
                  gradientUnits="userSpaceOnUse"
                >
                  <Stop offset={0} stopColor={WARNA_ADEGAN.percikTengah} stopOpacity={1} />
                  <Stop offset={0.3} stopColor={WARNA_ADEGAN.percikTepi} stopOpacity={0.9} />
                  <Stop offset={1} stopColor={WARNA_ADEGAN.percikLuar} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={124} cy={88} r={26} fill="url(#percik-motor)" />
            </Svg>
          </Animated.View>

          {BUTIR_DEBU.map((butir, index) => (
            <ButirDebuView
              key={`debu-${index}`}
              testID={`debu-${index}`}
              butir={butir}
              tampak={nilai.debuTampak[index % 2]}
              sebar={nilai.debuSebar[index % 2]}
            />
          ))}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

interface ButirDebuViewProps {
  testID: string;
  butir: ButirDebu;
  tampak: SharedValue<number>;
  sebar: SharedValue<number>;
}

/** Satu butir debu yang terbang ke luar lalu mengecil. */
function ButirDebuView({ testID, butir, tampak, sebar }: ButirDebuViewProps): React.JSX.Element {
  const jari = butir.r * SKALA;
  const geserX = butir.dx * SKALA;
  const geserY = butir.dy * SKALA;

  const gaya = useAnimatedStyle(() => ({
    opacity: tampak.value,
    transform: [
      { translateX: geserX * sebar.value },
      { translateY: geserY * sebar.value },
      { scale: 0.5 + 1.7 * sebar.value },
    ],
  }));

  return (
    <Animated.View
      testID={testID}
      style={[
        {
          position: 'absolute',
          left: butir.x * SKALA - jari,
          top: (butir.y + ATAS_VIEW_BOX) * SKALA - jari,
          width: jari * 2,
          height: jari * 2,
          borderRadius: jari,
          backgroundColor: WARNA_ADEGAN.debu,
        },
        gaya,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  akar: {
    position: 'absolute',
  },
});
