/**
 * Dunia gerbang malam untuk layar Masuk.
 *
 * Isinya langit, bintang, gunung, palem kelapa, dan gerbang batu yang
 * mengapit jalan. Semua warna gambarnya dari warnaAdegan, jadi tidak ikut
 * berubah kalau token tema berubah.
 */

import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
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
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { bolakBalikEasing, deretTitik, standardEasing } from '../components/motion/presets';
import { LapisMode, type KeadaanMode } from './LapisMode';
import {
  AYUN_PALEM,
  BINTANG_JATUH,
  JARAK_BANGUN,
  KEDIP_PELITA,
  KELIP_BINTANG,
  TITIK_PELITA_SKALA,
  TITIK_PELITA_TAMPAK,
  kurvaPudar,
  type JadwalDunia,
} from './jadwalAdegan';
import {
  GESER_DAFTAR,
  TINGGI_ADEGAN,
  bintangAdegan,
  jalurGunung,
  letakBintangJatuh,
  type Bintang,
} from './tataAdegan';
import { TITIK_LANGIT, WARNA_ADEGAN } from './warnaAdegan';

/** Tinggi lapisan langit di layar. */
const TINGGI_LANGIT = 640;
/** Lebar dan tinggi kotak tiap palem kelapa. */
const UKURAN_PALEM = 360;
/** Poros batang palem, diukur dari kiri kotak palem. */
const POROS_PALEM = { kiri: 100, kanan: 262 };
/** Letak batang palem di kotak palem, diukur dari bawah. */
const POROS_PALEM_Y = 352;
/** Letak kotak pelita di dalam gerbang. */
const LETAK_PELITA = { kiri: 72, kanan: 248 };
/** Letak kaki dan nyala api pelita di dalam kotak pelita. */
const LETAK_API = { kakiX: { kiri: 88.5, kanan: 264.5 }, apiX: { kiri: 92, kanan: 268 } };
/** Bentuk siluet gerbang batu. */
const SILUET_GERBANG =
  'M0 352 V306 H6 V298 H12 V282 H18 V274 H24 V258 H30 V250 H36 V236 H42 V229 ' +
  'H48 V216 H54 V210 H60 V200 H64 L70 188 L76 196 H80 V352 Z';
/** Garis batu-batu pada gerbang. */
const BATU_GERBANG = 'M8 314 H78 M14 290 H78 M26 266 H78 M38 243 H78 M50 222 H78';
/** Garis cahaya tepi gerbang. */
const TEPI_GERBANG = 'M80 197 V352';
/** Batang palem sebelah kiri. */
const BATANG_PALEM_KIRI = 'M100 352 C102 320 96 280 84 246';
/** Daun palem sebelah kiri. */
const DAUN_PALEM_KIRI =
  'M84 246 C74 236 60 234 48 240 M84 246 C76 232 66 224 54 222 ' +
  'M84 246 C86 230 94 222 106 220 M84 246 C96 238 108 240 116 250 ' +
  'M84 246 C78 256 70 262 62 270 M84 246 C90 256 94 264 96 274';
/** Batang palem sebelah kanan. */
const BATANG_PALEM_KANAN = 'M262 352 C258 322 264 286 278 252';
/** Daun palem sebelah kanan. */
const DAUN_PALEM_KANAN =
  'M278 252 C288 242 302 240 314 246 M278 252 C286 238 296 230 308 228 ' +
  'M278 252 C276 236 268 228 256 226 M278 252 C266 244 254 246 246 256 ' +
  'M278 252 C284 262 292 268 300 276 M278 252 C272 262 268 270 266 280';

/** Nilai bersama yang dipakai dunia gerbang. */
export interface NilaiDunia {
  /** Kemajuan masuk langit, nol sampai satu. */
  langit: SharedValue<number>;
  /** Kemajuan masuk bintang, nol sampai satu. */
  bintang: SharedValue<number>;
  /** Kemajuan masuk gunung, nol sampai satu. */
  gunung: SharedValue<number>;
  /** Kemajuan masuk palem, nol sampai satu. */
  palem: SharedValue<number>;
  /** Kemajuan masuk gerbang, nol sampai satu. */
  gerbang: SharedValue<number>;
  /** Kemajuan masuk cahaya pelita, nol sampai satu. */
  pelita: SharedValue<number>;
  /** Opasitas kelip tiap kelompok bintang, satu sampai lima. */
  kelip: SharedValue<number>[];
  /** Kemajuan satu siklus bintang jatuh, nol sampai satu. */
  bintangJatuh: SharedValue<number>;
  /** Sudut ayunan tiap palem, kiri lalu kanan, dalam derajat. */
  ayunPalem: SharedValue<number>[];
  /** Skala cahaya tiap pelita, kiri lalu kanan. */
  pelitaSkala: SharedValue<number>[];
  /** Opasitas cahaya tiap pelita, kiri lalu kanan. */
  pelitaTampak: SharedValue<number>[];
}

