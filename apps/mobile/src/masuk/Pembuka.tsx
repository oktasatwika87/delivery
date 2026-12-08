/**
 * Pembuka saat app dibuka.
 *
 * Pembuka ini muncul sekali setiap app dibuka: versi penuh kalau belum ada
 * sesi, versi pendek kalau sesinya masih ada. Isinya baru dipasang setelah
 * ukuran layar pertama diketahui, karena letak gambar dan panjang garis biru
 * dihitung dari lebar layar itu.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StatusBar, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { RiderArt, ukuranRider } from '../components/RiderArt';
import {
  ANGGUK_RIDER,
  deretTitik,
  exitEasing,
  motorEasing,
  standardEasing,
} from '../components/motion/presets';
import { Logo } from '../theme/Logo';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamily, motion, space, type } from '../theme/tokens';
import {
  JADWAL_PEMBUKA_PENDEK,
  JADWAL_PEMBUKA_PENUH,
  JADWAL_PERGANTIAN,
  LAMA_PEMBUKA_DIAM,
} from './jadwalMasuk';

/** Lebar gambar pengendara di pembuka. */
const LEBAR_RIDER = 176;
/** Jarak pengendara dari tepi layar saat datang dan saat pergi. */
const JARAK_TEPI = 32;
/** Tebal garis jalan. */
const TEBAL_GARIS = 3;
/** Tinggi logo di pembuka. */
const TINGGI_LOGO = 129;
/** Kenaikan nama sebelum masuk tempatnya. */
const NAIK_NAMA = 25;

/** Cara pembuka tampil. */
export type ModePembuka = 'penuh' | 'pendek';

/** Tempat gambar, garis, dan teks di pembuka. */
export interface TataPembuka {
  /** Jarak gambar pengendara dari tepi kiri layar. */
  kiri: number;
  /** Geseran pengendara saat datang dari luar kiri. */
  geserDatang: number;
  /** Geseran pengendara saat pergi ke kanan. */
  geserPergi: number;
  /** Panjang garis biru, dari tepi kiri sampai bawah roda depan. */
  lebarBiru: number;
  /** Tempat garis jalan, supaya garisnya berpusat di dasar roda. */
  atasGaris: number;
}

/**
 * Menghitung tempat gambar, garis, dan teks di pembuka.
 *
 * Semuanya dihitung dari lebar layar, jadi gambarnya selalu di tengah dan
 * garis birunya selalu sampai bawah roda depan.
 */
export function tataPembuka(lebar: number): TataPembuka {
  const ukuran = ukuranRider(LEBAR_RIDER);
  const kiri = (lebar - LEBAR_RIDER) / 2;
  return {
    kiri,
    geserDatang: -(kiri + LEBAR_RIDER + JARAK_TEPI),
    geserPergi: lebar - kiri + JARAK_TEPI,
    lebarBiru: kiri + ukuran.ujungRodaDepanX,
    atasGaris: ukuran.dasarRodaY - TEBAL_GARIS / 2,
  };
}

export interface PembukaProps {
  /** Cara pembuka tampil. */
  mode: ModePembuka;
  /** Dipanggil setelah pembuka selesai. */
  onSelesai: () => void;
}

/**
 * Pembuka saat app dibuka.
 */
