/**
 * Rute langkah order.
 *
 * Menempatkan order di antara empat langkah yang dihubungkan lewat satu rute
 * melengkung. Yang bergerak di sini: riak berdenyut selama order masih
 * mencari driver, garis biru menunjukkan bagian rute yang sudah dilalui, dan
 * motor muncul atau meluncur ke titik langkah yang sedang berjalan.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path, type CircleProps, type PathProps } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { motion, size, stroke, type ThemeColors } from '../theme/tokens';
import { useInitialWindow } from './motion/InitialWindow';
import { useGoyang } from './motion/useGoyang';
import {
  ANGGUK_IKON,
  deretTitik,
  fadeIn,
  fadeOut,
  motorEasing,
  standardEasing,
} from './motion/presets';

/** Langkah order di rute. Null berarti order dibatalkan. */
export type LangkahRute = 1 | 2 | 3 | 4 | null;

/**
 * Keadaan motor di rute.
 *
 * Posisinya adalah pusat motor dalam piksel lokal di dalam gambar rute, jadi
 * caller bisa memakai posisi itu di tempat lain.
 */
export interface KeadaanMotor {
  /** Posisi mendatar pusat motor. */
  x: number;
  /** Posisi vertikal pusat motor. */
  y: number;
  /** Sudut miring motor, dalam derajat. */
  miring: number;
  /** Sudut angguk ikon motor, dalam derajat. */
  angguk: number;
  /** Kenaikan ikon motor dari goyang, dalam dp. */
  goyangNaik: number;
  /** Sudut miring ikon motor dari goyang, dalam derajat. */
  goyangSudut: number;
}

interface Titik {
  x: number;
  y: number;
}

/** Ukuran gambar dalam satuan viewBox. */
const LEBAR_VB = 360;
const TINGGI_VB = 88;

/** Empat titik rute, dari awal sampai akhir. */
const TITIK: Titik[] = [
  { x: 45, y: 52 },
  { x: 135, y: 32 },
  { x: 225, y: 60 },
  { x: 315, y: 38 },
];

/** Tiga lengkung kubik, masing-masing dari satu titik ke titik berikutnya. */
const LENGKUNG: Titik[][] = [
  [TITIK[0], { x: 80, y: 52 }, { x: 100, y: 30 }, TITIK[1]],
  [TITIK[1], { x: 172, y: 34 }, { x: 190, y: 62 }, TITIK[2]],
  [TITIK[2], { x: 260, y: 58 }, { x: 280, y: 36 }, TITIK[3]],
];

/** Jumlah potong garis lurus per lengkung saat panjangnya dihitung. */
const POTONG = 64;

/** Titik pada lengkung kubik untuk nilai t tertentu. */
function titikKubik(
  awal: Titik,
  kendali1: Titik,
  kendali2: Titik,
  akhir: Titik,
  t: number,
): Titik {
  'worklet';
  const u = 1 - t;
  return {
    x:
      u * u * u * awal.x +
      3 * u * u * t * kendali1.x +
      3 * u * t * t * kendali2.x +
      t * t * t * akhir.x,
    y:
      u * u * u * awal.y +
      3 * u * u * t * kendali1.y +
      3 * u * t * t * kendali2.y +
      t * t * t * akhir.y,
  };
}

/**
 * Panjang kumulatif tiap sampel per lengkung.
 *
 * Tabel ini dihitung sekali saat modul dimuat, jadi cari titik pada jarak
 * tertentu tidak perlu menghitung ulang.
 */
const PANJANG_SAMPEL: number[][] = LENGKUNG.map((lengkung) => {
  const daftar: number[] = [0];
  let total = 0;
  let sebelumnya = titikKubik(
    lengkung[0],
    lengkung[1],
    lengkung[2],
    lengkung[3],
    0,
  );
  for (let i = 1; i <= POTONG; i += 1) {
    const sekarang = titikKubik(
      lengkung[0],
      lengkung[1],
      lengkung[2],
      lengkung[3],
      i / POTONG,
    );
    total += Math.hypot(sekarang.x - sebelumnya.x, sekarang.y - sebelumnya.y);
    daftar.push(total);
    sebelumnya = sekarang;
  }
  return daftar;
});

/** Panjang tiap lengkung, diambil dari tabel panjang kumulatif. */
export const PANJANG_LENGKUNG = PANJANG_SAMPEL.map(
  (daftar) => daftar[daftar.length - 1],
);

/** Panjang dari titik pertama sampai tiap titik berikutnya. */
export const PANJANG_SAMPAI = PANJANG_LENGKUNG.reduce<number[]>(
  (daftar, panjang) => {
    const sebelumnya = daftar.length === 0 ? 0 : daftar[daftar.length - 1];
    return [...daftar, sebelumnya + panjang];
  },
  [],
);

