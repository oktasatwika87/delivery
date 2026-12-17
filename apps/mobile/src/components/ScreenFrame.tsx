/**
 * Kerangka layar driver dan customer.
 *
 * Kerangkanya sama untuk semua layar driver dan customer: latar layar,
 * status bar, bilah koneksi di atas, lalu isi layar. Isi layar tidak
 * dibungkus, jadi layar bisa menata anaknya sendiri.
 */

import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConnectionBar } from './ConnectionBar';
import type { ConnectionBarProps, PeranKoneksi } from './ConnectionBar';
import { shift, naikDariBawah } from './motion/presets';
import { useInitialWindow } from './motion/InitialWindow';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { stroke, space } from '../theme/tokens';

/** Geser isi layar saat tata letaknya berubah. */
const GESER = shift();

/** Geser bilah bawah saat isinya berubah. */
const GESER_BILAH = shift();

/** Jarak antar isi bilah bawah, juga jarak tempuh keluar dari bilah. */
export const JARAK_BILAH_BAWAH = space[2];

export interface ScreenFrameProps {
  /** Kepala layar, misalnya MainHeader atau AppBar. */
  header: React.ReactNode;
  /**
   * Isi bilah koneksi.
   *
   * Tanpa nilai, bilah koneksi tidak dipasang. Jarak inset atas tetap ada,
   * jadi kepala layar tidak ketutup status bar.
   */
  connection?: ConnectionBarProps;
  children: React.ReactNode;
  /** Isi bilah bawah. Kalau tidak diisi, bilah tidak dipasang. */
  bottomBar?: React.ReactNode;
  /**
   * Jeda sebelum bilah bawah naik dari bawah. Kalau tidak diisi, bilah tidak
   * punya gerak masuk.
   */
  jedaNaikBilahBawah?: number;
  /** Peran layar, diteruskan ke bilah koneksi. Bawaannya driver. */
  peran?: PeranKoneksi;
  /**
   * Warna latar layar.
   *
   * Bawaannya 'bg', warna latar tema. 'surface' dipakai layar form di tema
   * terang, jadi seluruh layarnya putih. Bilah bawah memakai warna yang sama
   * dengan layarnya.
   */
  latar?: 'bg' | 'surface';
}

export function ScreenFrame({
  header,
  connection,
  children,
  bottomBar,
  jedaNaikBilahBawah,
  peran = 'driver',
  latar = 'bg',
}: ScreenFrameProps): React.JSX.Element {
  const { colors } = useTheme();
  const dalamJendela = useInitialWindow();
  const insets = useSafeAreaInsets();
  const warnaLatar = latar === 'surface' ? colors.surface : colors.bg;

  return (
    <View style={[styles.layar, { backgroundColor: warnaLatar }]}>
      {/* Status bar layar lain tidak tembus, jadi isinya tidak menimpa
          area jam dan ikon sistem. */}
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.header}
        translucent={false}
      />
      {/* Bilah di luar isi layar, supaya layout di isiLayar menggeser
          isi layar saat bilah muncul atau hilang. Padding atasnya memakai
          inset, biar kepala layar dan bilah koneksi tidak ketutup status
          bar dan Dynamic Island di iPhone. */}
      <View
        testID="pembungkus-bilah-koneksi"
        style={{ backgroundColor: colors.header, paddingTop: insets.top }}
      >
        <ThemeProvider name="gelap">
          {/* Bilah yang sudah ada saat layar dipasang langsung tampil tanpa
              gerak masuk, biar tidak masuk dua kali. Bilah yang muncul
              sesudahnya tetap masuk dengan geraknya. Penting untuk layar
              tanpa jendela awal, misalnya layar sukses. */}
          <LayoutAnimationConfig skipEntering>
            {connection ? (
              <ConnectionBar
                status={connection.status}
                pendingCount={connection.pendingCount}
                failedCount={connection.failedCount ?? 0}
                peran={peran}
              />
            ) : null}
          </LayoutAnimationConfig>
        </ThemeProvider>
      </View>
      <Animated.View style={styles.isiLayar} layout={dalamJendela ? undefined : GESER}>
        {header}
        {children}
        {bottomBar ? (
          <BilahBawah jedaNaik={jedaNaikBilahBawah} warnaLatar={warnaLatar}>
            {bottomBar}
          </BilahBawah>
        ) : null}
      </Animated.View>
    </View>
  );
}

interface BilahBawahProps {
  children: React.ReactNode;
  /** Jeda sebelum bilah naik dari bawah. Tanpa nilai, bilah tidak bergerak. */
  jedaNaik?: number;
  /** Warna latar bilah, sama dengan warna latar layar. */
  warnaLatar: string;
}

/**
 * Bilah bawah layar.
 *
 * Dipisah jadi komponen sendiri karena hanya bagian ini yang perlu tahu
 * tinggi area aman di bawah layar.
 */
function BilahBawah({
  children,
  jedaNaik,
  warnaLatar,
}: BilahBawahProps): React.JSX.Element {
  const { colors } = useTheme();
  const dalamJendela = useInitialWindow();
  const insets = useSafeAreaInsets();

  return (
    <Animated.View
      entering={jedaNaik === undefined ? undefined : naikDariBawah(jedaNaik)}
      style={[
        styles.bilahBawah,
        {
          paddingBottom: space[4] + insets.bottom,
          backgroundColor: warnaLatar,
          borderTopColor: colors.line,
        },
      ]}
      layout={dalamJendela ? undefined : GESER_BILAH}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layar: {
    flex: 1,
  },
  isiLayar: {
    flex: 1,
  },
  bilahBawah: {
    paddingTop: space[3],
    paddingHorizontal: space[4],
    borderTopWidth: stroke.hairline,
    gap: JARAK_BILAH_BAWAH,
  },
});
