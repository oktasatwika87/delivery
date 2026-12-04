/**
 * Gambar kurir bersandar di layar sukses driver.
 *
 * Kurir berdiri di kiri lingkaran, satu tangannya bertumpu di atas lingkaran.
 * Badannya diam, lengan yang lain melambai sekali lalu tangannya kembali ke
 * pinggang. Gambar ini dekoratif, jadi disembunyikan dari pembaca layar.
 *
 * Letak gambarnya dihitung dari kotak lingkaran, jadi komponen ini dipasang
 * di dalam kotak itu.
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { JALUR_CANGKANG, JALUR_KACA, JALUR_PET } from '../theme/Logo';
import { useTheme } from '../theme/ThemeProvider';
import {
  ATAS_KURIR,
  DURASI_MASUK_KURIR,
  geserMasukKurir,
  JALUR_BADAN_KURIR,
  JALUR_KAKI_KURIR,
  JALUR_LENGAN_ATAS_KURIR,
  JALUR_LENGAN_BAWAH_KURIR,
  JALUR_LENGAN_DEPAN_KURIR,
  KIRI_KURIR,
  LEBAR_KURIR,
  opasitasMasukKurir,
  POROS_BAHU_KURIR,
  POROS_SIKU_KURIR,
  SISI_LENGAN_KURIR,
  sudutLenganKurir,
  sudutTanganKurir,
  TEBAL_GARIS_KURIR,
  TINGGI_KURIR,
  VIEW_BOX_KURIR,
} from './hitunganKurir';
import { KONFIGURASI_GERAK, pantulEasing } from './motion/presets';
import { useLambai } from './motion/useLambai';
import { TEBAL_CANGKANG, TEBAL_KACA, TEBAL_PET } from './RiderArt';

/** Setengah sisi kotak gambar lengan. */
const SETENGAH_LENGAN = SISI_LENGAN_KURIR / 2;

/**
 * Kotak gambar lengan, titik putarnya di tengah.
 *
 * Titik putar lengan ada di porosnya, jadi kotaknya dibuat di sana supaya
 * putaran lengan tidak menggeser gambarnya.
 */
function kotakLengan(pivot: { x: number; y: number }): string {
  return `${pivot.x - SETENGAH_LENGAN} ${pivot.y - SETENGAH_LENGAN} ${SISI_LENGAN_KURIR} ${SISI_LENGAN_KURIR}`;
}

/** Letak kotak lengan atas di dalam kanvas kurir. */
const KIRI_LENGAN_ATAS = POROS_BAHU_KURIR.x - KIRI_KURIR - SETENGAH_LENGAN;
const ATAS_LENGAN_ATAS = POROS_BAHU_KURIR.y - ATAS_KURIR - SETENGAH_LENGAN;
/** Letak kotak lengan bawah di dalam kotak lengan atas. */
const KIRI_LENGAN_BAWAH = POROS_SIKU_KURIR.x - POROS_BAHU_KURIR.x;
const ATAS_LENGAN_BAWAH = POROS_SIKU_KURIR.y - POROS_BAHU_KURIR.y;

export interface KurirBersandarProps {
  /** Jeda sebelum kurir masuk ke layar, dalam milidetik. */
  jeda: number;
}