/** Lima nilai bersama untuk kelip bintang, kelompok satu sampai lima. */
function useKelip(): SharedValue<number>[] {
  const satu = useSharedValue(1);
  const dua = useSharedValue(1);
  const tiga = useSharedValue(1);
  const empat = useSharedValue(1);
  const lima = useSharedValue(1);
  return useMemo(() => [satu, dua, tiga, empat, lima], [satu, dua, tiga, empat, lima]);
}

/** Dua nilai bersama untuk satu pasangan yang bergerak bersama. */
function usePasangan(nilaiAwal: number): SharedValue<number>[] {
  const kiri = useSharedValue(nilaiAwal);
  const kanan = useSharedValue(nilaiAwal);
  return useMemo(() => [kiri, kanan], [kiri, kanan]);
}

/**
 * Nilai dan gerakan dunia gerbang.
 *
 * Kemajuan tiap bagian dibangun dari jadwal yang diberikan, sedangkan gerakan
 * berulang hanya jalan kalau diizinkan.
 */
export function useDuniaGerbang({
  tampil,
  gerakBerulang,
}: {
  /** Kalau true, dunia sudah ada tempatnya sebelum jadwalnya dijalankan. */
  tampil: boolean;
  /** Kalau true, gerakan berulang dibiarkan jalan. */
  gerakBerulang: boolean;
}): { nilai: NilaiDunia; bangun: (jadwal: JadwalDunia) => void } {
  const langit = useSharedValue(tampil ? 1 : 0);
  const bintang = useSharedValue(tampil ? 1 : 0);
  const gunung = useSharedValue(tampil ? 1 : 0);
  const palem = useSharedValue(tampil ? 1 : 0);
  const gerbang = useSharedValue(tampil ? 1 : 0);
  const pelita = useSharedValue(tampil ? 1 : 0);

  const kelip = useKelip();
  const bintangJatuh = useSharedValue(0);
  const ayunPalem = usePasangan(0);
  const pelitaSkala = usePasangan(1);
  const pelitaTampak = usePasangan(1);

  const nilai: NilaiDunia = useMemo(
    () => ({
      langit,
      bintang,
      gunung,
      palem,
      gerbang,
      pelita,
      kelip,
      bintangJatuh,
      ayunPalem,
      pelitaSkala,
      pelitaTampak,
    }),
    [
      langit,
      bintang,
      gunung,
      palem,
      gerbang,
      pelita,
      kelip,
      bintangJatuh,
      ayunPalem,
      pelitaSkala,
      pelitaTampak,
    ],
  );

  const bangun = useCallback(
    (jadwal: JadwalDunia) => {
      langit.value = withDelay(
        jadwal.langit.jeda,
        withTiming(1, { duration: jadwal.langit.durasi, easing: kurvaPudar }),
      );
      bintang.value = withDelay(
        jadwal.bintang.jeda,
        withTiming(1, { duration: jadwal.bintang.durasi, easing: kurvaPudar }),
      );
      gunung.value = withDelay(
        jadwal.gunung.jeda,
        withTiming(1, { duration: jadwal.gunung.durasi, easing: standardEasing }),
      );
      palem.value = withDelay(
        jadwal.palem.jeda,
        withTiming(1, { duration: jadwal.palem.durasi, easing: standardEasing }),
      );
      gerbang.value = withDelay(
        jadwal.gerbang.jeda,
        withTiming(1, { duration: jadwal.gerbang.durasi, easing: standardEasing }),
      );
      pelita.value = withDelay(
        jadwal.pelita.jeda,
        withTiming(1, { duration: jadwal.pelita.durasi, easing: kurvaPudar }),
      );
    },
    [langit, bintang, gunung, palem, gerbang, pelita],
  );

  useEffect(() => {
    if (!gerakBerulang) {
      return undefined;
    }

    KELIP_BINTANG.kelompok.forEach((kelompok, index) => {
      const setengah = kelompok.durasi / 2;
      kelip[index].value = withDelay(
        kelompok.jeda,
        withRepeat(
          withSequence(
            withTiming(KELIP_BINTANG.redup, { duration: setengah, easing: bolakBalikEasing }),
            withTiming(KELIP_BINTANG.terang, { duration: setengah, easing: bolakBalikEasing }),
          ),
          -1,
          false,
        ),
      );
    });

    bintangJatuh.value = withDelay(
      BINTANG_JATUH.jeda,
      withRepeat(
        withTiming(1, { duration: BINTANG_JATUH.siklus, easing: Easing.linear }),
        -1,
        false,
      ),
    );

    AYUN_PALEM.pohon.forEach((pohon, index) => {
      const awal = index === 0 ? AYUN_PALEM.kiri : AYUN_PALEM.kanan;
      const lain = index === 0 ? AYUN_PALEM.kanan : AYUN_PALEM.kiri;
      const setengah = pohon.durasi / 2;
      ayunPalem[index].value = withSequence(
        withTiming(awal, { duration: 0 }),
        withDelay(
          pohon.jeda,
          withRepeat(
            withSequence(
              withTiming(lain, { duration: setengah, easing: bolakBalikEasing }),
              withTiming(awal, { duration: setengah, easing: bolakBalikEasing }),
            ),
            -1,
            false,
          ),
        ),
      );
    });

    KEDIP_PELITA.pelita.forEach((pelita, index) => {
      pelitaSkala[index].value = withDelay(
        pelita.jeda,
        withRepeat(deretTitik(TITIK_PELITA_SKALA, pelita.durasi, bolakBalikEasing), -1, false),
      );
      pelitaTampak[index].value = withDelay(
        pelita.jeda,
        withRepeat(deretTitik(TITIK_PELITA_TAMPAK, pelita.durasi, bolakBalikEasing), -1, false),
      );
    });

    return () => {
      kelip.forEach((satu) => cancelAnimation(satu));
      cancelAnimation(bintangJatuh);
      ayunPalem.forEach((satu) => cancelAnimation(satu));
      pelitaSkala.forEach((satu) => cancelAnimation(satu));
      pelitaTampak.forEach((satu) => cancelAnimation(satu));

      kelip.forEach((satu) => {
        satu.value = 1;
      });
      bintangJatuh.value = 0;
      ayunPalem.forEach((satu) => {
        satu.value = 0;
      });
      pelitaSkala.forEach((satu) => {
        satu.value = 1;
      });
      pelitaTampak.forEach((satu) => {
        satu.value = 1;
      });
    };
  }, [gerakBerulang, kelip, bintangJatuh, ayunPalem, pelitaSkala, pelitaTampak]);

  return useMemo(() => ({ nilai, bangun }), [nilai, bangun]);
}

