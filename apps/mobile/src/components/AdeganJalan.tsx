/**
 * Adegan jalan di dasar lembar status.
 *
 * Adegan ini adalah hiasan: motor pelan bergerak dari titik awal ke rumah
 * sesuai langkah order, dan garis biru menunjukkan jalan yang sudah dilalui.
 * Semuanya dekoratif, jadi disembunyikan dari pembaca layar.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { motion, space, type } from '../theme/tokens';
import {
  geserRider,
  geserTujuan,
  panjangGarisBiru,
  TEPI,
  TINGGI_BARIS,
  UKURAN_RIDER_ADEGAN,
} from './hitunganAdegan';
import { JALUR_RUMAH } from './IlustrasiKirim';
import { RiderArt, UKURAN_RIDER } from './RiderArt';
import { ANGGUK_RIDER, deretTitik, standardEasing } from './motion/presets';
import { useLambai } from './motion/useLambai';

/** Langkah order yang bisa digambar di adegan ini. */
export type LangkahAdegan = 1 | 2 | 3 | 4;

/** Tebal rel, sama seperti rel di lembar konfirmasi. */
const TEBAL_REL = 3 * UKURAN_RIDER.skala;
/** Letak rel di baris, dihitung dari dasar roda. */
const TINGGI_REL = UKURAN_RIDER_ADEGAN.dasarRodaY - TEBAL_REL / 2;
/** Diameter titik awal jalan. */
const DIAMETER_TITIK = 8;
/** Tebal garis gambar rumah. */
const TEBAL_RUMAH = 4;
/**
 * Lebar kotak gambar rumah di adegan.
 *
 * Kotaknya lebih longgar dari gambar rumahnya, supaya garis yang tebal di
 * pinggir gambar tidak terpotong.
 */
const LEBAR_GAMBAR_RUMAH = 38;
/** Tinggi kotak gambar rumah di adegan. */
const TINGGI_GAMBAR_RUMAH = 44;
/** Kiri kotak gambar rumah di dalam viewBox. */
const KIRI_GAMBAR_RUMAH = 114;
/** Atas kotak gambar rumah di dalam viewBox. */
const ATAS_GAMBAR_RUMAH = 56;
/**
 * Jarak dasar gambar rumah ke dasar roda.
 *
 * Garis dasar rumah ada di dalam viewBox, jadi jaraknya dipakai buat
 * menaruh gambar supaya garisnya tepat di garis tengah rel.
 */
const JARAK_ATAS_RUMAH = 42;
/**
 * Sisa jarak tepi untuk gambar rumah.
 *
 * Kotak gambarnya lebih longgar dari gambar rumahnya, jadi sisanya mengurangi
 * jarak tepi, supaya gambar rumahnya tetap di tempat yang sama.
 */
const SISA_TEPI_RUMAH = 2;
/** Lama motor muncul dari pinggir layar. */
const DURASI_HADIR = 900;
/** Lama motor berjalan ke posisi barunya. */
const DURASI_TUJUAN = 700;
/** Selisih posisi yang masih dianggap motor sudah sampai. */
const TOLERANSI_TIBA = 0.5;
/** Slogan di bawah adegan. */
const SLOGAN = 'Sinyal boleh hilang, order tetap jalan';

export interface AdeganJalanProps {
  /** Langkah order sekarang. */
  langkah: LangkahAdegan;
  /** Kemajuan adegan masuk ke layar, nol sampai satu. */
  kemajuan: SharedValue<number>;
  /** True kalau lambaian motor boleh jalan. */
  aktifLambai: boolean;
}