/** Panjang seluruh rute. */
export const PANJANG_TOTAL = PANJANG_SAMPAI[PANJANG_SAMPAI.length - 1];

/** Jalur rute, dibangun dari data lengkung. */
export const JALUR = `M${TITIK[0].x} ${TITIK[0].y} ${LENGKUNG.map(
  (lengkung) =>
    `C${lengkung[1].x} ${lengkung[1].y} ${lengkung[2].x} ${lengkung[2].y} ${lengkung[3].x} ${lengkung[3].y}`,
).join(' ')}`;

/** Diameter motor, tidak ikut skala gambar. */
const UKURAN_MOTOR = 36;
/** Jari-jari titik langkah. */
const RADIUS_TITIK = 7;
/** Tebal tepi titik langkah. */
const TEBAL_TITIK = 3;
/** Titik tempat riak berdenyut selama order masih mencari driver. */
const TITIK_RIAK = TITIK[3];
/** Jari-jari riak diam, dipakai kalau gerakan dikurangi. */
const RADIUS_RIAK = [15, 24];
/** Transparansi riak diam, dipakai kalau gerakan dikurangi. */
const OPASITAS_RIAK = [0.5, 0.22];
/** Jari-jari riak saat denyutannya mulai. */
const RIAK_AWAL = 7;
/** Selisih jari-jari riak antara awal dan akhir denyutan. */
const RIAK_SELISIH = 21;
/** Transparansi riak paling awal. */
const RIAK_OPASITAS = 0.5;
/** Lama satu denyutan riak. */
const SIKLUS_RIAK = 1400;
/** Jeda cincin kedua, biar denyutannya tidak serempak. */
const JEDA_RIAK = 700;
/** Transparansi cahaya motor saat paling terang. */
const CAHAYA_TERANG = 0.6;
/** Tambahan ukuran cahaya motor. */
const CAHAYA_SKALA = 0.8;
/** Lama cahaya motor menyala. */
const DURASI_CAHAYA = 700;
/** Batas miring motor, supaya motor tidak miring terlalu jauh. */
const BATAS_SUDUT = 15;
/** Jeda motor mulai datang ke titik langkah yang sedang berjalan. */
const JEDA_DATANG = 150;
/** Jeda goyang setelah motor berhenti bergerak. */
const JEDA_GOYANG = 70;

/** Lingkaran riak yang bisa dianimasikan. */
const LingkaranRiak = Animated.createAnimatedComponent(Circle);
/** Jalur progres yang bisa dianimasikan. */
const JalurProgres = Animated.createAnimatedComponent(Path);

/** Jenis gerak rute ketika langkah order berubah. */
export type JenisGerak = 'muncul' | 'kembali' | 'langsung' | 'luncur';

/**
 * Menentukan jenis gerak dari perubahan langkah.
 *
 * 'muncul' kalau order yang tadinya belum ada driver sekarang punya driver,
 * atau lompat dari langkah dua ke empat. 'kembali' kalau order balik ke
 * langkah satu, jadi sedang mencari driver lagi. 'luncur' kalau motor meluncur
 * dari satu titik ke titik berikutnya. Sisanya berubah langsung saja tanpa
 * gerak.
 */
export function jenisGerakRute(lama: LangkahRute, baru: LangkahRute): JenisGerak {
  if (lama === baru) return 'langsung';
  if (lama === null || baru === null) return 'langsung';
  if (baru === 1) return 'kembali';
  if (lama === 1) return 'muncul';
  if (lama === 2 && baru === 4) return 'muncul';
  if (baru === lama + 1) return 'luncur';
  return 'langsung';
}

/**
 * Posisi motor di lengkung ke-k.
 *
 * Nomor lengkung k dari 0 sampai 2, dan t dari 0 sampai 1. Di t 0
 * motor masih di awal lengkung, di t 1 sudah di titik akhirnya.
 */
export function posisiMotor(k: number, t: number): Titik {
  'worklet';
  const lengkung = LENGKUNG[k];
  return titikKubik(lengkung[0], lengkung[1], lengkung[2], lengkung[3], t);
}

/**
 * Titik pada rute pada jarak tertentu dari titik pertama.
 *
 * Jarak diukur sepanjang rute, jadi motor yang datang mengikuti panjang
 * rute, bukan kelengkungnya. Jarak dijepit supaya motor tidak keluar dari rute.
 */
