/**
 * Kotak tunai.
 *
 * Tiga bentuk: tagih, di layar driver sebelum uang diterima, siapkan, di
 * layar customer sebelum membayar, dan diterima, sesudah pembayaran tunai
 * selesai. Isinya berganti di tempat, jadi isi yang lama keluar sementara isi
 * yang baru masuk.
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import {
  motion,
  radius,
  size,
  space,
  stroke,
  type,
  type ThemeColors,
} from '../theme/tokens';
import { DrawnStroke } from './motion/DrawnPath';
import { exitEasing, fadeIn } from './motion/presets';
import { useGantiIsi } from './motion/useGantiIsi';

export type CashBoxVariant = 'tagih' | 'siapkan' | 'diterima';

export interface CashBoxProps {
  variant: CashBoxVariant;
  /** Jumlah yang sudah diformat pemanggil. */
  amountText: string;
}

const TEKS: Record<CashBoxVariant, string> = {
  tagih: 'Tagih tunai ke customer',
  siapkan: 'Siapkan uang tunai',
  diterima: 'Pembayaran tunai diterima',
};

/** Gaya huruf teks isi per bentuk. */
const GAYA_TEKS: Record<CashBoxVariant, TextStyle> = {
  tagih: type.bodySm,
  siapkan: type.bodyMdMedium,
  diterima: type.bodySmMedium,
};

/** Gaya huruf jumlah nominal per bentuk. */
const GAYA_JUMLAH: Record<CashBoxVariant, TextStyle> = {
  tagih: type.amountLg,
  siapkan: type.amountLg,
  diterima: type.stat,
};

const PADDING_SAMPING = 14;
const JARAK_ISI = space[3];
const UKURAN_TANDA = 24;
const PANJANG_CENTANG = 14.78;

/** Masuk lapisan isi baru: pudar masuk tanpa geser. */
const MASUK_ISI = fadeIn();

interface BentukKotak {
  /** Warna isi kotak. */
  backgroundColor: string;
  /** Warna tepi kotak. */
  borderColor: string;
  /** Warna ikon di depan isi. */
  warnaIkon: string;
  /** Warna teks isi. */
  warnaTeks: string;
  /** Warna angka nominal. */
  warnaJumlah: string;
}

/**
 * Warna kotak, tepinya, dan warna isinya untuk tiap bentuk.
 *
 * Bentuk siapkan memakai warna aksen untuk latar dan tepinya sekaligus, jadi
 * tepinya tidak terlihat tapi ukurannya sama dengan bentuk lain.
 */
function bentukKotak(colors: ThemeColors, variant: CashBoxVariant): BentukKotak {
  if (variant === 'tagih') {
    return {
      backgroundColor: colors.surface,
      borderColor: colors.accentLine,
      warnaIkon: colors.accent,
      warnaTeks: colors.textMuted,
      warnaJumlah: colors.text,
    };
  }
  if (variant === 'siapkan') {
    return {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
      warnaIkon: colors.onAccent,
      warnaTeks: colors.onAccent,
      warnaJumlah: colors.onAccent,
    };
  }
  return {
    backgroundColor: colors.infoWash,
    borderColor: colors.infoLine,
    warnaIkon: colors.info,
    warnaTeks: colors.text,
    warnaJumlah: colors.text,
  };
}

interface IsiProps {
  variant: CashBoxVariant;
  amountText: string;
  /** Kalau true, centang digambar dari awal ke akhir. */
  animate: boolean;
  /** TestID baris teks, supaya isi lama tidak bentrok dengan isi baru. */
  testIDBaris: string;
}

function IsiKotak({
  variant,
  amountText,
  animate,
  testIDBaris,
}: IsiProps): React.JSX.Element {
  const { colors } = useTheme();
  // Status centang dibaca sekali saat lapisan ini dipasang, supaya centang
  // yang sedang digambar tidak melompat jadi utuh saat isi lama selesai keluar.
  const [gambarCentang] = useState(animate);
  // Lebar baris teks, lebar label satu baris, dan lebar nominal.
  const [lebarBaris, setLebarBaris] = useState<number | null>(null);
  const [lebarLabel, setLebarLabel] = useState<number | null>(null);
  const [lebarJumlah, setLebarJumlah] = useState<number | null>(null);

  const bentuk = bentukKotak(colors, variant);

  // Susunan membungkus tidak bisa dipakai, Yoga menyempitkan label sampai
  // terpotong di tengah kata. Jadi turun-tidaknya nominal dihitung sendiri
  // dari ukuran: kalau label satu baris, jaraknya, dan nominal tidak muat,
  // nominal turun ke baris sendiri di bawah label.
  const turun =
    lebarBaris !== null &&
    lebarLabel !== null &&
    lebarJumlah !== null &&
    lebarLabel + JARAK_ISI + lebarJumlah > lebarBaris;

  return (
    <>
      {variant === 'diterima' ? (
        <Svg width={UKURAN_TANDA} height={UKURAN_TANDA} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={11} fill={colors.infoFill} />
          <DrawnStroke
            d="M6.8 12.3 L10.4 15.8 L17.3 8.9"
            length={PANJANG_CENTANG}
            color={colors.onInfoFill}
            strokeWidth={stroke.check}
            animate={gambarCentang}
          />
        </Svg>
      ) : (
        <Icon name="payments" size={size.icon} color={bentuk.warnaIkon} />
      )}
      <View
        testID={testIDBaris}
        onLayout={(kejadian) => setLebarBaris(kejadian.nativeEvent.layout.width)}
        style={[styles.barisTeks, turun ? styles.barisTurun : styles.barisSebar]}
      >
        <Text
          style={[
            styles.teks,
            GAYA_TEKS[variant],
            { color: bentuk.warnaTeks },
            turun ? styles.teksTurun : null,
          ]}
        >
          {TEKS[variant]}
        </Text>
        <Text
          testID={`${testIDBaris}-jumlah`}
          numberOfLines={1}
          onLayout={(kejadian) =>
            setLebarJumlah(kejadian.nativeEvent.layout.width)
          }
          style={[
            GAYA_JUMLAH[variant],
            styles.jumlah,
            { color: bentuk.warnaJumlah },
          ]}
        >
          {amountText}
        </Text>
        {/* Pengukur label: mengukur lebar label satu baris tanpa tampil. */}
        <View
          testID={`${testIDBaris}-pengukur`}
          onLayout={(kejadian) =>
            setLebarLabel(kejadian.nativeEvent.layout.width)
          }
          style={styles.pengukur}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text numberOfLines={1} style={GAYA_TEKS[variant]}>
            {TEKS[variant]}
          </Text>
        </View>
      </View>
    </>
  );
}

