/**
 * Layar status order untuk customer.
 *
 * Isi order datang dari server dan berubah sendiri kalau ada kabar baru lewat
 * socket. Aturan tampilannya dihitung di customerTrackView, jadi layar ini
 * cuma merangkai: kepala gelap berisi status dan rute, lalu lembar terang
 * berisi rincian order.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent, TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg from 'react-native-svg';
import Animated, {
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import type { Order } from '@delivery/shared';

import { AdeganJalan } from '../components/AdeganJalan';
import { AppBar } from '../components/AppBar';
import { Banner } from '../components/Banner';
import type { BannerAction } from '../components/Banner';
import { Button } from '../components/Button';
import { CashBox } from '../components/CashBox';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { ScreenFrame } from '../components/ScreenFrame';
import { StatusLabel } from '../components/StatusLabel';
import { TrackRoute } from '../components/TrackRoute';
import type { KeadaanMotor, LangkahRute } from '../components/TrackRoute';
import { InitialWindowProvider, useInitialWindow } from '../components/motion/InitialWindow';
import { LatarGradasi } from '../components/LatarGradasi';
import { DrawnStroke } from '../components/motion/DrawnPath';
import {
  deretTitik,
  enterFromBelow,
  exitEasing,
  fadeIn,
  fadeOut,
  geserTinggi,
  masukSkala,
  standardEasing,
  staggerDelay,
} from '../components/motion/presets';
import { useGantiIsi } from '../components/motion/useGantiIsi';
import { kemajuanMasuk } from '../components/hitunganAdegan';
import { formatCurrency } from '../formatCurrency';
import { formatOrderNumber } from '../formatOrderNumber';
import { orderStatusLabel } from '../orderStatusLabel';
import { hapticError } from '../haptics';
import { useNetworkStatus } from '../map/useNetworkStatus';
import { Icon } from '../theme/Icon';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { motion, radius, size, space, stroke, type } from '../theme/tokens';
import { customerTrackView, teksHasilCariDriverLain } from './customerTrackView';
import type { CustomerTrackView } from './customerTrackView';
import { GarisBilah, MotorBilah } from './BilahStatus';
import { RincianRingkas } from './RincianRingkas';
import { StrukRincian } from './StrukRincian';
import { isiStruk } from './isiStruk';
import { JARAK_CIUT, nilaiGulir } from './gerakGulir';
import { useCustomerOrder } from './useCustomerOrder';
import type { AsalPerubahan } from './useCustomerOrder';

/** Titik tengah di baris nama penerima. */
const TITIK_TENGAH = '\u00b7';
/**
 * Tinggi lapisan berwarna kepala di atas isi, supaya pantulan gulir iOS di
 * atas kepala tetap gelap.
 */
const TINGGI_PANTULAN = 1000;
/** Jarak bawah kepala, biar lembar di bawahnya tidak menempel. */
const PADDING_BAWAH_KEPALA = 32;
/** Lebar maksimum judul, supaya tidak kepanjangan di layar lebar. */
const LEBAR_JUDUL = 290;
/** Sisi avatar dan lebar kolom ikon. */
const SISI_IKON = 48;
/** Gerak tinggi wadah judul kepala dan isi lembar saat isinya berubah. */
const GESER_TINGGI = geserTinggi();
/** Judul kepala pudar masuk. */
const MASUK_JUDUL = fadeIn();
/** Isi baris orang pudar masuk. */
const MASUK_ORANG = fadeIn();
/** Tombol chat masuk: pudar masuk sambil membesar dari 0.9 ke 1. */
const MASUK_CHAT = masukSkala();
/** Tombol chat keluar: pudar keluar. */
const KELUAR_CHAT = fadeOut();
/** Baris orang dan garis yang hilang pudar keluar. */
const KELUAR_PUDAR = fadeOut();
/** Skala ikon avatar saat ikonnya berubah. */
const SKALA_IKON_AWAL = 0.6;
/** Jeda sebelum pin alamat jatuh ke tempatnya. */
const JEDA_PIN = 330;
/** Lamanya pin alamat muncul, dalam milidetik. */
const DURASI_PIN_MUNCUL = 253;
/** Jeda sebelum cincin avatar digambar. */
const JEDA_CINCIN = 300;
/** Radius cincin avatar driver, dalam px. */
const RADIUS_CINCIN = 25;
/** Sisi gambar cincin avatar, sedikit lebih besar dari avatarnya. */
const SISI_CINCIN = 52;
/** Jarak cincin dari avatar, biar cincinnya tepat mengelilingi avatar. */
const JARAK_CINCIN = 2;
/** Panjang keliling cincin avatar, dipakai untuk pola putus garisnya. */
const PANJANG_CINCIN = 2 * Math.PI * RADIUS_CINCIN;
/**
 * Jalur cincin avatar, mulai dari atas lalu searah jarum jam.
 *
 * Titik awal di atas, jadi cincinnya kelihatan digambar dari atas.
 */
const JALUR_CINCIN = 'M 26 1 A 25 25 0 0 1 26 51 A 25 25 0 0 1 26 1';
/**
 * Titik waktu pin alamat jatuh.
 *
 * Nilai negatif berarti pin lebih tinggi dari tempatnya, jadi pin turun ke
 * tempatnya dengan sedikit pantulan.
 */
const TITIK_PIN = [
  { persen: 0, nilai: -14 },
  { persen: 55, nilai: 2 },
  { persen: 78, nilai: -1 },
  { persen: 100, nilai: 0 },
];
/** Gerak masuk anak lembar, atau kosong kalau anak itu tidak bergerak. */
type MasukAnak = ReturnType<typeof enterFromBelow> | undefined;
/** Batas sorotan baris orang dari isi barisnya, di atas dan bawah. */
const SOROTAN_ATAS = -8;
/** Batas sorotan baris orang dari isi barisnya, di kiri dan kanan. */
const SOROTAN_SAMPING = -12;
/**
 * Batas aman tahanan tampilan, dalam milidetik.
 *
 * Kalau lembar belum lepas dalam waktu ini, tahanan dilepas juga, supaya
 * layar tidak tertahan selamanya.
 */
export const BATAS_TAHAN_MS = 1000;

/** Empat langkah order, dari order dibuat sampai terkirim. */
const LABEL_LANGKAH = [
  'Order dibuat',
  'Driver ditemukan',
  'Dalam perjalanan',
  'Terkirim',
] as const;

/**
 * Semua kata dari label langkah, satu kata per baris.
 *
 * Dipakai untuk mengukur lebar kata terlebar, jadi tahu apakah label masih
 * muat di kolomnya.
 */
const KATA_LANGKAH = Array.from(
  new Set(LABEL_LANGKAH.flatMap((label) => label.split(' '))),
).join('\n');

/** Keadaan satu label langkah di kepala. */
type StatusLangkah = 'sekarang' | 'selesai' | 'belum';

/** Banner hasil permintaan driver lain. */
interface HasilCari {
  /** Nada banner, ikut dari hasil permintaannya. */
  nada: 'info' | 'danger';
  /** Isi banner. */
  teks: string;
  /** Nomor permintaan, jadi banner baru masuk lagi tiap kali. */
  nomor: number;
}

/**
 * Tampilan yang ditahan selama lembar keluar lewat Ya.
 *
 * Isi layar dibekukan supaya tidak berubah di tengah gerak motor. Order,
 * banner, asal perubahannya, dan banner hasil ikut dibekukan, karena
 * semuanya turun dari isi yang sama.
 */
interface TahanLayar {
  order: Order;
  view: CustomerTrackView;
  asalPerubahan: AsalPerubahan;
  hasilCari: HasilCari | null;
}

