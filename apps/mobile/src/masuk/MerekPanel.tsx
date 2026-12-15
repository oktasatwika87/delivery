/**
 * Merek M Delivery di tengah layar Masuk.
 *
 * Isinya logo yang digambar sedikit demi sedikit, helm yang jatuh dari atas,
 * halo di belakangnya, nama yang naik dan bisa berkilau, lalu kalimatnya.
 */

import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Logo } from '../theme/Logo';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamily, space, type } from '../theme/tokens';
import {
  ayunEasing,
  bolakBalikEasing,
  exitEasing,
  standardEasing,
} from '../components/motion/presets';
import {
  HELM_JATUH,
  KILAU_NAMA,
  SUKSES_MASUK,
  kurvaJatuh,
  kurvaPudar,
  type JadwalMerek,
} from './jadwalAdegan';
import { NamaKilau } from './NamaKilau';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Opasitas halo saat diam. */
const HALO_DIAM = 0.35;

/** Nilai bersama yang dipakai merek panel. */
export interface NilaiMerek {
  /** Seberapa logo sudah tergambar, nol sampai satu. */
  logo: SharedValue<number>;
  /** Seberapa huruf M sudah tergambar, nol sampai satu. */
  gambarM: SharedValue<number>;
  /** Geser vertikal tali dan helm dalam dp, negatif ke atas. */
  helmTurun: SharedValue<number>;
  /** Opasitas tali dan helm, nol sampai satu. */
  helmTampak: SharedValue<number>;
  /** Sudut ayunan helm dalam derajat. */
  ayun: SharedValue<number>;
  /** Opasitas halo di belakang logo. */
  halo: SharedValue<number>;
  /** Seberapa nama sudah naik, nol sampai satu. */
  nama: SharedValue<number>;
  /** Opasitas kalimat, nol sampai satu. */
  kalimat: SharedValue<number>;
  /** Seberapa pita kilau menyapu, nol sampai satu. */
  kilau: SharedValue<number>;
  /** Seberapa merek menghilang, nol sampai satu. */
  hilang: SharedValue<number>;
}

/**
 * Nilai dan gerakan merek panel.
 *
 * Keadaannya ikut waktu layar, jadi saat layar dibuka langsung mereknya sudah
 * tampil, dan saat belum tampil semuanya masih tersembunyi.
 */
export function useMerekPanel(tampil: boolean): {
  nilai: NilaiMerek;
  muncul: (jadwal: JadwalMerek) => void;
  kilau: (jeda: number) => void;
  aturKalimat: (tampil: boolean, durasi?: number) => void;
  sembunyikan: () => void;
} {
  const logo = useSharedValue(tampil ? 1 : 0);
  const gambarM = useSharedValue(tampil ? 1 : 0);
  const helmTurun = useSharedValue(tampil ? 0 : -90);
  const helmTampak = useSharedValue(tampil ? 1 : 0);
  const ayun = useSharedValue(tampil ? 0 : -30);
  const halo = useSharedValue(tampil ? HALO_DIAM : 0);
  const nama = useSharedValue(tampil ? 1 : 0);
  const kalimat = useSharedValue(tampil ? 1 : 0);
  const nilaiKilau = useSharedValue(0);
  const hilang = useSharedValue(0);

  const nilai = useMemo(
    () => ({
      logo,
      gambarM,
      helmTurun,
      helmTampak,
      ayun,
      halo,
      nama,
      kalimat,
      kilau: nilaiKilau,
      hilang,
    }),
    [
      logo,
      gambarM,
      helmTurun,
      helmTampak,
      ayun,
      halo,
      nama,
      kalimat,
      nilaiKilau,
      hilang,
    ],
  );

  const muncul = useCallback(
    (jadwal: JadwalMerek) => {
      logo.value = withDelay(
        jadwal.logo.jeda,
        withTiming(1, { duration: jadwal.logo.durasi, easing: kurvaPudar }),
      );
      gambarM.value = withDelay(
        jadwal.gambarM.jeda,
        withTiming(1, { duration: jadwal.gambarM.durasi, easing: standardEasing }),
      );

      const jedaHelm = jadwal.helm;
      const durasiJatuh = (HELM_JATUH.ayun[0].persen * HELM_JATUH.durasi) / 100;
      helmTurun.value = withSequence(
        withTiming(-90, { duration: 0 }),
        withDelay(
          jedaHelm,
          withTiming(0, { duration: durasiJatuh, easing: kurvaJatuh }),
        ),
      );
      helmTampak.value = withSequence(
        withTiming(0, { duration: 0 }),
        withDelay(
          jedaHelm,
          withTiming(1, { duration: durasiJatuh, easing: kurvaJatuh }),
        ),
      );
      const ayunBagian = HELM_JATUH.ayun.map((titik, index) => {
        const sebelumnya = index === 0 ? 0 : HELM_JATUH.ayun[index - 1].persen;
        const durasi = ((titik.persen - sebelumnya) * HELM_JATUH.durasi) / 100;
        const easing = index === 0 ? kurvaJatuh : ayunEasing;
        return withTiming(titik.nilai, { duration: durasi, easing });
      });
      ayun.value = withSequence(
        withTiming(-30, { duration: 0 }),
        withDelay(jedaHelm, withSequence(...ayunBagian)),
      );

      halo.value = withDelay(
        jadwal.halo.jeda,
        withTiming(HALO_DIAM, { duration: jadwal.halo.durasi, easing: kurvaPudar }),
      );
      nama.value = withDelay(
        jadwal.nama.jeda,
        withTiming(1, { duration: jadwal.nama.durasi, easing: standardEasing }),
      );
      kalimat.value = withDelay(
        jadwal.kalimat.jeda,
        withTiming(1, { duration: jadwal.kalimat.durasi, easing: kurvaPudar }),
      );
    },
    [logo, gambarM, helmTurun, helmTampak, ayun, halo, nama, kalimat],
  );

  const kilau = useCallback(
    (jeda: number) => {
      nilai.kilau.value = withSequence(
        withTiming(0, { duration: 0 }),
        withDelay(
          jeda,
          withTiming(1, { duration: KILAU_NAMA.durasi, easing: bolakBalikEasing }),
        ),
      );
    },
    [nilai],
  );

  /**
   * Kalimat ditampilkan atau disembunyikan.
   *
   * Kalau durasinya nol, kalimatnya langsung berubah, dipakai waktu gerakan
   * dikurangi. Selain itu kalimatnya pudar selama durasi itu.
   */
  const aturKalimat = useCallback(
    (tampilKalimat: boolean, durasi = 0) => {
      cancelAnimation(kalimat);
      if (durasi === 0) {
        kalimat.value = tampilKalimat ? 1 : 0;
        return;
      }
      kalimat.value = withTiming(tampilKalimat ? 1 : 0, {
        duration: durasi,
        easing: kurvaPudar,
      });
    },
    [kalimat],
  );

  /**
   * Merek dan kalimatnya menghilang.
   *
   * Dipakai waktu masuk berhasil, jadi mereknya sudah pudar sebelum
   * pemandangan meredup.
   */
  const sembunyikan = useCallback(() => {
    hilang.value = withDelay(
      SUKSES_MASUK.merek.jeda,
      withTiming(1, {
        duration: SUKSES_MASUK.merek.durasi,
        easing: exitEasing,
      }),
    );
  }, [hilang]);

  return useMemo(
    () => ({ nilai, muncul, kilau, aturKalimat, sembunyikan }),
    [nilai, muncul, kilau, aturKalimat, sembunyikan],
  );
}