/** Satu bintang di langit, yang berkelip atau yang diam. */
function BintangLangit({
  id,
  bintang,
  opasitas,
}: {
  id: string;
  bintang: Bintang;
  opasitas?: SharedValue<number>;
}): React.JSX.Element {
  const gayaGerak = useAnimatedStyle(() => ({
    opacity: opasitas ? opasitas.value : bintang.opasitas,
  }));

  const gaya = {
    position: 'absolute' as const,
    left: bintang.x - bintang.r,
    top: bintang.y - bintang.r,
    width: bintang.r * 2,
    height: bintang.r * 2,
    borderRadius: bintang.r,
    backgroundColor: WARNA_ADEGAN.bintang,
  };

  if (!opasitas) {
    return <View testID={id} style={[gaya, { opacity: bintang.opasitas }]} />;
  }

  return <Animated.View testID={id} style={[gaya, gayaGerak]} />;
}

/** Bintang jatuh yang melintas sekali saja tiap siklus. */
function BintangJatuh({
  lebar,
  nilai,
}: {
  lebar: number;
  nilai: SharedValue<number>;
}): React.JSX.Element {
  const letak = letakBintangJatuh(lebar);

  const gaya = useAnimatedStyle(() => {
    const t = nilai.value;
    if (t < BINTANG_JATUH.mulai) {
      return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }] };
    }
    if (t < BINTANG_JATUH.penuh) {
      const naik = (t - BINTANG_JATUH.mulai) / (BINTANG_JATUH.penuh - BINTANG_JATUH.mulai);
      return { opacity: naik, transform: [{ translateX: 0 }, { translateY: 0 }] };
    }
    if (t < BINTANG_JATUH.habis) {
      const maju = (t - BINTANG_JATUH.penuh) / (BINTANG_JATUH.habis - BINTANG_JATUH.penuh);
      return {
        opacity: 1 - maju,
        transform: [
          { translateX: BINTANG_JATUH.geserX * maju },
          { translateY: BINTANG_JATUH.geserY * maju },
        ],
      };
    }
    return {
      opacity: 0,
      transform: [
        { translateX: BINTANG_JATUH.geserX },
        { translateY: BINTANG_JATUH.geserY },
      ],
    };
  });

  return (
    <Animated.View
      testID="bintang-jatuh"
      style={[
        {
          position: 'absolute',
          left: letak.x - 2,
          top: 16,
          width: 40,
          height: 26,
        },
        gaya,
      ]}
    >
      <Svg width={40} height={26} viewBox="0 0 40 26">
        <Defs>
          <LinearGradient
            id="ekor-bintang-jatuh"
            x1={2}
            y1={24}
            x2={38}
            y2={2}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset={0} stopColor={WARNA_ADEGAN.bintangJatuh} stopOpacity={1} />
            <Stop offset={1} stopColor={WARNA_ADEGAN.bintangJatuh} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Line
          x1={2}
          y1={24}
          x2={38}
          y2={2}
          stroke="url(#ekor-bintang-jatuh)"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}

