/**
 * Gambar pengendara yang jalan di jalur melengkung panel Masuk.
 *
 * Komponen ini cuma menaruh gambar RiderArt di titik jalur.
 * Posisinya dihitung dari jarak sepanjang jalur, dan arah gambarnya ikut
 * arah jalur di titik itu.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import { RiderArt, ukuranRider } from '../components/RiderArt';
import { titikDiJalur, type JalurPanel } from './hitunganPanel';

/** Lebar gambar pengendara di panel Masuk. */
export const LEBAR_PENGENDARA = 80;

/** Titik jangkar di koordinat papan, yaitu tanah di tengah dua roda. */
const JANGKAR_X_PAPAN = 82;

export interface PengendaraDiJalurProps {
  jalur: JalurPanel;
  /** Posisi pengendara sepanjang jalur, dalam dp. */
  jarak: SharedValue<number>;
  condong?: SharedValue<number>;
  lengan?: SharedValue<number>;
  tangan?: SharedValue<number>;
  badan?: SharedValue<number>;
}

/**
 * Pengendara di titik jalur sesuai jaraknya.
 *
 * Wadah digeser ke titik jalur, lalu diputar mengikuti arah jalur dengan
 * poros di jangkar gambar, jadi tanah rodanya tetap di jalur.
 */
export function PengendaraDiJalur({
  jalur,
  jarak,
  condong,
  lengan,
  tangan,
  badan,
}: PengendaraDiJalurProps): React.JSX.Element {
  const ukuran = ukuranRider(LEBAR_PENGENDARA);
  const pusatX = LEBAR_PENGENDARA / 2;
  const pusatY = ukuran.tinggi / 2;
  const jangkarX = JANGKAR_X_PAPAN * ukuran.skala;
  const jangkarY = ukuran.dasarRodaY;

  const gaya = useAnimatedStyle(() => {
    const p = titikDiJalur(jalur, jarak.value);
    return {
      transform: [
        { translateX: p.x - pusatX },
        { translateY: p.y - pusatY },
        { rotate: `${p.sudut}deg` },
        { translateX: pusatX - jangkarX },
        { translateY: pusatY - jangkarY },
      ],
    };
  });

  return (
    <Animated.View
      testID="pengendara-di-jalur"
      pointerEvents="none"
      style={[styles.wadah, { width: ukuran.lebar, height: ukuran.tinggi }, gaya]}
    >
      <RiderArt
        lebar={LEBAR_PENGENDARA}
        jarakRoda={jarak}
        condong={condong}
        lengan={lengan}
        tangan={tangan}
        badan={badan}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wadah: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