export function titikPadaJarak(d: number): Titik {
  'worklet';
  const jarak = Math.min(PANJANG_TOTAL, Math.max(0, d));

  // Cari lengkung yang memuat jarak ini.
  let nomor = 0;
  while (nomor < PANJANG_SAMPAI.length && jarak > PANJANG_SAMPAI[nomor]) {
    nomor += 1;
  }
  if (nomor >= PANJANG_SAMPAI.length) {
    nomor = PANJANG_SAMPAI.length - 1;
  }

  const lengkung = LENGKUNG[nomor];

  // Ujung lengkung, jadi titiknya persis di titik langkah.
  if (jarak >= PANJANG_SAMPAI[nomor]) {
    return titikKubik(lengkung[0], lengkung[1], lengkung[2], lengkung[3], 1);
  }

  // Cari dua sampel yang memuat jarak ini, lalu interpolasi t di antaranya.
  const awal = nomor === 0 ? 0 : PANJANG_SAMPAI[nomor - 1];
  const daftar = PANJANG_SAMPEL[nomor];
  const lokal = jarak - awal;
  let indeks = 0;
  while (indeks < POTONG - 1 && daftar[indeks + 1] < lokal) {
    indeks += 1;
  }
  const panjangSegmen = daftar[indeks + 1] - daftar[indeks];
  const rasio =
    panjangSegmen > 0 ? (lokal - daftar[indeks]) / panjangSegmen : 0;
  const t = Math.min(1, Math.max(0, (indeks + rasio) / POTONG));

  return titikKubik(lengkung[0], lengkung[1], lengkung[2], lengkung[3], t);
}

/**
 * Arah motor di lengkung ke-k, dalam derajat.
 *
 * Arahnya diambil dari garis singgung lengkung, dibatasi 15 derajat supaya
 * motor tidak miring terlalu jauh, lalu dikali sinus supaya motor tegak di
 * awal dan di akhir lintasan.
 */
export function sudutMotor(k: number, t: number): number {
  'worklet';
  const lengkung = LENGKUNG[k];
  const awal = lengkung[0];
  const kendali1 = lengkung[1];
  const kendali2 = lengkung[2];
  const akhir = lengkung[3];
  const u = 1 - t;
  const dx =
    3 * u * u * (kendali1.x - awal.x) +
    6 * u * t * (kendali2.x - kendali1.x) +
    3 * t * t * (akhir.x - kendali2.x);
  const dy =
    3 * u * u * (kendali1.y - awal.y) +
    6 * u * t * (kendali2.y - kendali1.y) +
    3 * t * t * (akhir.y - kendali2.y);
  const sudut = (Math.atan2(dy, dx) * 180) / Math.PI;
  const dibatasi = Math.min(BATAS_SUDUT, Math.max(-BATAS_SUDUT, sudut));
  return dibatasi * Math.sin(Math.PI * t);
}

/**
 * Posisi dan kemiringan motor di rute.
 *
 * Fungsi ini dipakai gaya motor dan juga reaksi yang menulis keadaan motor,
 * jadi keduanya selalu memakai angka yang sama.
 */
export function posisiMotorRute(
  ikutProgres: SharedValue<number>,
  panjang: SharedValue<number>,
  kurva: SharedValue<number>,
  t: SharedValue<number>,
  skala: number,
): { x: number; y: number; miring: number } {
  'worklet';
  let titik: Titik;
  let miring: number;
  if (ikutProgres.value === 1) {
    titik = titikPadaJarak(panjang.value);
    miring = 0;
  } else {
    const nomorKurva = kurva.value;
    titik = posisiMotor(nomorKurva, t.value);
    miring = Math.round(sudutMotor(nomorKurva, t.value) * 100) / 100;
  }
  return { x: titik.x * skala, y: titik.y * skala, miring };
}

/**
 * Panjang garis progres yang diam untuk suatu langkah.
 *
 * Langkah satu dan order yang dibatalkan belum punya progres, jadi
 * panjangnya nol.
 */
function panjangDiam(langkah: LangkahRute): number {
  if (langkah === null || langkah < 2) return 0;
  return PANJANG_SAMPAI[langkah - 2];
}

/**
 * Nomor lengkung yang dilalui motor untuk suatu langkah.
 *
 * Langkah dua sampai empat punya lengkung, jadi nomornya langkah dikurangi
 * dua. Langkah lainnya motor tidak digambar.
 */
function kurvaMotorAwal(langkah: LangkahRute): number {
  if (langkah === null || langkah < 2) return 0;
  return langkah - 2;
}

/**
 * Transparansi cahaya motor.
 *
 * Cahaya mulai dan selesai dengan tidak terlihat, jadi yang kelihatan hanya
 * bagian tengah denyutannya.
 */
export function opasitasCahaya(c: number): number {
  'worklet';
  if (c <= 0 || c >= 1) return 0;
  return CAHAYA_TERANG * (1 - c);
}

/** Ukuran cahaya motor, dikali skala denyutannya. */
export function skalaCahaya(c: number): number {
  'worklet';
  return 1 + CAHAYA_SKALA * c;
}