/** Satu palem kelapa di tepi layar. */
function Palem({
  id,
  left,
  porosX,
  sudut,
  batang,
  daun,
}: {
  id: string;
  left: number;
  porosX: number;
  sudut: SharedValue<number>;
  batang: string;
  daun: string;
}): React.JSX.Element {
  const geserX = porosX - UKURAN_PALEM / 2;
  const geserY = POROS_PALEM_Y - TINGGI_ADEGAN / 2;

  const gaya = useAnimatedStyle(() => ({
    transform: [
      { translateX: geserX },
      { translateY: geserY },
      { rotate: `${sudut.value}deg` },
      { translateX: -geserX },
      { translateY: -geserY },
    ],
  }));

  return (
    <Animated.View
      testID={id}
      style={[
        {
          position: 'absolute',
          top: 0,
          left,
          width: UKURAN_PALEM,
          height: TINGGI_ADEGAN,
        },
        gaya,
      ]}
    >
      <Svg
        width={UKURAN_PALEM}
        height={TINGGI_ADEGAN}
        viewBox={`0 0 ${UKURAN_PALEM} ${TINGGI_ADEGAN}`}
        fill="none"
        stroke={WARNA_ADEGAN.palem}
        strokeLinecap="round"
      >
        <Path d={batang} strokeWidth={5} />
        <Path d={daun} strokeWidth={4.5} />
      </Svg>
    </Animated.View>
  );
}

/** Cahaya pelita gerbang, sama sekali terpisah dari tiangnya. */
function CahayaPelita({
  sisi,
  skala,
  tampak,
}: {
  sisi: 'kiri' | 'kanan';
  skala: SharedValue<number>;
  tampak: SharedValue<number>;
}): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    transform: [{ scale: skala.value }],
    opacity: tampak.value,
  }));

  const idGradien = `cahaya-pelita-${sisi}`;

  return (
    <>
      <Animated.View
        testID={`cahaya-pelita-${sisi}`}
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            width: 40,
            height: 40,
          },
          gaya,
        ]}
      >
        <Svg width={40} height={40} viewBox="0 0 40 40">
          <Defs>
            <RadialGradient id={idGradien} cx={20} cy={20} r={20} gradientUnits="userSpaceOnUse">
              <Stop offset={0} stopColor={WARNA_ADEGAN.cahayaPelita} stopOpacity={0.6} />
              <Stop offset={1} stopColor={WARNA_ADEGAN.cahayaPelita} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={20} cy={20} r={20} fill={`url(#${idGradien})`} />
        </Svg>
      </Animated.View>
      <Svg
        width={40}
        height={40}
        viewBox={sisi === 'kiri' ? '72 316 40 40' : '248 316 40 40'}
      >
        <Rect
          x={sisi === 'kiri' ? LETAK_API.kakiX.kiri : LETAK_API.kakiX.kanan}
          y={339}
          width={7}
          height={12}
          rx={1.5}
          fill={WARNA_ADEGAN.gerbang}
        />
        <Ellipse
          cx={sisi === 'kiri' ? LETAK_API.apiX.kiri : LETAK_API.apiX.kanan}
          cy={335}
          rx={2.4}
          ry={3.4}
          fill={WARNA_ADEGAN.apiPelita}
        />
      </Svg>
    </>
  );
}

