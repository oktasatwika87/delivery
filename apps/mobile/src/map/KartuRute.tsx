/**
 * Kartu rute.
 *
 * Kartu ini menampilkan ikon arah, judul angka rute, dan keterangan
 * alamat tujuan. Tingginya diteruskan ke layar supaya garis rute bisa
 * dijauhkan dari kartu.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../theme/Icon';
import type { IconName } from '../theme/icons';
import { perTema, useTheme } from '../theme/ThemeProvider';
import { elevation, radius, size, space, type } from '../theme/tokens';

/** Tombol tambahan di sisi kartu rute. */
export interface AksiKartu {
  /** Tulisan tombol yang tampil. */
  label: string;
  /** Ikon tombol. */
  ikon: IconName;
  /** Label pembaca layar tombol. */
  labelPembaca: string;
  /** Aksi waktu tombol diketuk. */
  onPress: () => void;
}

export interface KartuRuteProps {
  /** Judul kartu, biasanya jarak dan durasi rute. */
  judul: string;
  /** Keterangan tambahan, biasanya alamat tujuan. */
  keterangan?: string;
  /** Beri tahu tinggi kartu supaya garis rute bisa dijauhkan. */
  onTinggi: (tinggi: number) => void;
  /** Tombol tambahan, misalnya pembuka navigasi luar. */
  aksi?: AksiKartu;
}

const gaya = perTema((c) =>
  StyleSheet.create({
    kartu: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      paddingVertical: 14,
      paddingHorizontal: space[4],
      borderRadius: radius.xl2,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.lineCard,
      borderTopColor: c.edgeHighlight,
      elevation: elevation.raised,
    },
    kolom: {
      flex: 1,
    },
    judul: {
      ...type.titleXs,
      color: c.text,
      fontVariant: ['tabular-nums'],
    },
    keterangan: {
      ...type.bodyXs,
      color: c.textSubtle,
      fontVariant: ['tabular-nums'],
    },
    aksi: {
      height: size.controlSm,
      paddingHorizontal: space[3],
      borderRadius: radius.lg,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    aksiTeks: {
      ...type.labelSm,
      color: c.onAction,
    },
  }),
);

export function KartuRute({
  judul,
  keterangan,
  onTinggi,
  aksi,
}: KartuRuteProps): React.JSX.Element {
  const { name, colors } = useTheme();
  const s = gaya[name];

  // Judul dan keterangan dibaca pembaca layar sebagai satu kalimat.
  const label = keterangan ? `${judul}, ${keterangan}` : judul;

  return (
    <View
      testID="kartu-rute"
      style={s.kartu}
      onLayout={(event) => onTinggi(event.nativeEvent.layout.height)}
    >
      <Icon name="directions" size={size.icon} color={colors.info} />

      <View style={s.kolom} accessible accessibilityLabel={label}>
        <Text testID="kartu-rute-judul" style={s.judul} accessible={false}>
          {judul}
        </Text>
        {keterangan ? (
          <Text
            testID="kartu-rute-keterangan"
            style={s.keterangan}
            numberOfLines={2}
            accessible={false}
          >
            {keterangan}
          </Text>
        ) : null}
      </View>

      {aksi ? (
        <Pressable
          testID="kartu-rute-aksi"
          accessibilityRole="button"
          accessibilityLabel={aksi.labelPembaca}
          onPress={aksi.onPress}
          style={({ pressed }) => [
            s.aksi,
            { backgroundColor: pressed ? colors.actionPressed : colors.action },
          ]}
        >
          <Icon name={aksi.ikon} size={size.iconSm} color={colors.onAction} />
          <Text style={s.aksiTeks} accessible={false}>
            {aksi.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
