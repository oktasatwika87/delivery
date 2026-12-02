/**
 * Kartu ringkas rincian order.
 *
 * Kartu ini cuma menampilkan jumlah barang dan total. Diketuk, kartu ini
 * membuka struk rincian. Kalau tunainya sudah diterima, stempel lunas kecil
 * ada di atas kartu.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Card } from '../components/Card';
import { Stempel } from '../components/Stempel';
import { useStempel } from '../components/motion/useStempel';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { size, space, type } from '../theme/tokens';
import { teksJumlahBarang } from './isiStruk';

export interface RincianRingkasProps {
  /** Jumlah barang yang dibeli. */
  jumlahBarang: number;
  /** Total order yang sudah ditulis jadi teks uang. */
  total: string;
  /** True kalau pembayaran tunainya sudah diterima. */
  lunas: boolean;
  /** Dipanggil waktu kartu diketuk. */
  onBuka: () => void;
}

export function RincianRingkas({
  jumlahBarang,
  total,
  lunas,
  onBuka,
}: RincianRingkasProps): React.JSX.Element {
  const { colors } = useTheme();
  const { gayaStempel, gayaDentum } = useStempel(lunas, 1);

  const label = `Rincian, ${teksJumlahBarang(jumlahBarang)}, total ${total}${
    lunas ? ', lunas' : ''
  }`;

  return (
    <Animated.View style={gayaDentum}>
      <Pressable
        testID="rincian-ringkas"
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Membuka struk"
        onPress={onBuka}
      >
        <Card>
          <View style={styles.baris}>
            <View style={styles.kolom}>
              <Text style={[type.labelSm, { color: colors.textSubtle }]}>
                Rincian
              </Text>
              <Text style={[type.bodyMdMedium, { color: colors.text }]}>
                {teksJumlahBarang(jumlahBarang)}
              </Text>
            </View>
            <View style={styles.kanan}>
              <Text style={[type.stat, { color: colors.text }]}>{total}</Text>
              <Icon
                name="chevron_right"
                size={size.iconMd}
                color={colors.textSubtle}
              />
            </View>
          </View>
          {lunas ? (
            <View style={styles.lapisanStempel} pointerEvents="none">
              <Stempel ukuran="kecil" gaya={gayaStempel} />
            </View>
          ) : null}
        </Card>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  baris: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kolom: {
    gap: space[1],
  },
  kanan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  lapisanStempel: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
