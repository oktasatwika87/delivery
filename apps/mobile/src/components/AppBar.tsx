/**
 * Kepala layar.
 *
 * MainHeader dipakai di layar utama tiap peran: kepala gelap berisi logo,
 * nama peran, dan tombol keluar. AppBar dipakai di layar turunan: bar
 * berisi judul, tombol kembali, dan isi kanan kalau ada.
 *
 * Isi kedua kepala selalu memakai tema gelap, jadi warnanya diambil di dalam
 * bungkus tema gelap. Wadahnya sendiri memakai warna kepala dari tema peran.
 */

import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { Icon } from '../theme/Icon';
import { Logo } from '../theme/Logo';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { radius, size, space, stroke, type } from '../theme/tokens';
import { LatarGradasi } from './LatarGradasi';

const TINGGI_LOGO = 43;

/**
 * Nilai opasitas dibatasi ke rentang nol sampai satu.
 *
 * Dipanggil dari gaya yang jalan di UI thread, jadi harus ditandai worklet.
 */
export function jepit(v: number): number {
  'worklet';
  return Math.min(1, Math.max(0, v));
}

export interface MainHeaderProps {
  title: string;
  subtitle: string;
  onLogout: () => void;
  children?: React.ReactNode;
  /** Sudut ayunan helm logo, dipakai supaya helm ikut berayun. */
  ayunHelm?: SharedValue<number>;
}

export interface AppBarProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  /**
   * Judul lain yang muncul kalau bar ini digulir.
   *
   * Kemajuan berjalan dari nol ke satu, jadi judul lama pudar saat judul
   * baru muncul.
   */
  judulGanti?: { isi: React.ReactNode; kemajuan: SharedValue<number> };
  /** Isi di bawah bar, misalnya garis kemajuan. */
  bawah?: React.ReactNode;
  /**
   * Ikon tombol kembali.
   *
   * Bawaannya 'arrow_back' dengan label Kembali. 'close' dipakai di layar
   * yang naik dari bawah, jadi ikonnya silang dan labelnya Tutup.
   */
  ikonKembali?: 'arrow_back' | 'close';
}

export function MainHeader({
  title,
  subtitle,
  onLogout,
  children,
  ayunHelm,
}: MainHeaderProps): React.JSX.Element {
  const { colors } = useTheme();
  /**
   * True kalau tema peran memakai gradasi kepala.
   *
   * Tema driver kepalanya satu warna, jadi tidak perlu gradasi dan tidak
   * perlu mengukur dirinya.
   */
  const pakaiGradasi = colors.header !== colors.headerEnd;
  const [ukuran, setUkuran] = useState<{ lebar: number; tinggi: number } | null>(null);

  const ukur = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setUkuran((sebelumnya) =>
      sebelumnya !== null &&
      sebelumnya.lebar === width &&
      sebelumnya.tinggi === height
        ? sebelumnya
        : { lebar: width, tinggi: height },
    );
  }, []);

  return (
    <View
      testID="kepala-utama"
      onLayout={pakaiGradasi ? ukur : undefined}
      style={[styles.kepala, { backgroundColor: colors.header }]}
    >
      {pakaiGradasi && ukuran ? (
        <LatarGradasi
          lebar={ukuran.lebar}
          tinggi={ukuran.tinggi}
          warnaAtas={colors.header}
          warnaBawah={colors.headerEnd}
        />
      ) : null}
      <ThemeProvider name="gelap">
        <IsiKepala
          title={title}
          subtitle={subtitle}
          onLogout={onLogout}
          ayunHelm={ayunHelm}
        />
        {children}
      </ThemeProvider>
    </View>
  );
}

/** Isi kepala utama, selalu di dalam bungkus tema gelap. */
function IsiKepala({
  title,
  subtitle,
  onLogout,
  ayunHelm,
}: MainHeaderProps): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <View style={styles.baris}>
      <Logo height={TINGGI_LOGO} ayun={ayunHelm} />
      <View style={styles.judulArea}>
        <Text style={[styles.judul, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.subjudul, { color: colors.textSubtle }]}>{subtitle}</Text>
      </View>
      <Pressable
        onPress={onLogout}
        accessibilityRole="button"
        accessibilityLabel="Keluar"
        style={[
          styles.tombolKeluar,
          { backgroundColor: colors.surface, borderColor: colors.lineControl },
        ]}
      >
        <Icon name="logout" size={size.iconSm} color={colors.textMuted} />
        <Text style={[styles.teksKeluar, { color: colors.text }]}>Keluar</Text>
      </Pressable>
    </View>
  );
}

