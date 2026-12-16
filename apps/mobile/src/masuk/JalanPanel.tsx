/**
 * Jalan dan garis biru adegan layar Masuk.
 *
 * Jalan datar di dasar adegan, dengan rel dan sinar biru, lalu garis biru
 * yang ujungnya ikut roda depan motor. Warna UI diambil dari tema, warna
 * gambarnya dari warnaAdegan.
 */

import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Line,
  Rect,
  Stop,
} from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { deretTitik, motorEasing, standardEasing } from '../components/motion/presets';
import {
  MOMEN_PEMBUKA,
  SUKSES_MASUK,
  TITIK_GELOMBANG_TAMPAK,
  TITIK_JEJAK_LEBAR,
  TITIK_JEJAK_TAMPAK,
  kurvaPudar,
  type JadwalJalan,
} from './jadwalAdegan';
import { garisPutusX } from './tataAdegan';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Letak atas aspal di koordinat adegan. */
const ATAS_ASPAL = 340;
/** Tinggi aspal di layar. */
const TINGGI_ASPAL = 100;
/** Letak atas rel di koordinat adegan. */
const ATAS_REL = 348;
/** Letak atas sinar di koordinat adegan. */
const ATAS_SINAR = 343;
/** Tebal rel dan sinar. */
const TINGGI_REL = 4;
const TINGGI_SINAR = 14;
/** Letak garis biru di koordinat adegan. */
const ATAS_GARIS_BIRU = 348;
/** Ukuran ujung rute. */
const UKURAN_UJUNG = 36;
/** Jarak ujung rute dari tepi kanan layar. */
const JARAK_UJUNG = 42;
/** Lebar pantulan lampu rem. */
const LEBAR_PANTULAN_REM = 80;
/** Ketinggian pantulan lampu rem. */
const TINGGI_PANTULAN_REM = 10;
/** Jarak pantulan lampu rem dari roda depan ke kiri. */
const JARAK_PANTULAN_REM = 23;
/** Letak jejak cahaya di koordinat adegan. */
const ATAS_JEJAK = 344;
/** Tebal jejak cahaya. */
const TINGGI_JEJAK = 5;
/** Letak gelombang cahaya dari roda depan. */
const ATAS_GELOMBANG = 347.5;
/** Tebal gelombang cahaya. */
const TINGGI_GELOMBANG = 5;
/** Sudut bulat ujung gelombang cahaya. */
const SUDUT_GELOMBANG = 2.5;

/** Nilai bersama yang dipakai jalan. */
export interface NilaiJalan {
  /** Opasitas aspal. */
  aspal: SharedValue<number>;
  /** Opasitas sinar jalan. */
  sinar: SharedValue<number>;
  /** Opasitas ujung rute. */
  ujung: SharedValue<number>;
  /** Aliran garis putus, dari nol ke satu. */
  alir: SharedValue<number>;
  /** Opasitas jejak cahaya di belakang motor. */
  jejakTampak: SharedValue<number>;
  /** Lebar jejak cahaya, tumbuh dari kiri. */
  jejakLebar: SharedValue<number>;
  /** Panjang gelombang cahaya, dari nol ke satu. */
  gelombang: SharedValue<number>;
  /** Opasitas gelombang cahaya. */
  gelombangTampak: SharedValue<number>;
}

/**
 * Nilai dan gerakan jalan.
 *
 * Aspal, sinar, dan ujung rute cuma opasitas, jadi pudar bareng dari jadwal
 * yang diberikan. Garis putus, jejak cahaya, dan gelombang cahaya diam
 * sampai dipanggil.
 */
