/**
 * Kolom ketik chat.
 *
 * Teks pesan disimpan di kolom ini, jadi mengetik tidak merender ulang
 * daftar pesan. Tombol kirim hidup kalau ada teksnya dan layarnya siap,
 * lalu ikonnya terbang keluar dan ikon baru datang.
 */

import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTekanTombol } from '../components/motion/useTekanTombol';
import { exitEasing, KONFIGURASI_GERAK, standardEasing } from '../components/motion/presets';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { motion, radius, size, space, stroke, type } from '../theme/tokens';

/** Lamanya ikon lama terbang keluar, dalam milidetik. */
const DURASI_PERGI = 180;
/** Lamanya ikon baru datang, dalam milidetik. */
const DURASI_DATANG = 220;
/** Jeda ikon baru datang, dalam milidetik. */
const JEDA_DATANG = 160;
/** Jarak ikon lama ke kanan dan ke atas, dalam dp. */
const JARAK_PERGI = 18;
/** Jarak ikon baru dari kiri dan dari bawah, dalam dp. */
const JARAK_DATANG = 12;
/** Kemiringan ikon, dalam derajat. */
const KEMIRINGAN = '-30deg';
/** Batas panjang pesan, dalam huruf. */
const BATAS_PESAN = 1000;

export interface KolomPesanProps {
  /** True kalau layar siap menerima pesan. */
  siap: boolean;
  /** Dipanggil dengan teks pesan yang sudah dipangkas. */
  onKirim: (isi: string) => void;
}

/**
 * Mainkan gerak ikon tombol kirim.
 *
 * Ikon yang lama dibuat nol dulu supaya kelihatan, lalu terbang
 * ke kanan dan ke atas. Ikon yang baru menyusul dari kiri dan bawah.
 */
export function mainkanIkon(
  pergi: SharedValue<number>,
  datang: SharedValue<number>,
): void {
  pergi.value = 0;
  datang.value = 0;
  pergi.value = withTiming(1, {
    duration: DURASI_PERGI,
    easing: exitEasing,
    ...KONFIGURASI_GERAK,
  });
  datang.value = withDelay(
    JEDA_DATANG,
    withTiming(1, {
      duration: DURASI_DATANG,
      easing: standardEasing,
      ...KONFIGURASI_GERAK,
    }),
  );
}

const gaya = StyleSheet.create({
  wadah: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space[2],
    paddingTop: space[2],
    paddingLeft: space[4],
    paddingRight: space[3],
    borderTopWidth: stroke.hairline,
  },
  kolom: {
    ...type.body,
    flex: 1,
    minHeight: size.controlMd,
    maxHeight: 120,
    borderRadius: radius.sheet,
    borderWidth: stroke.hairline,
    paddingHorizontal: space[4],
    paddingTop: 11,
    paddingBottom: 11,
    textAlignVertical: 'center',
  },
  tombol: {
    width: size.controlMd,
    height: size.controlMd,
    borderRadius: radius.sheet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lapisan: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  ikon: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export function KolomPesan({ siap, onKirim }: KolomPesanProps): React.JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [teks, setTeks] = useState('');
  const [fokus, setFokus] = useState(false);
  const aktif = siap && teks.trim() !== '';
  const tombol = useTekanTombol(true);
  const pergi = useSharedValue(1);
  const datang = useSharedValue(1);

  // Warna tombol berganti lewat opasitas lapisan aksi, jadi tombol mati
  // kelihatan redup tanpa perlu tombolnya digambar ulang.
  const opasitasAksi = aktif ? 1 : 0;

  const gayaAksi = useAnimatedStyle(
    () => ({
      opacity: withTiming(opasitasAksi, {
        duration: motion.duration.fadeIn,
        easing: standardEasing,
        ...KONFIGURASI_GERAK,
      }),
    }),
    [opasitasAksi],
  );

  // Ikon yang pergi bergerak ke kanan dan ke atas, jadi arah geserannya
  // tidak ikut miring.
  const gayaPergi = useAnimatedStyle(() => ({
    opacity: 1 - pergi.value,
    transform: [
      { translateX: JARAK_PERGI * pergi.value },
      { translateY: -JARAK_PERGI * pergi.value },
      { rotate: KEMIRINGAN },
    ],
  }));

  // Ikon yang baru datang dari kiri dan dari bawah.
  const gayaDatang = useAnimatedStyle(() => ({
    opacity: datang.value,
    transform: [
      { translateX: -JARAK_DATANG * (1 - datang.value) },
      { translateY: JARAK_DATANG * (1 - datang.value) },
      { rotate: KEMIRINGAN },
    ],
  }));

  // Sapu butuh lebar tombol, jadi lebar diambil dari pengukuran tata letak.
  const ukurTombol = useCallback(
    (peristiwa: LayoutChangeEvent) => {
      tombol.aturLebar(peristiwa.nativeEvent.layout.width);
    },
    [tombol],
  );

  const kirim = () => {
    const isi = teks.trim();
    if (!aktif || isi === '') return;
    setTeks('');
    onKirim(isi);
    mainkanIkon(pergi, datang);
  };

  return (
    <View
      testID="chat-kolom"
      style={[
        gaya.wadah,
        {
          backgroundColor: colors.bg,
          paddingBottom: space[4] + insets.bottom,
          borderTopColor: colors.line,
        },
      ]}
    >
      <TextInput
        testID="chat-ketik"
        value={teks}
        onChangeText={setTeks}
        onFocus={() => setFokus(true)}
        onBlur={() => setFokus(false)}
        placeholder="Ketik pesan"
        placeholderTextColor={colors.textSubtle}
        accessibilityLabel="Tulis pesan"
        multiline
        maxLength={BATAS_PESAN}
        style={[
          gaya.kolom,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: fokus ? colors.focus : colors.lineStrong,
          },
        ]}
      />
      <Animated.View style={tombol.gayaTombol}>
        <Pressable
          testID="chat-kirim"
          onPress={aktif ? kirim : undefined}
          onPressIn={aktif ? tombol.onPressIn : undefined}
          onPressOut={tombol.onPressOut}
          onLayout={ukurTombol}
          disabled={!aktif}
          accessibilityRole="button"
          accessibilityLabel="Kirim"
          accessibilityState={{ disabled: !aktif }}
          style={[
            gaya.tombol,
            { backgroundColor: colors.actionDisabled },
            { overflow: 'hidden' },
          ]}
        >
          <Animated.View
            testID="lapisan-aksi"
            pointerEvents="none"
            style={[
              gaya.lapisan,
              { backgroundColor: colors.action },
              gayaAksi,
            ]}
          />
          <Animated.View
            testID="sapu-kirim"
            pointerEvents="none"
            style={[gaya.lapisan, { backgroundColor: colors.actionPressed }, tombol.gayaSapu]}
          />
          <Animated.View
            testID="ikon-pergi"
            pointerEvents="none"
            style={[gaya.ikon, gayaPergi]}
          >
            <Icon name="send" size={size.iconMd} color={colors.onAction} />
          </Animated.View>
          <Animated.View
            testID="ikon-datang"
            pointerEvents="none"
            style={[gaya.ikon, gayaDatang]}
          >
            <Icon
              name="send"
              size={size.iconMd}
              color={aktif ? colors.onAction : colors.onActionDisabled}
            />
          </Animated.View>
        </Pressable>
      </Animated.View>
    </View>
  );
}
