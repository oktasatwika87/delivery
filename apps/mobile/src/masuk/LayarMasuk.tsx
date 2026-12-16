/**
 * Layar Masuk dan Daftar.
 *
 * Pemandangan Gerbang malam di belakang, merek di tengah atas, lalu form di
 * lembar bersudut bulat yang menumpuk pemandangan. Isinya baru dipasang
 * setelah ukuran layar pertama diketahui.
 *
 * Kalau app dibuka tanpa sesi, layarnya memutar pembuka sendiri lebih dulu:
 * motor datang dari kejauhan, lalu jalan dan merek naik ke tempatnya.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import {
  deretTitik,
  exitEasing,
  keluarKeKanan,
  keluarKeKiri,
  standardEasing,
} from '../components/motion/presets';
import { useLambai } from '../components/motion/useLambai';
import { useAppAktif } from '../customer/useAppAktif';
import { hapticLewat, hapticRem } from '../haptics';
import { useTheme } from '../theme/ThemeProvider';
import { AdeganJauh } from './AdeganJauh';
import { DuniaGerbang, useDuniaGerbang } from './DuniaGerbang';
import { FormDaftar } from './FormDaftar';
import { FormMasuk } from './FormMasuk';
import { JalanPanel, useJalanPanel } from './JalanPanel';
import { LapisMode, type KeadaanMode } from './LapisMode';
import { MerekPanel, useMerekPanel } from './MerekPanel';
import { MotorSinematik, useMotorSinematik } from './MotorSinematik';
import {
  GANTI_MODE,
  JARAK_BANGUN,
  MASUK_LANGSUNG,
  MOMEN_PEMBUKA,
  PEMBUKA,
  SUKSES_DAFTAR,
  SUKSES_MASUK,
  TITIK_GUNCANG_X,
  TITIK_GUNCANG_Y,
  kurvaPudar,
  kurvaRedup,
} from './jadwalAdegan';
import {
  GESER_DAFTAR,
  JARAK_ATAS_FORM,
  TINGGI_ADEGAN,
  TINGGI_FORM,
  TURUN_PEMBUKA,
  UFUK_JAUH,
  tataAdegan,
  type ModeAdegan,
} from './tataAdegan';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Pembangun keluar dibuat sekali di tingkat modul. */
const KELUAR_MASUK = keluarKeKiri();
const KELUAR_DAFTAR = keluarKeKanan();

/** Tinggi bayangan di atas tepi lembar form. */
const TINGGI_BAYANGAN = 44;
/** Sudut bulat bagian atas lembar form. */
const SUDUT_LEMBAR = 28;

/** Ukuran layar, dipakai untuk menghitung letak adegan dan lembar. */
interface Ruang {
  lebar: number;
  tinggi: number;
}

export interface LayarMasukProps {
  /** Dipanggil setelah masuk berhasil. */
  onLoginSuccess: () => void;
  /** Dipanggil setelah daftar berhasil. */
  onRegisterSuccess: () => void;
  /** Alasan keluar dari sesi sebelumnya, kalau ada. */
  logoutReason?: 'auth-expired' | 'manual';
  /** Kalau benar, layar memutar pembuka sendiri lebih dulu. */
  denganPembuka?: boolean;
  /** Dipanggil sekali waktu pembuka selesai. */
  onPembukaSelesai?: () => void;
}

/**
 * Layar Masuk dan Daftar.
 *
 * Isinya belum ada sampai ukuran layar pertama diketahui, karena letak
 * adegan dan lembar dihitung dari ukuran itu.
 */
export function LayarMasuk({
  onLoginSuccess,
  onRegisterSuccess,
  logoutReason,
  denganPembuka = false,
  onPembukaSelesai,
}: LayarMasukProps): React.JSX.Element {
  const { colors } = useTheme();
  const [ruang, setRuang] = useState<Ruang | null>(null);

  /**
   * Ukuran layar dipakai.
   *
   * Ukuran yang lebih pendek diabaikan, karena papan ketik Android memendekkan
   * layar. Status bar tembus yang baru berlaku sesudah layar dipasang membuat
   * layarnya jadi lebih tinggi.
   */
  const padaLayout = (event: LayoutChangeEvent): void => {
    const { width, height } = event.nativeEvent.layout;
    setRuang((sebelumnya) => {
      if (sebelumnya === null) {
        return { lebar: width, tinggi: height };
      }
      if (height > sebelumnya.tinggi) {
        return { lebar: width, tinggi: height };
      }
      if (height === sebelumnya.tinggi && width !== sebelumnya.lebar) {
        return { lebar: width, tinggi: height };
      }
      return sebelumnya;
    });
  };

  return (
    <View
      testID="layar-masuk"
      style={[gaya.layar, { backgroundColor: colors.bg }]}
      onLayout={padaLayout}
    >
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {ruang !== null ? (
        <IsiLayarMasuk
          ruang={ruang}
          onLoginSuccess={onLoginSuccess}
          onRegisterSuccess={onRegisterSuccess}
          logoutReason={logoutReason}
          denganPembuka={denganPembuka}
          onPembukaSelesai={onPembukaSelesai}
        />
      ) : null}
    </View>
  );
}