export function AdeganJalan({
  langkah,
  kemajuan,
  aktifLambai,
}: AdeganJalanProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();
  const [lebar, setLebar] = useState(0);
  const [tiba, setTiba] = useState(false);

  /** True kalau nilai akhir motor sudah pernah dipasang sekali. */
  const sudahDipasang = useRef(false);

  /** Satu kalau motor sudah boleh kelihatan. */
  const hadir = useSharedValue(langkah >= 2 ? 1 : 0);
  /** Posisi akhir motor untuk langkah sekarang. */
  const tujuan = useSharedValue(geserTujuan(langkah, 0));
  /** Kemiringan motor waktu berhenti di tempat. */
  const condong = useSharedValue(0);
  /** True kalau motor sudah sampai ke posisinya. */
  const sudahTiba = useSharedValue(false);

  /**
   * Menaruh motor di posisi akhirnya tanpa gerak.
   *
   * Pemakaiannya bukan buat animasi, tapi buat menempatkan motor sekaligus
   * di hadir dan di tujuan.
   */
  const taruhLangsung = useCallback(
    (lebarBaru: number) => {
      hadir.value = langkah >= 2 ? 1 : 0;
      tujuan.value = geserTujuan(langkah, lebarBaru);
    },
    [langkah, hadir, tujuan],
  );

  /**
   * Mengukur adegan, lalu menempatkan motor untuk pertama kali.
   *
   * Penempatan pertama dilakukan di sini, bukan di efek, supaya motor sudah
   * kelihatan di tempat yang benar pada render yang sama.
   */
  const ukur = useCallback(
    (event: LayoutChangeEvent) => {
      const lebarBaru = event.nativeEvent.layout.width;
      setLebar(lebarBaru);
      if (sudahDipasang.current) return;
      taruhLangsung(lebarBaru);
    },
    [taruhLangsung],
  );

  /**
   * Nilai akhir motor mengikuti langkah dan lebar adegan.
   *
   * Waktu pertama diukur, nilainya langsung dipasang tanpa gerak, supaya
   * motor tidak melompat dari tempat yang salah.
   */
  useEffect(() => {
    if (lebar <= 0) return;
    const targetHadir = langkah >= 2 ? 1 : 0;
    const targetTujuan = geserTujuan(langkah, lebar);

    if (!sudahDipasang.current) {
      sudahDipasang.current = true;
      taruhLangsung(lebar);
      return;
    }

    if (kurangiGerak) {
      hadir.value = targetHadir;
      tujuan.value = targetTujuan;
      return;
    }

    if (hadir.value !== targetHadir) {
      hadir.value = withTiming(targetHadir, {
        duration: DURASI_HADIR,
        easing: standardEasing,
      });
    }
    tujuan.value = withTiming(targetTujuan, {
      duration: DURASI_TUJUAN,
      easing: standardEasing,
    });
  }, [lebar, langkah, kurangiGerak, hadir, tujuan, taruhLangsung]);

  const geser = useDerivedValue<number>(() =>
    geserRider(kemajuan.value * hadir.value, tujuan.value),
  );

  const gayaGaris = useAnimatedStyle(() => ({
    width: panjangGarisBiru(geser.value),
  }));

  const tandaiTiba = useCallback((nilai: boolean) => {
    setTiba(nilai);
  }, []);

  /**
   * Motor dicatat sampai kalau posisinya sudah dekat dengan tujuannya.
   *
   * Syaratnya baru berlaku kalau adegannya sudah diukur, jadi motor tidak
   * mengangguk sebelum posisinya diketahui.
   *
   * Waktu pertama kali sampai, motornya dicatat sebagai tiba, dan anggukannya
   * dijalankan dari sisi JS. Waktu sudah tidak jadi, catatan itu dihapus.
   */
  useAnimatedReaction(
    () => {
      'worklet';
      const target = geserTujuan(langkah, lebar);
      return (
        lebar > 0 &&
        langkah >= 2 &&
        Math.abs(geser.value - target) < TOLERANSI_TIBA
      );
    },
    (sudah) => {
      'worklet';
      if (sudah && !sudahTiba.value) {
        sudahTiba.value = true;
        runOnJS(tandaiTiba)(true);
      } else if (!sudah && sudahTiba.value) {
        sudahTiba.value = false;
        runOnJS(tandaiTiba)(false);
      }
    },
    [langkah, lebar],
  );

  /**
   * Motor mengangguk sekali setelah sampai di tempatnya.
   *
   * deretTitik bukan worklet, jadi angguknya dijalankan dari sisi JS, bukan
   * dari reaksi yang jalan di jalur UI.
   */
  useEffect(() => {
    if (!tiba || kurangiGerak) return;
    condong.value = deretTitik(
      ANGGUK_RIDER,
      motion.duration.angguk,
      standardEasing,
    );
  }, [tiba, kurangiGerak, condong]);

  const { lengan, tangan, badan } = useLambai(
    tiba && langkah === 4 && aktifLambai,
    2,
  );

  return (
    // Adegan ini cuma hiasan, jadi disembunyikan dari pembaca layar.
    <View
      testID="adegan-jalan"
      onLayout={ukur}
      style={styles.wadah}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.baris}>
        <View
          testID="rel-adegan"
          style={[styles.rel, { top: TINGGI_REL, backgroundColor: colors.rail }]}
        />
        <View
          testID="titik-adegan"
          style={[
            styles.titik,
            {
              top: UKURAN_RIDER_ADEGAN.dasarRodaY - DIAMETER_TITIK / 2,
              backgroundColor: colors.info,
            },
          ]}
        />
        <Animated.View
          testID="garis-biru-adegan"
          style={[
            styles.garis,
            { top: TINGGI_REL, backgroundColor: colors.info },
            gayaGaris,
          ]}
        />
        <Svg
          testID="rumah-adegan"
          width={LEBAR_GAMBAR_RUMAH}
          height={TINGGI_GAMBAR_RUMAH}
          viewBox={`${KIRI_GAMBAR_RUMAH} ${ATAS_GAMBAR_RUMAH} ${LEBAR_GAMBAR_RUMAH} ${TINGGI_GAMBAR_RUMAH}`}
          fill="none"
          style={[
            styles.rumah,
            { top: UKURAN_RIDER_ADEGAN.dasarRodaY - JARAK_ATAS_RUMAH },
          ]}
        >
          <Path
            d={JALUR_RUMAH}
            stroke={colors.textMuted}
            strokeWidth={TEBAL_RUMAH}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
        {/*
         * Motor dipasang sejak render pertama, jadi perubahan posisi
         * setelah lebar terukur selalu sampai ke view yang sudah ada.
         */}
        <View style={styles.motor}>
          <RiderArt
            geser={geser}
            lebar={UKURAN_RIDER_ADEGAN.lebar}
            lengan={lengan}
            tangan={tangan}
            badan={badan}
            condong={condong}
          />
        </View>
      </View>
      <Text testID="slogan-adegan" style={[styles.slogan, { color: colors.textSubtle }]}>
        {SLOGAN}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wadah: {},
  baris: {
    height: TINGGI_BARIS,
    overflow: 'hidden',
  },
  rel: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: TEBAL_REL,
    borderRadius: TEBAL_REL / 2,
  },
  titik: {
    position: 'absolute',
    left: TEPI,
    width: DIAMETER_TITIK,
    height: DIAMETER_TITIK,
    borderRadius: DIAMETER_TITIK / 2,
  },
  garis: {
    position: 'absolute',
    left: TEPI,
    height: TEBAL_REL,
    borderRadius: TEBAL_REL / 2,
  },
  rumah: {
    position: 'absolute',
    right: TEPI - SISA_TEPI_RUMAH,
  },
  motor: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  slogan: {
    ...type.bodySm,
    textAlign: 'center',
    marginTop: space[2],
  },
});