export function Pembuka({ mode, onSelesai }: PembukaProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();

  // Mode dibaca sekali, jadi perubahan mode setelah app terbuka tidak
  // mengganti isi pembuka yang sedang jalan.
  const [modeAwal] = useState(mode);
  const [lebar, setLebar] = useState<number | null>(null);

  // Fungsi selesai disimpan di ref, jadi App boleh memberi fungsi baru
  // setiap kali digambar.
  const onSelesaiRef = useRef(onSelesai);
  const timerSelesai = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onSelesaiRef.current = onSelesai;
  });

  /** Pakai ukuran layar pertama saja, jadi tata letaknya tidak berubah-ubah. */
  const padaLayout = (event: LayoutChangeEvent): void => {
    const { width } = event.nativeEvent.layout;
    setLebar((sebelumnya) => (sebelumnya !== null ? sebelumnya : width));
  };

  // Satu timer selesai, dimulai setelah lebar diketahui.
  useEffect(() => {
    if (lebar === null) {
      return undefined;
    }

    const lama = kurangiGerak
      ? LAMA_PEMBUKA_DIAM[modeAwal]
      : modeAwal === 'pendek'
        ? JADWAL_PEMBUKA_PENDEK.selesai
        : JADWAL_PEMBUKA_PENUH.pergantian + JADWAL_PERGANTIAN.selesai;

    timerSelesai.current = setTimeout(() => {
      onSelesaiRef.current();
    }, lama);

    return () => {
      if (timerSelesai.current !== null) {
        clearTimeout(timerSelesai.current);
        timerSelesai.current = null;
      }
    };
  }, [kurangiGerak, lebar, modeAwal]);

  return (
    <View
      testID="pembuka"
      style={[styles.layar, { backgroundColor: colors.bg }]}
      onLayout={padaLayout}
    >
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />

      {lebar === null ? null : kurangiGerak ? (
        <LogoNama sebentar={false} />
      ) : modeAwal === 'pendek' ? (
        <LogoNama sebentar={true} />
      ) : (
        <PembukaPenuh lebar={lebar} />
      )}
    </View>
  );
}

interface PembukaPenuhProps {
  /** Lebar layar. */
  lebar: number;
}

/**
 * Pembuka versi penuh: pengendara datang, garis biru tumbuh, nama dan
 * kalimat muncul, lalu pengendara pergi dan garis serta teks menghilang.
 */
function PembukaPenuh({ lebar }: PembukaPenuhProps): React.JSX.Element {
  const { colors } = useTheme();
  const tata = useMemo(() => tataPembuka(lebar), [lebar]);
  const ukuran = useMemo(() => ukuranRider(LEBAR_RIDER), []);

  const geser = useSharedValue(tata.geserDatang);
  const condong = useSharedValue(0);
  const biru = useSharedValue(0);
  const nama = useSharedValue(0);
  const naikNama = useSharedValue(NAIK_NAMA);
  const kalimat = useSharedValue(0);
  const hilangGaris = useSharedValue(0);
  const hilangTeks = useSharedValue(0);

  const timerPergantian = useRef<ReturnType<typeof setTimeout> | null>(null);

  const gayaGaris = useAnimatedStyle(() => ({
    opacity: 1 - hilangGaris.value,
    transform: [
      { translateY: -8 * hilangGaris.value },
      { scale: 1 - 0.03 * hilangGaris.value },
    ],
  }));
  const gayaTeks = useAnimatedStyle(() => ({
    opacity: 1 - hilangTeks.value,
    transform: [
      { translateY: -8 * hilangTeks.value },
      { scale: 1 - 0.03 * hilangTeks.value },
    ],
  }));
  const gayaBiru = useAnimatedStyle(() => ({
    transform: [{ scaleX: biru.value }],
  }));
  const gayaNama = useAnimatedStyle(() => ({
    opacity: nama.value,
    transform: [{ translateY: naikNama.value }],
  }));
  const gayaKalimat = useAnimatedStyle(() => ({
    opacity: kalimat.value,
  }));

  /** Gerak waktu pembuka dipasang. */
  useEffect(() => {
    const J = JADWAL_PEMBUKA_PENUH;

    geser.value = withDelay(
      J.pengendara.jeda,
      withTiming(0, { duration: J.pengendara.durasi, easing: motorEasing }),
    );
    biru.value = withDelay(
      J.pengendara.jeda,
      withTiming(1, { duration: J.pengendara.durasi, easing: motorEasing }),
    );
    condong.value = withDelay(
      J.angguk,
      deretTitik(ANGGUK_RIDER, motion.duration.angguk, standardEasing),
    );
    nama.value = withDelay(
      J.nama.jeda,
      withTiming(1, { duration: J.nama.durasi, easing: standardEasing }),
    );
    naikNama.value = withDelay(
      J.nama.jeda,
      withTiming(0, { duration: J.nama.durasi, easing: standardEasing }),
    );
    kalimat.value = withDelay(
      J.kalimat.jeda,
      withTiming(1, { duration: J.kalimat.durasi, easing: standardEasing }),
    );

    timerPergantian.current = setTimeout(() => {
      const P = JADWAL_PERGANTIAN;
      geser.value = withTiming(tata.geserPergi, {
        duration: P.pengendara.durasi,
        easing: exitEasing,
      });
      hilangTeks.value = withTiming(1, {
        duration: P.teks.durasi,
        easing: exitEasing,
      });
      hilangGaris.value = withDelay(
        P.garis.jeda,
        withTiming(1, { duration: P.garis.durasi, easing: exitEasing }),
      );
    }, J.pergantian);

    return () => {
      if (timerPergantian.current !== null) {
        clearTimeout(timerPergantian.current);
        timerPergantian.current = null;
      }
    };
  }, [biru, condong, geser, hilangGaris, hilangTeks, kalimat, nama, naikNama, tata]);

  return (
    <View style={styles.wadah}>
      <View testID="pembuka-blok" style={{ width: lebar, height: ukuran.tinggi }}>
        <View
          testID="pembuka-pengendara"
          style={[styles.pengendara, { left: tata.kiri }]}
        >
          <RiderArt lebar={LEBAR_RIDER} geser={geser} condong={condong} />
        </View>

        <Animated.View
          testID="pembuka-garis"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.garis,
            { top: tata.atasGaris, width: lebar, height: TEBAL_GARIS },
            gayaGaris,
          ]}
        >
          <View
            testID="pembuka-rel"
            style={[StyleSheet.absoluteFillObject, { backgroundColor: colors.rail }]}
          />
          <Animated.View
            testID="pembuka-biru"
            style={[
              styles.biru,
              { width: tata.lebarBiru, backgroundColor: colors.info },
              gayaBiru,
            ]}
          />
        </Animated.View>
      </View>

      <Animated.View testID="pembuka-teks" style={[styles.teks, gayaTeks]}>
        <Animated.View testID="pembuka-nama" style={[styles.nama, gayaNama]}>
          <Text style={[type.display, { color: colors.text }]}>M Delivery</Text>
        </Animated.View>

        <Animated.View testID="pembuka-kalimat" style={[styles.kalimat, gayaKalimat]}>
          <Text style={[type.bodyMd, { color: colors.textSubtle, textAlign: 'center' }]}>
            Sinyal boleh hilang,{' '}
            <Text style={{ fontFamily: fontFamily.semibold, color: colors.text }}>
              order tetap jalan
            </Text>
          </Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