/** Satu sisi gerbang batu, sama dengan sisi yang dicermin. */
function GerbangSisi({
  id,
  kiri,
  left,
  geserX,
  nilai,
  pelita,
  skalaPelita,
  tampakPelita,
}: {
  id: string;
  kiri: boolean;
  left: number;
  geserX: number;
  nilai: SharedValue<number>;
  pelita: SharedValue<number>;
  skalaPelita: SharedValue<number>;
  tampakPelita: SharedValue<number>;
}): React.JSX.Element {
  const gaya = useAnimatedStyle(() => ({
    opacity: nilai.value,
    transform: [
      { translateX: (1 - nilai.value) * geserX },
      { translateY: (1 - nilai.value) * JARAK_BANGUN.gerbangY },
    ],
  }));

  const gayaPelita = useAnimatedStyle(() => ({ opacity: pelita.value }));

  const isi = (
    <>
      <Path d={SILUET_GERBANG} fill={WARNA_ADEGAN.gerbang} />
      <Path d={BATU_GERBANG} stroke={WARNA_ADEGAN.batuGerbang} strokeWidth={2} />
      <Path
        d={TEPI_GERBANG}
        stroke={WARNA_ADEGAN.tepiGerbang}
        strokeOpacity={0.35}
        strokeWidth={1.5}
      />
    </>
  );

  return (
    <Animated.View
      testID={id}
      style={[
        {
          position: 'absolute',
          top: 0,
          left,
          width: UKURAN_PALEM,
          height: TINGGI_ADEGAN,
        },
        gaya,
      ]}
    >
      <Svg
        width={UKURAN_PALEM}
        height={TINGGI_ADEGAN}
        viewBox={`0 0 ${UKURAN_PALEM} ${TINGGI_ADEGAN}`}
        fill="none"
      >
        {kiri ? (
          isi
        ) : (
          <G transform="translate(360 0) scale(-1 1)">{isi}</G>
        )}
      </Svg>
      <Animated.View
        testID={`pelita-${kiri ? 'kiri' : 'kanan'}`}
        style={[
          {
            position: 'absolute',
            left: kiri ? LETAK_PELITA.kiri : LETAK_PELITA.kanan,
            top: 316,
            width: 40,
            height: 40,
          },
          gayaPelita,
        ]}
      >
        <CahayaPelita
          sisi={kiri ? 'kiri' : 'kanan'}
          skala={skalaPelita}
          tampak={tampakPelita}
        />
      </Animated.View>
    </Animated.View>
  );
}

export interface DuniaGerbangProps {
  /** Nilai dan gerakan dunia gerbang. */
  nilai: NilaiDunia;
  /** Lebar layar. */
  lebar: number;
  /** Keadaan mode layar, dipakai lapis yang bergeser. */
  mode: KeadaanMode;
}

/**
 * Dunia gerbang malam.
 *
 * Tiap lapis punya geser sendiri waktu mode Daftar, jadi langit bergeser paling
 * sedikit dan gerbang paling banyak.
 */