export function KurirBersandar({ jeda }: KurirBersandarProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();
  const [tiba, setTiba] = useState(false);
  const masuk = useSharedValue(kurangiGerak ? 1 : 0);

  // Kurir masuk dari belakang lingkaran setelah jeda.
  useEffect(() => {
    if (kurangiGerak) return;
    masuk.value = withDelay(
      jeda,
      withTiming(1, {
        duration: DURASI_MASUK_KURIR,
        easing: pantulEasing,
        ...KONFIGURASI_GERAK,
      }),
    );
  }, [jeda, kurangiGerak, masuk]);

  // Lambaian mulai setelah kurir selesai masuk.
  useEffect(() => {
    if (kurangiGerak) return;
    const timer = setTimeout(() => setTiba(true), jeda + DURASI_MASUK_KURIR);
    return () => clearTimeout(timer);
  }, [jeda, kurangiGerak]);

  const { lengan, tangan } = useLambai(tiba, 1);

  const gayaMasuk = useAnimatedStyle(() => ({
    transform: [{ translateX: geserMasukKurir(masuk.value) }],
    opacity: opasitasMasukKurir(masuk.value),
  }));

  const gayaLenganAtas = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sudutLenganKurir(lengan.value)}deg` }],
  }));

  const gayaLenganBawah = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sudutTanganKurir(lengan.value, tangan.value)}deg` }],
  }));

  return (
    <Animated.View
      testID="kurir-sukses"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.wadah, gayaMasuk]}
    >
      <Svg
        style={styles.kanvas}
        width={LEBAR_KURIR}
        height={TINGGI_KURIR}
        viewBox={VIEW_BOX_KURIR}
      >
        <G
          fill="none"
          stroke={colors.textMuted}
          strokeWidth={TEBAL_GARIS_KURIR}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d={JALUR_KAKI_KURIR} />
          <Path d={JALUR_BADAN_KURIR} />
          <Path d={JALUR_LENGAN_DEPAN_KURIR} />
        </G>
      </Svg>
      <Animated.View
        testID="lengan-atas-kurir"
        style={[
          styles.lengan,
          {
            left: KIRI_LENGAN_ATAS,
            top: ATAS_LENGAN_ATAS,
            width: SISI_LENGAN_KURIR,
            height: SISI_LENGAN_KURIR,
          },
          gayaLenganAtas,
        ]}
      >
        <Svg
          width={SISI_LENGAN_KURIR}
          height={SISI_LENGAN_KURIR}
          viewBox={kotakLengan(POROS_BAHU_KURIR)}
        >
          <Path
            d={JALUR_LENGAN_ATAS_KURIR}
            fill="none"
            stroke={colors.textMuted}
            strokeWidth={TEBAL_GARIS_KURIR}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
        <Animated.View
          testID="lengan-bawah-kurir"
          style={[
            styles.lengan,
            {
              left: KIRI_LENGAN_BAWAH,
              top: ATAS_LENGAN_BAWAH,
              width: SISI_LENGAN_KURIR,
              height: SISI_LENGAN_KURIR,
            },
            gayaLenganBawah,
          ]}
        >
          <Svg
            width={SISI_LENGAN_KURIR}
            height={SISI_LENGAN_KURIR}
            viewBox={kotakLengan(POROS_SIKU_KURIR)}
          >
            <Path
              d={JALUR_LENGAN_BAWAH_KURIR}
              fill="none"
              stroke={colors.textMuted}
              strokeWidth={TEBAL_GARIS_KURIR}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
      </Animated.View>
      <Svg
        style={styles.kanvas}
        width={LEBAR_KURIR}
        height={TINGGI_KURIR}
        viewBox={VIEW_BOX_KURIR}
      >
        <G transform="translate(15 -5.5) scale(-0.45 0.45)">
          <Path
            d={JALUR_CANGKANG}
            fill={colors.accent}
            stroke={colors.accent}
            strokeWidth={TEBAL_CANGKANG}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d={JALUR_KACA}
            fill="none"
            stroke={colors.logoVisor}
            strokeWidth={TEBAL_KACA}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d={JALUR_PET}
            fill="none"
            stroke={colors.accent}
            strokeWidth={TEBAL_PET}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wadah: {
    position: 'absolute',
    left: KIRI_KURIR,
    top: ATAS_KURIR,
    width: LEBAR_KURIR,
    height: TINGGI_KURIR,
    overflow: 'visible',
  },
  kanvas: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  lengan: {
    position: 'absolute',
    overflow: 'visible',
  },
});