/**
 * Sudut miring ikon motor, dalam derajat.
 *
 * Angguk digabung dengan miring dari goyang, jadi ikonnya bisa miring dua
 * arah sekaligus.
 */
export function sudutIkonMotor(angguk: number, sudut: number): string {
  'worklet';
  return `${angguk + sudut}deg`;
}

export interface TrackRouteProps {
  /** Langkah order sekarang. Null berarti order dibatalkan. */
  langkah: LangkahRute;
  /** True kalau motor harus goyang, dipakai selama order dalam perjalanan. */
  goyang?: boolean;
  /**
   * True kalau riak harus berdenyut.
   *
   * Riak berhenti saat layar tertutup layar lain atau aplikasi di latar,
   * jadi tidak ada denyutan tanpa yang melihat.
   */
  denyut?: boolean;
  /**
   * Jeda sebelum motor datang ke titik langkah.
   *
   * Dipakai kalau motornya perlu menunggu, misalnya menunggu wadahnya masuk
   * lebih dulu.
   */
  jedaDatang?: number;
  /**
   * True kalau cahaya motor menyala setelah motornya datang.
   *
   * Cahaya ini menandai motor yang baru sampai, sama seperti cahaya sesudah
   * motor meluncur ke titik berikutnya.
   */
  cahayaDatang?: boolean;
  /**
   * Keadaan motor ditulis ke sini.
   *
   * Dipakai supaya badge motor di bar app bisa mengikuti posisi motor yang
   * sedang di rute.
   */
  keluaranMotor?: SharedValue<KeadaanMotor>;
  /** Opasitas badge motor di rute, bawaannya satu. */
  opasitasMotor?: SharedValue<number>;
}

/**
 * Warna isi dan tepi satu titik langkah.
 *
 * Titik yang sudah dilewati warnanya biru, titik yang belum dilewati warnanya
 * gelap, kecuali titik terakhir yang tepinya tetap biru.
 */
function warnaTitik(
  nomor: number,
  langkah: LangkahRute,
  colors: ThemeColors,
): { fill: string; stroke: string } {
  if (langkah === null) {
    return nomor === 1
      ? { fill: colors.info, stroke: colors.info }
      : { fill: colors.header, stroke: colors.rail };
  }
  if (nomor <= langkah) {
    return { fill: colors.info, stroke: colors.info };
  }
  if (nomor === 4) {
    return { fill: colors.header, stroke: colors.info };
  }
  return { fill: colors.header, stroke: colors.rail };
}

/**
 * Satu cincin riak yang berdenyut.
 *
 * Cincin ini penanda order yang masih menunggu driver, jadi ia tetap berdenyut
 * sejak langkah pertama tampil, termasuk di dalam jendela awal.
 *
 * Kalau cincinnya diam, denyutannya dibatalkan dan cincinnya digambar diam
 * dengan ukuran tetap.
 */
function Riak({
  urutan,
  warna,
  diam,
}: {
  urutan: number;
  warna: string;
  /** True kalau cincinnya diam, jadi tidak berdenyut. */
  diam: boolean;
}): React.JSX.Element {
  const fase = useSharedValue(0);

  const props = useAnimatedProps<CircleProps>(
    () =>
      diam
        ? { r: RADIUS_RIAK[urutan], opacity: OPASITAS_RIAK[urutan] }
        : {
            r: RIAK_AWAL + RIAK_SELISIH * (1 - (1 - fase.value) * (1 - fase.value)),
            opacity: RIAK_OPASITAS * (1 - fase.value),
          },
    [diam, urutan],
  );

  useEffect(() => {
    if (diam) return undefined;

    const denyut = withRepeat(
      withTiming(1, { duration: SIKLUS_RIAK, easing: Easing.linear }),
      -1,
      false,
    );
    fase.value = urutan === 0 ? denyut : withDelay(JEDA_RIAK, denyut);

    return () => {
      cancelAnimation(fase);
    };
  }, [diam, fase, urutan]);

  return (
    <LingkaranRiak
      animatedProps={props}
      cx={TITIK_RIAK.x}
      cy={TITIK_RIAK.y}
      fill="none"
      stroke={warna}
      strokeWidth={stroke.ring}
    />
  );
}

/**
 * Cahaya yang menyala di sekitar motor.
 *
 * Cahaya ini digambar di belakang motor, jadi motor tetap terbaca.
 */