export interface MerekPanelProps {
  /** Nilai dan gerakan merek. */
  nilai: NilaiMerek;
  /** Lebar panel, sama dengan lebar layar. */
  lebar: number;
  /** Letak atas panel di layar. */
  atas: number;
}

/**
 * Merek di tengah layar.
 *
 * Logo berada di atas, halo di belakangnya, nama dan kalimatnya di bawahnya.
 */
export function MerekPanel({ nilai, lebar, atas }: MerekPanelProps): React.JSX.Element {
  const { colors } = useTheme();

  const gayaHalo = useAnimatedStyle(() => ({ opacity: nilai.halo.value }));
  const gayaLogo = useAnimatedStyle(() => ({ opacity: nilai.logo.value }));
  const gayaKalimat = useAnimatedStyle(() => ({
    opacity: nilai.kalimat.value,
    transform: [{ translateY: (1 - nilai.kalimat.value) * 8 }],
  }));
  const gayaHilang = useAnimatedStyle(() => ({
    opacity: 1 - nilai.hilang.value,
    transform: [
      { translateY: -8 * nilai.hilang.value },
      { scale: 1 - 0.03 * nilai.hilang.value },
    ],
  }));

  return (
    <Animated.View
      testID="merek-panel"
      style={[styles.akar, { top: atas, width: lebar, height: 200 }, gayaHilang]}
      pointerEvents="none"
    >
      <Animated.View
        testID="halo-merek"
        style={[
          styles.halo,
          { left: lebar / 2 - 110, top: -38, width: 220, height: 220 },
          gayaHalo,
        ]}
      >
        <Svg width={220} height={220} viewBox="0 0 220 220">
          <Defs>
            <RadialGradient
              id="halo-merek"
              cx={110}
              cy={110}
              r={110}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset={0} stopColor={WARNA_ADEGAN.halo} stopOpacity={0.6} />
              <Stop offset={0.55} stopColor={WARNA_ADEGAN.halo} stopOpacity={0.2} />
              <Stop offset={1} stopColor={WARNA_ADEGAN.halo} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={110} cy={110} r={110} fill="url(#halo-merek)" />
        </Svg>
      </Animated.View>

      <Animated.View
        testID="logo-merek"
        style={[styles.logo, { top: 36 }, gayaLogo]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Logo
          height={72}
          ayun={nilai.ayun}
          gambarM={nilai.gambarM}
          helmTurun={nilai.helmTurun}
          helmTampak={nilai.helmTampak}
        />
      </Animated.View>

      <View testID="nama-merek" style={[styles.nama, { top: 118, width: lebar, height: 34 }]}>
        <NamaKilau lebar={lebar} naik={nilai.nama} kilau={nilai.kilau} />
      </View>

      <Animated.View
        testID="kalimat-merek"
        style={[styles.kalimat, { top: 158 }, gayaKalimat]}
      >
        <Text style={[styles.teks, { color: colors.textSubtle }]}>
          {'Sinyal\u00A0boleh\u00A0hilang, '}
          <Text style={[styles.teks, { color: colors.text, fontFamily: fontFamily.semibold }]}>
            {'order\u00A0tetap\u00A0jalan'}
          </Text>
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  akar: {
    position: 'absolute',
    left: 0,
  },
  halo: {
    position: 'absolute',
  },
  logo: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  nama: {
    position: 'absolute',
    left: 0,
  },
  kalimat: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: space[6],
  },
  teks: {
    ...type.bodyMd,
    textAlign: 'center',
  },
});
