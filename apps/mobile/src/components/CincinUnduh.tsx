/**
 * Cincin unduh.
 *
 * Lingkaran kecil yang menunjukkan keadaan unduhan satu wilayah. Ada tiga
 * lapisan yang selalu terpasang: cincin diam buat wilayah yang belum
 * diunduh, cincin progres buat yang sedang diunduh, dan cincin centang
 * buat yang sudah tersimpan.
 */

import React, { useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { size, stroke, type } from '../theme/tokens';
import { DrawnStroke } from './motion/DrawnPath';
import { RollingNumber } from './motion/RollingNumber';
import { exitEasing, standardEasing } from './motion/presets';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Keadaan unduhan yang bisa digambar cincin ini. */
export type JenisCincin = 'belum' | 'mengunduh' | 'terputus' | 'tersimpan';

/** Sisi kotak cincin, sama dengan tinggi kontrol kecil. */
const SISI = size.controlSm;
/** Titik tengah lingkaran di kotak 44. */
const TENGAH = SISI / 2;
/** Jari-jari lingkaran diam dan lingkaran centang. */
const JARI_JARI_LUAR = 20;
/** Jari-jari rel progres. */
const JARI_JARI_PROGRES = 18;
/** Panjang keliling progres, dipakai untuk menghitung selisih garis. */
const PANJANG_PROGRES = 113.1;
/** Jalur garis progres. */
export const JALUR_PROGRES = 'M22 4 A18 18 0 0 1 22 40 A18 18 0 0 1 22 4';
/** Jalur centang. */
export const JALUR_CENTANG = 'M13 22.6 L19.4 28.8 L31.4 16.4';
/** Panjang garis centang. */
const PANJANG_CENTANG = 26.2;
/** Lamanya persen bergerak, dalam milidetik. */
const DURASI_PERSEN = 320;
/** Lamanya pudar silang, dalam milidetik. */
const DURASI_SILANG = 180;
/** Lamanya lapisan progres pudar, dalam milidetik. */
const DURASI_PUDAR = 120;
/** Lamanya angka persen pudar, dalam milidetik. */
const DURASI_ANGKA = 120;
/** Lamanya lapisan selesai pudar saat keluar, dalam milidetik. */
const DURASI_KELUAR = 260;
/** Jeda sebelum centang digambar, dalam milidetik. */
const JEDA_CENTANG = 380;
/** Skala lapisan selesai saat mengecil ke belakang. */
const SKALA_KECIL = 0.6;

export interface CincinUnduhProps {
  /** Keadaan unduhan wilayah. */
  jenis: JenisCincin;
  /** Persen unduhan, bulat. */
  persen: number;
}

/** Format angka persen, tambah tanda persen. */
function formatPersen(nilai: number): string {
  return `${Math.round(nilai)}%`;
}

export function CincinUnduh({ jenis, persen }: CincinUnduhProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();

  const tampilDiam = jenis === 'belum';
  const tampilProgres = jenis === 'mengunduh' || jenis === 'terputus';
  const tampilSelesai = jenis === 'tersimpan';

  // Nilai bersama mulai dari keadaan waktu cincin dipasang, jadi layar
  // pertama sudah menunjukkan keadaan yang benar tanpa menunggu gerak.
  const opasitasDiam = useSharedValue(tampilDiam ? 1 : 0);
  const opasitasProgres = useSharedValue(tampilProgres ? 1 : 0);
  const opasitasSelesai = useSharedValue(tampilSelesai ? 1 : 0);
  const skalaSelesai = useSharedValue(1);
  const nilaiPersen = useSharedValue(persen);
  const opasitasAngka = useSharedValue(1);

  const jenisSebelumnya = useRef(jenis);

  // Nomor selesai naik setiap kali jenis menjadi tersimpan. Nilainya
  // dinaikkan saat render, jadi centang langsung digambar ulang waktu jenis
  // berganti, bukan menunggu efek.
  const [nomorSelesai, setNomorSelesai] = useState(0);
  const [jenisSebelumIni, setJenisSebelumIni] = useState(jenis);
  // Cincin yang dipasang sudah tersimpan, centangnya langsung utuh.
  const [terpasangSudahTersimpan] = useState(jenis === 'tersimpan');
  // Persen yang tertulis di dalam cincin. Waktu keadaan tersimpan angkanya
  // ditahan di nilai terakhir, karena "100%" lebih lebar dari ruang di dalam
  // cincin.
  const [persenTampil, setPersenTampil] = useState(persen);

  if (jenisSebelumIni !== jenis) {
    setJenisSebelumIni(jenis);
    if (jenis === 'tersimpan') setNomorSelesai((nomor) => nomor + 1);
  }

  if (jenis !== 'tersimpan' && persenTampil !== persen) {
    setPersenTampil(persen);
  }

  // Gerak dijalankan di layout effect, jadi cincin berubah bersamaan dengan
  // tulisan di barisnya walau JS sedang sibuk memulai unduhan.
  useLayoutEffect(() => {
    const sebelumnya = jenisSebelumnya.current;
    jenisSebelumnya.current = jenis;

    if (kurangiGerak) {
      opasitasDiam.value = tampilDiam ? 1 : 0;
      opasitasProgres.value = tampilProgres ? 1 : 0;
      opasitasSelesai.value = tampilSelesai ? 1 : 0;
      skalaSelesai.value = 1;
      nilaiPersen.value = persen;
      opasitasAngka.value = tampilSelesai ? 0 : 1;
      return;
    }

    if (sebelumnya !== jenis) {
      if (tampilSelesai) {
        // Cincin diisi penuh dulu, baru lapisan progres pudar dan lapisan
        // selesai muncul. Lapisan diam ikut turun, supaya ikon unduh tidak
        // tertinggal di bawah centang.
        nilaiPersen.value = withTiming(100, {
          duration: DURASI_PERSEN,
          easing: standardEasing,
        });
        // Angkanya pudar duluan, karena "100%" lebih lebar dari ruang di
        // dalam cincin.
        opasitasAngka.value = withTiming(0, {
          duration: DURASI_ANGKA,
          easing: standardEasing,
        });
        opasitasDiam.value = withTiming(0, {
          duration: DURASI_SILANG,
          easing: standardEasing,
        });
        opasitasProgres.value = withDelay(
          DURASI_PERSEN,
          withTiming(0, { duration: DURASI_PUDAR, easing: exitEasing }),
        );
        opasitasSelesai.value = withDelay(
          DURASI_PERSEN,
          withTiming(1, { duration: DURASI_SILANG, easing: standardEasing }),
        );
        skalaSelesai.value = withTiming(1, {
          duration: DURASI_SILANG,
          easing: standardEasing,
        });
        return;
      }
      if (sebelumnya === 'tersimpan') {
        // Persen diisi langsung, jadi unduhan berikutnya tidak mulai dari
        // cincin penuh yang menyusut.
        nilaiPersen.value = persen;
        // Angka langsung muncul lagi, karena cincin kembali menampilkan
        // persen unduhan.
        opasitasAngka.value = 1;
        // Lapisan selesai mengecil sambil pudar, lalu lapisan diam muncul.
        opasitasSelesai.value = withTiming(0, {
          duration: DURASI_KELUAR,
          easing: exitEasing,
        });
        skalaSelesai.value = withTiming(SKALA_KECIL, {
          duration: DURASI_KELUAR,
          easing: exitEasing,
        });
        opasitasDiam.value = withDelay(
          120,
          withTiming(tampilDiam ? 1 : 0, {
            duration: DURASI_SILANG,
            easing: standardEasing,
          }),
        );
        opasitasProgres.value = withTiming(tampilProgres ? 1 : 0, {
          duration: DURASI_SILANG,
          easing: standardEasing,
        });
        return;
      }
      // Pergantian lain: pudar silang.
      opasitasDiam.value = withTiming(tampilDiam ? 1 : 0, {
        duration: DURASI_SILANG,
        easing: standardEasing,
      });
      opasitasProgres.value = withTiming(tampilProgres ? 1 : 0, {
        duration: DURASI_SILANG,
        easing: standardEasing,
      });
    }

    if (nilaiPersen.value !== persen) {
      nilaiPersen.value = withTiming(persen, {
        duration: DURASI_PERSEN,
        easing: standardEasing,
      });
    }
  }, [
    jenis,
    persen,
    kurangiGerak,
    tampilDiam,
    tampilProgres,
    tampilSelesai,
    nilaiPersen,
    opasitasAngka,
    opasitasDiam,
    opasitasProgres,
    opasitasSelesai,
    skalaSelesai,
  ]);

  const gayaDiam = useAnimatedStyle(() => ({ opacity: opasitasDiam.value }));
  const gayaProgres = useAnimatedStyle(() => ({ opacity: opasitasProgres.value }));
  const gayaSelesai = useAnimatedStyle(() => ({
    opacity: opasitasSelesai.value,
    transform: [{ scale: skalaSelesai.value }],
  }));
  const gayaAngka = useAnimatedStyle(() => ({ opacity: opasitasAngka.value }));

  // Garis progres disembunyikan waktu persennya nol, supaya ujung
  // bulatnya tidak berubah jadi titik di tengah lingkaran.
  const propsGaris = useAnimatedProps(() => ({
    strokeDashoffset: PANJANG_PROGRES * (1 - nilaiPersen.value / 100),
    opacity: nilaiPersen.value > 0 ? 1 : 0,
  }));

  const warnaGaris = jenis === 'terputus' ? colors.textSubtle : colors.info;

  // Centang tetap terpasang selama lapisan selesai mengecil dan pudar, jadi
  // centangnya ikut mengecil.
  const centangTerpasang = terpasangSudahTersimpan || nomorSelesai > 0;

  return (
    // Cincin ini dekorasi, jadi disembunyikan dari pembaca layar.
    <View
      style={styles.kotak}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View testID="cincin-diam" style={[styles.lapisan, gayaDiam]}>
        <Svg width={SISI} height={SISI} viewBox="0 0 44 44">
          <Circle cx={TENGAH} cy={TENGAH} r={JARI_JARI_LUAR} fill={colors.fillNeutral} />
        </Svg>
        <View style={styles.tengah}>
          <Icon name="download" size={size.iconMd} color={colors.text} />
        </View>
      </Animated.View>

      <Animated.View testID="cincin-progres" style={[styles.lapisan, gayaProgres]}>
        <Svg width={SISI} height={SISI} viewBox="0 0 44 44">
          <Circle
            cx={TENGAH}
            cy={TENGAH}
            r={JARI_JARI_PROGRES}
            fill="none"
            stroke={colors.rail}
            strokeWidth={stroke.route}
          />
          <AnimatedPath
            d={JALUR_PROGRES}
            fill="none"
            stroke={warnaGaris}
            strokeWidth={stroke.route}
            strokeLinecap="round"
            strokeDasharray={[PANJANG_PROGRES, PANJANG_PROGRES]}
            animatedProps={propsGaris}
          />
        </Svg>
        <View style={styles.tengah}>
          <Animated.View testID="cincin-angka" style={gayaAngka}>
            <RollingNumber
              value={persenTampil}
              format={formatPersen}
              style={{
                ...type.caption,
                color: colors.text,
                lineHeight: type.caption.lineHeight,
              }}
            />
          </Animated.View>
        </View>
      </Animated.View>

      <Animated.View testID="cincin-selesai" style={[styles.lapisan, gayaSelesai]}>
        <Svg width={SISI} height={SISI} viewBox="0 0 44 44">
          <Circle cx={TENGAH} cy={TENGAH} r={JARI_JARI_LUAR} fill={colors.infoSoft} />
          {centangTerpasang ? (
            <DrawnStroke
              key={nomorSelesai}
              d={JALUR_CENTANG}
              length={PANJANG_CENTANG}
              color={colors.info}
              strokeWidth={3}
              animate={nomorSelesai > 0 && !kurangiGerak}
              delay={JEDA_CENTANG}
            />
          ) : null}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  kotak: {
    width: SISI,
    height: SISI,
  },
  lapisan: {
    ...StyleSheet.absoluteFillObject,
  },
  tengah: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
