/**
 * Panel merek layar Masuk.
 *
 * Panel ini gelap, berisi logo, nama, kalimat, dan rute yang digambar.
 * Panelnya memendek dan memanjang saat layar berganti ke Daftar lalu kembali,
 * jadi semua isinya ikut bergerak di dalamnya.
 *
 * Rute dan titiknya disembunyikan dari pembaca layar, karena yang perlu
 * dibaca orang cuma nama dan kalimatnya.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { LatarGradasi } from '../components/LatarGradasi';
import { useAyunHelm } from '../components/motion/useAyunHelm';
import { useLambai } from '../components/motion/useLambai';
import {
  ANGGUK_RIDER,
  deretTitik,
  exitEasing,
  motorEasing,
  standardEasing,
  titikPanelTurun,
} from '../components/motion/presets';
import { Logo } from '../theme/Logo';
import { useTheme } from '../theme/ThemeProvider';
import { fontFamily, motion, space, type } from '../theme/tokens';
import { jalurPanel, type ModePanel } from './hitunganPanel';
import {
  JADWAL_KE_DAFTAR,
  JADWAL_KE_MASUK,
  JADWAL_MASUK_PERTAMA,
  JADWAL_SUKSES_MASUK,
} from './jadwalMasuk';
import { PengendaraDiJalur } from './PengendaraDiJalur';

/** Path rute yang bisa digambar sedikit demi sedikit. */
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Tinggi logo di dalam panel. */
const TINGGI_LOGO = 129;

export interface PanelMerekProps {
  /** Lebar layar. */
  lebar: number;
  /** Tinggi panel dan jarak atas logo tiap mode, hasil tataPanel (inset atas sudah masuk). */
  tinggiMasuk: number;
  jarakAtasMasuk: number;
  tinggiDaftar: number;
  jarakAtasDaftar: number;
  mode: ModePanel;
  /** Masuk berhasil: pengemudi pergi ke kanan. */
  pergi: boolean;
  /** Layar mengizinkan lambai: mode Masuk, app aktif, form tenang. */
  bolehLambai: boolean;
}

/**
 * Panel merek.
 *
 * Semuanya digerakkan dari nilai bersama, jadi tiap lapisan bisa berubah
 * tanpa komponen lain ikut bergeser.
 */
