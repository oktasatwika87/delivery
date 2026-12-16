/**
 * Merek M Delivery di tengah layar Masuk.
 *
 * Isinya logo yang digambar sedikit demi sedikit, helm yang jatuh dari atas,
 * halo di belakangnya, cincin dan percikan cahaya di tempat helm, nama yang
 * naik dan bisa berkilau, lalu kalimatnya.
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
import Svg, { Circle, Defs, Line, RadialGradient, Stop } from 'react-native-svg';

import { Logo } from '../theme/Logo';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamily, space, type } from '../theme/tokens';
import {
  ayunEasing,
  bolakBalikEasing,
  deretTitik,
  exitEasing,
  standardEasing,
} from '../components/motion/presets';
import {
  HELM_JATUH,
  KILAU_NAMA,
  MOMEN_PEMBUKA,
  PEMBUKA,
  SUKSES_MASUK,
  TITIK_CINCIN_SKALA,
  TITIK_CINCIN_TAMPAK,
  TITIK_HALO_SKALA,
  TITIK_HALO_TAMPAK,
  TITIK_PIJAR_SKALA,
  TITIK_PIJAR_TAMPAK,
  kurvaJatuh,
  kurvaPudar,
  type JadwalMerek,
} from './jadwalAdegan';
import { NamaKilau } from './NamaKilau';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Opasitas halo saat diam. */
const HALO_DIAM = 0.35;
/** Jarak tempat helm dari tengah layar. */
const OFFSET_HELM = 17;
/** Letak tempat helm dari atas merek. */
const ATAS_HELM = 88;
/** Ukuran cincin cahaya yang pertama. */
const UKURAN_CINCIN_PERTAMA = 23;
/** Ukuran cincin cahaya yang kedua. */
const UKURAN_CINCIN_KEDUA = 22;
/** Ukuran percikan cahaya. */
const UKURAN_PIJAR = 60;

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
  /** Skala halo waktu helm menghantam logo. */
  haloSkala: SharedValue<number>;
  /** Opasitas cincin cahaya di tempat helm, ganjil lalu genap. */
  cincinTampak: SharedValue<number>[];
  /** Skala cincin cahaya di tempat helm, ganjil lalu genap. */
  cincinSkala: SharedValue<number>[];
  /** Opasitas percikan cahaya di tempat helm. */
  pijarTampak: SharedValue<number>;
  /** Skala percikan cahaya di tempat helm. */
  pijarSkala: SharedValue<number>;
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
  hantam: () => void;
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
  const haloSkala = useSharedValue(1);
  const cincinTampakGanjil = useSharedValue(0);
  const cincinTampakGenap = useSharedValue(0);
  const cincinSkalaGanjil = useSharedValue(0.3);
  const cincinSkalaGenap = useSharedValue(0.3);
  const pijarTampak = useSharedValue(0);
  const pijarSkala = useSharedValue(0.4);
  const nama = useSharedValue(tampil ? 1 : 0);
  const kalimat = useSharedValue(tampil ? 1 : 0);
  const nilaiKilau = useSharedValue(0);
  const hilang = useSharedValue(0);

  const cincinTampak = useMemo(
    () => [cincinTampakGanjil, cincinTampakGenap],
    [cincinTampakGanjil, cincinTampakGenap],
  );
  const cincinSkala = useMemo(
    () => [cincinSkalaGanjil, cincinSkalaGenap],
    [cincinSkalaGanjil, cincinSkalaGenap],
  );

  const nilai = useMemo(
    () => ({
      logo,
      gambarM,
      helmTurun,
      helmTampak,
      ayun,
      halo,
      haloSkala,
      cincinTampak,
      cincinSkala,
      pijarTampak,
      pijarSkala,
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
      haloSkala,
      cincinTampak,
      cincinSkala,
      pijarTampak,
      pijarSkala,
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

  /**
   * Helm menghantam logo.
   *
   * Dipanggil sesudah `muncul`, jadi halo yang tadinya cuma pudar masuk
   * diganti halo yang meledak lalu diam. Cincin dan percikannya muncul di
   * tempat helm.
   */
  const hantam = useCallback(() => {
    halo.value = withDelay(
      PEMBUKA.halo.jeda,
      deretTitik(TITIK_HALO_TAMPAK, PEMBUKA.halo.durasi, kurvaPudar),
    );
    haloSkala.value = withDelay(
      PEMBUKA.halo.jeda,
      deretTitik(TITIK_HALO_SKALA, PEMBUKA.halo.durasi, kurvaPudar),
    );
    cincinTampakGanjil.value = withDelay(
      MOMEN_PEMBUKA.cincin[0].jeda,
      deretTitik(TITIK_CINCIN_TAMPAK, MOMEN_PEMBUKA.cincin[0].durasi, standardEasing),
    );
    cincinSkalaGanjil.value = withDelay(
      MOMEN_PEMBUKA.cincin[0].jeda,
      deretTitik(TITIK_CINCIN_SKALA, MOMEN_PEMBUKA.cincin[0].durasi, standardEasing),
    );
    cincinTampakGenap.value = withDelay(
      MOMEN_PEMBUKA.cincin[1].jeda,
      deretTitik(TITIK_CINCIN_TAMPAK, MOMEN_PEMBUKA.cincin[1].durasi, standardEasing),
    );
    cincinSkalaGenap.value = withDelay(
      MOMEN_PEMBUKA.cincin[1].jeda,
      deretTitik(TITIK_CINCIN_SKALA, MOMEN_PEMBUKA.cincin[1].durasi, standardEasing),
    );
    pijarTampak.value = withDelay(
      MOMEN_PEMBUKA.pijar.jeda,
      deretTitik(TITIK_PIJAR_TAMPAK, MOMEN_PEMBUKA.pijar.durasi, kurvaPudar),
    );
    pijarSkala.value = withDelay(
      MOMEN_PEMBUKA.pijar.jeda,
      deretTitik(TITIK_PIJAR_SKALA, MOMEN_PEMBUKA.pijar.durasi, kurvaPudar),
    );
  }, [
    halo,
    haloSkala,
    cincinTampakGanjil,
    cincinSkalaGanjil,
    cincinTampakGenap,
    cincinSkalaGenap,
    pijarTampak,
    pijarSkala,
  ]);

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
    () => ({ nilai, muncul, hantam, kilau, aturKalimat, sembunyikan }),
    [nilai, muncul, hantam, kilau, aturKalimat, sembunyikan],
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

  const gayaHalo = useAnimatedStyle(() => ({
    opacity: nilai.halo.value,
    transform: [{ scale: nilai.haloSkala.value }],
  }));
  const gayaCincinPertama = useAnimatedStyle(() => ({
    opacity: nilai.cincinTampak[0].value,
    transform: [{ scale: nilai.cincinSkala[0].value }],
  }));
  const gayaCincinKedua = useAnimatedStyle(() => ({
    opacity: nilai.cincinTampak[1].value,
    transform: [{ scale: nilai.cincinSkala[1].value }],
  }));
  const gayaPijar = useAnimatedStyle(() => ({
    opacity: nilai.pijarTampak.value,
    transform: [{ scale: nilai.pijarSkala.value }],
  }));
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

      <Animated.View
        testID="cincin-0"
        style={[
          styles.cincin,
          {
            left: lebar / 2 + OFFSET_HELM - UKURAN_CINCIN_PERTAMA / 2,
            top: ATAS_HELM - UKURAN_CINCIN_PERTAMA / 2,
            width: UKURAN_CINCIN_PERTAMA,
            height: UKURAN_CINCIN_PERTAMA,
            borderWidth: 3,
            borderRadius: 11.5,
            borderColor: WARNA_ADEGAN.cincinHangat,
          },
          gayaCincinPertama,
        ]}
      />

      <Animated.View
        testID="cincin-1"
        style={[
          styles.cincin,
          {
            left: lebar / 2 + OFFSET_HELM - UKURAN_CINCIN_KEDUA / 2,
            top: ATAS_HELM - UKURAN_CINCIN_KEDUA / 2,
            width: UKURAN_CINCIN_KEDUA,
            height: UKURAN_CINCIN_KEDUA,
            borderWidth: 2,
            borderRadius: 11,
            borderColor: WARNA_ADEGAN.cincinDingin,
          },
          gayaCincinKedua,
        ]}
      />

      <Animated.View
        testID="pijar-merek"
        style={[
          styles.pijar,
          {
            left: lebar / 2 + OFFSET_HELM - UKURAN_PIJAR / 2,
            top: ATAS_HELM - UKURAN_PIJAR / 2,
            width: UKURAN_PIJAR,
            height: UKURAN_PIJAR,
          },
          gayaPijar,
        ]}
      >
        <Svg width={UKURAN_PIJAR} height={UKURAN_PIJAR} viewBox="-30 -30 60 60">
          <Line
            x1={0}
            y1={-16}
            x2={0}
            y2={-26}
            stroke={WARNA_ADEGAN.pijar}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Line
            x1={14}
            y1={-8}
            x2={23}
            y2={-13}
            stroke={WARNA_ADEGAN.pijar}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Line
            x1={14}
            y1={8}
            x2={23}
            y2={13}
            stroke={WARNA_ADEGAN.pijar}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Line
            x1={-14}
            y1={-8}
            x2={-23}
            y2={-13}
            stroke={WARNA_ADEGAN.pijar}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Line
            x1={-14}
            y1={8}
            x2={-23}
            y2={13}
            stroke={WARNA_ADEGAN.pijar}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Line
            x1={0}
            y1={16}
            x2={0}
            y2={26}
            stroke={WARNA_ADEGAN.pijar}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </Svg>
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
  // Cincin digambar pakai garis tepi View, bukan svg, karena gambar svg jadi
  // buram waktu diperbesar enam kali.
  cincin: {
    position: 'absolute',
  },
  pijar: {
    position: 'absolute',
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