function CahayaMotor({
  kiri,
  atas,
  nilai,
}: {
  kiri: number;
  atas: number;
  nilai: SharedValue<number>;
}): React.JSX.Element {
  const { colors } = useTheme();

  const gaya = useAnimatedStyle(() => ({
    opacity: opasitasCahaya(nilai.value),
    transform: [{ scale: skalaCahaya(nilai.value) }],
  }));

  return (
    <Animated.View
      testID="cahaya-rute"
      pointerEvents="none"
      style={[
        styles.cahaya,
        { left: kiri, top: atas, borderColor: colors.info, borderWidth: stroke.ring },
        gaya,
      ]}
    />
  );
}

interface MotorRuteProps {
  /** Skala gambar, yaitu lebar dibagi lebar viewBox. */
  skala: number;
  /** Nomor lengkung yang dilalui motor. */
  kurva: SharedValue<number>;
  /** Posisi motor di lengkung, 1 kalau motor sudah diam di titik. */
  t: SharedValue<number>;
  /** Panjang progres yang sudah ditempuh. */
  panjang: SharedValue<number>;
  /** 1 kalau motor mengikuti ujung progres, bukan lengkung. */
  ikutProgres: SharedValue<number>;
  /** Sudut angguk ikon motor, dalam derajat. */
  angguk: SharedValue<number>;
  /** Kenaikan ikon motor dari goyang, dalam dp. */
  naik: SharedValue<number>;
  /** Sudut miring ikon motor dari goyang, dalam derajat. */
  sudut: SharedValue<number>;
  /** Opasitas badge motor, jadi motor bisa memudar. */
  opasitas: SharedValue<number>;
  /** True kalau motor ini baru masuk, jadi pakai gerak pudar. */
  masuk: boolean;
  /** True kalau motor ini keluar, jadi pakai gerak pudar. */
  keluar: boolean;
  /** Warna isi motor. */
  warna: string;
}

/**
 * Motor di rute.
 *
 * Komponen ini baru dipasang sesudah lebar diukur, jadi gaya awalnya
 * dihitung dari skala yang benar.
 */