export function AppBar({
  title,
  subtitle,
  onBack,
  right,
  judulGanti,
  bawah,
  ikonKembali = 'arrow_back',
}: AppBarProps): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <View style={[styles.kepala, { backgroundColor: colors.header }]}>
      <ThemeProvider name="gelap">
        <IsiAppBar
          title={title}
          subtitle={subtitle}
          onBack={onBack}
          right={right}
          judulGanti={judulGanti}
          bawah={bawah}
          ikonKembali={ikonKembali}
        />
      </ThemeProvider>
    </View>
  );
}

/** Isi bar turunan, selalu di dalam bungkus tema gelap. */
function IsiAppBar({
  title,
  subtitle,
  onBack,
  right,
  judulGanti,
  bawah,
  ikonKembali = 'arrow_back',
}: AppBarProps): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <View style={styles.barisAppBar}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={ikonKembali === 'close' ? 'Tutup' : 'Kembali'}
          style={styles.tombolKembali}
        >
          <Icon name={ikonKembali} size={size.icon} color={colors.text} />
        </Pressable>
      ) : null}
      {judulGanti ? (
        <JudulGanti
          title={title}
          subtitle={subtitle}
          isi={judulGanti.isi}
          kemajuan={judulGanti.kemajuan}
        />
      ) : (
        <View style={styles.judulAreaAppBar}>
          <IsiJudul title={title} subtitle={subtitle} />
        </View>
      )}
      {right}
      {bawah ? (
        <View testID="appbar-bawah" pointerEvents="none" style={styles.bawah}>
          {bawah}
        </View>
      ) : null}
    </View>
  );
}

/** Tulisan judul dan subjudul di bar turunan. */
function IsiJudul({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <>
      <Text style={[styles.judulAppBar, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.nomorOrder, { color: colors.textSubtle }]}>{subtitle}</Text>
      ) : null}
    </>
  );
}

/**
 * Judul bar yang digeser dengan judul lain.
 *
 * Judul lama pudar kalau kemajuan naik, dan judul baru muncul di atasnya.
 * Paruh pertama kemajuan dipakai untuk menghilangkan judul lama, paruh kedua
 * untuk memunculkan isi baru, jadi keduanya tidak pernah tampil bersamaan.
 * Judul baru disembunyikan dari pembaca layar, karena yang dibaca tetap judul
 * lama.
 */
function JudulGanti({
  title,
  subtitle,
  isi,
  kemajuan,
}: {
  title: string;
  subtitle?: string;
  isi: React.ReactNode;
  kemajuan: SharedValue<number>;
}): React.JSX.Element {
  const gayaJudul = useAnimatedStyle(() => ({ opacity: 1 - jepit(kemajuan.value * 2) }));
  const gayaIsi = useAnimatedStyle(() => ({ opacity: jepit(kemajuan.value * 2 - 1) }));

  return (
    <View style={styles.judulAreaAppBar}>
      <Animated.View testID="appbar-judul" style={[styles.judulAreaAppBar, gayaJudul]}>
        <IsiJudul title={title} subtitle={subtitle} />
      </Animated.View>
      <Animated.View
        testID="judul-ganti"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.judulGanti, gayaIsi]}
      >
        {isi}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  kepala: {
    width: '100%',
  },
  baris: {
    flexDirection: 'row',
    alignItems: 'center',
    height: size.header,
    paddingLeft: space[4],
    paddingRight: space[3],
    gap: space[3],
  },
  judulArea: {
    flex: 1,
  },
  judul: {
    ...type.titleMd,
  },
  subjudul: {
    ...type.bodyXs,
  },
  tombolKeluar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: size.controlMd,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    borderWidth: stroke.hairline,
    gap: space[2],
  },
  teksKeluar: {
    ...type.bodyMdMedium,
  },
  barisAppBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: size.appbar,
    paddingLeft: space[1],
    paddingRight: space[3],
    gap: space[2],
  },
  tombolKembali: {
    width: size.touch,
    height: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  judulAreaAppBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  judulAppBar: {
    ...type.titleXs,
  },
  nomorOrder: {
    ...type.bodyXs,
    marginLeft: space[2],
  },
  judulGanti: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  bawah: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
