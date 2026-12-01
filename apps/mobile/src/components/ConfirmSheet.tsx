/**
 * Lembar konfirmasi dari bawah.
 *
 * Lembar muncul dari bawah layar untuk minta kepastian pengguna. Lembar naik
 * sambil motornya jalan ke kanan, dan keluar dengan motor berbalik ke kiri
 * kalau Tidak yang dipilih.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from './Button';
import { RiderArt, UKURAN_RIDER } from './RiderArt';
import { ANGGUK_RIDER, deretTitik, exitEasing, standardEasing } from './motion/presets';
import { useTheme } from '../theme/ThemeProvider';
import { elevation, motion, radius, space, type } from '../theme/tokens';

/** Jarak gambar motor dari tepi lembar. */
const MARGIN_GAMBAR = 12;
/** Tinggi baris gambar motor. */
const TINGGI_BARIS = 80;
/** Tebal garis rel dan garis biru di baris gambar. */
const TEBAL_GARIS = 3 * UKURAN_RIDER.skala;
/** Ujung kanan garis biru saat diam, dari tepi lembar sampai bawah roda depan. */
const PANJANG_GARIS_BIRU = MARGIN_GAMBAR + UKURAN_RIDER.ujungRodaDepanX;

/** Durasi motor berjalan ke tempatnya saat lembar dibuka. */
const DURASI_MASUK_GESER = 450;
/** Jeda motor berjalan setelah lembar mulai naik. */
const JEDA_MASUK_GESER = 60;
/** Durasi gambar berbalik arah, saat keluar lewat Tidak dan saat dibuka lagi selagi keluar. */
const DURASI_BALIK = 140;
/** Jeda motor mulai jalan ke kiri, dihitung dari saat Tidak dipilih. */
const JEDA_TIDAK_GESER = 100;
/** Jeda lembar mulai turun, dihitung dari saat Tidak dipilih. */
const JEDA_TIDAK_LEMBAR = 180;
/** Jeda latar mulai pudar, dihitung dari saat Tidak dipilih. */
const JEDA_TIDAK_LATAR = 360;
/** Jeda lembar mulai turun, dihitung dari saat Ya dipilih. */
const JEDA_YA_LEMBAR = 140;
/** Jeda latar mulai pudar, dihitung dari saat Ya dipilih. */
const JEDA_YA_LATAR = 300;

export type ConfirmSheetTone = 'primary' | 'danger';

export interface ConfirmSheetProps {
  /** True kalau lembar harus tampil. */
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** Teks tombol bawah, pilihan untuk tidak jadi. Bawaannya Tidak. */
  cancelLabel?: string;
  /** Nada tombol Ya. Bawaannya primary. */
  tone?: ConfirmSheetTone;
  /** Dipanggil saat tombol Ya ditekan. */
  onConfirm: () => void;
  /**
   * Dipanggil saat Tidak dipilih lewat tombol Tidak, ketuk latar, tombol
   * kembali Android, atau gestur escape.
   */
  onCancel: () => void;
  /**
   * Dipanggil saat gerak keluar lewat tombol Ya dimulai.
   *
   * Pemanggil bisa memakainya untuk menahan isi layar supaya tidak berubah di
   * tengah gerak motor.
   */
  onMulaiKeluar?: () => void;
  /**
   * Dipanggil waktu lembar sudah dilepas, sesudah gerak keluar selesai.
   */
  onSelesaiKeluar?: () => void;
}

/**
 * Lembar konfirmasi dari bawah.
 *
 * Pemanggil mengubah `visible` jadi false di dalam `onConfirm` dan
 * `onCancel`. Kalau tidak, lembar tetap lepas sesudah gerak keluar, tapi
 * tidak bisa dibuka lagi selama `visible` masih true.
 */
