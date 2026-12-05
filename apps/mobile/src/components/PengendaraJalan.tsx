/**
 * Gambar orang yang berjalan kaki.
 *
 * Dipakai untuk gerak Tidak di lembar konfirmasi: orang turun dari motor lalu
 * berjalan ke kiri. Gambarnya dekoratif, jadi disembunyikan dari pembaca layar.
 *
 * Sosoknya digambar dalam koordinat sendiri dengan titik pinggul di titik
 * asal, lalu digeser seluruhnya ke depan motor. Kaki dan lengannya berputar
 * di pinggul dan bahunya, jadi tiap ruas digambar di kotak yang titik
 * putarnya di tengah.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { TEBAL_GARIS, ukuranRider, type UkuranRider } from './RiderArt';
import { useTheme } from '../theme/ThemeProvider';

/** Area gambar dalam satuan viewBox. */
const VIEW_BOX = '0 -8 160 104';
/** Jarak paling atas gambar dari titik asal viewBox. */
const ATAS_VIEW_BOX = 8;

/** Berapa jauh objek digeser ke depan motor, dalam satuan viewBox. */
const GESER_X = 72;
/** Titik pinggul, dalam koordinat figur. */
const PINGGUL = { x: 0, y: 58 };
/** Titik bahu, dalam koordinat figur. */
const BAHU = { x: -2, y: 34 };
/** Panjang kaki, dari pinggul ke telapak. */
const PANJANG_KAKI = 30;
/** Panjang lengan, dari bahu ke tangan. */
const PANJANG_LENGAN = 22;
/** Sisi kotak gambar kaki dalam satuan viewBox. */
const SISI_KAKI = 64;
/** Sisi kotak gambar lengan dalam satuan viewBox. */
const SISI_LENGAN = 48;
/** Seberapa besar lengan berayun dibanding kakinya. */
const AYUN_LENGAN = 0.8;

/** Badan, dari pinggul ke bahu. */
const JALUR_BADAN = 'M0 58 L-2 32';
/** Helm. */
const JALUR_HELM = 'M-15 26 C-15 17 -9 12 -3 12 C4 12 9 17 9 26 Z';
/** Kaca helm. */
const JALUR_KACA = 'M-6 16 C-10 17 -13 20 -13 24 L-6 24 Z';

/**
 * Sudut kaki saat orang berjalan.
 *
 * Tiga langkah sepanjang jalan, jadi kaki maju dan mundur bergantian.
 */
export function sudutKakiJalan(k: number): number {
  'worklet';
  return 24 * Math.sin(3 * Math.PI * k);
}

/**
 * Seberapa tinggi badan orang saat berjalan.
 *
 * Badannya naik sedikit di setiap langkah, dan tidak pernah turun di bawah
 * posisi biasanya.
 */
export function naikBadanJalan(k: number): number {
  'worklet';
  return -1.5 * Math.abs(Math.sin(3 * Math.PI * k));
}

/** Titik dalam satuan viewBox, setelah digeser ke depan motor. */
function geser(pivot: { x: number; y: number }): { x: number; y: number } {
  return { x: pivot.x + GESER_X, y: pivot.y };
}

/** Kotak gambar ruas tubuh yang titik putarnya di tengah. */
function kotakAnggot(pivot: { x: number; y: number }, sisi: number): string {
  const asal = sisi / 2;
  return `${pivot.x - asal} ${pivot.y - asal} ${sisi} ${sisi}`;
}

interface AnggotaProps {
  ukuran: UkuranRider;
  pivot: { x: number; y: number };
  sisi: number;
  jalur: string;
  warna: string;
  opasitas: number;
  kemajuan: SharedValue<number>;
  pembagi: number;
}

/**
 * Satu ruas tubuh yang berputar.
 *
 * Titik putarnya ada di pinggul atau bahu, jadi satu ruas saja yang digambar
 * di kotak yang titik putarnya di tengah.
 */
