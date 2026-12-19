/**
 * Tombol peta untuk driver.
 *
 * Ada tombol bundar buat memutar dan memusatkan peta, dan jarum kompas
 * yang nunjuk utara. Keduanya dipakai di atas peta, jadi warnanya harus
 * kontras dengan peta di bawahnya.
 */

import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { elevation, radius, size } from '../theme/tokens';
import { sudutTerdekat } from './kameraRute';

export interface TombolBundarProps {
  /** Label pembaca layar tombol. */
  label: string;
  /** Aksi waktu tombol diketuk. */
  onPress: () => void;
  /** Penanda tombol buat tes. */
  testID?: string;
  /** Isi tombol, biasanya ikon. */
  children?: React.ReactNode;
}

/**
 * Tombol bundar di atas peta.
 *
 * Bentuknya bulat dan diam, jadi isinya yang bikin driver tahu tombol itu
 * buat apa.
 */
export function TombolBundar({
  label,
  onPress,
  testID,
  children,
}: TombolBundarProps): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        gaya.tombol,
        { backgroundColor: colors.surface, borderColor: colors.lineCard },
      ]}
    >
      {children}
    </Pressable>
  );
}

export interface JarumKompasProps {
  /** Arah depan peta dalam derajat, nol berarti utara. */
  heading: number;
}

/** Lamanya jarum berputar ke sudut baru, dalam milidetik. */
const DURASI_PUTAR = 200;

/**
 * Jarum kompas dua warna.
 *
 * Jarum utara merah dan selatan redup, jadi driver bisa lihat arah
 * utara tanpa harus menghitung sudutnya.
 */
export function JarumKompas({ heading }: JarumKompasProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();

  // Putaran dihitung dari arah peta, jadi jarum menunjuk utara waktu
  // heading nol.
  const putaran = useSharedValue(-heading);
  // Sudut terakhir yang dipakai, buat nyari kelipatan 360 terdekat.
  const sudutTerakhir = useRef(-heading);

  useEffect(() => {
    const tujuan = sudutTerdekat(sudutTerakhir.current, -heading);
    sudutTerakhir.current = tujuan;

    if (kurangiGerak) {
      putaran.value = tujuan;
      return;
    }
    putaran.value = withTiming(tujuan, { duration: DURASI_PUTAR });
  }, [heading, kurangiGerak, putaran]);

  const gayaPutaran = useAnimatedStyle(() => ({
    transform: [{ rotate: `${putaran.value}deg` }],
  }));

  return (
    <Animated.View style={gayaPutaran}>
      <Svg
        width={size.icon}
        height={size.icon}
        viewBox="0 0 24 24"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Path d="M12 3 L16 12 L8 12 Z" fill={colors.danger} />
        <Path d="M12 21 L16 12 L8 12 Z" fill={colors.textSubtle} />
      </Svg>
    </Animated.View>
  );
}

const gaya = StyleSheet.create({
  tombol: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.full,
    borderWidth: 1,
    elevation: elevation.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
