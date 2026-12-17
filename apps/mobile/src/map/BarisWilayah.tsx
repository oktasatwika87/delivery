/**
 * Baris wilayah peta offline.
 *
 * Satu baris untuk satu wilayah: cincin keadaan unduhan di kiri, nama dan
 * keterangan di tengah, lalu tombol aksinya di kanan. Keadaan menentukan
 * keterangan dan tombol yang tampil.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '../components/Button';
import { CincinUnduh } from '../components/CincinUnduh';
import { fadeIn } from '../components/motion/presets';
import { useGantiIsi } from '../components/motion/useGantiIsi';
import { Icon } from '../theme/Icon';
import { perTema, useTheme } from '../theme/ThemeProvider';
import { radius, size, space, type } from '../theme/tokens';
import type { BarisWilayah as DataWilayah } from './useWilayahPeta';

/** Pemisah antara keterangan dan ukuran berkas. */
const TITIK_TENGAH = '\u00b7';

/** Masuk untuk isi baris yang berganti. */
const MASUK = fadeIn();

/** Aksi yang bisa dipakai baris ini. */
type JenisAksi = 'unduh' | 'batal' | 'lanjutkan' | 'hapus';

export interface BarisWilayahProps {
  /** Data baris wilayah dari hook. */
  wilayah: DataWilayah;
  /** Ada koneksi internet, jadi unduhan boleh dijalankan. */
  online: boolean;
  /** Sinyal sedang hilang, jadi unduhan menunggu. */
  tanpaSinyal: boolean;
  /** Mulai unduhan wilayah. */
  onUnduh: (nama: string) => void;
  /** Batalkan unduhan yang sedang jalan. */
  onBatal: (nama: string) => void;
  /** Lanjutkan unduhan yang terputus. */
  onLanjutkan: (nama: string) => void;
  /** Hapus wilayah yang sudah tersimpan. */
  onHapus: (nama: string) => void;
}

/** Keterangan singkat sesuai keadaan unduhan. */
function keteranganWilayah(wilayah: DataWilayah, tanpaSinyal: boolean): string {
  if (wilayah.jenis === 'mengunduh') {
    if (tanpaSinyal) return 'Menunggu sinyal';
    if (wilayah.tersendat) return 'Tersendat, dicoba lagi';
    return 'Mengunduh';
  }
  if (wilayah.jenis === 'terputus') return 'Belum selesai';
  if (wilayah.jenis === 'tersimpan') return `Tersimpan ${TITIK_TENGAH} ${wilayah.ukuran}`;
  return 'Belum diunduh';
}

/** Aksi yang sesuai dengan keadaan unduhan. */
function jenisAksi(wilayah: DataWilayah): JenisAksi {
  if (wilayah.jenis === 'mengunduh') return 'batal';
  if (wilayah.jenis === 'terputus') return 'lanjutkan';
  if (wilayah.jenis === 'tersimpan') return 'hapus';
  return 'unduh';
}

const gaya = perTema((c) =>
  StyleSheet.create({
    baris: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      minHeight: 72,
    },
    kolom: {
      flex: 1,
    },
    label: {
      ...type.titleXs,
      color: c.text,
    },
    keterangan: {
      ...type.bodyXs,
      color: c.textSubtle,
      fontVariant: ['tabular-nums'],
    },
    hapus: {
      width: size.touch,
      height: size.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
    },
  }),
);

export function BarisWilayah({
  wilayah,
  online,
  tanpaSinyal,
  onUnduh,
  onBatal,
  onLanjutkan,
  onHapus,
}: BarisWilayahProps): React.JSX.Element {
  const { name, colors } = useTheme();
  const s = gaya[name];

  const keterangan = keteranganWilayah(wilayah, tanpaSinyal);
  const aksi = jenisAksi(wilayah);
  const gantiKeterangan = useGantiIsi(keterangan, keterangan);
  const gantiAksi = useGantiIsi(aksi, aksi);

  // Persen ikut dibaca pembaca layar kalau unduhan sedang jalan.
  const labelTeks =
    wilayah.jenis === 'mengunduh' || wilayah.jenis === 'terputus'
      ? `${wilayah.label}, ${keterangan}, ${wilayah.persen} persen`
      : `${wilayah.label}, ${keterangan}`;

  const isiAksi = (): React.JSX.Element => {
    if (aksi === 'batal') {
      return (
        <Button
          title="Batal"
          variant="ghost"
          size="sm"
          disabled={!wilayah.bisaBatal}
          accessibilityLabel={`Batalkan unduhan ${wilayah.label}`}
          onPress={() => onBatal(wilayah.nama)}
        />
      );
    }
    if (aksi === 'lanjutkan') {
      return (
        <Button
          title="Lanjutkan"
          variant="secondary"
          size="sm"
          disabled={!online}
          accessibilityLabel={`Lanjutkan unduhan ${wilayah.label}`}
          onPress={() => onLanjutkan(wilayah.nama)}
        />
      );
    }
    if (aksi === 'hapus') {
      return (
        <Pressable
          style={s.hapus}
          accessibilityRole="button"
          accessibilityLabel={`Hapus peta ${wilayah.label}`}
          onPress={() => onHapus(wilayah.nama)}
        >
          <Icon name="delete" size={size.iconMd} color={colors.danger} />
        </Pressable>
      );
    }
    return (
      <Button
        title="Unduh"
        variant="secondary"
        size="sm"
        disabled={!online}
        accessibilityLabel={`Unduh peta ${wilayah.label}`}
        onPress={() => onUnduh(wilayah.nama)}
      />
    );
  };

  return (
    <View style={s.baris}>
      <CincinUnduh jenis={wilayah.jenis} persen={wilayah.persen} />

      <View style={s.kolom} accessible accessibilityLabel={labelTeks}>
        <Text style={s.label} accessible={false}>
          {wilayah.label}
        </Text>
        <Animated.View
          key={gantiKeterangan.nomor}
          entering={gantiKeterangan.nomor > 0 ? MASUK : undefined}
        >
          <Text style={s.keterangan} accessible={false}>
            {keterangan}
          </Text>
        </Animated.View>
      </View>

      <Animated.View key={gantiAksi.nomor} entering={gantiAksi.nomor > 0 ? MASUK : undefined}>
        {isiAksi()}
      </Animated.View>
    </View>
  );
}
