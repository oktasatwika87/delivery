/**
 * Pilihan segmen.
 *
 * Dipakai untuk memilih satu dari dua pilihan, misalnya peran pengguna.
 * Penanda bergerak mengikuti pilihan yang sedang aktif.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { Icon } from '../theme/Icon';
import type { IconName } from '../theme/icons';
import { perTema, useTheme } from '../theme/ThemeProvider';
import { elevation, motion, radius, size, space, stroke, type } from '../theme/tokens';

export interface ItemSegmen<K extends string> {
  key: K;
  label: string;
  icon: IconName;
}

export interface PilihanSegmenProps<K extends string> {
  /** Label di atas kotak, juga label kelompok untuk pembaca layar. */
  label: string;
  pilihan: readonly [ItemSegmen<K>, ItemSegmen<K>];
  nilai: K;
  onPilih: (key: K) => void;
  /** Bawaan true. Kalau false, pilihan tidak bisa diganti. */
  editable?: boolean;
  testID?: string;
}

/** Posisi dan lebar satu pilihan di dalam baris. */
interface PosisiPilihan {
  x: number;
  width: number;
}

const gaya = perTema((c) =>
  StyleSheet.create({
    wadah: {
      width: '100%',
    },
    label: {
      ...type.bodySmMedium,
      color: c.textLabel,
      marginBottom: space[2],
    },
    kotak: {
      height: size.controlLg,
      borderRadius: radius.xl,
      backgroundColor: c.surface,
      borderWidth: stroke.hairline,
      borderColor: c.lineControl,
    },
    baris: {
      flexDirection: 'row',
      flex: 1,
      padding: space[1],
      gap: space[1],
    },
    pilihan: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[2],
      borderRadius: radius.md,
    },
    teks: {
      ...type.labelMd,
    },
    penanda: {
      position: 'absolute',
      left: 0,
      top: space[1],
      bottom: space[1],
      borderRadius: radius.md,
      backgroundColor: c.surfaceRaised,
    },
  }),
);

export function PilihanSegmen<K extends string>({
  label,
  pilihan,
  nilai,
  onPilih,
  editable = true,
  testID,
}: PilihanSegmenProps<K>): React.JSX.Element {
  const { name, colors } = useTheme();
  const s = gaya[name];
  const [tataLetak, setTataLetak] = useState<Record<string, PosisiPilihan>>({});
  const lebarPenanda = useSharedValue(0);
  const geserPenanda = useSharedValue(0);
  const nilaiTerakhir = useRef(nilai);

  const padaLayout = useCallback(
    (key: string) => (event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      setTataLetak((sebelumnya) => {
        const lama = sebelumnya[key];
        if (lama && lama.x === x && lama.width === width) {
          return sebelumnya;
        }
        return { ...sebelumnya, [key]: { x, width } };
      });
    },
    [],
  );

  const posisi = tataLetak[nilai];

  // Penanda bergerak hanya saat nilai berganti. Penempatan pertama dan
  // perubahan tata letak lain langsung tanpa gerak.
  useEffect(() => {
    if (!posisi) {
      return;
    }
    const nilaiBerubah = nilaiTerakhir.current !== nilai;
    nilaiTerakhir.current = nilai;
    if (nilaiBerubah) {
      lebarPenanda.value = withSpring(posisi.width, {
        duration: motion.duration.tabIndicator,
        dampingRatio: 1,
      });
      geserPenanda.value = withSpring(posisi.x, {
        duration: motion.duration.tabIndicator,
        dampingRatio: 1,
      });
    } else {
      lebarPenanda.value = posisi.width;
      geserPenanda.value = posisi.x;
    }
  }, [posisi, nilai, lebarPenanda, geserPenanda]);

  const gayaPenanda = useAnimatedStyle(() => ({
    width: lebarPenanda.value,
    transform: [{ translateX: geserPenanda.value }],
  }));

  // Tema terang memakai elevasi, tema gelap ambil kedalaman dari warnanya.
  const bayangan = name === 'terang' ? { elevation: elevation.card } : null;

  return (
    <View style={s.wadah} testID={testID}>
      <Text style={s.label}>{label}</Text>
      <View style={s.kotak}>
        <View
          style={s.baris}
          accessibilityRole="radiogroup"
          accessibilityLabel={label}
        >
          {/* Penanda digambar lebih dulu supaya pilihan berada di atasnya. */}
          <Animated.View
            testID="penanda-segmen"
            style={[s.penanda, bayangan, gayaPenanda]}
          />
          {pilihan.map((item) => {
            const aktif = item.key === nilai;
            return (
              <Pressable
                key={item.key}
                onPress={aktif || !editable ? undefined : () => onPilih(item.key)}
                onLayout={padaLayout(item.key)}
                disabled={!editable}
                accessibilityRole="radio"
                accessibilityLabel={item.label}
                accessibilityState={{ checked: aktif, disabled: !editable }}
                style={s.pilihan}
              >
                <Icon
                  name={item.icon}
                  size={size.iconMd}
                  color={aktif ? colors.accent : colors.textSubtle}
                />
                <Text
                  style={[
                    s.teks,
                    { color: aktif ? colors.text : colors.textSubtle },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