function Anggota({
  ukuran,
  pivot,
  sisi,
  jalur,
  warna,
  opasitas,
  kemajuan,
  pembagi,
}: AnggotaProps): React.JSX.Element {
  const skala = ukuran.skala;

  const gaya = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sudutKakiJalan(kemajuan.value) * pembagi}deg` }],
  }));

  return (
    <Animated.View
      style={[
        styles.anggota,
        {
          left: (pivot.x - sisi / 2) * skala,
          top: (pivot.y + ATAS_VIEW_BOX - sisi / 2) * skala,
          width: sisi * skala,
          height: sisi * skala,
        },
        gaya,
      ]}
    >
      <Svg width={sisi * skala} height={sisi * skala} viewBox={kotakAnggot(pivot, sisi)}>
        <Path
          d={jalur}
          fill="none"
          stroke={warna}
          strokeWidth={TEBAL_GARIS}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={opasitas}
        />
      </Svg>
    </Animated.View>
  );
}

export interface PengendaraJalanProps {
  /** Lebar gambar dalam dp. */
  lebar?: number;
  /** Kemajuan jalan, nol di tempat awal, satu di ujung jalan. */
  kemajuan: SharedValue<number>;
  /** Seberapa jauh gambar bergeser saat kemajuan satu, dalam dp. */
  jarak: number;
  /** Seberapa terlihat sosoknya, satu tampil, nol hilang. */
  opasitas: SharedValue<number>;
}

export function PengendaraJalan({
  lebar = 122,
  kemajuan,
  jarak,
  opasitas,
}: PengendaraJalanProps): React.JSX.Element {
  const { colors } = useTheme();
  const ukuran = ukuranRider(lebar);
  const skala = ukuran.skala;

  const warna = colors.textMuted;

  const pinggul = geser(PINGGUL);
  const bahu = geser(BAHU);

  const jalurKaki = `M${pinggul.x} ${pinggul.y} L${pinggul.x} ${pinggul.y + PANJANG_KAKI}`;
  const jalurLengan = `M${bahu.x} ${bahu.y} L${bahu.x} ${bahu.y + PANJANG_LENGAN}`;

  const gayaGambar = useAnimatedStyle(() => ({
    transform: [
      { translateX: kemajuan.value * jarak },
      { translateY: naikBadanJalan(kemajuan.value) * skala },
    ],
    opacity: opasitas.value,
  }));

  return (
    <Animated.View
      testID="gambar-driver"
      style={[styles.akar, { width: ukuran.lebar, height: ukuran.tinggi }, gayaGambar]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.lapisan, { width: ukuran.lebar, height: ukuran.tinggi }]}>
        <Anggota
          ukuran={ukuran}
          pivot={bahu}
          sisi={SISI_LENGAN}
          jalur={jalurLengan}
          warna={warna}
          opasitas={0.5}
          kemajuan={kemajuan}
          pembagi={AYUN_LENGAN}
        />
        <Anggota
          ukuran={ukuran}
          pivot={pinggul}
          sisi={SISI_KAKI}
          jalur={jalurKaki}
          warna={warna}
          opasitas={0.5}
          kemajuan={kemajuan}
          pembagi={-1}
        />
        <Svg width={ukuran.lebar} height={ukuran.tinggi} viewBox={VIEW_BOX}>
          <G transform={`translate(${GESER_X} 0)`}>
            <Path
              d={JALUR_BADAN}
              fill="none"
              stroke={warna}
              strokeWidth={TEBAL_GARIS}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path d={JALUR_HELM} fill={colors.accent} />
            <Path d={JALUR_KACA} fill={colors.logoVisor} />
          </G>
        </Svg>
        <Anggota
          ukuran={ukuran}
          pivot={pinggul}
          sisi={SISI_KAKI}
          jalur={jalurKaki}
          warna={warna}
          opasitas={1}
          kemajuan={kemajuan}
          pembagi={1}
        />
        <Anggota
          ukuran={ukuran}
          pivot={bahu}
          sisi={SISI_LENGAN}
          jalur={jalurLengan}
          warna={warna}
          opasitas={1}
          kemajuan={kemajuan}
          pembagi={-AYUN_LENGAN}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  akar: {},
  lapisan: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  anggota: {
    position: 'absolute',
  },
});