export function useJalanPanel(tampil: boolean): {
  nilai: NilaiJalan;
  bangun: (jadwal: JadwalJalan) => void;
  melesat: () => void;
  kejut: () => void;
} {
  const aspal = useSharedValue(tampil ? 1 : 0);
  const sinar = useSharedValue(tampil ? 1 : 0);
  const ujung = useSharedValue(tampil ? 1 : 0);
  const alir = useSharedValue(0);
  const jejakTampak = useSharedValue(0);
  const jejakLebar = useSharedValue(0.5);
  const gelombang = useSharedValue(0);
  const gelombangTampak = useSharedValue(0);

  const bangun = useCallback(
    (jadwal: JadwalJalan) => {
      aspal.value = withDelay(
        jadwal.aspal.jeda,
        withTiming(1, { duration: jadwal.aspal.durasi, easing: kurvaPudar }),
      );
      sinar.value = withDelay(
        jadwal.sinar.jeda,
        withTiming(1, { duration: jadwal.sinar.durasi, easing: kurvaPudar }),
      );
      ujung.value = withDelay(
        jadwal.ujung.jeda,
        withTiming(1, { duration: jadwal.ujung.durasi, easing: kurvaPudar }),
      );
    },
    [aspal, sinar, ujung],
  );

  /**
   * Jalan mengalir dan jejak cahaya muncul.
   *
   * Garis putusnya bergeser ke kiri berulang kali, jadi jalan terlihat
   * bergerak walaupun motornya sudah melesat ke kanan.
   */
  const melesat = useCallback(() => {
    alir.value = withDelay(
      SUKSES_MASUK.strip.jeda,
      withRepeat(
        withTiming(1, {
          duration: SUKSES_MASUK.strip.durasi,
          easing: Easing.linear,
        }),
        SUKSES_MASUK.strip.kali,
        false,
      ),
    );
    jejakTampak.value = withDelay(
      SUKSES_MASUK.jejak.jeda,
      deretTitik(TITIK_JEJAK_TAMPAK, SUKSES_MASUK.jejak.durasi, motorEasing),
    );
    jejakLebar.value = withDelay(
      SUKSES_MASUK.jejak.jeda,
      deretTitik(TITIK_JEJAK_LEBAR, SUKSES_MASUK.jejak.durasi, motorEasing),
    );
  }, [alir, jejakTampak, jejakLebar]);

  /**
   * Gelombang cahaya merambat dari roda depan.
   *
   * Motor rem keras, jadi cahaya di bawah rodanya menyapu ke dua arah.
   */
  const kejut = useCallback(() => {
    gelombangTampak.value = withDelay(
      MOMEN_PEMBUKA.gelombang.jeda,
      deretTitik(TITIK_GELOMBANG_TAMPAK, MOMEN_PEMBUKA.gelombang.durasi, standardEasing),
    );
    gelombang.value = withDelay(
      MOMEN_PEMBUKA.gelombang.jeda,
      withTiming(1, {
        duration: MOMEN_PEMBUKA.gelombang.durasi,
        easing: standardEasing,
      }),
    );
  }, [gelombangTampak, gelombang]);

  const nilai = useMemo(
    () => ({
      aspal,
      sinar,
      ujung,
      alir,
      jejakTampak,
      jejakLebar,
      gelombang,
      gelombangTampak,
    }),
    [aspal, sinar, ujung, alir, jejakTampak, jejakLebar, gelombang, gelombangTampak],
  );

  return useMemo(() => ({ nilai, bangun, melesat, kejut }), [nilai, bangun, melesat, kejut]);
}

export interface JalanPanelProps {
  /** Nilai dan gerakan jalan. */
  nilai: NilaiJalan;
  /** Lebar layar. */
  lebar: number;
  /** Letak kiri motor di layar. */
  kiriMotor: number;
  /** Letak titik bawah roda depan motor di layar. */
  rodaDepanX: number;
  /** Geser motor, dipakai untuk menghitung ujung garis biru. */
  geser: SharedValue<number>;
  /** Nyala lampu rem, dipakai untuk pantulan di aspal. */
  rem: SharedValue<number>;
  /** Jarak dari dasar adegan ke tepi bawah layar. */
  bawah?: number;
}

/**
 * Jalan di dasar adegan.
 *
 * Garis biru memanjang dari tepi kiri sampai di bawah roda depan motor, jadi
 * ujungnya dihitung dari geser motor.
 */