/** Gaya huruf tiap keadaan label langkah. */
const GAYA_LABEL: Record<StatusLangkah, TextStyle> = {
  sekarang: type.labelSm,
  selesai: type.bodyXs,
  belum: type.bodyXs,
};

/**
 * Faktor perkecil huruf label langkah.
 *
 * Kalau kata yang terlebar tidak muat di kolomnya, huruf label dikecilkan
 * sesuai faktor ini. Hasilnya dibulatkan ke bawah dua desimal, jadi hurufnya
 * tidak pernah lebih besar dari ukuran aslinya. Selama salah satu ukuran
 * belum diketahui, hurufnya dibiarkan apa adanya.
 */
export function faktorSkalaLabel(
  lebarKolom: number | null,
  lebarKata: number | null,
): number {
  if (lebarKolom === null || lebarKata === null) return 1;
  if (lebarKolom <= 0 || lebarKata <= 0) return 1;
  const faktor = Math.min(1, Math.floor(((lebarKolom - 2) / lebarKata) * 100) / 100);
  return faktor > 0 ? faktor : 1;
}

/** Gaya teks dengan ukuran hurufnya dikecilkan sesuai faktor. */
function gayaTerskala(gaya: TextStyle, faktor: number): TextStyle {
  const skala: TextStyle = {};
  if (gaya.fontSize !== undefined) skala.fontSize = gaya.fontSize * faktor;
  if (gaya.lineHeight !== undefined) skala.lineHeight = gaya.lineHeight * faktor;
  return skala;
}

/**
 * Nilai bersama yang ikut berubah waktu layar digulir.
 *
 * Semuanya dibuat di layar dan diteruskan ke bagian yang memakainya, jadi
 * bar app dan isi layar ikut bergerak dari nilai yang sama.
 */
interface GerakGulir {
  /** Jarak gulir layar. */
  gulir: SharedValue<number>;
  /** Kemajuan badge judul di bar app. */
  pil: SharedValue<number>;
  /** Kemajuan garis bilah status. */
  garis: SharedValue<number>;
  /** Opasitas motor di rute, jadi motor memudar waktu badge bilah muncul. */
  opasitasMotor: SharedValue<number>;
  /** Keadaan motor di rute, dipakai badge motor di bilah. */
  keadaanMotor: SharedValue<KeadaanMotor>;
  /** Posisi rute di dalam isi gulir. */
  ruteY: SharedValue<number>;
  /** Jarak gulir sampai keadaan ciut, diukur dari tinggi lembar status. */
  ciut: SharedValue<number>;
  /** Tinggi area gulir, dipakai menghitung sisa jarak gulir sampai ujung isi. */
  tinggiGulir: SharedValue<number>;
  /** Tinggi isi gulir, dipakai menghitung sisa jarak gulir sampai ujung isi. */
  tinggiIsi: SharedValue<number>;
}

export interface OrderTrackingScreenProps {
  orderId: string;
  /** True kalau layar sedang terlihat, dipakai untuk mengatur ambil ulang. */
  terlihat: boolean;
  onBack: () => void;
  onOpenChat: (roomId: string) => void;
}

/**
 * Keadaan satu label langkah. Kalau order dibatalkan, langkah pertama
 * dianggap sudah lewat, sisanya belum.
 */
function statusLangkah(nomor: number, langkah: LangkahRute): StatusLangkah {
  if (langkah === null) return nomor === 1 ? 'selesai' : 'belum';
  if (nomor < langkah) return 'selesai';
  if (nomor === langkah) return 'sekarang';
  return 'belum';
}

/** Isi layar saat order gagal dimuat. */
function IsiGalat({ onCobaLagi }: { onCobaLagi: () => void }): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <View style={styles.galat}>
      <Text style={[styles.judulGalat, { color: colors.text }]}>Gagal memuat order</Text>
      <Text style={[styles.isiGalat, { color: colors.textMuted }]}>
        Cek koneksi internet Anda lalu coba lagi.
      </Text>
      <Button title="Coba lagi" onPress={onCobaLagi} variant="secondary" size="md" />
    </View>
  );
}

/**
 * Kepala layar: status, judul, rute, dan empat label langkah.
 *
 * Isi kepala memakai tema gelap, jadi teksnya tetap terbaca di atas gradasi
 * kepala yang gelap.
 */
function KepalaStatus({
  order,
  view,
  goyang,
  denyut,
  gerak,
  ukurRute,
}: {
  order: Order;
  view: CustomerTrackView;
  /** True kalau motor di rute harus goyang. */
  goyang: boolean;
  /** True kalau riak di rute harus berdenyut. */
  denyut: boolean;
  /** Nilai bersama yang ikut berubah waktu layar digulir. */
  gerak: GerakGulir;
  /** Penukur posisi rute di dalam isi gulir. */
  ukurRute: (peristiwa: LayoutChangeEvent) => void;
}): React.JSX.Element {
  const { colors } = useTheme();
  const [ukuran, setUkuran] = useState<{ lebar: number; tinggi: number } | null>(null);

  const ukur = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setUkuran((sebelumnya) =>
      sebelumnya !== null &&
      sebelumnya.lebar === width &&
      sebelumnya.tinggi === height
        ? sebelumnya
        : { lebar: width, tinggi: height },
    );
  }, []);

  return (
    <View
      testID="kepala-status"
      onLayout={ukur}
      style={[styles.kepala, { backgroundColor: colors.header }]}
    >
      {ukuran ? (
        <LatarGradasi
          lebar={ukuran.lebar}
          tinggi={ukuran.tinggi}
          warnaAtas={colors.header}
          warnaBawah={colors.headerEnd}
        />
      ) : null}
      <ThemeProvider name="gelap">
        <IsiKepala
          order={order}
          view={view}
          goyang={goyang}
          denyut={denyut}
          gerak={gerak}
          ukurRute={ukurRute}
        />
      </ThemeProvider>
    </View>
  );
}

/**
 * Judul kepala yang sedang pudar keluar.
 *
 * Lapisan ini digambar absolute di atas judul baru, jadi tidak bisa diketuk dan
 * tidak dibaca pembaca layar.
 */
interface JudulLamaProps {
  judul: string;
  /** Nomor pergantian yang sedang ditutup. */
  nomor: number;
  /** Dipanggil saat judul lama selesai pudar. */
  selesai: (nomor: number) => void;
}