/** Props isi layar Masuk. */
interface IsiLayarMasukProps {
  /** Ukuran layar yang sudah diketahui. */
  ruang: Ruang;
  /** Dipanggil setelah masuk berhasil. */
  onLoginSuccess: () => void;
  /** Dipanggil setelah daftar berhasil. */
  onRegisterSuccess: () => void;
  /** Alasan keluar dari sesi sebelumnya, kalau ada. */
  logoutReason?: 'auth-expired' | 'manual';
  /** Kalau benar, layar memutar pembuka sendiri lebih dulu. */
  denganPembuka?: boolean;
  /** Dipanggil sekali waktu pembuka selesai. */
  onPembukaSelesai?: () => void;
}

/**
 * Isi layar Masuk dan Daftar.
 *
 * Dipisah dari layar supaya nilai awal geraknya bisa dihitung dari tata
 * letak adegan yang sudah diketahui.
 */
function IsiLayarMasuk({
  ruang,
  onLoginSuccess,
  onRegisterSuccess,
  logoutReason,
  denganPembuka = false,
  onPembukaSelesai,
}: IsiLayarMasukProps): React.JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const kurangiGerak = useReducedMotion();
  const appAktif = useAppAktif();

  const [mode, setMode] = useState<ModeAdegan>('masuk');
  const [pernahPindah, setPernahPindah] = useState(false);
  const [tenang, setTenang] = useState(true);
  const [bannerTutup, setBannerTutup] = useState(false);
  const [pergi, setPergi] = useState(false);
  const [siapLambai, setSiapLambai] = useState(false);
  // Dibaca sekali, karena app mengubah `denganPembuka` begitu pembukanya selesai.
  const [sedangPembuka, setSedangPembuka] = useState(denganPembuka && !kurangiGerak);
  const [mulai, setMulai] = useState(!sedangPembuka);
  const [tinggiForm, setTinggiForm] = useState<Record<ModeAdegan, number>>({
    masuk: TINGGI_FORM.masuk + insets.bottom,
    daftar: TINGGI_FORM.daftar + insets.bottom,
  });

  const tata = useMemo(
    () => tataAdegan(ruang.lebar, ruang.tinggi, insets.top, insets.bottom),
    [ruang.lebar, ruang.tinggi, insets.top, insets.bottom],
  );

  // Jarak supaya lembar dan bayangannya keluar layar. Di layar tinggi, jarak
  // bangun biasa belum cukup untuk menyembunyikannya selama pembuka.
  const lembarHilang = ruang.tinggi - tata.atasLembar.masuk + TINGGI_BAYANGAN;

  const nilaiMode = useSharedValue(0);
  const h = useSharedValue(0);
  const tirai = useSharedValue(0);
  const lembar = useSharedValue(
    kurangiGerak ? 0 : sedangPembuka ? lembarHilang : JARAK_BANGUN.lembar,
  );
  const penutup = useSharedValue(kurangiGerak ? 1 : 0);
  const turun = useSharedValue(sedangPembuka ? TURUN_PEMBUKA : 0);
  const guncangX = useSharedValue(0);
  const guncangY = useSharedValue(0);

  const dunia = useDuniaGerbang({
    tampil: kurangiGerak,
    gerakBerulang: appAktif && !kurangiGerak && !sedangPembuka,
  });
  const jalan = useJalanPanel(kurangiGerak);
  const motor = useMotorSinematik(kurangiGerak ? 0 : tata.geserDatang);
  const merek = useMerekPanel(kurangiGerak);

  const bolehLambai = mode === 'masuk' && appAktif && tenang;
  const { lengan, tangan, badan } = useLambai(
    siapLambai && bolehLambai && !pergi && !kurangiGerak,
  );

  const keadaanMode: KeadaanMode = { mode, nilai: nilaiMode, diam: kurangiGerak };

  const refGulir = useRef<ScrollView>(null);
  const timerSelesai = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerGulir = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerLambai = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerPembuka = useRef<ReturnType<typeof setTimeout>[]>([]);
  const onPembukaSelesaiRef = useRef(onPembukaSelesai);
  const sudahMasuk = useRef(false);

  useEffect(() => {
    onPembukaSelesaiRef.current = onPembukaSelesai;
  });

  // Frame pertama dipakai memasang dan menggambar seluruh layar, dan itu bisa
  // lama di HP yang lambat. Kalau geraknya mulai lebih dulu, awal pembukanya
  // lewat tanpa terlihat.
  useEffect(() => {
    if (mulai) {
      return undefined;
    }
    let frameKedua = 0;
    const framePertama = requestAnimationFrame(() => {
      frameKedua = requestAnimationFrame(() => {
        setMulai(true);
      });
    });
    return () => {
      cancelAnimationFrame(framePertama);
      cancelAnimationFrame(frameKedua);
    };
  }, [mulai]);

  // Semua gerak dijadwalkan sekaligus waktu mulai, jadi geraknya jalan di sisi
  // UI dan tidak tersendat waktu JS sibuk saat app baru dibuka.
  useEffect(() => {
    if (!mulai) {
      return;
    }
    if (sudahMasuk.current) {
      return;
    }
    sudahMasuk.current = true;
    if (kurangiGerak) {
      if (denganPembuka) {
        onPembukaSelesaiRef.current?.();
      }
      return;
    }

    const jadwal = sedangPembuka ? PEMBUKA : MASUK_LANGSUNG;

    dunia.bangun(jadwal);
    jalan.bangun(jadwal);
    motor.datang(jadwal.motor, tata.geserDatang);
    merek.muncul(jadwal);
    lembar.value = withDelay(
      jadwal.lembar.jeda,
      withTiming(0, {
        duration: jadwal.lembar.durasi,
        easing: standardEasing,
      }),
    );
    penutup.value = withDelay(
      jadwal.penutup.jeda,
      withTiming(1, {
        duration: jadwal.penutup.durasi,
        easing: kurvaPudar,
      }),
    );
    timerLambai.current = setTimeout(() => {
      setSiapLambai(true);
    }, jadwal.lambai);

    if (!sedangPembuka) {
      return;
    }

    turun.value = withDelay(
      MOMEN_PEMBUKA.naik.jeda,
      withTiming(0, {
        duration: MOMEN_PEMBUKA.naik.durasi,
        easing: standardEasing,
      }),
    );
    guncangX.value = withDelay(
      MOMEN_PEMBUKA.guncang.jeda,
      deretTitik(TITIK_GUNCANG_X, MOMEN_PEMBUKA.guncang.durasi, Easing.linear),
    );
    guncangY.value = withDelay(
      MOMEN_PEMBUKA.guncang.jeda,
      deretTitik(TITIK_GUNCANG_Y, MOMEN_PEMBUKA.guncang.durasi, Easing.linear),
    );
    motor.nyalakan();
    jalan.kejut();
    merek.hantam();
    merek.kilau(MOMEN_PEMBUKA.kilau);

    timerPembuka.current.push(
      setTimeout(() => {
        hapticLewat();
      }, MOMEN_PEMBUKA.getarLewat),
    );
    timerPembuka.current.push(
      setTimeout(() => {
        hapticRem();
      }, MOMEN_PEMBUKA.getarRem),
    );
    timerPembuka.current.push(
      setTimeout(() => {
        setSedangPembuka(false);
        onPembukaSelesaiRef.current?.();
      }, MOMEN_PEMBUKA.selesai),
    );
  }, [
    mulai,
    dunia,
    jalan,
    motor,
    merek,
    kurangiGerak,
    denganPembuka,
    sedangPembuka,
    tata,
    lembar,
    penutup,
    turun,
    guncangX,
    guncangY,
  ]);

  /** Menghentikan lambai yang sedang berjalan. */
  const hentikanLambai = (): void => {
    if (timerLambai.current !== null) {
      clearTimeout(timerLambai.current);
      timerLambai.current = null;
    }
    setSiapLambai(false);
  };

  const keDaftar = (): void => {
    Keyboard.dismiss();
    refGulir.current?.scrollTo({ y: 0, animated: !kurangiGerak });
    hentikanLambai();
    setPernahPindah(true);
    if (kurangiGerak) {
      nilaiMode.value = 1;
      motor.taruh(tata.geserPergi);
      merek.aturKalimat(false);
    } else {
      nilaiMode.value = withTiming(1, {
        duration: GANTI_MODE.lapisan,
        easing: standardEasing,
      });
      motor.pergi(tata.geserPergi);
      merek.aturKalimat(false, GANTI_MODE.kalimatHilang);
    }
    setMode('daftar');
  };

  const keMasuk = (): void => {
    Keyboard.dismiss();
    refGulir.current?.scrollTo({ y: 0, animated: !kurangiGerak });
    hentikanLambai();
    setPernahPindah(true);
    if (kurangiGerak) {
      nilaiMode.value = 0;
      motor.taruh(0);
      merek.aturKalimat(true);
    } else {
      nilaiMode.value = withTiming(0, {
        duration: GANTI_MODE.lapisan,
        easing: standardEasing,
      });
      motor.datang(GANTI_MODE.motorDatang, tata.geserDatang);
      merek.aturKalimat(true, GANTI_MODE.kalimatMuncul);
    }
    setMode('masuk');
    if (!kurangiGerak) {
      timerLambai.current = setTimeout(() => {
        setSiapLambai(true);
      }, GANTI_MODE.lambai);
    }
  };

  const berhasilMasuk = (): void => {
    if (kurangiGerak) {
      onLoginSuccess();
      return;
    }
    setPergi(true);
    motor.melesat(tata.geserLesat);
    jalan.melesat();
    merek.sembunyikan();
    lembar.value = withDelay(
      SUKSES_MASUK.lembar.jeda,
      withTiming(lembarHilang, {
        duration: SUKSES_MASUK.lembar.durasi,
        easing: exitEasing,
      }),
    );
    tirai.value = withDelay(
      SUKSES_MASUK.redup.jeda,
      withTiming(SUKSES_MASUK.redup.tirai, {
        duration: SUKSES_MASUK.redup.durasi,
        easing: kurvaRedup,
      }),
    );
    penutup.value = withDelay(
      SUKSES_MASUK.redup.jeda,
      withTiming(0, {
        duration: SUKSES_MASUK.redup.durasi,
        easing: kurvaRedup,
      }),
    );
    // Gulir ditunda supaya centang sempat terlihat, karena di layar pendek
    // tombolnya ikut tergulir.
    timerGulir.current = setTimeout(() => {
      refGulir.current?.scrollTo({ y: 0, animated: true });
    }, SUKSES_MASUK.gulir);
    timerSelesai.current = setTimeout(() => {
      onLoginSuccess();
    }, SUKSES_MASUK.selesai);
  };

  const berhasilDaftar = (): void => {
    if (kurangiGerak) {
      onRegisterSuccess();
      return;
    }
    h.value = withDelay(
      SUKSES_DAFTAR.form.jeda,
      withTiming(1, {
        duration: SUKSES_DAFTAR.form.durasi,
        easing: exitEasing,
      }),
    );
    timerSelesai.current = setTimeout(() => {
      onRegisterSuccess();
    }, SUKSES_DAFTAR.selesai);
  };

  /** Catat tinggi form yang tampil, supaya tinggi lembar ikut form itu. */
  const catatTinggi = (modeForm: ModeAdegan, tinggi: number): void => {
    setTinggiForm((sebelumnya) => {
      if (sebelumnya[modeForm] === tinggi) {
        return sebelumnya;
      }
      return { ...sebelumnya, [modeForm]: tinggi };
    });
  };

  // Timer selesai, timer gulir, dan timer lambai dibersihkan saat layar dibongkar.
  useEffect(
    () => () => {
      if (timerSelesai.current !== null) {
        clearTimeout(timerSelesai.current);
        timerSelesai.current = null;
      }
      if (timerGulir.current !== null) {
        clearTimeout(timerGulir.current);
        timerGulir.current = null;
      }
      if (timerLambai.current !== null) {
        clearTimeout(timerLambai.current);
        timerLambai.current = null;
      }
      timerPembuka.current.forEach((timer) => {
        clearTimeout(timer);
      });
      timerPembuka.current = [];
    },
    [],
  );

  const gayaSembunyi = useAnimatedStyle(() => ({
    opacity: 1 - h.value,
    transform: [{ translateY: -8 * h.value }, { scale: 1 - 0.03 * h.value }],
  }));

  const gayaLembar = useAnimatedStyle(() => ({
    transform: [{ translateY: lembar.value }],
  }));

  const gayaPenutup = useAnimatedStyle(() => ({
    opacity: penutup.value,
  }));

  const gayaTirai = useAnimatedStyle(() => ({
    opacity: tirai.value,
  }));

  const gayaGuncang = useAnimatedStyle(() => ({
    transform: [
      { translateX: guncangX.value },
      { translateY: guncangY.value },
    ],
  }));

  const gayaNaikDepan = useAnimatedStyle(() => ({
    transform: [{ translateY: turun.value }],
  }));

  const gayaNaikMerek = useAnimatedStyle(() => ({
    transform: [{ translateY: turun.value }],
  }));

  const atasMasuk = tata.atasLembar.masuk;
  const atasDaftar = tata.atasLembar.daftar;
  const gayaRuang = useAnimatedStyle(() => ({
    height:
      atasMasuk - TINGGI_BAYANGAN + (atasDaftar - atasMasuk) * nilaiMode.value,
  }));

  // Kalau gerakan dikurangi, ruangnya diambil dari mode di render, supaya
  // lembar pindah di frame yang sama dengan form.
  const gayaRuangDiam = { height: tata.atasLembar[mode] - TINGGI_BAYANGAN };

  const bannerSesi = logoutReason === 'auth-expired' && !bannerTutup;
  const tinggiBayang = TINGGI_BAYANGAN + SUDUT_LEMBAR;

  return (
    <>
      <ScrollView
        ref={refGulir}
        testID="gulir-masuk"
        style={gaya.gulir}
        contentContainerStyle={gaya.isiGulir}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="never"
        scrollEnabled={!sedangPembuka}
      >
        <Animated.View
          testID="panggung-adegan"
          style={[
            gaya.panggung,
            { top: tata.nolAdegan, width: tata.lebar, height: TINGGI_ADEGAN },
            gayaGuncang,
          ]}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <DuniaGerbang nilai={dunia.nilai} lebar={tata.lebar} mode={keadaanMode} />
          <LapisMode
            keadaan={keadaanMode}
            geserDaftar={GESER_DAFTAR.depan}
            testID="lapis-depan"
          >
            <Animated.View
              testID="naik-depan"
              style={[gaya.naikDepan, gayaNaikDepan]}
              pointerEvents="none"
            >
              <JalanPanel
                nilai={jalan.nilai}
                lebar={tata.lebar}
                kiriMotor={tata.kiriMotor}
                rodaDepanX={tata.rodaDepanX}
                geser={motor.nilai.geser}
                rem={motor.nilai.rem}
                bawah={Math.max(ruang.tinggi - tata.nolAdegan - TINGGI_ADEGAN, 0)}
              />
              <MotorSinematik
                nilai={motor.nilai}
                kiri={tata.kiriMotor}
                lengan={lengan}
                tangan={tangan}
                badan={badan}
              />
            </Animated.View>
          </LapisMode>
        </Animated.View>

        {/* Pemandangan diredupkan dengan tirai sewarna latar, bukan opacity di
            panggungnya, karena di Android lapisan yang bertumpuk jadi saling
            tembus. */}
        <Animated.View
          testID="tirai-redup"
          style={[
            gaya.tirai,
            {
              width: tata.lebar,
              height: ruang.tinggi,
              backgroundColor: colors.bg,
            },
            gayaTirai,
          ]}
          pointerEvents="none"
        />

        <Animated.View
          testID="naik-merek"
          style={[
            gaya.naikMerek,
            { width: tata.lebar, height: ruang.tinggi },
            gayaNaikMerek,
          ]}
          pointerEvents="none"
        >
          <MerekPanel nilai={merek.nilai} lebar={tata.lebar} atas={tata.nolMerek} />
        </Animated.View>

        <Animated.View
          testID="ruang-adegan"
          style={kurangiGerak ? gayaRuangDiam : gayaRuang}
        />

        <Animated.View
          testID="lembar"
          style={[gaya.lembar, gayaLembar]}
          pointerEvents={pergi || sedangPembuka ? 'none' : 'auto'}
          accessibilityElementsHidden={sedangPembuka}
          importantForAccessibility={sedangPembuka ? 'no-hide-descendants' : 'auto'}
        >
          <View
            testID="bayangan-lembar"
            style={[gaya.bayangan, { width: tata.lebar, height: tinggiBayang }]}
            pointerEvents="none"
          >
            <Svg width={tata.lebar} height={tinggiBayang}>
              <Defs>
                {/* Bayangan diteruskan 28 dp ke balik lembar, supaya sudut
                    bulat tidak memperlihatkan ujungnya. */}
                <LinearGradient id="bayangan-lembar" x1={0} y1={0} x2={0} y2={1}>
                  <Stop offset={0} stopColor="#000000" stopOpacity={0} />
                  <Stop
                    offset={TINGGI_BAYANGAN / tinggiBayang}
                    stopColor="#000000"
                    stopOpacity={0.5}
                  />
                  <Stop offset={1} stopColor="#000000" stopOpacity={0.5} />
                </LinearGradient>
              </Defs>
              <Rect
                x={0}
                y={0}
                width={tata.lebar}
                height={tinggiBayang}
                fill="url(#bayangan-lembar)"
              />
            </Svg>
          </View>

          <View
            testID="muka-lembar"
            style={[
              gaya.muka,
              {
                marginTop: TINGGI_BAYANGAN,
                borderTopLeftRadius: SUDUT_LEMBAR,
                borderTopRightRadius: SUDUT_LEMBAR,
                borderTopWidth: 1,
                borderTopColor: colors.edgeHighlight,
                backgroundColor: colors.bg,
                paddingTop: JARAK_ATAS_FORM,
              },
            ]}
          >
            <Animated.View
              testID="wadah-form"
              style={[{ height: tinggiForm[mode] }, gayaSembunyi]}
            >
              {mode === 'masuk' ? (
                <Animated.View
                  key="masuk"
                  testID="wadah-form-masuk"
                  exiting={kurangiGerak ? undefined : KELUAR_MASUK}
                  style={gaya.form}
                  onLayout={(event) => catatTinggi('masuk', event.nativeEvent.layout.height)}
                >
                  <FormMasuk
                    arahMasuk={
                      kurangiGerak ? 'diam' : pernahPindah ? 'kiri' : 'bawah'
                    }
                    jedaMuncul={sedangPembuka ? MOMEN_PEMBUKA.form : undefined}
                    bannerSesi={bannerSesi}
                    onTutupBannerSesi={() => setBannerTutup(true)}
                    onBerhasil={berhasilMasuk}
                    onKeDaftar={keDaftar}
                    onTenangBerubah={setTenang}
                    insetBawah={insets.bottom}
                  />
                </Animated.View>
              ) : (
                <Animated.View
                  key="daftar"
                  testID="wadah-form-daftar"
                  exiting={kurangiGerak ? undefined : KELUAR_DAFTAR}
                  style={gaya.form}
                  onLayout={(event) => catatTinggi('daftar', event.nativeEvent.layout.height)}
                >
                  <FormDaftar
                    arahMasuk={kurangiGerak ? 'diam' : 'kanan'}
                    onBerhasil={berhasilDaftar}
                    onKeMasuk={keMasuk}
                    insetBawah={insets.bottom}
                  />
                </Animated.View>
              )}
            </Animated.View>
          </View>
        </Animated.View>
      </ScrollView>

      <Animated.View
        testID="penutup-status-bar"
        style={[
          gaya.penutup,
          { height: insets.top, backgroundColor: WARNA_ADEGAN.penutup },
          gayaPenutup,
        ]}
        pointerEvents="none"
      />

      {sedangPembuka ? (
        <AdeganJauh
          lebar={tata.lebar}
          tinggi={ruang.tinggi}
          ufuk={tata.nolAdegan + UFUK_JAUH}
          mulai={mulai}
        />
      ) : null}
    </>
  );
}

const gaya = StyleSheet.create({
  layar: {
    flex: 1,
  },
  gulir: {
    flex: 1,
  },
  isiGulir: {
    flexGrow: 1,
  },
  panggung: {
    position: 'absolute',
    left: 0,
  },
  tirai: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  naikDepan: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  naikMerek: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  lembar: {
    flexGrow: 1,
  },
  bayangan: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  muka: {
    flexGrow: 1,
  },
  form: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
  penutup: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
});
