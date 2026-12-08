/**
 * Bagian form yang dipakai layar Masuk dan Daftar.
 *
 * Berisi cara anak form muncul dan baris berisi tautan pindah halaman.
 * Dipisah dari formnya supaya dua form tidak punya versi berbeda.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  enterFromBelow,
  masukDariKanan,
  masukDariKiri,
} from '../components/motion/presets';
import { useTheme } from '../theme/ThemeProvider';
import { motion, size, space, type } from '../theme/tokens';
import {
  JADWAL_KE_DAFTAR,
  JADWAL_KE_MASUK,
  JADWAL_MASUK_PERTAMA,
} from './jadwalMasuk';

/** Cara anak form muncul saat form dipasang. */
export type ArahMasuk = 'bawah' | 'kiri' | 'kanan' | 'diam';

/** Pesan galat saat server tidak bisa dihubungi. */
export const GALAT_JARINGAN = 'Gagal terhubung ke server. Coba lagi.';

/**
 * Pembangun masuk anak ke-indeks, atau undefined kalau tanpa gerak.
 *
 * Tiap anak form diberi jeda sedikit lebih lama, jadi form muncul dari atas
 * ke bawah.
 */
export function masukAnak(arah: ArahMasuk, indeks: number) {
  if (arah === 'diam') {
    return undefined;
  }
  if (arah === 'bawah') {
    return enterFromBelow(JADWAL_MASUK_PERTAMA.form + indeks * motion.stagger.enter);
  }
  if (arah === 'kanan') {
    return masukDariKanan(JADWAL_KE_DAFTAR.form + indeks * motion.stagger.enter);
  }
  return masukDariKiri(JADWAL_KE_MASUK.form + indeks * motion.stagger.enter);
}

export interface BarisPindahProps {
  /** Pesan di kiri baris. */
  teks: string;
  /** Isi tombol aksi. */
  aksi: string;
  onPress: () => void;
  /** Kalau true, tombolnya tidak bisa ditekan. */
  nonaktif: boolean;
  testID?: string;
}

/**
 * Baris berisi teks dan tombol untuk pindah ke halaman lain.
 */
export function BarisPindah({
  teks,
  aksi,
  onPress,
  nonaktif,
  testID,
}: BarisPindahProps): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <View style={gaya.baris}>
      <Text style={[gaya.teks, { color: colors.textMuted }]}>{teks}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={aksi}
        accessibilityState={{ disabled: nonaktif }}
        disabled={nonaktif}
        onPress={nonaktif ? undefined : onPress}
        hitSlop={gaya.sentuh}
      >
        <Text style={[gaya.aksi, { color: colors.info }]}>{aksi}</Text>
      </Pressable>
    </View>
  );
}

const gaya = StyleSheet.create({
  baris: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
  },
  teks: {
    ...type.bodyMd,
  },
  aksi: {
    ...type.labelMd,
  },
  sentuh: {
    top: (size.touch - type.labelMd.lineHeight) / 2,
    bottom: (size.touch - type.labelMd.lineHeight) / 2,
    left: space[2],
    right: space[2],
  },
});