interface LogoNamaProps {
  /** Logo dan nama pudar masuk lalu pudar keluar. */
  sebentar: boolean;
}

/**
 * Logo dan nama untuk pembuka singkat.
 */
function LogoNama({ sebentar }: LogoNamaProps): React.JSX.Element {
  const { colors } = useTheme();
  const opacity = useSharedValue(sebentar ? 0 : 1);

  const gayaMerek = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  /** Gerak pudar masuk lalu pudar keluar, kalau logo memang sebentar. */
  useEffect(() => {
    if (!sebentar) {
      return;
    }
    const D = JADWAL_PEMBUKA_PENDEK;
    opacity.value = withSequence(
      withTiming(1, { duration: D.muncul.durasi, easing: standardEasing }),
      withDelay(
        D.hilang.jeda - D.muncul.durasi,
        withTiming(0, { duration: D.hilang.durasi, easing: exitEasing }),
      ),
    );
  }, [opacity, sebentar]);

  return (
    <View testID="pembuka-isi" style={styles.isi}>
      <Animated.View testID="pembuka-merek" style={[styles.merek, gayaMerek]}>
        <View
          testID="pembuka-logo"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Logo height={TINGGI_LOGO} />
        </View>
        <Text style={[type.display, { color: colors.text, marginTop: space[5] }]}>
          M Delivery
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layar: {
    flex: 1,
  },
  wadah: {
    flex: 1,
    justifyContent: 'center',
  },
  pengendara: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  garis: {
    position: 'absolute',
    left: 0,
  },
  biru: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: TEBAL_GARIS,
    transformOrigin: 'left',
  },
  teks: {
    alignItems: 'center',
    paddingHorizontal: space[6],
  },
  nama: {
    marginTop: space[5],
  },
  kalimat: {
    marginTop: space[2],
  },
  isi: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[6],
    paddingBottom: space[10],
  },
  merek: {
    alignItems: 'center',
  },
});