function MotorRute({
  skala,
  kurva,
  t,
  panjang,
  ikutProgres,
  angguk,
  naik,
  sudut,
  opasitas,
  masuk,
  keluar,
  warna,
}: MotorRuteProps): React.JSX.Element {
  const { colors } = useTheme();

  /**
   * Gaya motor: posisi dan kemiringannya mengikuti lengkung yang dilalui.
   *
   * Motor diam di t 1, jadi posisinya tepat di titik langkah dan tegak.
   * Selama motor datang, posisinya mengikuti ujung progres dan tetap tegak.
   */
  const gaya = useAnimatedStyle(() => {
    'worklet';
    const posisi = posisiMotorRute(ikutProgres, panjang, kurva, t, skala);
    return {
      opacity: opasitas.value,
      transform: [
        { translateX: posisi.x - UKURAN_MOTOR / 2 },
        { translateY: posisi.y - UKURAN_MOTOR / 2 },
        { rotate: `${posisi.miring}deg` },
      ],
    };
  }, [skala]);

  /**
   * Gaya ikon motor.
   *
   * Ikonnya dikedipkan sendiri, jadi motor bisa mengangguk tanpa ikut miring
   * mengikuti lengkung. Goyang menambahkannya naik dan miring.
   */
  const gayaIkon = useAnimatedStyle(() => ({
    transform: [
      { translateY: naik.value },
      { rotate: sudutIkonMotor(angguk.value, sudut.value) },
    ],
  }));

  return (
    // Gerak pudar masuk dan keluar dipegang view luar supaya tidak berebut
    // opacity dengan gaya motor.
    <Animated.View
      testID="pudar-motor-rute"
      entering={
        masuk ? fadeIn(motion.duration.drawLine - motion.duration.fadeIn) : undefined
      }
      exiting={keluar ? fadeOut() : undefined}
      pointerEvents="box-none"
      style={styles.motorPudar}
    >
      <Animated.View
        testID="motor-rute"
        style={[
          styles.motor,
          {
            backgroundColor: warna,
          },
          gaya,
        ]}
      >
        <Animated.View testID="ikon-motor" style={gayaIkon}>
          <Icon name="two_wheeler" size={size.iconMd} color={colors.onInfoFill} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** Riwayat perubahan langkah, dipakai untuk menentukan jenis geraknya. */
interface RiwayatGerak {
  /** Langkah sebelum perubahan. */
  lama: LangkahRute;
  /** Langkah sesudah perubahan. */
  baru: LangkahRute;
  /** Jenis gerak dari perubahan itu. */
  jenis: JenisGerak;
  /** True kalau geraknya boleh jalan waktu perubahan itu terjadi. */
  boleh: boolean;
  /** Nomor motor, naik setiap kali motor baru masuk. */
  nomorMotor: number;
  /** True kalau motor yang baru masuk pakai gerak pudar. */
  motorMasuk: boolean;
}

export function TrackRoute({
  langkah,
  goyang = false,
  denyut = true,
  jedaDatang = JEDA_DATANG,
  cahayaDatang = false,
  keluaranMotor,
  opasitasMotor,
}: TrackRouteProps): React.JSX.Element {
  const { colors } = useTheme();
  const [lebar, setLebar] = useState(0);
  const dalamJendela = useInitialWindow();
  const kurangiGerak = useReducedMotion();

  /** Keadaan motor yang ditulis kalau pemanggil tidak meminta keadaan itu. */
  const keadaanLokal = useSharedValue<KeadaanMotor>({
    x: 0,
    y: 0,
    miring: 0,
    angguk: 0,
    goyangNaik: 0,
    goyangSudut: 0,
  });
  /** Opasitas motor kalau pemanggil tidak menetapkannya. */
  const opasitasLokal = useSharedValue(1);
  /** Keadaan motor yang ditulis, sesuai permintaan pemanggil. */
  const targetMotor = keluaranMotor ?? keadaanLokal;
  /** Opasitas motor yang dipakai badge motor rute. */
  const opasitas = opasitasMotor ?? opasitasLokal;

  /**
   * True kalau motor harus datang dari titik awal ke titik langkah.
   *
   * Putusan ini diambil di render pertama, jadi motor datang sekali saja
   * waktu layar dibuka.
   */
  const [akanDatang] = useState(
    () => langkah !== null && langkah >= 2 && !kurangiGerak,
  );

  // Panjang progres diawali nol kalau motor datang, supaya tidak ada
  // bingkai yang sudah menunjukkan progres penuh.
  const panjang = useSharedValue(akanDatang ? 0 : panjangDiam(langkah));
  const cahaya = useSharedValue(1);
  const [riwayat, setRiwayat] = useState<RiwayatGerak>({
    lama: langkah,
    baru: langkah,
    jenis: 'langsung',
    boleh: false,
    nomorMotor: 0,
    motorMasuk: false,
  });
  /**
   * Nomor lengkung yang dilalui motor.
   *
   * Lengkung dan t berganti bersamaan di efek. Sampai efek jalan, motor
   * masih di ujung lengkung lama, yang sama dengan awal lengkung baru, jadi
   * tidak loncat.
   */
  const kurvaMotor = useSharedValue(kurvaMotorAwal(langkah));
  /** Posisi motor di lengkung, 1 kalau motor sudah diam di titik. */
  const tMotor = useSharedValue(1);
  /** 1 kalau motor mengikuti ujung progres, dipakai waktu motor datang. */
  const ikutProgres = useSharedValue(0);
  /** Sudut angguk ikon motor, dalam derajat. */
  const angguk = useSharedValue(0);

  /** True kalau motor sedang digambar, jadi goyangnya boleh jalan. */
  const adaMotor = langkah !== null && langkah >= 2;
  /**
   * Jeda sebelum goyang mulai.
   *
   * Nilainya nol kalau goyang tidak aktif, jadi goyangnya langsung jalan
   * begitu aktif.
   */
  const [jedaGoyang, setJedaGoyang] = useState(0);
  const { naik, sudut } = useGoyang(goyang && adaMotor, jedaGoyang);

  /** True kalau gerak datang sudah dimulai, jadi jalan sekali saja. */
  const datangMulai = useRef(false);
  /** True kalau gerak datang sedang jalan. */
  const datangJalan = useRef(false);
  /**
   * Menandai gerak datang sudah selesai.
   *
   * Fungsi ini dipanggil dari UI thread, jadi penandaan refnya harus lewat
   * runOnJS.
   */
  const selesaiDatang = useCallback(() => {
    datangJalan.current = false;
  }, []);
  /**
   * Waktu motor selesai bergerak, dipakai untuk menjeda goyang.
   *
   * Nilainya waktu selesai, dihitung dari waktu sekarang ditambah sisa
   * durasi gerak yang baru dimulai. Nol berarti tidak ada gerak motor.
   */
  const selesaiMotor = useRef(0);

  /**
   * Motor datang dari titik awal ke titik langkah yang sedang berjalan.
   *
   * Geraknya mulai begitu lebar terukur pertama kali. Selama datang motor
   * mengikuti ujung progres dan tetap tegak, lalu berhenti di titik langkah.
   */
  const mulaiDatang = useCallback(() => {
    const target = panjangDiam(langkah);
    // Kurvanya dihitung di sini, karena callback withTiming jalan di UI
    // thread dan tidak boleh memanggil fungsi biasa.
    const kurvaAkhir = kurvaMotorAwal(langkah);
    datangJalan.current = true;
    ikutProgres.value = 1;
    panjang.value = withDelay(
      jedaDatang,
      withTiming(
        target,
        { duration: motion.duration.motorStep, easing: motorEasing },
        (habis) => {
          if (!habis) return;
          runOnJS(selesaiDatang)();
          ikutProgres.value = 0;
          kurvaMotor.value = kurvaAkhir;
          tMotor.value = 1;
        },
      ),
    );
    // Ikon motor mengangguk begitu motornya beristirahat di titik langkah.
    angguk.value = withDelay(
      jedaDatang + motion.duration.motorStep,
      deretTitik(ANGGUK_IKON, motion.duration.angguk, standardEasing),
    );
    // Cahaya menyala begitu motornya sampai, sama seperti cahaya sesudah
    // motor meluncur ke titik berikutnya.
    if (cahayaDatang) {
      cahaya.value = 0;
      cahaya.value = withDelay(
        jedaDatang + motion.duration.motorStep,
        withTiming(1, { duration: DURASI_CAHAYA, easing: standardEasing }),
      );
    }
    selesaiMotor.current =
      Date.now() +
      jedaDatang +
      motion.duration.motorStep +
      motion.duration.angguk;
  }, [
    cahaya,
    cahayaDatang,
    jedaDatang,
    langkah,
    panjang,
    ikutProgres,
    kurvaMotor,
    tMotor,
    angguk,
    selesaiDatang,
  ]);

  const ukur = useCallback(
    (event: LayoutChangeEvent) => {
      setLebar(event.nativeEvent.layout.width);
      if (!akanDatang || datangMulai.current) return;
      datangMulai.current = true;
      mulaiDatang();
    },
    [akanDatang, mulaiDatang],
  );

  // Gerak boleh jalan kalau layar sudah lama terbuka, gerakan tidak dikurangi,
  // dan gambar sudah diukur. Selama salah satu belum terpenuhi, perubahan
  // langkah langsung saja ke bentuk barunya.
  const bolehGerak = !dalamJendela && !kurangiGerak && lebar > 0;

  // Jenis geraknya dihitung saat render, supaya efek yang menjalankannya
  // selalu memakai perubahan yang baru saja terjadi.
  if (riwayat.baru !== langkah) {
    const jenis = jenisGerakRute(riwayat.baru, langkah);
    // Motor baru hanya masuk kalau geraknya 'muncul' dan geraknya boleh jalan.
    const motorBaru = jenis === 'muncul' && bolehGerak;
    setRiwayat({
      lama: riwayat.baru,
      baru: langkah,
      jenis,
      boleh: bolehGerak,
      nomorMotor: motorBaru ? riwayat.nomorMotor + 1 : riwayat.nomorMotor,
      motorMasuk: motorBaru,
    });
  }

  useEffect(() => {
    const target = panjangDiam(riwayat.baru);
    const berubah = riwayat.lama !== riwayat.baru;

    // Datang yang baru dimulai tidak ditimpa, karena datang yang akan
    // mengatur panjang progresnya sendiri.
    if (akanDatang && !berubah) {
      return;
    }

    // Datang yang masih jalan dibatalkan, lalu aturan perubahan yang berlaku.
    if (datangJalan.current) {
      datangJalan.current = false;
      ikutProgres.value = 0;
      cancelAnimation(panjang);
      selesaiMotor.current = 0;
    }

    kurvaMotor.value = kurvaMotorAwal(riwayat.baru);

    if (!riwayat.boleh || riwayat.jenis === 'langsung') {
      panjang.value = target;
      cahaya.value = 1;
      tMotor.value = 1;
      return;
    }

    if (riwayat.jenis === 'luncur') {
      tMotor.value = 0;
      tMotor.value = withTiming(1, {
        duration: motion.duration.motorStep,
        easing: motorEasing,
      });
      panjang.value = withTiming(target, {
        duration: motion.duration.motorStep,
        easing: motorEasing,
      });
      cahaya.value = 0;
      cahaya.value = withDelay(
        motion.duration.motorStep,
        withTiming(1, { duration: DURASI_CAHAYA, easing: standardEasing }),
      );
      // Ikon motor mengangguk begitu motornya beristirahat di titik baru.
      angguk.value = withDelay(
        motion.duration.motorStep,
        deretTitik(ANGGUK_IKON, motion.duration.angguk, standardEasing),
      );
      selesaiMotor.current =
        Date.now() + motion.duration.motorStep + motion.duration.angguk;
      return;
    }

    if (riwayat.jenis === 'muncul') {
      tMotor.value = 1;
      panjang.value = withTiming(target, {
        duration: motion.duration.drawLine,
        easing: standardEasing,
      });
      cahaya.value = 0;
      cahaya.value = withDelay(
        motion.duration.drawLine,
        withTiming(1, { duration: DURASI_CAHAYA, easing: standardEasing }),
      );
      return;
    }

    panjang.value = withTiming(0, {
      duration: motion.duration.drawLine,
      easing: standardEasing,
    });
    cahaya.value = 1;
    tMotor.value = 1;
  }, [cahaya, kurvaMotor, panjang, riwayat, tMotor, angguk, ikutProgres, akanDatang]);

  // Jeda goyang diambil dari sisa gerak motor yang terakhir dimulai, jadi
  // goyang mulai setelah motornya benar-benar berhenti.
  useEffect(() => {
    if (!goyang || !adaMotor) {
      setJedaGoyang(0);
      return;
    }
    const selesai = selesaiMotor.current;
    const sisa = selesai > 0 ? selesai - Date.now() : 0;
    setJedaGoyang(sisa > 0 ? sisa + JEDA_GOYANG : 0);
  }, [adaMotor, goyang, lebar, riwayat.baru]);

  const propsProgres = useAnimatedProps<PathProps>(() => ({
    strokeDashoffset: PANJANG_TOTAL - panjang.value,
  }));

  const skala = lebar / LEBAR_VB;
  const tinggi = (lebar * TINGGI_VB) / LEBAR_VB;

  /**
   * Keadaan motor ditulis ke nilai pemanggil.
   *
   * Angkanya diambil dari fungsi yang sama dengan gaya motor, jadi posisi
   * motor di rute dan badge motor di bar app tidak pernah berbeda.
   */
  useAnimatedReaction(
    () => {
      'worklet';
      const posisi = posisiMotorRute(ikutProgres, panjang, kurvaMotor, tMotor, skala);
      return {
        x: posisi.x,
        y: posisi.y,
        miring: posisi.miring,
        angguk: angguk.value,
        goyangNaik: naik.value,
        goyangSudut: sudut.value,
      };
    },
    (hasil) => {
      targetMotor.value = hasil;
    },
    [skala],
  );

  const langkahMotor = langkah !== null && langkah >= 2 ? langkah : null;
  const titikMotor = langkahMotor ? TITIK[langkahMotor - 1] : null;
  const motorKiri = titikMotor ? titikMotor.x * skala - UKURAN_MOTOR / 2 : 0;
  const motorAtas = titikMotor ? titikMotor.y * skala - UKURAN_MOTOR / 2 : 0;

  return (
    <View
      testID="rute-status"
      onLayout={ukur}
      style={styles.wadah}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {lebar > 0 ? (
        <>
          <Svg width={lebar} height={tinggi} viewBox={`0 0 ${LEBAR_VB} ${TINGGI_VB}`}>
            <Path
              d={JALUR}
              fill="none"
              stroke={colors.rail}
              strokeWidth={stroke.route}
              strokeLinecap="round"
            />
            <JalurProgres
              testID="progres-rute"
              animatedProps={propsProgres}
              d={JALUR}
              fill="none"
              stroke={colors.info}
              strokeWidth={stroke.route}
              strokeLinecap="round"
              strokeDasharray={[PANJANG_TOTAL, PANJANG_TOTAL]}
            />
            {langkah === 1
              ? RADIUS_RIAK.map((_, urutan) => (
                  <Riak
                    key={`riak-${urutan}`}
                    urutan={urutan}
                    warna={colors.info}
                    diam={kurangiGerak || !denyut}
                  />
                ))
              : null}
            {TITIK.map((titik, urutan) => {
              const warna = warnaTitik(urutan + 1, langkah, colors);
              return (
                <Circle
                  key={`titik-${urutan}`}
                  cx={titik.x}
                  cy={titik.y}
                  r={RADIUS_TITIK}
                  fill={warna.fill}
                  stroke={warna.stroke}
                  strokeWidth={TEBAL_TITIK}
                />
              );
            })}
          </Svg>
          {titikMotor ? (
            <>
              <CahayaMotor kiri={motorKiri} atas={motorAtas} nilai={cahaya} />
              <MotorRute
                key={riwayat.nomorMotor}
                skala={skala}
                kurva={kurvaMotor}
                t={tMotor}
                panjang={panjang}
                ikutProgres={ikutProgres}
                angguk={angguk}
                naik={naik}
                sudut={sudut}
                opasitas={opasitas}
                masuk={riwayat.motorMasuk}
                keluar={bolehGerak}
                warna={colors.info}
              />
            </>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wadah: {
    aspectRatio: LEBAR_VB / TINGGI_VB,
  },
  motor: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: UKURAN_MOTOR,
    height: UKURAN_MOTOR,
    borderRadius: UKURAN_MOTOR / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  motorPudar: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  cahaya: {
    position: 'absolute',
    width: UKURAN_MOTOR,
    height: UKURAN_MOTOR,
    borderRadius: UKURAN_MOTOR / 2,
  },
});
