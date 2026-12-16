/**
 * Kotak titik antar untuk form order.
 *
 * Kotak ini memberi tahu pengguna di mana titik antar diambil, dan apa yang
 * harus diperbaiki kalau izin lokasi belum diberikan atau ditolak.
 */

import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '../components/Button';
import { Icon } from '../theme/Icon';
import { perTema, useTheme } from '../theme/ThemeProvider';
import { radius, size, space, stroke, type } from '../theme/tokens';
import { enterFromAbove, fadeIn, fadeOut } from '../components/motion/presets';
import { useInitialWindow } from '../components/motion/InitialWindow';
import { useFieldShake } from '../components/motion/useFieldShake';
import type { FaseTitikAntar, PosisiTitikAntar } from './useTitikAntar';

/** Masuk isi kotak: pudar masuk. */
const MASUK = fadeIn();
/** Masuk pesan galat dari atas. */
const MASUK_GALAT = enterFromAbove();
/** Keluar pesan galat. */
const KELUAR_GALAT = fadeOut();

/** Keadaan isi kotak. */
type Keadaan = 'dapat' | 'ditolak' | 'diblokir' | 'mencari';

export interface KotakTitikAntarProps {
  /** Posisi terakhir yang dibaca, null kalau belum ada. */
  posisi: PosisiTitikAntar | null;
  /** Fase permintaan izin lokasi. */
  fase: FaseTitikAntar;
  /** Pesan galat. Hanya tampil kalau posisi masih kosong. */
  galat?: string;
  /** Naik setiap kali pengiriman gagal, dipakai untuk menggetarkan kotak. */
  submitCount: number;
  /** Dipanggil saat pengguna mengetuk Coba lagi. */
  onCobaLagi: () => void;
}

/** Keadaan isi kotak. Posisi yang ada menang atas fase izin. */
function tentukanKeadaan(
  posisi: PosisiTitikAntar | null,
  fase: FaseTitikAntar,
): Keadaan {
  if (posisi) return 'dapat';
  if (fase === 'denied') return 'ditolak';
  if (fase === 'blocked') return 'diblokir';
  return 'mencari';
}

/** Koordinat ditulis dengan lima angka di belakang koma. */
function tulisKoordinat(posisi: PosisiTitikAntar): string {
  return `${posisi.lat.toFixed(5)}, ${posisi.lng.toFixed(5)}`;
}

const gaya = perTema((c) =>
  StyleSheet.create({
    kotak: {
      flexDirection: 'row',
      gap: space[3],
      paddingVertical: space[3],
      paddingHorizontal: 14,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceMuted,
      borderWidth: stroke.hairline,
    },
    slotIkon: {
      width: size.iconMd,
      height: size.iconMd,
      alignItems: 'center',
      justifyContent: 'center',
    },
    isi: {
      flex: 1,
    },
    judul: {
      ...type.bodySmMedium,
      color: c.text,
    },
    keterangan: {
      ...type.bodyXs,
      color: c.textMuted,
      marginTop: 2,
    },
    koordinat: {
      ...type.bodyXs,
      color: c.textMuted,
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    barisTombol: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space[2],
      marginTop: space[3],
    },
    barisGalat: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[1],
      marginTop: space[2],
    },
    teksGalat: {
      ...type.bodyXs,
      color: c.danger,
      flexShrink: 1,
    },
  }),
);

export function KotakTitikAntar({
  posisi,
  fase,
  galat,
  submitCount,
  onCobaLagi,
}: KotakTitikAntarProps): React.JSX.Element {
  const { name, colors } = useTheme();
  const s = gaya[name];
  const dalamJendela = useInitialWindow();
  const { style: gayaGetar, shake } = useFieldShake();
  const submitSebelum = useRef(submitCount);

  const keadaan = tentukanKeadaan(posisi, fase);
  // Galat disembunyikan begitu posisi sudah ada, jadi pesan yang tertinggal
  // tidak membingungkan.
  const adaGalat = galat !== undefined && posisi === null;

  // Kotak hanya bergetar waktu pengiriman baru gagal, jadi mengetik tidak
  // membuat kotak bergerak.
  useEffect(() => {
    if (submitSebelum.current === submitCount) {
      return;
    }
    submitSebelum.current = submitCount;
    if (galat) {
      shake();
    }
  }, [submitCount, galat, shake]);

  const judul =
    keadaan === 'dapat'
      ? 'Titik antar: lokasi Anda saat ini'
      : keadaan === 'ditolak'
        ? 'Izin lokasi ditolak'
        : keadaan === 'diblokir'
          ? 'Izin lokasi diblokir'
          : 'Mencari lokasi Anda';

  // Baris kedua memakai angka tabular kalau isinya koordinat, supaya angka
  // yang panjang tidak bergeser saat isinya berubah.
  let keterangan = 'Pastikan GPS menyala.';
  let koordinat = false;

  if (keadaan === 'dapat' && posisi) {
    keterangan = tulisKoordinat(posisi);
    koordinat = true;
  } else if (keadaan === 'ditolak') {
    keterangan = 'Titik antar dibutuhkan supaya driver bisa menemukan Anda.';
  } else if (keadaan === 'diblokir') {
    keterangan =
      'Aktifkan izin lokasi untuk aplikasi ini di Pengaturan, lalu ketuk Coba lagi.';
  }

  return (
    <View>
      <Animated.View
        testID="kotak-titik-antar"
        accessibilityLiveRegion="polite"
        style={[
          s.kotak,
          gayaGetar,
          { borderColor: adaGalat ? colors.danger : 'transparent' },
        ]}
      >
        <View style={s.slotIkon}>
          {keadaan === 'mencari' ? (
            <ActivityIndicator size="small" color={colors.info} />
          ) : (
            <Icon
              name={keadaan === 'dapat' ? 'my_location' : 'error'}
              size={size.iconMd}
              color={keadaan === 'dapat' ? colors.info : colors.danger}
            />
          )}
        </View>
        <Animated.View
          key={keadaan}
          entering={dalamJendela ? undefined : MASUK}
          style={s.isi}
        >
          <Text style={s.judul}>{judul}</Text>
          <Text style={koordinat ? s.koordinat : s.keterangan}>{keterangan}</Text>
          {keadaan === 'ditolak' || keadaan === 'diblokir' ? (
            <View style={s.barisTombol}>
              {keadaan === 'diblokir' ? (
                <Button
                  title="Buka Pengaturan"
                  variant="secondary"
                  size="sm"
                  onPress={() => {
                    Linking.openSettings().catch(() => {});
                  }}
                />
              ) : null}
              <Button
                title="Coba lagi"
                variant="secondary"
                size="sm"
                onPress={onCobaLagi}
              />
            </View>
          ) : null}
        </Animated.View>
      </Animated.View>
      {adaGalat ? (
        <Animated.View
          entering={dalamJendela ? undefined : MASUK_GALAT}
          exiting={dalamJendela ? undefined : KELUAR_GALAT}
          style={s.barisGalat}
        >
          <Icon name="error" size={size.iconXs} color={colors.danger} />
          <Text style={s.teksGalat}>{galat}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