export function PanelMerek({
  lebar,
  tinggiMasuk,
  jarakAtasMasuk,
  tinggiDaftar,
  jarakAtasDaftar,
  mode,
  pergi,
  bolehLambai,
}: PanelMerekProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();
  const jalur = useMemo(() => jalurPanel(lebar, tinggiMasuk), [lebar, tinggiMasuk]);
  /** Panjang rute, dibulatkan ke atas supaya ujung garis tidak jatuh di celah. */
  const panjangRute = Math.ceil(jalur.panjangRute);

  const { sudut, ayunkan } = useAyunHelm();
  const [siapLambai, setSiapLambai] = useState(false);

  const turun = useSharedValue(kurangiGerak ? 0 : -tinggiMasuk);
  const tinggi = useSharedValue(tinggiMasuk);
  const jarakAtas = useSharedValue(jarakAtasMasuk);
  const logo = useSharedValue(kurangiGerak ? 1 : 0);
  const nama = useSharedValue(kurangiGerak ? 1 : 0);
  const kalimat = useSharedValue(kurangiGerak ? 1 : 0);
  const garis = useSharedValue(1);
  const cahaya = useSharedValue(kurangiGerak ? 1 : 0);
  const naikNama = useSharedValue(kurangiGerak ? 0 : 25);
  const gambar = useSharedValue(kurangiGerak ? 0 : panjangRute);
  const jarak = useSharedValue(kurangiGerak ? jalur.jarakDiam : 0);
  const condong = useSharedValue(0);

  const { lengan, tangan, badan } = useLambai(
    siapLambai && bolehLambai && !pergi && !kurangiGerak,
  );

  const timerLambai = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sudahDipasang = useRef(false);
  const modeSebelumnya = useRef(mode);
  const pergiSebelumnya = useRef(pergi);

  /** Membatalkan timer lambai yang masih jalan. */
  const hentikanLambai = useCallback(() => {
    if (timerLambai.current !== null) {
      clearTimeout(timerLambai.current);
      timerLambai.current = null;
    }
  }, []);

  const gayaWadah = useAnimatedStyle(() => ({
    height: tinggi.value,
    transform: [{ translateY: turun.value }],
  }));

  const gayaGradasi = useAnimatedStyle(() => ({
    transform: [
      { translateY: (tinggi.value - tinggiMasuk) / 2 },
      { scaleY: tinggi.value / tinggiMasuk },
    ],
  }));

  const gayaCahaya = useAnimatedStyle(() => ({ opacity: cahaya.value }));
  const gayaGaris = useAnimatedStyle(() => ({ opacity: garis.value }));
  const gayaLogo = useAnimatedStyle(() => ({ opacity: logo.value }));
  const gayaNama = useAnimatedStyle(() => ({
    opacity: nama.value,
    transform: [{ translateY: naikNama.value }],
  }));
  const gayaKalimat = useAnimatedStyle(() => ({ opacity: kalimat.value }));
  const gayaIsi = useAnimatedStyle(() => ({ paddingTop: jarakAtas.value }));

  const propsGaris = useAnimatedProps(() => ({
    strokeDashoffset: gambar.value,
  }));

  /** Gerak waktu panel dipasang. */
  useEffect(() => {
    if (sudahDipasang.current) {
      return;
    }
    sudahDipasang.current = true;

    if (kurangiGerak) {
      return;
    }

    const jadwal = JADWAL_MASUK_PERTAMA;

    turun.value = deretTitik(
      titikPanelTurun(tinggiMasuk),
      jadwal.panel.durasi,
      standardEasing,
    );

    logo.value = withDelay(
      jadwal.logo.jeda,
      withTiming(1, { duration: jadwal.logo.durasi, easing: standardEasing }),
    );

    ayunkan(jadwal.helm);

    nama.value = withDelay(
      jadwal.nama.jeda,
      withTiming(1, { duration: jadwal.nama.durasi, easing: standardEasing }),
    );
    naikNama.value = withDelay(
      jadwal.nama.jeda,
      withTiming(0, { duration: jadwal.nama.durasi, easing: standardEasing }),
    );

    kalimat.value = withDelay(
      jadwal.kalimat.jeda,
      withTiming(1, { duration: jadwal.kalimat.durasi, easing: standardEasing }),
    );

    gambar.value = withDelay(
      jadwal.rute.jeda,
      withTiming(0, { duration: jadwal.rute.durasi, easing: standardEasing }),
    );

    cahaya.value = withDelay(
      jadwal.cahaya.jeda,
      withTiming(1, { duration: jadwal.cahaya.durasi, easing: standardEasing }),
    );

    jarak.value = withDelay(
      jadwal.pengendara.jeda,
      withTiming(jalur.jarakDiam, {
        duration: jadwal.pengendara.durasi,
        easing: motorEasing,
      }),
    );

    condong.value = withDelay(
      jadwal.angguk,
      deretTitik(ANGGUK_RIDER, motion.duration.angguk, standardEasing),
    );

    timerLambai.current = setTimeout(() => {
      setSiapLambai(true);
    }, jadwal.lambai);
  }, [
    ayunkan,
    cahaya,
    condong,
    gambar,
    jarak,
    kalimat,
    kurangiGerak,
    logo,
    nama,
    naikNama,
    tinggiMasuk,
    turun,
    jalur,
  ]);

  /** Gerak saat panel berganti mode. */
  useEffect(() => {
    if (mode === modeSebelumnya.current) {
      return;
    }
    modeSebelumnya.current = mode;

    hentikanLambai();
    setSiapLambai(false);
    cancelAnimation(condong);
    condong.value = 0;

    if (mode === 'daftar') {
      if (kurangiGerak) {
        tinggi.value = tinggiDaftar;
        jarakAtas.value = jarakAtasDaftar;
        kalimat.value = 0;
        garis.value = 0;
        cahaya.value = 0;
        jarak.value = jalur.jarakAkhir;
        return;
      }

      tinggi.value = withTiming(tinggiDaftar, {
        duration: JADWAL_KE_DAFTAR.tinggi.durasi,
        easing: standardEasing,
      });
      jarakAtas.value = withTiming(jarakAtasDaftar, {
        duration: JADWAL_KE_DAFTAR.tinggi.durasi,
        easing: standardEasing,
      });
      kalimat.value = withTiming(0, {
        duration: JADWAL_KE_DAFTAR.pudar.durasi,
        easing: exitEasing,
      });
      garis.value = withTiming(0, {
        duration: JADWAL_KE_DAFTAR.pudar.durasi,
        easing: exitEasing,
      });
      cahaya.value = withTiming(0, {
        duration: JADWAL_KE_DAFTAR.pudar.durasi,
        easing: exitEasing,
      });
      jarak.value = withTiming(jalur.jarakAkhir, {
        duration: JADWAL_KE_DAFTAR.pengendara.durasi,
        easing: exitEasing,
      });
      return;
    }

    if (kurangiGerak) {
      tinggi.value = tinggiMasuk;
      jarakAtas.value = jarakAtasMasuk;
      kalimat.value = 1;
      garis.value = 1;
      gambar.value = 0;
      cahaya.value = 1;
      jarak.value = jalur.jarakDiam;
      return;
    }

    tinggi.value = withTiming(tinggiMasuk, {
      duration: JADWAL_KE_MASUK.tinggi.durasi,
      easing: standardEasing,
    });
    jarakAtas.value = withTiming(jarakAtasMasuk, {
      duration: JADWAL_KE_MASUK.tinggi.durasi,
      easing: standardEasing,
    });
    kalimat.value = withTiming(1, {
      duration: JADWAL_KE_MASUK.kalimat.durasi,
      easing: standardEasing,
    });
    garis.value = 1;
    gambar.value = withSequence(
      withTiming(panjangRute, { duration: 0 }),
      withDelay(
        JADWAL_KE_MASUK.rute.jeda,
        withTiming(0, {
          duration: JADWAL_KE_MASUK.rute.durasi,
          easing: standardEasing,
        }),
      ),
    );
    cahaya.value = withDelay(
      JADWAL_KE_MASUK.cahaya.jeda,
      withTiming(1, {
        duration: JADWAL_KE_MASUK.cahaya.durasi,
        easing: standardEasing,
      }),
    );
    jarak.value = withSequence(
      withTiming(0, { duration: 0 }),
      withDelay(
        JADWAL_KE_MASUK.pengendara.jeda,
        withTiming(jalur.jarakDiam, {
          duration: JADWAL_KE_MASUK.pengendara.durasi,
          easing: motorEasing,
        }),
      ),
    );
    condong.value = withDelay(
      JADWAL_KE_MASUK.angguk,
      deretTitik(ANGGUK_RIDER, motion.duration.angguk, standardEasing),
    );

    timerLambai.current = setTimeout(() => {
      setSiapLambai(true);
    }, JADWAL_KE_MASUK.lambai);
  }, [
    cahaya,
    condong,
    gambar,
    garis,
    hentikanLambai,
    kalimat,
    kurangiGerak,
    mode,
    panjangRute,
    tinggi,
    tinggiDaftar,
    tinggiMasuk,
    jarak,
    jalur,
    jarakAtas,
    jarakAtasDaftar,
    jarakAtasMasuk,
  ]);

  /** Gerak saat masuk berhasil. */
  useEffect(() => {
    if (!pergi || pergiSebelumnya.current) {
      return;
    }
    pergiSebelumnya.current = true;

    hentikanLambai();
    setSiapLambai(false);
    cancelAnimation(condong);
    condong.value = 0;

    if (kurangiGerak) {
      return;
    }

    jarak.value = withDelay(
      JADWAL_SUKSES_MASUK.pengendara.jeda,
      withTiming(jalur.jarakAkhir, {
        duration: JADWAL_SUKSES_MASUK.pengendara.durasi,
        easing: motorEasing,
      }),
    );
  }, [condong, hentikanLambai, jarak, jalur, kurangiGerak, pergi]);

  /** Timer lambai dibatalkan saat panel dilepas. */
  useEffect(() => () => {
    hentikanLambai();
  }, [hentikanLambai]);

  return (
    <Animated.View testID="panel-merek" style={[styles.wadah, gayaWadah]}>
      <Animated.View
        testID="panel-gradasi"
        style={[styles.gradasi, { width: lebar, height: tinggiMasuk }, gayaGradasi]}
      >
        <LatarGradasi
          lebar={lebar}
          tinggi={tinggiMasuk}
          warnaAtas={colors.brandPanel}
          warnaBawah={colors.bg}
        />
      </Animated.View>

      <Animated.View
        testID="rute-cahaya"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.lapisan, gayaCahaya]}
      >
        <Svg width={lebar} height={tinggiMasuk}>
          <Path
            d={jalur.dRute}
            stroke={colors.brandGlow}
            strokeWidth={14}
            strokeOpacity={0.25}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d={jalur.dRute}
            stroke={colors.brandGlow}
            strokeWidth={9}
            strokeOpacity={0.35}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </Animated.View>

      <Animated.View
        testID="rute-garis"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.lapisan, gayaGaris]}
      >
        <Svg width={lebar} height={tinggiMasuk}>
          <AnimatedPath
            d={jalur.dRute}
            stroke={colors.brandRoute}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={[panjangRute, panjangRute]}
            animatedProps={propsGaris}
          />
        </Svg>
      </Animated.View>

      <Animated.View
        testID="rute-titik"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.lapisan, gayaCahaya]}
      >
        <Svg width={lebar} height={tinggiMasuk}>
          <Circle
            cx={jalur.titikAwal.x}
            cy={jalur.titikAwal.y}
            r={8}
            fill={colors.bg}
            stroke={colors.text}
            strokeWidth={3}
          />
          <Circle
            cx={jalur.titikAkhir.x}
            cy={jalur.titikAkhir.y}
            r={22}
            fill={colors.brandRoute}
            fillOpacity={0.16}
          />
          <Circle
            cx={jalur.titikAkhir.x}
            cy={jalur.titikAkhir.y}
            r={8}
            fill={colors.brandRoute}
          />
        </Svg>
      </Animated.View>

      <Animated.View testID="panel-isi" style={[styles.isi, gayaIsi]}>
        <Animated.View
          testID="panel-logo"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={gayaLogo}
        >
          <Logo height={TINGGI_LOGO} ayun={sudut} />
        </Animated.View>

        <Animated.View testID="panel-nama" style={[styles.nama, gayaNama]}>
          <Text style={[type.display, { color: colors.text }]}>M Delivery</Text>
        </Animated.View>

        <Animated.View testID="panel-kalimat" style={[styles.kalimat, gayaKalimat]}>
          <Text style={[type.bodyMd, { color: colors.textSubtle, textAlign: 'center' }]}>
            Sinyal boleh hilang,{' '}
            <Text style={{ fontFamily: fontFamily.semibold, color: colors.text }}>
              order tetap jalan
            </Text>
          </Text>
        </Animated.View>
      </Animated.View>

      <PengendaraDiJalur
        jalur={jalur}
        jarak={jarak}
        condong={condong}
        lengan={lengan}
        tangan={tangan}
        badan={badan}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wadah: {
    width: '100%',
    overflow: 'hidden',
  },
  gradasi: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  lapisan: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  isi: {
    alignItems: 'center',
  },
  nama: {
    marginTop: space[5],
  },
  kalimat: {
    marginTop: space[2],
  },
});