function JudulLama({ judul, nomor, selesai }: JudulLamaProps): React.JSX.Element {
  const { colors } = useTheme();
  const opasitas = useSharedValue(1);

  useEffect(() => {
    opasitas.value = withTiming(
      0,
      { duration: motion.duration.fadeOut, easing: exitEasing },
      (habis) => {
        if (habis) {
          runOnJS(selesai)(nomor);
        }
      },
    );
  }, [nomor, opasitas, selesai]);

  const gaya = useAnimatedStyle(() => ({ opacity: opasitas.value }));

  return (
    <Animated.View
      testID="judul-lama"
      style={[styles.judulLama, gaya]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text accessibilityRole="header" style={[styles.judul, { color: colors.text }]}>
        {judul}
      </Text>
    </Animated.View>
  );
}

/** Isi kepala, selalu di dalam bungkus tema gelap. */
function IsiKepala({
  order,
  view,
  goyang,
  denyut,
  gerak,
  ukurRute,
}: {
  order: Order;
  view: CustomerTrackView;
  /** True kalau motor di rute harus goyang. */
  goyang: boolean;
  /** True kalau riak di rute harus berdenyut. */
  denyut: boolean;
  /** Nilai bersama yang ikut berubah waktu layar digulir. */
  gerak: GerakGulir;
  /** Penukur posisi rute di dalam isi gulir. */
  ukurRute: (peristiwa: LayoutChangeEvent) => void;
}): React.JSX.Element {
  const { colors } = useTheme();
  const dalamJendela = useInitialWindow();
  const kurangiGerak = useReducedMotion();
  const ganti = useGantiIsi(view.judul, view.judul);
  /** Lebar kolom label langkah, dipakai untuk mengukur kelayakannya. */
  const [lebarKolom, setLebarKolom] = useState<number | null>(null);
  /** Lebar kata terlebar dari label langkah. */
  const [lebarKata, setLebarKata] = useState<number | null>(null);

  /**
   * Keadaan gerak kepala dari jarak gulir sekarang.
   *
   * Nilainya dipakai bagian status untuk geser dan memudar, jadi rute dan
   * label langkah tetap diam.
   */
  const nilaiKepala = useDerivedValue(() =>
    nilaiGulir(gerak.gulir.value, kurangiGerak, gerak.ruteY.value, gerak.ciut.value),
  );

  const gayaParalaks = useAnimatedStyle(() => ({
    opacity: nilaiKepala.value.judulOpasitas,
    transform: [{ translateY: nilaiKepala.value.judulGeser }],
  }));

  const ukurKolom = useCallback((peristiwa: LayoutChangeEvent) => {
    const lebar = peristiwa.nativeEvent.layout.width;
    setLebarKolom((sebelumnya) => (sebelumnya === lebar ? sebelumnya : lebar));
  }, []);

  const ukurKata = useCallback((peristiwa: LayoutChangeEvent) => {
    const lebar = peristiwa.nativeEvent.layout.width;
    setLebarKata((sebelumnya) => (sebelumnya === lebar ? sebelumnya : lebar));
  }, []);

  const faktor = faktorSkalaLabel(lebarKolom, lebarKata);

  return (
    <>
      <Animated.View
        testID="paralaks-kepala"
        style={[styles.bagianStatus, gayaParalaks]}
        accessibilityLiveRegion="polite"
      >
        <StatusLabel
          status={order.status}
          label={orderStatusLabel(order.status)}
          peran="customer"
        />
        <Animated.View
          testID="wadah-judul"
          style={styles.wadahJudul}
          layout={dalamJendela ? undefined : GESER_TINGGI}
        >
          <Animated.View
            key={ganti.nomor}
            entering={ganti.nomor > 0 ? MASUK_JUDUL : undefined}
            testID="judul-baru"
          >
            <Text accessibilityRole="header" style={[styles.judul, { color: colors.text }]}>
              {view.judul}
            </Text>
          </Animated.View>
          {ganti.lama !== null ? (
            <JudulLama
              key={`lama-${ganti.nomor}`}
              judul={ganti.lama}
              nomor={ganti.nomor}
              selesai={ganti.selesai}
            />
          ) : null}
        </Animated.View>
      </Animated.View>
      <Animated.View
        testID="wadah-rute"
        onLayout={ukurRute}
        style={styles.rute}
        layout={dalamJendela ? undefined : GESER_TINGGI}
      >
        <TrackRoute
          langkah={view.langkah}
          goyang={goyang}
          denyut={denyut}
          keluaranMotor={gerak.keadaanMotor}
          opasitasMotor={gerak.opasitasMotor}
        />
      </Animated.View>
      <Animated.View
        testID="baris-label-langkah"
        style={styles.barisLangkah}
        layout={dalamJendela ? undefined : GESER_TINGGI}
      >
        <View style={styles.pengukur} pointerEvents="none">
          <Text
            testID="pengukur-kata-langkah"
            onLayout={ukurKata}
            style={type.labelSm}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {KATA_LANGKAH}
          </Text>
        </View>
        {LABEL_LANGKAH.map((label, urutan) => {
          const nomor = urutan + 1;
          const status = statusLangkah(nomor, view.langkah);
          const warna =
            status === 'sekarang'
              ? colors.text
              : status === 'selesai'
                ? colors.textMuted
                : colors.textSubtle;

          return (
            <View
              key={label}
              testID={nomor === 1 ? 'kolom-langkah-1' : undefined}
              onLayout={nomor === 1 ? ukurKolom : undefined}
              style={styles.satuLangkah}
            >
              <Text
                style={[
                  GAYA_LABEL[status],
                  styles.teksLangkah,
                  gayaTerskala(GAYA_LABEL[status], faktor),
                  { color: warna },
                ]}
              >
                {label}
              </Text>
              {nomor === 1 ? (
                <Text
                  style={[
                    GAYA_LABEL[status],
                    styles.jamDibuat,
                    gayaTerskala(GAYA_LABEL[status], faktor),
                    { color: warna },
                  ]}
                >
                  {view.jamDibuat}
                </Text>
              ) : null}
            </View>
          );
        })}
      </Animated.View>
    </>
  );
}

/** Isi baris orang: avatar, keterangan, dan tombol chat. */
interface IsiBarisOrangProps {
  jenis: 'mencari' | 'driver';
  bolehChat: boolean;
  order: Order;
  onOpenChat: (roomId: string) => void;
  /**
   * True kalau isi ini lapisan lama yang sedang pudar keluar.
   *
   * Lapisan lama tidak menjalankan gerak masuk, karena isinya sudah tampil
   * dan sedang menghilang. Ikon avatarnya justru ikut mengecil.
   */
  lama?: boolean;
  /** True kalau baris ini sudah ada sejak layar pertama dibuka. */
  pertama: boolean;
}

function IsiBarisOrang({
  jenis,
  bolehChat,
  order,
  onOpenChat,
  lama = false,
  pertama,
}: IsiBarisOrangProps): React.JSX.Element {
  const { colors } = useTheme();
  const dalamJendela = useInitialWindow();
  const kurangiGerak = useReducedMotion();
  const mencari = jenis === 'mencari';
  /** Isi baru hanya boleh bergerak kalau layarnya sudah lama terbuka. */
  const bolehGerak = !lama && !dalamJendela && !kurangiGerak;
  /**
   * Cincin avatar digambar hanya sekali, saat baris ini dipasang pertama
   * kali. Cincin yang muncul belakangan langsung utuh.
   */
  const [gambarCincin] = useState(pertama && !kurangiGerak && !mencari);

  /**
   * Arah gerak ikon avatar.
   *
   * Lapisan lama ikonnya mengecil, isi baru ikonnya membesar. Isi yang tidak
   * boleh bergerak ikonnya diam saja.
   */
  const modeIkon = lama ? 'keluar' : bolehGerak ? 'masuk' : 'diam';
  /** Arah ikon dikunci sejak lapisan ini dipasang. */
  const [arahIkon] = useState(modeIkon);

  const skalaIkon = useSharedValue(arahIkon === 'masuk' ? SKALA_IKON_AWAL : 1);
  const opasitasIkon = useSharedValue(arahIkon === 'masuk' ? 0 : 1);

  useEffect(() => {
    if (arahIkon === 'diam') return;
    if (arahIkon === 'masuk') {
      opasitasIkon.value = withTiming(1, {
        duration: motion.duration.fadeIn,
        easing: standardEasing,
      });
      skalaIkon.value = withTiming(1, {
        duration: motion.duration.fadeIn,
        easing: standardEasing,
      });
      return;
    }
    // Ikon yang digantikan ikut pudar bersama lapisannya, jadi di sini cuma
    // skalanya yang dikecilkan.
    skalaIkon.value = withTiming(SKALA_IKON_AWAL, {
      duration: motion.duration.fadeOut,
      easing: exitEasing,
    });
  }, [arahIkon, opasitasIkon, skalaIkon]);

  const gayaIkon = useAnimatedStyle(() => ({
    opacity: opasitasIkon.value,
    transform: [{ scale: skalaIkon.value }],
  }));

  return (
    <>
      <View style={[styles.avatar, { backgroundColor: colors.fillNeutral }]}>
        {mencari ? null : (
          <Svg
            testID="cincin-avatar"
            width={SISI_CINCIN}
            height={SISI_CINCIN}
            style={styles.cincinAvatar}
          >
            <DrawnStroke
              d={JALUR_CINCIN}
              length={PANJANG_CINCIN}
              color={colors.info}
              strokeWidth={2}
              animate={gambarCincin}
              delay={JEDA_CINCIN}
              duration={motion.duration.cincin}
            />
          </Svg>
        )}
        <Animated.View
          testID={lama ? 'ikon-avatar-lama' : 'ikon-avatar'}
          style={gayaIkon}
        >
          <Icon
            name={mencari ? 'search' : 'two_wheeler'}
            size={size.iconMd}
            color={colors.text}
          />
        </Animated.View>
      </View>
      <View style={styles.kolomTeks}>
        <Text style={[styles.judulOrang, { color: colors.text }]}>
          {mencari ? 'Mencari driver' : 'Driver Anda'}
        </Text>
        <Text style={[styles.isiOrang, { color: colors.textMuted }]}>
          {mencari
            ? 'Halaman ini berubah sendiri begitu ada driver yang menerima'
            : 'Sudah menerima order ini'}
        </Text>
      </View>
      {bolehChat ? (
        <Animated.View
          testID="bungkus-tombol-chat"
          entering={bolehGerak ? MASUK_CHAT : undefined}
          exiting={bolehGerak ? KELUAR_CHAT : undefined}
        >
          <Button
            title="Chat"
            icon="chat"
            size="md"
            variant="primary"
            testID="tombol-chat"
            onPress={() => onOpenChat(order.id)}
          />
        </Animated.View>
      ) : null}
    </>
  );
}

/**
 * Ukuran isi baris orang.
 *
 * Dipakai untuk mengunci isi lama, supaya isinya tidak ditata ulang waktu
 * isi baru dipasang.
 */
interface UkuranIsi {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Isi baris orang yang sedang pudar keluar.
 *
 * Lapisan ini digambar absolute di atas isi baru, jadi tidak bisa diketuk dan
 * tidak dibaca pembaca layar. Ukurannya dikunci dari ukuran isi sebelum
 * perubahan, jadi teksnya tidak membungkus ulang dan tidak turun ke bawah
 * avatar.
 */
interface OrangLamaProps {
  isi: { jenis: 'mencari' | 'driver'; bolehChat: boolean };
  /** Ukuran isi sebelum perubahan, dikunci dari render pertama. */
  ukuran: UkuranIsi | null;
  order: Order;
  onOpenChat: (roomId: string) => void;
  /** Nomor pergantian yang sedang ditutup. */
  nomor: number;
  /** Dipanggil saat isi lama selesai pudar. */
  selesai: (nomor: number) => void;
}

function OrangLama({
  isi,
  ukuran,
  order,
  onOpenChat,
  nomor,
  selesai,
}: OrangLamaProps): React.JSX.Element {
  const opasitas = useSharedValue(1);

  // Ukuran dikunci dari render pertama. Isi lama dibuat bareng isi baru,
  // jadi ukuran yang tersimpan masih ukuran isi yang digantikan.
  const [beku] = useState(ukuran);

  useEffect(() => {
    opasitas.value = withTiming(
      0,
      { duration: motion.duration.fadeOut, easing: exitEasing },
      (habis) => {
        if (habis) {
          runOnJS(selesai)(nomor);
        }
      },
    );
  }, [nomor, opasitas, selesai]);

  const gaya = useAnimatedStyle(() => ({ opacity: opasitas.value }));

  return (
    <Animated.View
      testID="orang-lama"
      style={[
        styles.orangLama,
        beku !== null
          ? { left: beku.x, top: beku.y, width: beku.width, height: beku.height }
          : null,
        gaya,
      ]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <IsiBarisOrang
        jenis={isi.jenis}
        bolehChat={isi.bolehChat}
        order={order}
        onOpenChat={onOpenChat}
        lama
        pertama={false}
      />
    </Animated.View>
  );
}

/**
 * Lapisan sorot di belakang isi baris orang.
 *
 * Sorot muncul utuh lalu memudar habis, jadi mata sempat menangkap isi baru
 * itu sebelum sorotannya hilang.
 */
function SorotanOrang({
  nomor,
  selesai,
}: {
  nomor: number;
  selesai: (nomor: number) => void;
}): React.JSX.Element {
  const { colors } = useTheme();
  const opasitas = useSharedValue(1);

  useEffect(() => {
    opasitas.value = withTiming(
      0,
      { duration: motion.duration.highlight, easing: exitEasing },
      (habis) => {
        if (habis) {
          runOnJS(selesai)(nomor);
        }
      },
    );
  }, [nomor, opasitas, selesai]);

  const gaya = useAnimatedStyle(() => ({ opacity: opasitas.value }));

  return (
    <Animated.View
      testID="sorotan-orang"
      pointerEvents="none"
      style={[
        styles.sorotanOrang,
        { backgroundColor: colors.infoWash },
        gaya,
      ]}
    />
  );
}

/** Baris orang: sedang mencari driver, atau driver yang sudah ada. */
interface BarisOrangProps {
  jenis: 'mencari' | 'driver';
  bolehChat: boolean;
  asalPerubahan: AsalPerubahan;
  order: Order;
  onOpenChat: (roomId: string) => void;
  /** True kalau baris ini sudah ada sejak layar pertama dibuka. */
  pertama: boolean;
}

/**
 * Keputusan sorotan baris orang.
 *
 * NomorDiputuskan adalah nomor pergantian terakhir yang sudah diputuskan,
 * jadi keputusan baru diambil hanya kalau nomornya beda. Aktif adalah nomor
 * pergantian yang sorotannya masih jalan.
 */
interface SorotanBaris {
  /** Nomor pergantian terakhir yang sudah diputuskan. */
  nomorDiputuskan: number;
  /** Nomor pergantian yang sorotannya masih jalan, null kalau tidak ada. */
  aktif: number | null;
}

function BarisOrang({
  jenis,
  bolehChat,
  asalPerubahan,
  order,
  onOpenChat,
  pertama,
}: BarisOrangProps): React.JSX.Element {
  const ganti = useGantiIsi({ jenis, bolehChat }, `${jenis}|${bolehChat}`);
  /** Ukuran isi baris orang terakhir, dipakai untuk mengunci isi lama. */
  const [ukuranIsi, setUkuranIsi] = useState<UkuranIsi | null>(null);
  /** Keputusan sorotan, dihitung dari nomor pergantian isinya. */
  const [sorotan, setSorotan] = useState<SorotanBaris>({
    nomorDiputuskan: ganti.nomor,
    aktif: null,
  });

  const ukurIsi = useCallback((peristiwa: LayoutChangeEvent) => {
    const { x, y, width, height } = peristiwa.nativeEvent.layout;
    setUkuranIsi((sebelumnya) =>
      sebelumnya !== null &&
      sebelumnya.x === x &&
      sebelumnya.y === y &&
      sebelumnya.width === width &&
      sebelumnya.height === height
        ? sebelumnya
        : { x, y, width, height },
    );
  }, []);

  // Keputusannya dihitung saat render, bukan di efek, jadi sorot langsung
  // muncul bersama pergantian isinya. Satu nomor pergantian hanya diputuskan
  // sekali, jadi isi baris yang tidak berubah tidak memasang sorot baru.
  // Pergantian karena tindakan sendiri juga menghentikan sorotan yang
  // masih jalan.
  if (ganti.nomor !== sorotan.nomorDiputuskan) {
    setSorotan({
      nomorDiputuskan: ganti.nomor,
      aktif: asalPerubahan === 'pihak_lain' ? ganti.nomor : null,
    });
  }

  const selesaiSorotan = useCallback((nomor: number) => {
    setSorotan((sekarang) =>
      sekarang.aktif === nomor ? { ...sekarang, aktif: null } : sekarang,
    );
  }, []);

  return (
    <View testID="baris-orang" style={styles.barisOrang}>
      {sorotan.aktif !== null ? (
        <SorotanOrang
          key={`sorotan-${sorotan.aktif}`}
          nomor={sorotan.aktif}
          selesai={selesaiSorotan}
        />
      ) : null}
      <Animated.View
        key={ganti.nomor}
        entering={ganti.nomor > 0 ? MASUK_ORANG : undefined}
        onLayout={ukurIsi}
        testID="isi-baris-orang"
        style={styles.barisOrangIsi}
      >
        <IsiBarisOrang
          jenis={jenis}
          bolehChat={bolehChat}
          order={order}
          onOpenChat={onOpenChat}
          pertama={pertama}
        />
      </Animated.View>
      {ganti.lama !== null ? (
        <OrangLama
          key={`lama-${ganti.nomor}`}
          isi={ganti.lama}
          ukuran={ukuranIsi}
          order={order}
          onOpenChat={onOpenChat}
          nomor={ganti.nomor}
          selesai={ganti.selesai}
        />
      ) : null}
    </View>
  );
}

/** Baris alamat: jalan, kota dan kode pos, nama penerima dan telepon. */
function BarisAlamat({
  order,
  pertama,
}: {
  order: Order;
  /** True kalau baris ini sudah ada sejak layar pertama dibuka. */
  pertama: boolean;
}): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();
  const alamat = order.deliveryAddress;
  const kota = [alamat.city, alamat.postalCode]
    .filter((bagian) => bagian.length > 0)
    .join(' ');

  /** Pin jatuh hanya sekali, jadi geraknya dikunci sejak baris ini dipasang. */
  const [jatuh] = useState(pertama && !kurangiGerak);
  const tinggiPin = useSharedValue(0);
  const opasitasPin = useSharedValue(jatuh ? 0 : 1);

  useEffect(() => {
    if (!jatuh) return;
    tinggiPin.value = withDelay(
      JEDA_PIN,
      deretTitik(TITIK_PIN, motion.duration.pinJatuh, standardEasing),
    );
    opasitasPin.value = withDelay(
      JEDA_PIN,
      withTiming(1, { duration: DURASI_PIN_MUNCUL, easing: standardEasing }),
    );
  }, [jatuh, tinggiPin, opasitasPin]);

  const gayaPin = useAnimatedStyle(() => ({
    opacity: opasitasPin.value,
    transform: [{ translateY: tinggiPin.value }],
  }));

  return (
    <View testID="baris-alamat" style={styles.barisAlamat}>
      <View style={styles.kolomIkon}>
        <Animated.View testID="ikon-alamat" style={gayaPin}>
          <Icon name="location_on" size={size.iconMd} color={colors.textMuted} />
        </Animated.View>
      </View>
      <View style={styles.kolomTeks}>
        <Text style={[styles.judulAlamat, { color: colors.text }]}>{alamat.street}</Text>
        {kota ? (
          <Text style={[styles.isiAlamat, { color: colors.textMuted }]}>{kota}</Text>
        ) : null}
        <Text style={[styles.isiAlamat, { color: colors.textMuted }]}>
          {`${alamat.recipientName} ${TITIK_TENGAH} ${alamat.phone}`}
        </Text>
      </View>
    </View>
  );
}

/** Isi layar: kepala gelap di atas, lembar terang di bawahnya. */
interface IsiOrderProps {
  order: Order;
  view: CustomerTrackView;
  asalPerubahan: AsalPerubahan;
  onOpenChat: (roomId: string) => void;
  /** Banner hasil permintaan driver lain, kalau ada. */
  hasilCari: HasilCari | null;
  /** Menutup banner hasil. */
  onTutupHasilCari: () => void;
  /** Membuka lembar konfirmasi cari driver lain. */
  onBukaCariDriverLain: () => void;
  /** Membuka struk rincian order. */
  onBukaStruk: () => void;
  /** True kalau permintaan driver lain sedang jalan. */
  memintaDriverLain: boolean;
  /** True kalau layar sedang terlihat. */
  terlihat: boolean;
  /** True kalau aplikasi sedang di depan, bukan di latar. */
  appAktif: boolean;
  /** Nilai bersama yang ikut berubah waktu layar digulir. */
  gerak: GerakGulir;
  /** Penukur posisi rute di dalam isi gulir. */
  ukurRute: (peristiwa: LayoutChangeEvent) => void;
  /** Penukur tinggi lembar status, dipakai mencari titik ciut. */
  ukurLembar: (peristiwa: LayoutChangeEvent) => void;
  /** Jarak gulir sampai keadaan ciut, dipakai titik jepit dan tinggi isi. */
  jarakCiut: number;
}

function IsiOrder({
  order,
  view,
  asalPerubahan,
  onOpenChat,
  hasilCari,
  onTutupHasilCari,
  onBukaCariDriverLain,
  onBukaStruk,
  memintaDriverLain,
  terlihat,
  appAktif,
  gerak,
  ukurRute,
  ukurLembar,
  jarakCiut,
}: IsiOrderProps): React.JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const dalamJendela = useInitialWindow();
  const kurangiGerak = useReducedMotion();

  /**
   * Motor goyang selama order dalam perjalanan.
   *
   * Goyang berhenti kalau layar tidak terlihat atau aplikasi di latar, jadi
   * geraknya tidak berjalan tanpa yang melihat.
   */
  const goyang = terlihat && appAktif && view.langkah === 3;

  /**
   * Riak berdenyut selama order masih mencari driver.
   *
   * Riak tidak berdenyut tanpa yang melihat, misalnya saat Chat terbuka di atas
   * layar ini atau aplikasi sedang di latar.
   */
  const denyut = terlihat && appAktif;

  /**
   * Isi struk ringkas.
   *
   * Jumlah barang dan total diambil dari sumber yang sama dengan struk
   * lengkap, jadi kartu ringkas dan struk tidak pernah berbeda isi.
   */
  const isi = isiStruk(order, view, Date.now());

  /**
   * True selama render pertama.
   *
   * Penanda ini dipakai supaya anak lembar yang sudah ada waktu order pertama
   * tampil bergerak masuk, sedangkan anak yang muncul belakangan langsung
   * tampil saja.
   */
  const renderPertama = useRef(true);
  useEffect(() => {
    renderPertama.current = false;
  }, []);

  /** Kenaikan lembar status, dalam dp. */
  const naikLembar = useSharedValue(kurangiGerak ? 0 : motion.jarakLembarNaik);
  useEffect(() => {
    if (kurangiGerak) return;
    naikLembar.value = withTiming(0, {
      duration: motion.duration.lembarNaik,
      easing: standardEasing,
    });
  }, [kurangiGerak, naikLembar]);

  const gayaLembar = useAnimatedStyle(() => ({
    transform: [{ translateY: naikLembar.value }],
  }));

  /**
   * Gerak masuk anak lembar yang sudah ada di render pertama.
   *
   * Nilainya dikunci sejak render pertama, jadi anak yang muncul belakangan
   * tidak ikut bergerak masuk. Jeda masuknya menurut urutan tampil di lembar,
   * banner ikut dihitung.
   */
  const [enteringAwal] = useState<Record<string, MasukAnak>>(() => {
    let urutan = 0;
    /** Nomor urut anak berikutnya di lembar. */
    const ambil = (): number => {
      const nomor = urutan;
      urutan += 1;
      return nomor;
    };
    /** Gerak masuk anak dengan nomor itu, atau kosong kalau tidak bergerak. */
    const masuk = (nomor: number): MasukAnak =>
      kurangiGerak ? undefined : enterFromBelow(120 + staggerDelay(nomor));

    // Banner tampil di atas anak yang lain, jadi urutannya dihitung dulu.
    if (view.bannerTerputus) ambil();
    if (hasilCari) ambil();
    if (view.bannerLepas) ambil();
    if (view.bannerHpDriver) ambil();

    const daftar: Record<string, MasukAnak> = {};
    if (view.barisOrang) {
      daftar.orang = masuk(ambil());
      daftar.garis = masuk(ambil());
    }
    daftar.alamat = masuk(ambil());
    if (view.kotakTunai) daftar.tunai = masuk(ambil());
    if (order.items.length > 0 || order.notes) daftar.rincian = masuk(ambil());
    return daftar;
  });

  const aksiCariDriverLain: readonly [BannerAction] = [
    {
      label: 'Cari driver lain',
      onPress: onBukaCariDriverLain,
      loading: memintaDriverLain,
    },
  ];

  /**
   * Penangan gulir layar.
   *
   * Jarak gulir dipakai bersama oleh bar app dan kepala, jadi semua nilainya
   * ditulis di sini dari satu sumber.
   */
  const onGulir = useAnimatedScrollHandler((peristiwa) => {
    'worklet';
    const jarak = peristiwa.contentOffset.y;
    const nilai = nilaiGulir(jarak, kurangiGerak, gerak.ruteY.value, gerak.ciut.value);
    gerak.gulir.value = jarak;
    gerak.pil.value = nilai.pil;
    gerak.garis.value = nilai.garis;
    gerak.opasitasMotor.value = 1 - nilai.motorBilah;
  });

  /**
   * Tinggi area gulir, dipakai menambah ruang isinya.
   *
   * Ruangnya ditambah sebesar jarak ciut, jadi keadaan ciut tetap bisa
   * dicapai walau isi lembarnya pendek.
   */
  const [tinggiGulir, setTinggiGulir] = useState<number | null>(null);

  const ukurGulir = useCallback((peristiwa: LayoutChangeEvent) => {
    const tinggi = peristiwa.nativeEvent.layout.height;
    gerak.tinggiGulir.value = tinggi;
    setTinggiGulir((sebelumnya) => (sebelumnya === tinggi ? sebelumnya : tinggi));
  }, [gerak]);

  /**
   * Mencatat tinggi isi gulir.
   *
   * Tingginya dipakai menghitung sisa jarak gulir sampai ujung isi, jadi
   * adegan jalan terlihat penuh tepat waktu isi sudah digulir sampai bawah.
   */
  const ukurIsi = useCallback(
    (_lebar: number, tinggi: number) => {
      gerak.tinggiIsi.value = tinggi;
    },
    [gerak],
  );

  /**
   * Kemajuan adegan jalan masuk ke layar.
   *
   * Nilainya ikut sisa jarak gulir sampai ujung isi, jadi adegan baru masuk
   * kalau isi gulir sudah hampir habis.
   */
  const kemajuan = useDerivedValue(
    () =>
      kemajuanMasuk(
        gerak.gulir.value,
        gerak.tinggiGulir.value,
        gerak.tinggiIsi.value,
        kurangiGerak,
      ),
    [gerak, kurangiGerak],
  );

  return (
    <Animated.ScrollView
      testID="gulir-layar"
      onScroll={onGulir}
      onLayout={ukurGulir}
      onContentSizeChange={ukurIsi}
      scrollEventThrottle={16}
      snapToOffsets={[0, jarakCiut]}
      snapToEnd={false}
      style={[styles.gulir, { backgroundColor: colors.header }]}
      contentContainerStyle={[
        styles.konten,
        tinggiGulir === null ? null : { minHeight: tinggiGulir + jarakCiut },
      ]}
    >
      <View
        testID="pantulan-kepala"
        pointerEvents="none"
        style={[styles.pantulan, { backgroundColor: colors.header }]}
      />
      <KepalaStatus
        order={order}
        view={view}
        goyang={goyang}
        denyut={denyut}
        gerak={gerak}
        ukurRute={ukurRute}
      />
      <Animated.View
        testID="lembar-status"
        onLayout={ukurLembar}
        layout={dalamJendela ? undefined : GESER_TINGGI}
        style={[
          styles.lembar,
          {
            backgroundColor: colors.surface,
            paddingBottom: space[6] + insets.bottom,
          },
          gayaLembar,
        ]}
      >
        {view.bannerTerputus ? (
          <Banner
            tone="info"
            icon="sync"
            title={view.bannerTerputus.judul}
            body={view.bannerTerputus.isi}
          />
        ) : null}
        {hasilCari ? (
          <Banner
            key={hasilCari.nomor}
            tone={hasilCari.nada}
            icon={hasilCari.nada === 'info' ? 'info' : undefined}
            body={hasilCari.teks}
            onClose={onTutupHasilCari}
          />
        ) : null}
        {view.bannerLepas ? <Banner tone="info" icon="info" body={view.bannerLepas} /> : null}
        {view.bannerHpDriver ? (
          <Banner
            tone="warning"
            icon="cloud_off"
            title={view.bannerHpDriver.judul}
            body={view.bannerHpDriver.isi}
            actions={aksiCariDriverLain}
          />
        ) : null}
        {view.barisOrang ? (
          <Animated.View
            testID="anak-lembar"
            entering={enteringAwal.orang}
            layout={dalamJendela ? undefined : GESER_TINGGI}
            exiting={dalamJendela ? undefined : KELUAR_PUDAR}
          >
            <BarisOrang
              jenis={view.barisOrang}
              bolehChat={view.bolehChat}
              asalPerubahan={asalPerubahan}
              order={order}
              onOpenChat={onOpenChat}
              pertama={renderPertama.current}
            />
          </Animated.View>
        ) : null}
        {view.barisOrang ? (
          <Animated.View
            testID="anak-lembar"
            entering={enteringAwal.garis}
            layout={dalamJendela ? undefined : GESER_TINGGI}
            exiting={dalamJendela ? undefined : KELUAR_PUDAR}
          >
            <View
              testID="garis-orang"
              style={[styles.garis, { backgroundColor: colors.line }]}
            />
          </Animated.View>
        ) : null}
        <Animated.View
          testID="anak-lembar"
          entering={enteringAwal.alamat}
          layout={dalamJendela ? undefined : GESER_TINGGI}
        >
          <BarisAlamat order={order} pertama={renderPertama.current} />
        </Animated.View>
        {view.kotakTunai ? (
          <Animated.View
            testID="anak-lembar"
            entering={enteringAwal.tunai}
            layout={dalamJendela ? undefined : GESER_TINGGI}
          >
            <CashBox
              variant={view.kotakTunai}
              amountText={formatCurrency(order.totalCents, order.currency)}
            />
          </Animated.View>
        ) : null}
        {order.items.length > 0 || order.notes ? (
          <Animated.View
            testID="anak-lembar"
            entering={enteringAwal.rincian}
            layout={dalamJendela ? undefined : GESER_TINGGI}
          >
            <RincianRingkas
              jumlahBarang={isi.jumlahBarang}
              total={isi.total}
              lunas={isi.lunas}
              onBuka={onBukaStruk}
            />
          </Animated.View>
        ) : null}
        {view.langkah !== null ? (
          <View
            testID="wadah-adegan"
            style={[styles.adegan, { marginHorizontal: -space[6] }]}
          >
            <AdeganJalan
              langkah={view.langkah}
              kemajuan={kemajuan}
              aktifLambai={terlihat && appAktif}
            />
          </View>
        ) : null}
      </Animated.View>
      <View
        testID="pantulan-bawah"
        pointerEvents="none"
        style={[styles.pantulanBawah, { backgroundColor: colors.surface }]}
      />
    </Animated.ScrollView>
  );
}

export function OrderTrackingScreen({
  orderId,
  terlihat,
  onBack,
  onOpenChat,
}: OrderTrackingScreenProps): React.JSX.Element {
  const {
    data,
    gagalMemuat,
    cobaLagi,
    terputus,
    asalPerubahan,
    memintaDriverLain,
    mintaDriverLain,
    appAktif,
  } = useCustomerOrder(orderId, terlihat);
  const statusJaringan = useNetworkStatus();

  /** Jarak gulir layar, dipakai bar app dan kepala. */
  const gulir = useSharedValue(0);
  /** Kemajuan badge judul di bar app. */
  const pil = useSharedValue(0);
  /** Kemajuan garis bilah status. */
  const garis = useSharedValue(0);
  /** Opasitas motor di rute, jadi motor memudar waktu badge bilah muncul. */
  const opasitasMotor = useSharedValue(1);
  /** Keadaan motor di rute, dipakai badge motor di bilah. */
  const keadaanMotor = useSharedValue<KeadaanMotor>({
    x: 0,
    y: 0,
    miring: 0,
    angguk: 0,
    goyangNaik: 0,
    goyangSudut: 0,
  });
  /** Posisi rute di dalam isi gulir. */
  const ruteY = useSharedValue(0);
  /** Jarak gulir sampai keadaan ciut, dipakai garis bilah. */
  const ciut = useSharedValue(JARAK_CIUT);
  /** Tinggi area gulir, dipakai menghitung sisa jarak gulir sampai ujung isi. */
  const tinggiGulir = useSharedValue(0);
  /** Tinggi isi gulir, dipakai menghitung sisa jarak gulir sampai ujung isi. */
  const tinggiIsi = useSharedValue(0);
  /** Jarak ciut yang dipakai titik jepit gulir dan tinggi isi gulir. */
  const [jarakCiut, setJarakCiut] = useState(JARAK_CIUT);

  /** Nilai bersama yang dipakai bar app, kepala, dan badge motor. */
  const gerak = useMemo<GerakGulir>(
    () => ({
      gulir,
      pil,
      garis,
      opasitasMotor,
      keadaanMotor,
      ruteY,
      ciut,
      tinggiGulir,
      tinggiIsi,
    }),
    [
      gulir,
      pil,
      garis,
      opasitasMotor,
      keadaanMotor,
      ruteY,
      ciut,
      tinggiGulir,
      tinggiIsi,
    ],
  );

  /** Lebar area gulir, dipakai badge motor di bilah. */
  const [lebarGulir, setLebarGulir] = useState(0);

  /** Mengukur lebar area gulir. */
  const ukurLebar = useCallback((peristiwa: LayoutChangeEvent) => {
    const lebar = peristiwa.nativeEvent.layout.width;
    setLebarGulir((sebelumnya) => (sebelumnya === lebar ? sebelumnya : lebar));
  }, []);

  /** Mencatat posisi rute di dalam isi gulir. */
  const ukurRute = useCallback(
    (peristiwa: LayoutChangeEvent) => {
      ruteY.value = peristiwa.nativeEvent.layout.y;
    },
    [ruteY],
  );

  /**
   * Mencatat tinggi lembar status di dalam isi gulir.
   *
   * Jarak ini jadi titik ciut, jadi garis bilah penuh tepat waktu lembar
   * sudah menempel di bawah bar app.
   */
  const ukurLembar = useCallback(
    (peristiwa: LayoutChangeEvent) => {
      const y = peristiwa.nativeEvent.layout.y;
      // Posisi yang belum berarti tidak dipakai, jadi titik jepitnya tetap
      // di tempat yang sudah benar.
      if (y <= 0) return;
      ciut.value = y;
      setJarakCiut((sebelumnya) => (sebelumnya === y ? sebelumnya : y));
    },
    [ciut],
  );

  const [lembarCari, setLembarCari] = useState(false);
  const [hasilCari, setHasilCari] = useState<HasilCari | null>(null);
  /** True kalau struk rincian sedang terbuka. */
  const [strukTerbuka, setStrukTerbuka] = useState(false);
  /** Nomor permintaan, dipakai sebagai kunci banner hasilnya. */
  const hitunganCari = useRef(0);
  /** Tampilan yang ditahan selama lembar keluar lewat Ya. */
  const [tahan, setTahan] = useState<TahanLayar | null>(null);
  /** Pewaktu batas aman tahanan, dibersihkan waktu tahanan lepas. */
  const batasTahanRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const view = data
    ? customerTrackView({
        order: data.order,
        terputus,
        terakhirDiperbarui: data.terakhirDiperbarui,
        sekarangMs: Date.now(),
      })
    : null;

  /**
   * Menahan tampilan terakhir sampai lembar keluar selesai.
   *
   * Nilai yang ditangkap di sini adalah nilai render terakhir, jadi yang
   * ditahan benar-benar tampilan sebelum tombol Ya ditekan. Perubahan data
   * yang masuk selama ditahan belum ikut terpasang.
   */
  const mulaiTahan = useCallback(() => {
    if (data === null || view === null) return;
    setTahan({ order: data.order, view, asalPerubahan, hasilCari });
    if (batasTahanRef.current !== null) clearTimeout(batasTahanRef.current);
    batasTahanRef.current = setTimeout(() => {
      setTahan(null);
    }, BATAS_TAHAN_MS);
  }, [data, view, asalPerubahan, hasilCari]);

  /** Melepas tahanan tampilan, dipakai waktu lembar sudah dilepas. */
  const selesaiTahan = useCallback(() => {
    if (batasTahanRef.current !== null) {
      clearTimeout(batasTahanRef.current);
      batasTahanRef.current = null;
    }
    setTahan(null);
  }, []);

  useEffect(
    () => () => {
      if (batasTahanRef.current !== null) clearTimeout(batasTahanRef.current);
    },
    [],
  );

  const bolehCariDriverLain = view !== null && view.bolehCariDriverLain;

  // Hasil bernada danger dibuang begitu cari driver lain tidak lagi boleh,
  // jadi banner galat lamanya tidak muncul lagi waktu cari driver lain
  // boleh lagi. Hasil bernada info tetap tampil sampai ditutup sendiri.
  if (!bolehCariDriverLain && hasilCari !== null && hasilCari.nada === 'danger') {
    setHasilCari(null);
  }

  // Kalau banner HP driver hilang selagi lembar terbuka, lembarnya ditutup
  // dan keadaan lembar dikosongkan, jadi lembar tidak terbuka sendiri kalau
  // banner itu muncul lagi.
  useEffect(() => {
    if (!bolehCariDriverLain) {
      setLembarCari(false);
    }
  }, [bolehCariDriverLain]);

  const bukaLembarCari = useCallback(() => {
    if (memintaDriverLain) return;
    setLembarCari(true);
  }, [memintaDriverLain]);

  const tutupLembarCari = useCallback(() => {
    setLembarCari(false);
  }, []);

  /** Membuka struk rincian order. */
  const bukaStruk = useCallback(() => {
    setStrukTerbuka(true);
  }, []);

  /** Menutup struk rincian order. */
  const tutupStruk = useCallback(() => {
    setStrukTerbuka(false);
  }, []);

  /** Menutup banner hasil permintaan driver lain. */
  const tutupHasilCari = useCallback(() => {
    setHasilCari(null);
  }, []);

  /**
   * Customer memastikan minta driver lain. Lembar ditutup dulu, lalu
   * permintaan langsung dikirim tanpa menunggu gerak keluar.
   */
  const konfirmasiCariDriverLain = useCallback(() => {
    setLembarCari(false);
    setHasilCari(null);

    void mintaDriverLain().then((hasil) => {
      if (hasil === null) return;
      const teks = teksHasilCariDriverLain(hasil);
      if (teks === null) return;

      hapticError();
      hitunganCari.current += 1;
      setHasilCari({
        nada: teks.nada,
        teks: teks.teks,
        nomor: hitunganCari.current,
      });
    });
  }, [mintaDriverLain]);

  /**
   * Menahan tampilan terakhir sampai lembar keluar selesai.
   *
   * Data yang masuk selama ditahan belum ikut terpasang. Setelah tahanan
   * lepas, data terbaru langsung terpasang sekali.
   */
  const orderTampil = tahan !== null ? tahan.order : data?.order ?? null;
  const viewTampil = tahan !== null ? tahan.view : view;
  const asalTampil = tahan !== null ? tahan.asalPerubahan : asalPerubahan;
  const hasilTampil = tahan !== null ? tahan.hasilCari : hasilCari;

  return (
    <ScreenFrame
      header={
        <AppBar
          title="Status order"
          subtitle={formatOrderNumber(orderId)}
          onBack={onBack}
          judulGanti={
            orderTampil !== null && viewTampil !== null
              ? {
                  isi: (
                    <StatusLabel
                      status={orderTampil.status}
                      label={orderStatusLabel(orderTampil.status)}
                      peran="customer"
                    />
                  ),
                  kemajuan: pil,
                }
              : undefined
          }
          bawah={
            orderTampil !== null && viewTampil !== null ? (
              <GarisBilah langkah={viewTampil.langkah} garis={garis} />
            ) : undefined
          }
        />
      }
      connection={{ status: statusJaringan, pendingCount: 0, failedCount: 0 }}
      peran="customer"
    >
      {orderTampil !== null && viewTampil !== null ? (
        <InitialWindowProvider>
          <View
            testID="wadah-gulir"
            style={styles.wadahGulir}
            onLayout={ukurLebar}
          >
            <IsiOrder
              order={orderTampil}
              view={viewTampil}
              asalPerubahan={asalTampil}
              onOpenChat={onOpenChat}
              hasilCari={hasilTampil}
              onTutupHasilCari={tutupHasilCari}
              onBukaCariDriverLain={bukaLembarCari}
              onBukaStruk={bukaStruk}
              memintaDriverLain={memintaDriverLain}
              terlihat={terlihat}
              appAktif={appAktif}
              gerak={gerak}
              ukurRute={ukurRute}
              ukurLembar={ukurLembar}
              jarakCiut={jarakCiut}
            />
            {viewTampil.langkah !== null && viewTampil.langkah >= 2 ? (
              <MotorBilah
                keadaan={keadaanMotor}
                gulir={gulir}
                ruteY={ruteY}
                ciut={ciut}
                lebar={lebarGulir}
                langkah={viewTampil.langkah}
              />
            ) : null}
          </View>
        </InitialWindowProvider>
      ) : gagalMemuat ? (
        <IsiGalat onCobaLagi={cobaLagi} />
      ) : (
        <View style={styles.kosong} />
      )}
      <ConfirmSheet
        visible={lembarCari && bolehCariDriverLain}
        title="Cari driver lain?"
        message="Order dilepas dari driver ini dan ditawarkan lagi ke driver lain."
        confirmLabel="Ya, cari driver lain"
        onConfirm={konfirmasiCariDriverLain}
        onCancel={tutupLembarCari}
        onMulaiKeluar={mulaiTahan}
        onSelesaiKeluar={selesaiTahan}
      />
      {orderTampil !== null && viewTampil !== null ? (
        <StrukRincian
          visible={strukTerbuka}
          order={orderTampil}
          view={viewTampil}
          onTutup={tutupStruk}
        />
      ) : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  gulir: {
    flex: 1,
  },
  wadahGulir: {
    flex: 1,
  },
  konten: {
    flexGrow: 1,
  },
  pantulan: {
    position: 'absolute',
    top: -TINGGI_PANTULAN,
    height: TINGGI_PANTULAN,
    left: 0,
    right: 0,
  },
  pantulanBawah: {
    position: 'absolute',
    top: '100%',
    height: TINGGI_PANTULAN,
    left: 0,
    right: 0,
  },
  kepala: {
    paddingBottom: PADDING_BAWAH_KEPALA,
  },
  bagianStatus: {
    paddingTop: space[4],
    paddingHorizontal: space[6],
  },
  wadahJudul: {
    marginTop: space[3],
  },
  judul: {
    ...type.headline,
    minHeight: 2 * type.headline.lineHeight,
    maxWidth: LEBAR_JUDUL,
  },
  judulLama: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  rute: {
    marginTop: space[4],
  },
  barisLangkah: {
    flexDirection: 'row',
  },
  satuLangkah: {
    flex: 1,
    alignItems: 'center',
  },
  pengukur: {
    position: 'absolute',
    left: 0,
    top: 0,
    opacity: 0,
  },
  teksLangkah: {
    textAlign: 'center',
  },
  jamDibuat: {
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  lembar: {
    marginTop: -16,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    padding: space[6],
    gap: space[5],
    flexGrow: 1,
  },
  adegan: {
    marginTop: 'auto',
  },
  barisOrang: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  barisOrangIsi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    flex: 1,
  },
  orangLama: {
    position: 'absolute',
    top: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  sorotanOrang: {
    position: 'absolute',
    top: SOROTAN_ATAS,
    bottom: SOROTAN_ATAS,
    left: SOROTAN_SAMPING,
    right: SOROTAN_SAMPING,
    borderRadius: radius.lg,
  },
  avatar: {
    width: SISI_IKON,
    height: SISI_IKON,
    borderRadius: SISI_IKON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cincinAvatar: {
    position: 'absolute',
    left: -JARAK_CINCIN,
    top: -JARAK_CINCIN,
  },
  kolomTeks: {
    flex: 1,
  },
  judulOrang: {
    ...type.titleXs,
  },
  isiOrang: {
    ...type.bodySm,
  },
  garis: {
    height: stroke.hairline,
  },
  barisAlamat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  kolomIkon: {
    width: SISI_IKON,
    alignItems: 'center',
  },
  judulAlamat: {
    ...type.titleXs,
  },
  isiAlamat: {
    ...type.bodySm,
  },
  galat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[6],
    gap: space[2],
  },
  judulGalat: {
    ...type.titleSm,
  },
  isiGalat: {
    ...type.bodyMd,
  },
  kosong: {
    flex: 1,
  },
});