export function JalanPanel({
  nilai,
  lebar,
  kiriMotor,
  rodaDepanX,
  geser,
  rem,
  bawah = 0,
}: JalanPanelProps): React.JSX.Element {
  const { colors } = useTheme();

  const gayaAspal = useAnimatedStyle(() => ({ opacity: nilai.aspal.value }));
  const gayaSinar = useAnimatedStyle(() => ({ opacity: nilai.sinar.value }));
  const gayaUjung = useAnimatedStyle(() => ({ opacity: nilai.ujung.value }));
  const gayaAlir = useAnimatedStyle(() => ({
    transform: [{ translateX: -40 * nilai.alir.value }],
  }));
  const gayaJejak = useAnimatedStyle(() => ({
    opacity: nilai.jejakTampak.value,
    transform: [
      { translateX: -lebar / 2 },
      { scaleX: nilai.jejakLebar.value },
      { translateX: lebar / 2 },
    ],
  }));

  const gayaGarisBiru = useAnimatedStyle(() => {
    const k = Math.min(Math.max((rodaDepanX + geser.value) / lebar, 0), 1);
    return {
      transform: [{ translateX: -lebar / 2 }, { scaleX: k }, { translateX: lebar / 2 }],
    };
  });

  const gayaPantulanRem = useAnimatedStyle(() => ({ opacity: rem.value }));

  const gayaGelombangKiri = useAnimatedStyle(() => ({
    opacity: nilai.gelombangTampak.value,
    transform: [
      { translateX: rodaDepanX / 2 },
      { scaleX: nilai.gelombang.value },
      { translateX: -rodaDepanX / 2 },
    ],
  }));

  const gayaGelombangKanan = useAnimatedStyle(() => ({
    opacity: nilai.gelombangTampak.value,
    transform: [
      { translateX: -(lebar - rodaDepanX) / 2 },
      { scaleX: nilai.gelombang.value },
      { translateX: (lebar - rodaDepanX) / 2 },
    ],
  }));

  return (
    <View testID="jalan-panel" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View
        testID="aspal"
        style={[
          {
            position: 'absolute',
            left: 0,
            top: ATAS_ASPAL,
            width: lebar,
            height: TINGGI_ASPAL,
          },
          gayaAspal,
        ]}
      >
        <Svg
          width={lebar}
          height={TINGGI_ASPAL}
          viewBox={`0 ${ATAS_ASPAL} ${lebar} ${TINGGI_ASPAL}`}
        >
          <Defs>
            <LinearGradient
              id="pantulan-jalan"
              x1={0}
              y1={352}
              x2={0}
              y2={380}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset={0} stopColor={WARNA_ADEGAN.pantulanJalan} stopOpacity={0.28} />
              <Stop offset={1} stopColor={WARNA_ADEGAN.pantulanJalan} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={351} width={lebar} height={89} fill={WARNA_ADEGAN.aspal} />
          <Rect x={0} y={352} width={lebar} height={28} fill="url(#pantulan-jalan)" />
        </Svg>

        <Animated.View
          testID="garis-putus"
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 26,
              width: lebar + 56,
              height: 6,
            },
            gayaAlir,
          ]}
        >
          <Svg
            width={lebar + 56}
            height={6}
            viewBox={`0 366 ${lebar + 56} 6`}
            preserveAspectRatio="none"
          >
            <G fill={WARNA_ADEGAN.garisPutus} fillOpacity={0.16}>
              {garisPutusX(lebar).map((x) => (
                <Rect key={x} x={x} y={368} width={16} height={2} rx={1} />
              ))}
            </G>
          </Svg>
        </Animated.View>

        {bawah > 0 ? (
          <View
            testID="dasar-jalan"
            style={{
              position: 'absolute',
              left: 0,
              top: 99,
              width: '100%',
              height: bawah + 1,
              backgroundColor: WARNA_ADEGAN.aspal,
            }}
          />
        ) : null}
      </Animated.View>

      <View
        testID="rel"
        style={{
          position: 'absolute',
          left: 0,
          top: ATAS_REL,
          width: lebar,
          height: TINGGI_REL,
        }}
      >
        {/* Tinggi svg yang tipis dibulatkan ke piksel, jadi tanpa ini lebarnya
            ikut mengecil dan garisnya tidak sampai tepi layar. */}
        <Svg
          width={lebar}
          height={TINGGI_REL}
          viewBox={`0 ${ATAS_REL} ${lebar} ${TINGGI_REL}`}
          preserveAspectRatio="none"
        >
          <Line x1={0} y1={350} x2={lebar} y2={350} stroke={colors.rail} strokeWidth={3} />
        </Svg>
      </View>

      <Animated.View
        testID="sinar"
        style={[
          {
            position: 'absolute',
            left: 0,
            top: ATAS_SINAR,
            width: lebar,
            height: TINGGI_SINAR,
          },
          gayaSinar,
        ]}
      >
        <Svg
          width={lebar}
          height={TINGGI_SINAR}
          viewBox={`0 ${ATAS_SINAR} ${lebar} ${TINGGI_SINAR}`}
          preserveAspectRatio="none"
        >
          <Line
            x1={0}
            y1={350}
            x2={lebar}
            y2={350}
            stroke={colors.brandGlow}
            strokeWidth={14}
            strokeOpacity={0.25}
            strokeLinecap="round"
          />
          <Line
            x1={0}
            y1={350}
            x2={lebar}
            y2={350}
            stroke={colors.brandGlow}
            strokeWidth={9}
            strokeOpacity={0.35}
            strokeLinecap="round"
          />
          <Line
            x1={0}
            y1={350}
            x2={lebar}
            y2={350}
            stroke={colors.brandRoute}
            strokeWidth={4}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>

      <Animated.View
        testID="garis-biru"
        style={[
          {
            position: 'absolute',
            left: 0,
            top: ATAS_GARIS_BIRU,
            width: lebar,
            height: TINGGI_REL,
            backgroundColor: colors.brandRoute,
            borderRadius: 2,
          },
          gayaGarisBiru,
        ]}
      />

      <Animated.View
        testID="gelombang-kiri"
        style={[
          {
            position: 'absolute',
            left: 0,
            top: ATAS_GELOMBANG,
            width: rodaDepanX,
            height: TINGGI_GELOMBANG,
            backgroundColor: WARNA_ADEGAN.gelombang,
            borderRadius: SUDUT_GELOMBANG,
          },
          gayaGelombangKiri,
        ]}
      />

      <Animated.View
        testID="gelombang-kanan"
        style={[
          {
            position: 'absolute',
            left: rodaDepanX,
            top: ATAS_GELOMBANG,
            width: lebar - rodaDepanX,
            height: TINGGI_GELOMBANG,
            backgroundColor: WARNA_ADEGAN.gelombang,
            borderRadius: SUDUT_GELOMBANG,
          },
          gayaGelombangKanan,
        ]}
      />

      <Animated.View
        testID="pantulan-rem"
        style={[
          {
            position: 'absolute',
            left: kiriMotor - JARAK_PANTULAN_REM,
            top: 349,
            width: LEBAR_PANTULAN_REM,
            height: TINGGI_PANTULAN_REM,
          },
          gayaPantulanRem,
        ]}
      >
        <Svg
          width={LEBAR_PANTULAN_REM}
          height={TINGGI_PANTULAN_REM}
          viewBox={`0 0 ${LEBAR_PANTULAN_REM} ${TINGGI_PANTULAN_REM}`}
        >
          <Ellipse
            cx={40}
            cy={5}
            rx={40}
            ry={5}
            fill={WARNA_ADEGAN.pantulanRem}
            fillOpacity={0.35}
          />
        </Svg>
      </Animated.View>

      <Animated.View
        testID="ujung"
        style={[
          {
            position: 'absolute',
            left: lebar - JARAK_UJUNG,
            top: 332,
            width: UKURAN_UJUNG,
            height: UKURAN_UJUNG,
          },
          gayaUjung,
        ]}
      >
        <Svg
          width={UKURAN_UJUNG}
          height={UKURAN_UJUNG}
          viewBox={`0 0 ${UKURAN_UJUNG} ${UKURAN_UJUNG}`}
        >
          <Circle cx={18} cy={18} r={18} fill={colors.brandRoute} fillOpacity={0.16} />
          <Circle cx={18} cy={18} r={6.5} fill={colors.brandRoute} />
        </Svg>
      </Animated.View>

      <Animated.View
        testID="jejak-cahaya"
        style={[
          {
            position: 'absolute',
            left: 0,
            top: ATAS_JEJAK,
            width: '100%',
            height: TINGGI_JEJAK,
          },
          gayaJejak,
        ]}
      >
        <Svg
          width={lebar}
          height={TINGGI_JEJAK}
          viewBox={`0 ${ATAS_JEJAK} ${lebar} ${TINGGI_JEJAK}`}
          preserveAspectRatio="none"
        >
          <Defs>
            <LinearGradient id="jejak-cahaya" x1={0} y1={0} x2={1} y2={0}>
              <Stop offset={0} stopColor={WARNA_ADEGAN.jejak} stopOpacity={0} />
              <Stop offset={0.65} stopColor={WARNA_ADEGAN.jejak} stopOpacity={1} />
              <Stop offset={1} stopColor={WARNA_ADEGAN.ujungJejak} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={344} width={lebar} height={5} rx={2.5} fill="url(#jejak-cahaya)" />
        </Svg>
      </Animated.View>
    </View>
  );
}
