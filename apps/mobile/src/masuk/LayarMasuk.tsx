/**
 * Layar Masuk dan Daftar.
 *
 * Satu layar untuk dua form. Panel merek di atas, form di bawahnya, dan
 * formnya berganti tempat saat orang mau daftar atau kembali masuk.
 *
 * Ruang layar dipakai untuk menghitung tinggi panel, jadi panel dan form
 * baru dipasang setelah ukuran layar pertama diketahui.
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
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { exitEasing, keluarKeKanan, keluarKeKiri } from '../components/motion/presets';
import { useAppAktif } from '../customer/useAppAktif';
import { useTheme } from '../theme/ThemeProvider';
import { FormDaftar } from './FormDaftar';
import { FormMasuk } from './FormMasuk';
import { tataPanel, type ModePanel } from './hitunganPanel';
import { JADWAL_SUKSES_DAFTAR, JADWAL_SUKSES_MASUK } from './jadwalMasuk';
import { PanelMerek } from './PanelMerek';

/** Pembangun keluar dibuat sekali di tingkat modul. */
const KELUAR_MASUK = keluarKeKiri();
const KELUAR_DAFTAR = keluarKeKanan();

/** Ukuran layar pertama, dipakai untuk menghitung tinggi panel. */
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
}

/**
 * Layar Masuk dan Daftar.
 */
export function LayarMasuk({
  onLoginSuccess,
  onRegisterSuccess,
  logoutReason,
}: LayarMasukProps): React.JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const kurangiGerak = useReducedMotion();
  const appAktif = useAppAktif();

  const [ruang, setRuang] = useState<Ruang | null>(null);
  const [mode, setMode] = useState<ModePanel>('masuk');
  const [pernahPindah, setPernahPindah] = useState(false);
  const [tenang, setTenang] = useState(true);
  const [bannerTutup, setBannerTutup] = useState(false);
  const [pergi, setPergi] = useState(false);

  /** Berapa banyak form disembunyikan, nol sampai satu. */
  const h = useSharedValue(0);
  const timerSelesai = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Pakai ukuran layar pertama saja, papan ketik tidak boleh mengubah tata panel. */
  const padaLayout = (event: LayoutChangeEvent): void => {
    const { width, height } = event.nativeEvent.layout;
    setRuang((sebelumnya) => {
      if (sebelumnya !== null) {
        return sebelumnya;
      }
      return { lebar: width, tinggi: height };
    });
  };

  const tata = useMemo(() => {
    if (ruang === null) {
      return null;
    }
    return {
      masuk: tataPanel(ruang.tinggi, insets.top, insets.bottom, 'masuk'),
      daftar: tataPanel(ruang.tinggi, insets.top, insets.bottom, 'daftar'),
    };
  }, [ruang, insets.top, insets.bottom]);

  const gayaSembunyi = useAnimatedStyle(() => ({
    opacity: 1 - h.value,
    transform: [{ translateY: -8 * h.value }, { scale: 1 - 0.03 * h.value }],
  }));

  const bannerSesi = logoutReason === 'auth-expired' && !bannerTutup;
  const bolehLambai = mode === 'masuk' && appAktif && tenang;

  const keDaftar = (): void => {
    Keyboard.dismiss();
    setPernahPindah(true);
    setMode('daftar');
  };

  const keMasuk = (): void => {
    Keyboard.dismiss();
    setPernahPindah(true);
    setMode('masuk');
  };

  const berhasilMasuk = (): void => {
    if (kurangiGerak) {
      onLoginSuccess();
      return;
    }
    setPergi(true);
    h.value = withDelay(
      JADWAL_SUKSES_MASUK.form.jeda,
      withTiming(1, {
        duration: JADWAL_SUKSES_MASUK.form.durasi,
        easing: exitEasing,
      }),
    );
    timerSelesai.current = setTimeout(() => {
      onLoginSuccess();
    }, JADWAL_SUKSES_MASUK.selesai);
  };

  const berhasilDaftar = (): void => {
    if (kurangiGerak) {
      onRegisterSuccess();
      return;
    }
    h.value = withDelay(
      JADWAL_SUKSES_DAFTAR.form.jeda,
      withTiming(1, {
        duration: JADWAL_SUKSES_DAFTAR.form.durasi,
        easing: exitEasing,
      }),
    );
    timerSelesai.current = setTimeout(() => {
      onRegisterSuccess();
    }, JADWAL_SUKSES_DAFTAR.selesai);
  };

  // Timer selesai dibersihkan saat layar dibongkar.
  useEffect(
    () => () => {
      if (timerSelesai.current !== null) {
        clearTimeout(timerSelesai.current);
        timerSelesai.current = null;
      }
    },
    [],
  );

  return (
    <View
      testID="layar-masuk"
      style={[gaya.layar, { backgroundColor: colors.bg }]}
      onLayout={padaLayout}
    >
      <StatusBar barStyle="light-content" backgroundColor={colors.brandPanel} />

      {ruang !== null && tata !== null ? (
        <ScrollView
          testID="gulir-masuk"
          style={gaya.gulir}
          contentContainerStyle={gaya.isiGulir}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentInsetAdjustmentBehavior="never"
        >
          <PanelMerek
            lebar={ruang.lebar}
            tinggiMasuk={tata.masuk.tinggi}
            jarakAtasMasuk={tata.masuk.jarakAtas}
            tinggiDaftar={tata.daftar.tinggi}
            jarakAtasDaftar={tata.daftar.jarakAtas}
            mode={mode}
            pergi={pergi}
            bolehLambai={bolehLambai}
          />

          <Animated.View testID="wadah-form" style={[gaya.wadahForm, gayaSembunyi]}>
            {mode === 'masuk' ? (
              <Animated.View
                key="masuk"
                testID="wadah-form-masuk"
                exiting={kurangiGerak ? undefined : KELUAR_MASUK}
              >
                <FormMasuk
                  arahMasuk={
                    kurangiGerak ? 'diam' : pernahPindah ? 'kiri' : 'bawah'
                  }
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
        </ScrollView>
      ) : null}
    </View>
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
  wadahForm: {
    flex: 1,
  },
});
