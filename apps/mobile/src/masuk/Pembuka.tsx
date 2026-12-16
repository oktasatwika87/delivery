/**
 * Pembuka singkat saat app dibuka.
 *
 * Pembuka ini muncul sekali setiap app dibuka dan hanya kalau sesinya masih
 * ada. Logo dan namanya pudar masuk sebentar lalu pudar keluar, dan layar
 * berikutnya dipasang.
 *
 * Isinya dipasang sejak render pertama, jadi tidak ada layar kosong di depan.
 */

import React, { useEffect, useRef } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { exitEasing, standardEasing } from '../components/motion/presets';
import { Logo } from '../theme/Logo';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { PEMBUKA_PENDEK } from './jadwalAdegan';

/** Tinggi logo di pembuka. */
const TINGGI_LOGO = 129;

export interface PembukaProps {
  /** Dipanggil setelah pembuka selesai. */
  onSelesai: () => void;
}

/**
 * Pembuka singkat saat app dibuka.
 */
export function Pembuka({ onSelesai }: PembukaProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();
  const opacity = useSharedValue(kurangiGerak ? 1 : 0);

  // Fungsi selesai disimpan di ref, jadi App boleh memberi fungsi baru
  // setiap kali digambar.
  const onSelesaiRef = useRef(onSelesai);
  const timerSelesai = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onSelesaiRef.current = onSelesai;
  });

  // Satu timer selesai, dimulai sejak pemasangan.
  useEffect(() => {
    timerSelesai.current = setTimeout(() => {
      onSelesaiRef.current();
    }, PEMBUKA_PENDEK.selesai);

    return () => {
      if (timerSelesai.current !== null) {
        clearTimeout(timerSelesai.current);
        timerSelesai.current = null;
      }
    };
  }, []);

  // Gerak pudar masuk lalu pudar keluar. Kalau gerakan dikurangi, logo dan
  // namanya diam selama waktu yang sama.
  useEffect(() => {
    if (kurangiGerak) {
      return;
    }
    opacity.value = withSequence(
      withTiming(1, {
        duration: PEMBUKA_PENDEK.muncul.durasi,
        easing: standardEasing,
      }),
      withDelay(
        PEMBUKA_PENDEK.hilang.jeda - PEMBUKA_PENDEK.muncul.durasi,
        withTiming(0, {
          duration: PEMBUKA_PENDEK.hilang.durasi,
          easing: exitEasing,
        }),
      ),
    );
  }, [kurangiGerak, opacity]);

  const gayaMerek = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View testID="pembuka" style={[styles.layar, { backgroundColor: colors.bg }]}>
      {/* Sama seperti beranda sesudahnya, supaya ukuran layarnya tidak berubah
          waktu beranda dipasang. */}
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.bg}
        translucent={false}
      />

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
    </View>
  );
}

const styles = StyleSheet.create({
  layar: {
    flex: 1,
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