export function DuniaGerbang({ nilai, lebar, mode }: DuniaGerbangProps): React.JSX.Element {
  const bintangList = bintangAdegan(lebar);
  const jalur = jalurGunung(lebar);

  const gayaLangit = useAnimatedStyle(() => ({ opacity: nilai.langit.value }));
  const gayaBintang = useAnimatedStyle(() => ({ opacity: nilai.bintang.value }));
  const gayaGunung = useAnimatedStyle(() => ({
    opacity: nilai.gunung.value,
    transform: [{ translateY: (1 - nilai.gunung.value) * JARAK_BANGUN.gunung }],
  }));
  const gayaPalem = useAnimatedStyle(() => ({
    opacity: nilai.palem.value,
    transform: [{ translateY: (1 - nilai.palem.value) * JARAK_BANGUN.palem }],
  }));

  return (
    <View testID="dunia-gerbang" style={StyleSheet.absoluteFill} pointerEvents="none">
      <LapisMode keadaan={mode} geserDaftar={GESER_DAFTAR.langit} testID="lapis-langit">
        <Animated.View
          testID="langit"
          style={[
            {
              position: 'absolute',
              left: 0,
              top: -200,
              width: lebar,
              height: TINGGI_LANGIT,
            },
            gayaLangit,
          ]}
        >
          <Svg width={lebar} height={TINGGI_LANGIT} viewBox={`0 -200 ${lebar} ${TINGGI_LANGIT}`}>
            <Defs>
              <LinearGradient
                id="langit-adegan"
                x1={0}
                y1={0}
                x2={0}
                y2={440}
                gradientUnits="userSpaceOnUse"
              >
                {TITIK_LANGIT.map((titik) => (
                  <Stop key={titik.letak} offset={titik.letak} stopColor={titik.warna} />
                ))}
              </LinearGradient>
              <RadialGradient
                id="cahaya-langit"
                cx={lebar / 2}
                cy={318}
                r={220}
                gradientUnits="userSpaceOnUse"
              >
                <Stop offset={0} stopColor={WARNA_ADEGAN.cahayaLangit} stopOpacity={0.5} />
                <Stop offset={0.45} stopColor={WARNA_ADEGAN.cahayaLangit} stopOpacity={0.16} />
                <Stop offset={1} stopColor={WARNA_ADEGAN.cahayaLangit} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={-200} width={lebar} height={TINGGI_LANGIT} fill="url(#langit-adegan)" />
            <Rect x={0} y={-200} width={lebar} height={TINGGI_LANGIT} fill="url(#cahaya-langit)" />
          </Svg>
        </Animated.View>
        <Animated.View
          testID="bintang"
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 0,
              width: lebar,
              height: 250,
            },
            gayaBintang,
          ]}
        >
          {bintangList.map((bintang, index) => (
            <BintangLangit
              key={`bintang-${index}`}
              id={`bintang-${index}`}
              bintang={bintang}
              opasitas={
                bintang.kelompok === 0 ? undefined : nilai.kelip[bintang.kelompok - 1]
              }
            />
          ))}
          <BintangJatuh lebar={lebar} nilai={nilai.bintangJatuh} />
        </Animated.View>
      </LapisMode>

      <LapisMode keadaan={mode} geserDaftar={GESER_DAFTAR.gunung} testID="lapis-gunung">
        <Animated.View
          testID="gunung"
          style={[
            {
              position: 'absolute',
              left: -200,
              top: 0,
              width: lebar + 400,
              height: TINGGI_ADEGAN,
            },
            gayaGunung,
          ]}
        >
          <Svg
            width={lebar + 400}
            height={TINGGI_ADEGAN}
            viewBox={`-200 0 ${lebar + 400} ${TINGGI_ADEGAN}`}
          >
            <Path d={jalur.gunung} fill={WARNA_ADEGAN.gunung} />
            <Path
              d={jalur.punggung}
              fill="none"
              stroke={WARNA_ADEGAN.punggungGunung}
              strokeOpacity={0.3}
              strokeWidth={1.5}
            />
            <Path d={jalur.bukit} fill={WARNA_ADEGAN.bukit} />
          </Svg>
        </Animated.View>
      </LapisMode>

      <LapisMode keadaan={mode} geserDaftar={GESER_DAFTAR.palem} testID="lapis-palem">
        <Animated.View testID="palem" style={[StyleSheet.absoluteFill, gayaPalem]}>
          <Palem
            id="palem-kiri"
            left={0}
            porosX={POROS_PALEM.kiri}
            sudut={nilai.ayunPalem[0]}
            batang={BATANG_PALEM_KIRI}
            daun={DAUN_PALEM_KIRI}
          />
          <Palem
            id="palem-kanan"
            left={lebar - UKURAN_PALEM}
            porosX={POROS_PALEM.kanan}
            sudut={nilai.ayunPalem[1]}
            batang={BATANG_PALEM_KANAN}
            daun={DAUN_PALEM_KANAN}
          />
        </Animated.View>
      </LapisMode>

      <LapisMode keadaan={mode} geserDaftar={GESER_DAFTAR.depan} testID="lapis-gerbang">
        <GerbangSisi
          id="gerbang-kiri"
          kiri
          left={0}
          geserX={-JARAK_BANGUN.gerbangX}
          nilai={nilai.gerbang}
          pelita={nilai.pelita}
          skalaPelita={nilai.pelitaSkala[0]}
          tampakPelita={nilai.pelitaTampak[0]}
        />
        <GerbangSisi
          id="gerbang-kanan"
          kiri={false}
          left={lebar - UKURAN_PALEM}
          geserX={JARAK_BANGUN.gerbangX}
          nilai={nilai.gerbang}
          pelita={nilai.pelita}
          skalaPelita={nilai.pelitaSkala[1]}
          tampakPelita={nilai.pelitaTampak[1]}
        />
      </LapisMode>
    </View>
  );
}