export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Tidak',
  tone = 'primary',
  onConfirm,
  onCancel,
  onMulaiKeluar,
  onSelesaiKeluar,
}: ConfirmSheetProps): React.JSX.Element | null {
  const { name, colors } = useTheme();
  const inset = useSafeAreaInsets();
  const kurangiGerak = useReducedMotion();

  const latar = useSharedValue(0);
  const naik = useSharedValue(0);
  const geser = useSharedValue(0);
  const arah = useSharedValue(1);
  const opasitasLembar = useSharedValue(0);
  /** Condong gambar orang, jadi orangnya mengangguk saat motor berhenti. */
  const condong = useSharedValue(0);

  const [terpasang, setTerpasang] = useState(visible);
  const [lebarLembar, setLebarLembar] = useState(0);
  const [tinggiLembar, setTinggiLembar] = useState(0);

  /** True kalau sedang keluar, supaya geraknya tidak dijalankan dua kali. */
  const sedangKeluar = useRef(false);
  /** True kalau sudah ada pilihan, jadi ketukan berikutnya diabaikan. */
  const sudahPilih = useRef(false);
  /** True kalau lembar sudah pernah diukur, jadi geraknya jalan sekali saja. */
  const sudahTerukur = useRef(false);
  /** Nilai visible terakhir, buat tahu pemanggil membuka atau menutup lembar. */
  const visibleTerakhir = useRef(visible);

  const lepas = useCallback(() => {
    setTerpasang(false);
    onSelesaiKeluar?.();
  }, [onSelesaiKeluar]);

  /** Keluar karena Tidak: motor berbalik lalu jalan ke kiri. */
  const keluarTidak = useCallback(() => {
    sedangKeluar.current = true;

    // Orangnya mengangguk, jadi condongnya dibatalkan dan dikembalikan tegak.
    cancelAnimation(condong);
    condong.value = 0;

    if (kurangiGerak) {
      lepas();
      return;
    }

    arah.value = withTiming(-1, {
      duration: DURASI_BALIK,
      easing: standardEasing,
    });
    geser.value = withDelay(
      JEDA_TIDAK_GESER,
      withTiming(-(MARGIN_GAMBAR + UKURAN_RIDER.lebar), {
        duration: motion.duration.exit,
        easing: exitEasing,
      }),
    );
    naik.value = withDelay(
      JEDA_TIDAK_LEMBAR,
      withTiming(tinggiLembar, {
        duration: motion.duration.exit,
        easing: exitEasing,
      }),
    );
    latar.value = withDelay(
      JEDA_TIDAK_LATAR,
      withTiming(
        0,
        { duration: motion.duration.fadeOut, easing: exitEasing },
        (habis) => {
          if (habis) runOnJS(lepas)();
        },
      ),
    );
  }, [arah, geser, latar, naik, tinggiLembar, lepas, kurangiGerak, condong]);

  /** Keluar karena Ya: motor jalan ke kanan sampai keluar dari tepi lembar. */
  const keluarYa = useCallback(() => {
    if (sedangKeluar.current) return;
    sedangKeluar.current = true;

    // Orangnya mengangguk, jadi condongnya dibatalkan dan dikembalikan tegak.
    cancelAnimation(condong);
    condong.value = 0;

    if (kurangiGerak) {
      lepas();
      return;
    }

    // Pemanggil diberi tahu sebelum motor jalan, supaya isinya bisa ditahan
    // selama gerak keluar.
    onMulaiKeluar?.();

    geser.value = withTiming(lebarLembar - MARGIN_GAMBAR, {
      duration: motion.duration.exit,
      easing: exitEasing,
    });
    naik.value = withDelay(
      JEDA_YA_LEMBAR,
      withTiming(tinggiLembar, {
        duration: motion.duration.exit,
        easing: exitEasing,
      }),
    );
    latar.value = withDelay(
      JEDA_YA_LATAR,
      withTiming(
        0,
        { duration: motion.duration.fadeOut, easing: exitEasing },
        (habis) => {
          if (habis) runOnJS(lepas)();
        },
      ),
    );
  }, [geser, latar, naik, lebarLembar, tinggiLembar, lepas, kurangiGerak, onMulaiKeluar, condong]);

  /**
   * Membuka lembar: latar pudar masuk, lembar naik, motor menghadap kanan lalu
   * jalan ke tempatnya.
   *
   * Fungsi ini dipakai dua kali: saat lembar diukur pertama kali, dan saat
   * lembar yang sedang keluar dibuka lagi. Bedanya cuma nilai awal yang
   * diisi saat pengukuran.
   */
  const bukaLembar = useCallback(() => {
    if (kurangiGerak) {
      latar.value = 1;
      naik.value = 0;
      geser.value = 0;
      arah.value = 1;
      condong.value = 0;
      return;
    }
    latar.value = withTiming(1, {
      duration: motion.duration.fadeIn,
      easing: standardEasing,
    });
    naik.value = withTiming(0, {
      duration: motion.duration.enter,
      easing: standardEasing,
    });
    arah.value = withTiming(1, {
      duration: DURASI_BALIK,
      easing: standardEasing,
    });
    geser.value = withDelay(
      JEDA_MASUK_GESER,
      withTiming(0, {
        duration: DURASI_MASUK_GESER,
        easing: standardEasing,
      }),
    );
    // Orangnya mengangguk begitu motornya berhenti di tempatnya.
    condong.value = withDelay(
      JEDA_MASUK_GESER + DURASI_MASUK_GESER,
      deretTitik(ANGGUK_RIDER, motion.duration.angguk, standardEasing),
    );
  }, [arah, geser, latar, naik, kurangiGerak, condong]);

  const pilihYa = useCallback(() => {
    if (sudahPilih.current || sedangKeluar.current) return;
    sudahPilih.current = true;
    onConfirm();
    keluarYa();
  }, [onConfirm, keluarYa]);

  const pilihTidak = useCallback(() => {
    if (sudahPilih.current || sedangKeluar.current) return;
    sudahPilih.current = true;
    onCancel();
    keluarTidak();
  }, [onCancel, keluarTidak]);

  // Perubahan visible mengatur pasang dan lepasnya lembar. Lembar yang masih
  // terpasang dan sudah diukur diulang geraknya dari posisi sekarang, jadi
  // gerak keluar yang kebatal tidak membuat lembar hilang.
  useEffect(() => {
    if (visible === visibleTerakhir.current) return;
    visibleTerakhir.current = visible;

    if (visible) {
      sedangKeluar.current = false;
      sudahPilih.current = false;
      if (terpasang && sudahTerukur.current) {
        bukaLembar();
        return;
      }
      // Lembar yang sudah lepas: dipasang lagi dan menunggu pengukuran.
      sudahTerukur.current = false;
      opasitasLembar.value = 0;
      setTerpasang(true);
      return;
    }

    // Ditutup dari luar: keluar seperti memilih Tidak, tanpa memanggil apa pun.
    // Lembar yang sedang keluar lewat Ya sudah punya geraknya sendiri, jadi
    // jalur ini tidak boleh jalan lagi.
    if (sedangKeluar.current) return;
    sudahPilih.current = true;
    keluarTidak();
  }, [visible, keluarTidak, opasitasLembar, bukaLembar]);

  // Ukuran lembar diketahui dari pengukuran pertamanya, lalu geraknya mulai.
  const ukurLembar = useCallback(
    (peristiwa: LayoutChangeEvent) => {
      const { width, height } = peristiwa.nativeEvent.layout;
      setLebarLembar(width);
      setTinggiLembar(height);
      if (sudahTerukur.current) return;
      sudahTerukur.current = true;

      opasitasLembar.value = 1;
      if (kurangiGerak) {
        bukaLembar();
        return;
      }
      naik.value = height;
      geser.value = -(MARGIN_GAMBAR + UKURAN_RIDER.lebar);
      arah.value = 1;
      latar.value = 0;

      bukaLembar();
    },
    [arah, geser, latar, naik, opasitasLembar, bukaLembar, kurangiGerak],
  );

  const gayaLatar = useAnimatedStyle(() => ({ opacity: latar.value }));
  const gayaLembar = useAnimatedStyle(() => ({
    transform: [{ translateY: naik.value }],
    opacity: opasitasLembar.value,
  }));
  // Garis biru digeser bersama motornya, jadi panjangnya tetap.
  const gayaGarisBiru = useAnimatedStyle(() => ({
    transform: [{ translateX: geser.value }],
  }));

  if (!terpasang) {
    return null;
  }

  // Tema terang memakai elevasi, tema gelap ambil kedalaman dari warnanya.
  const bayangan = name === 'terang' ? { elevation: elevation.overlay } : null;
  const tinggiGaris = UKURAN_RIDER.dasarRodaY - TEBAL_GARIS / 2;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={pilihTidak}
    >
      <View style={styles.akar}>
        <Animated.View
          testID="pembungkus-latar"
          style={[StyleSheet.absoluteFill, gayaLatar]}
          pointerEvents="box-none"
        >
          <Pressable
            testID="latar-lembar"
            onPress={pilihTidak}
            accessible={false}
            importantForAccessibility="no"
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          />
        </Animated.View>
        <Animated.View
          testID="lembar-konfirmasi"
          onLayout={ukurLembar}
          onAccessibilityEscape={pilihTidak}
          style={[
            styles.lembar,
            {
              backgroundColor: colors.surface,
              paddingBottom: space[4] + inset.bottom,
            },
            bayangan,
            gayaLembar,
          ]}
        >
          <View
            testID="baris-motor"
            style={styles.barisMotor}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <View
              style={[
                styles.garis,
                styles.garisPenuh,
                {
                  top: tinggiGaris,
                  backgroundColor: colors.rail,
                },
              ]}
            />
            <Animated.View
              testID="garis-biru"
              style={[
                styles.garis,
                {
                  top: tinggiGaris,
                  left: -lebarLembar,
                  width: lebarLembar + PANJANG_GARIS_BIRU,
                  backgroundColor: colors.info,
                },
                gayaGarisBiru,
              ]}
            />
            <View style={styles.gambar}>
              <RiderArt geser={geser} arah={arah} condong={condong} />
            </View>
          </View>
          <Text
            accessibilityRole="header"
            style={[styles.judul, { color: colors.text }]}
          >
            {title}
          </Text>
          <Text style={[styles.isi, { color: colors.textMuted }]}>{message}</Text>
          <View style={styles.tombol}>
            <Button
              title={confirmLabel}
              onPress={pilihYa}
              size="lg"
              variant={tone === 'danger' ? 'dangerFill' : 'primary'}
            />
            <Button
              title={cancelLabel}
              onPress={pilihTidak}
              size="lg"
              variant="ghost"
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  akar: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  lembar: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    overflow: 'hidden',
    paddingTop: space[6],
    paddingHorizontal: space[6],
    paddingBottom: space[4],
    gap: space[3],
  },
  barisMotor: {
    height: TINGGI_BARIS,
    marginHorizontal: -space[6],
  },
  garis: {
    position: 'absolute',
    left: 0,
    height: TEBAL_GARIS,
    borderRadius: TEBAL_GARIS / 2,
  },
  garisPenuh: {
    right: 0,
  },
  gambar: {
    position: 'absolute',
    left: MARGIN_GAMBAR,
    top: 0,
  },
  judul: {
    ...type.titleMd,
  },
  isi: {
    ...type.body,
  },
  tombol: {
    flexDirection: 'column',
    gap: space[2],
    marginTop: space[2],
  },
});