interface LapisanLamaProps {
  variant: CashBoxVariant;
  amountText: string;
  /** Nomor pergantian yang sedang ditutup. */
  nomor: number;
  /** Dipanggil saat isi lama selesai pudar. */
  selesai: (nomor: number) => void;
}

function LapisanLama({
  variant,
  amountText,
  nomor,
  selesai,
}: LapisanLamaProps): React.JSX.Element {
  const { colors } = useTheme();
  const opasitas = useSharedValue(1);
  const bentuk = bentukKotak(colors, variant);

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
      testID="isi-kotak-lama"
      style={[
        styles.lapisanLama,
        {
          backgroundColor: bentuk.backgroundColor,
          borderColor: bentuk.borderColor,
        },
        gaya,
      ]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <IsiKotak
        variant={variant}
        amountText={amountText}
        animate={false}
        testIDBaris="baris-teks-lama"
      />
    </Animated.View>
  );
}

export function CashBox({ variant, amountText }: CashBoxProps): React.JSX.Element {
  const { colors } = useTheme();
  const ganti = useGantiIsi({ variant, amountText }, `${variant}|${amountText}`);
  const bentuk = bentukKotak(colors, variant);
  // Centang digambar saat bentuk diterima datang dari bentuk yang menagih
  // atau menyiapkan uang, bukan dari bentuk diterima yang sebelumnya.
  const dariTagih = ganti.lama?.variant === 'tagih' && variant === 'diterima';
  const dariSiapkan = ganti.lama?.variant === 'siapkan' && variant === 'diterima';

  return (
    <View
      testID="kotak-tunai"
      accessible
      accessibilityLabel={`${TEKS[variant]}, ${amountText}`}
      style={[
        styles.kotak,
        {
          backgroundColor: bentuk.backgroundColor,
          borderColor: bentuk.borderColor,
        },
      ]}
    >
      <Animated.View
        key={ganti.nomor}
        testID="isi-kotak"
        entering={ganti.nomor > 0 ? MASUK_ISI : undefined}
        style={styles.lapisan}
      >
        <IsiKotak
          variant={variant}
          amountText={amountText}
          animate={dariTagih || dariSiapkan}
          testIDBaris="baris-teks"
        />
      </Animated.View>
      {ganti.lama ? (
        <LapisanLama
          key={`lama-${ganti.nomor}`}
          variant={ganti.lama.variant}
          amountText={ganti.lama.amountText}
          nomor={ganti.nomor}
          selesai={ganti.selesai}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  kotak: {
    minHeight: size.cashbox,
    paddingVertical: space[2],
    paddingHorizontal: PADDING_SAMPING,
    borderRadius: radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: JARAK_ISI,
    borderWidth: stroke.hairline,
  },
  lapisan: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: JARAK_ISI,
  },
  barisTeks: {
    flex: 1,
  },
  barisSebar: {
    // Susunan mendatar: label di kiri, nominal di sampingnya.
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: JARAK_ISI,
  },
  barisTurun: {
    // Susunan menurun: nominal turun ke baris sendiri, mulai sejajar dengan
    // awal label.
    flexDirection: 'column',
    alignItems: 'flex-start',
    rowGap: space[2],
  },
  lapisanLama: {
    position: 'absolute',
    top: -stroke.hairline,
    left: -stroke.hairline,
    right: -stroke.hairline,
    bottom: -stroke.hairline,
    paddingHorizontal: PADDING_SAMPING,
    paddingVertical: space[2],
    borderRadius: radius.xl,
    borderWidth: stroke.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: JARAK_ISI,
  },
  teks: {
    // Lebar dasar sama dengan lebar teksnya, jadi label tidak pernah
    // menyempit lebih kecil dari kata terpanjangnya.
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
  },
  teksTurun: {
    // Baris menurun: label selebar baris teks, jadi bisa berbaris sendiri
    // tanpa terpotong di tengah kata.
    flexGrow: 0,
    flexShrink: 0,
    alignSelf: 'stretch',
  },
  jumlah: {
    flexShrink: 0,
  },
  pengukur: {
    // Ditempel di kiri atas baris teks, tidak menambah tinggi baris.
    position: 'absolute',
    left: 0,
    top: 0,
    opacity: 0,
    alignItems: 'flex-start',
  },
});
