/**
 * Bilah pemberitahuan sambungan terputus.
 *
 * Bilah ini muncul di atas isi chat kalau sambungan langsung terputus, jadi
 * pengguna tahu pesan yang ia kirim belum sampai.
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';

import { collapseOut, expandIn } from '../components/motion/presets';
import { useInitialWindow } from '../components/motion/InitialWindow';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { size, space, type } from '../theme/tokens';

export function BilahTerputus(): React.JSX.Element {
  const { colors } = useTheme();
  const dalamJendela = useInitialWindow();

  return (
    <Animated.View
      testID="bilah-terputus"
      entering={dalamJendela ? undefined : expandIn()}
      exiting={dalamJendela ? undefined : collapseOut()}
      accessibilityLiveRegion="polite"
      style={[styles.bilah, { backgroundColor: colors.fillNeutral }]}
    >
      <Icon name="cloud_off" size={size.iconSm} color={colors.textMuted} />
      <Text style={[styles.teks, { color: colors.text }]}>
        Koneksi real-time terputus, pesan akan dikirim saat koneksi pulih
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bilah: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: space[4],
    overflow: 'hidden',
  },
  teks: {
    ...type.bodyXs,
    flex: 1,
  },
});
