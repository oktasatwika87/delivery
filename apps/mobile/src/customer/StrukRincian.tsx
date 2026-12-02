/**
 * Struk rincian order.
 *
 * Struk naik dari bawah layar di atas latar yang redup, lalu isinya terbuka
 * dari atas ke bawah seperti kertas yang sedang dicetak. Struk keluar lagi
 * ke bawah dengan cara yang sama.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line, Path } from 'react-native-svg';

import type { Order } from '@delivery/shared';

import { Button } from '../components/Button';
import { JARAK_STEMPEL, Stempel } from '../components/Stempel';
import { exitEasing, standardEasing } from '../components/motion/presets';
import { useStempel } from '../components/motion/useStempel';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { motion, radius, size as ukuranKontrol, space, type } from '../theme/tokens';
import type { CustomerTrackView } from './customerTrackView';
import { isiStruk } from './isiStruk';

/** Lebar satu gigi di tepi kertas, dalam dp. */
const LEBAR_GIGI = 12;
/** Tinggi gigi di tepi kertas, dalam dp. */
const TINGGI_GIGI = 8;
/** Pemisah nomor order dan jam order, ditulis dari kode karakternya. */
export const TITIK_TENGAH = String.fromCharCode(0xb7);
/** Jeda penutup cetak mulai menyingkir dari kertas. */
const JEDA_CETAK = 360;
/** Jeda latar mulai pudar saat struk keluar. */
const JEDA_LATAR = 140;
/** Lebar maksimum struk, dalam dp. */
const LEBAR_MAKS = 360;
/** Porsi tinggi layar yang boleh dipakai kertas. */
const PORSI_TINGGI = 0.7;
/** Jarak kertas terdorong saat stempel menyentuh kertas, dalam dp. */
const JARAK_DENTUM = 2;
/** Jarak pemisah jumlah dan harga satuan barang. */
const JARAK_HARGA = 12;
/** Ruang bawah isi struk, supaya baris terakhir tidak menempel ke tepi. */
const PADDING_Bawah = 14;

export interface StrukRincianProps {
  /** True kalau struk harus tampil. */
  visible: boolean;
  /** Order yang dirinci. */
  order: Order;
  /** Tampilan status order, dipakai untuk jam order dan kondisi tunai. */
  view: CustomerTrackView;
  /** Dipanggil dari tombol Tutup, ketuk latar, tombol kembali Android, dan escape. */
  onTutup: () => void;
}

/**
 * Struk rincian.
 *
 * Struk dipasang ulang tiap kali dibuka, jadi geraknya selalu mulai dari
 * awal dan tidak ikut geraknya layar di bawahnya.
 */
export function StrukRincian({
  visible,
  order,
  view,
  onTutup,
}: StrukRincianProps): React.JSX.Element | null {
  const [terpasang, setTerpasang] = useState(visible);

  const selesaiKeluar = useCallback(() => {
    setTerpasang(false);
  }, []);

  useEffect(() => {
    if (visible) setTerpasang(true);
  }, [visible]);

  if (!terpasang) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onTutup}
    >
      <StrukRincianDalam
        order={order}
        view={view}
        keluar={!visible}
        onTutup={onTutup}
        onSelesaiKeluar={selesaiKeluar}
      />
    </Modal>
  );
}

interface StrukRincianDalamProps {
  order: Order;
  view: CustomerTrackView;
  /** True sesudah struk diminta ditutup, geraknya keluar mulai dari sini. */
  keluar: boolean;
  onTutup: () => void;
  onSelesaiKeluar: () => void;
}

/**
 * Isi struk.
 *
 * Komponen ini dipasang baru tiap kali struk dibuka, jadi keadaan lunas
 * terkunci waktu struk dibuka, bukan waktu layar dibuka.
 */
function StrukRincianDalam({
  order,
  view,
  keluar,
  onTutup,
  onSelesaiKeluar,
}: StrukRincianDalamProps): React.JSX.Element {
  const { colors } = useTheme();
  const inset = useSafeAreaInsets();
  const { height: tinggiJendela } = useWindowDimensions();
  const kurangiGerak = useReducedMotion();

  const isi = isiStruk(order, view, Date.now());
  const { gayaStempel, gayaDentum } = useStempel(isi.lunas, JARAK_DENTUM);

  const [lebar, setLebar] = useState(0);
  // Lebar nominal Total dan pil Bayar, dipakai untuk meletakkan stempel.
  const [lebarNominal, setLebarNominal] = useState(0);
  const [lebarPil, setLebarPil] = useState(0);

  // Nominal dan pil rata kanan di barisnya, jadi lebarnya sama dengan
  // jaraknya dari tepi kanan blok.
  const lebarKanan = Math.max(lebarNominal, isi.bayar === null ? 0 : lebarPil);
  // Stempel baru diletakkan setelah lebar nominal dan pil diketahui.
  const siap = lebarNominal > 0 && (isi.bayar === null || lebarPil > 0);

  // Kalau gerak dikurangi, semua nilai langsung di keadaan akhir.
  const opasitasLatar = useSharedValue(kurangiGerak ? 1 : 0);
  // Kolom struk mulai setinggi layar, lalu naik ke tempatnya.
  const geserKolom = useSharedValue(kurangiGerak ? 0 : tinggiJendela);
  const tutupCetak = useSharedValue(kurangiGerak ? 0 : 1);

  /** True kalau gerak buka sudah pernah jalan, jadi tidak diulang. */
  const sudahBuka = useRef(false);

  const lepas = useCallback(() => {
    onSelesaiKeluar();
  }, [onSelesaiKeluar]);

  // Buka: latar pudar masuk, kolom naik dari bawah, penutup cetak menyingkir.
  useEffect(() => {
    if (sudahBuka.current) return;
    sudahBuka.current = true;
    if (kurangiGerak) return;

    opasitasLatar.value = withTiming(1, {
      duration: motion.duration.fadeIn,
      easing: standardEasing,
    });
    geserKolom.value = withTiming(0, {
      duration: motion.duration.lembarNaik,
      easing: standardEasing,
    });
    tutupCetak.value = withDelay(
      JEDA_CETAK,
      withTiming(0, { duration: motion.duration.cetak, easing: Easing.linear }),
    );
  }, [geserKolom, kurangiGerak, opasitasLatar, tutupCetak]);

  // Keluar: kolom turun lagi, lalu latar pudar dan struk dilepas.
  useEffect(() => {
    if (!keluar) return;
    if (kurangiGerak) {
      lepas();
      return;
    }

    geserKolom.value = withTiming(tinggiJendela, {
      duration: motion.duration.exit,
      easing: exitEasing,
    });
    opasitasLatar.value = withDelay(
      JEDA_LATAR,
      withTiming(
        0,
        { duration: motion.duration.fadeOut, easing: exitEasing },
        (habis) => {
          if (habis) runOnJS(lepas)();
        },
      ),
    );
  }, [keluar, kurangiGerak, lepas, geserKolom, opasitasLatar, tinggiJendela]);

  const ukurLebar = useCallback((peristiwa: LayoutChangeEvent) => {
    setLebar(peristiwa.nativeEvent.layout.width);
  }, []);

  const ukurNominal = useCallback((peristiwa: LayoutChangeEvent) => {
    setLebarNominal(peristiwa.nativeEvent.layout.width);
  }, []);

  const ukurPil = useCallback((peristiwa: LayoutChangeEvent) => {
    setLebarPil(peristiwa.nativeEvent.layout.width);
  }, []);

  const gayaLatar = useAnimatedStyle(() => ({ opacity: opasitasLatar.value }));
  const gayaKolom = useAnimatedStyle(() => ({
    transform: [{ translateY: geserKolom.value }],
  }));
  const gayaTutup = useAnimatedStyle(() => ({
    transform: [{ scaleY: tutupCetak.value }],
  }));

  return (
    <View
      accessibilityViewIsModal
      style={[
        styles.akar,
        {
          paddingHorizontal: space[6],
          paddingTop: inset.top + space[6],
          paddingBottom: inset.bottom + space[6],
        },
      ]}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, gayaLatar]}
        pointerEvents="box-none"
      >
        <Pressable
          testID="latar-struk"
          onPress={onTutup}
          accessible={false}
          importantForAccessibility="no"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
      </Animated.View>

      <Animated.View
        testID="kolom-struk"
        onAccessibilityEscape={onTutup}
        style={[styles.kolom, { maxWidth: LEBAR_MAKS }, gayaKolom]}
      >
        <Animated.View testID="kertas-struk" style={gayaDentum} onLayout={ukurLebar}>
          <View
            style={[
              styles.badan,
              {
                backgroundColor: colors.surface,
                maxHeight: Math.round(tinggiJendela * PORSI_TINGGI),
              },
            ]}
          >
            <ScrollView
              bounces={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.isi}
            >
              <BarisCetak>
                <View style={styles.kepala}>
                  <Text
                    accessibilityRole="header"
                    style={[type.labelSm, { color: colors.textSubtle }]}
                  >
                    Rincian
                  </Text>
                  <Text
                    style={[
                      type.bodyXs,
                      styles.tabular,
                      { color: colors.textSubtle },
                    ]}
                  >
                    {`${isi.nomor} ${TITIK_TENGAH} ${isi.jamOrder}`}
                  </Text>
                </View>
              </BarisCetak>

              {isi.barang.map((baris) => (
                <BarisCetak key={baris.kunci}>
                  <View style={styles.barisBarang}>
                    <Text
                      style={[
                        type.titleXs,
                        styles.namaBarang,
                        { color: colors.text },
                      ]}
                    >
                      {baris.nama}
                    </Text>
                    <Text
                      style={[
                        type.bodyMdMedium,
                        styles.hargaBarang,
                        styles.tabular,
                        { color: colors.text },
                      ]}
                    >
                      {baris.harga}
                    </Text>
                  </View>
                  <Text
                    style={[
                      type.bodySm,
                      styles.tabular,
                      styles.rincianBarang,
                      { color: colors.textMuted },
                    ]}
                  >
                    {baris.rincian}
                  </Text>
                </BarisCetak>
              ))}

              <GarisCetak style={styles.garisPutus}>
                <Svg height={2} width="100%">
                  <Line
                    x1={0}
                    y1={1}
                    x2="100%"
                    y2={1}
                    stroke={colors.lineStrong}
                    strokeWidth={1.5}
                    strokeDasharray={[4, 4]}
                  />
                </Svg>
              </GarisCetak>

              <BarisCetak>
                <View style={styles.barisRingkas}>
                  <Text style={[type.bodyMd, { color: colors.textMuted }]}>
                    Subtotal
                  </Text>
                  <Text
                    style={[
                      type.bodyMd,
                      styles.tabular,
                      { color: colors.text },
                    ]}
                  >
                    {isi.subtotal}
                  </Text>
                </View>
              </BarisCetak>

              <View testID="blok-bayar" style={styles.blokBayar}>
                {isi.lunas ? (
                  <View
                    testID="tempat-stempel-besar"
                    pointerEvents="none"
                    style={[
                      styles.tempatStempel,
                      {
                        right: lebarKanan + JARAK_STEMPEL,
                        opacity: siap ? 1 : 0,
                      },
                    ]}
                  >
                    <Stempel
                      ukuran="besar"
                      jam={isi.jamLunas}
                      gaya={gayaStempel}
                    />
                  </View>
                ) : null}

                <GarisCetak style={styles.garisTegas}>
                  <View
                    style={[styles.garis, { backgroundColor: colors.text }]}
                  />
                </GarisCetak>

                <BarisCetak>
                  <View style={styles.barisRingkas}>
                    <Text style={[type.titleXs, { color: colors.text }]}>Total</Text>
                    <Text
                      testID="nominal-total"
                      onLayout={ukurNominal}
                      style={[type.amount, styles.tabular, { color: colors.text }]}
                    >
                      {isi.total}
                    </Text>
                  </View>
                </BarisCetak>

                {isi.bayar !== null ? (
                  <BarisCetak>
                    <View style={styles.barisBayar}>
                      <Text style={[type.bodySm, { color: colors.textMuted }]}>
                        Bayar
                      </Text>
                      <PilBayar nilai={isi.bayar} onLayout={ukurPil} />
                    </View>
                  </BarisCetak>
                ) : null}
              </View>

              {isi.catatan !== null ? (
                <BarisCetak>
                  <View style={styles.barisCatatan}>
                    <Icon
                      name="edit_note"
                      size={ukuranKontrol.iconSm}
                      color={colors.textSubtle}
                    />
                    <Text
                      style={[
                        type.bodySm,
                        styles.isiCatatan,
                        { color: colors.textMuted },
                      ]}
                    >
                      {isi.catatan}
                    </Text>
                  </View>
                </BarisCetak>
              ) : null}
            </ScrollView>

            <Animated.View
              testID="penutup-cetak"
              pointerEvents="none"
              style={[
                styles.penutup,
                { backgroundColor: colors.surface },
                gayaTutup,
              ]}
            />
          </View>

          {lebar > 0 ? (
            <Svg
              testID="gerigi-struk"
              width={lebar}
              height={TINGGI_GIGI}
              viewBox={`0 0 ${LEBAR_GIGI * jumlahGigi(lebar)} ${TINGGI_GIGI}`}
              preserveAspectRatio="none"
              style={styles.gerigi}
            >
              <Path
                d={jalurGerigi(jumlahGigi(lebar))}
                fill={colors.surface}
              />
            </Svg>
          ) : null}
        </Animated.View>

        <View style={styles.tombol}>
          <Button
            title="Tutup"
            icon="close"
            variant="secondary"
            size="md"
            testID="tombol-tutup-struk"
            onPress={onTutup}
          />
        </View>
      </Animated.View>
    </View>
  );
}

interface BarisCetakProps {
  children: React.ReactNode;
}

/**
 * Baris struk.
 *
 * Isi struk sudah tercetak semua, jadi baris tidak punya gerak sendiri.
 * Yang bergerak cuma penutup cetak yang menyingkir dari atasnya.
 */
function BarisCetak({ children }: BarisCetakProps): React.JSX.Element {
  return (
    <View testID="baris-cetak" style={styles.barisCetak}>
      {children}
    </View>
  );
}

interface GarisCetakProps {
  style?: ViewStyle;
  children: React.ReactNode;
}

/**
 * Garis struk.
 *
 * Garis juga sudah tercetak semua, jadi tidak tumbuh dari kiri.
 */
function GarisCetak({ style, children }: GarisCetakProps): React.JSX.Element {
  return (
    <View testID="garis-cetak" style={[style, styles.garisCetak]}>
      {children}
    </View>
  );
}

interface PilBayarProps {
  nilai: 'siapkan' | 'diterima';
  /** Dipanggil waktu ukurannya berubah, dipakai untuk meletakkan stempel. */
  onLayout?: (peristiwa: LayoutChangeEvent) => void;
}

/**
 * Pil kondisi pembayaran tunai.
 *
 * Pil yang berganti selagi struk terbuka pudar masuk sendiri, jadi
 * perubahannya kelihatan tanpa struk ikut bergeser.
 */
function PilBayar({ nilai, onLayout }: PilBayarProps): React.JSX.Element {
  const { colors } = useTheme();
  const kurangiGerak = useReducedMotion();
  const opasitas = useSharedValue(1);
  const nilaiAwal = useRef(nilai);

  useEffect(() => {
    if (nilaiAwal.current === nilai) return;
    nilaiAwal.current = nilai;
    if (kurangiGerak) {
      opasitas.value = 1;
      return;
    }
    opasitas.value = withSequence(
      withTiming(0, { duration: 0 }),
      withTiming(1, { duration: motion.duration.fadeIn, easing: standardEasing }),
    );
  }, [kurangiGerak, nilai, opasitas]);

  const gaya = useAnimatedStyle(() => ({ opacity: opasitas.value }));

  const diterima = nilai === 'diterima';

  return (
    <Animated.View
      testID="pil-bayar"
      onLayout={onLayout}
      style={[
        styles.pil,
        {
          backgroundColor: diterima ? colors.infoWash : colors.fillNeutral,
        },
        gaya,
      ]}
    >
      <Icon
        name={diterima ? 'check_circle' : 'payments'}
        size={ukuranKontrol.iconSm}
        color={diterima ? colors.info : colors.textMuted}
      />
      <Text
        style={[
          type.labelSm,
          { color: diterima ? colors.info : colors.textMuted },
        ]}
      >
        {diterima ? 'Tunai diterima' : 'Tunai ke driver'}
      </Text>
    </Animated.View>
  );
}

/** Jumlah gigi tepi kertas untuk lebar tertentu. */
export function jumlahGigi(lebar: number): number {
  return Math.max(1, Math.round(lebar / LEBAR_GIGI));
}

/** Jalur gigi segitiga turun di bawah tepi kertas. */
export function jalurGerigi(n: number): string {
  let jalur = 'M0 0';
  for (let i = 0; i < n; i += 1) {
    jalur += ` L${LEBAR_GIGI * i + LEBAR_GIGI / 2} ${TINGGI_GIGI}`;
    jalur += ` L${LEBAR_GIGI * (i + 1)} 0`;
  }
  return `${jalur} Z`;
}

const styles = StyleSheet.create({
  akar: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  kolom: {
    width: '100%',
  },
  badan: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
  },
  isi: {
    paddingTop: space[4],
    paddingHorizontal: space[4],
    paddingBottom: PADDING_Bawah,
  },
  barisCetak: {
    opacity: 1,
  },
  garisCetak: {
    transform: [{ scaleX: 1 }],
  },
  penutup: {
    ...StyleSheet.absoluteFillObject,
    transformOrigin: 'bottom',
  },
  gerigi: {
    marginTop: -1,
  },
  tombol: {
    alignItems: 'center',
    marginTop: space[4],
  },
  kepala: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  barisBarang: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: space[3],
  },
  namaBarang: {
    flex: 1,
  },
  hargaBarang: {
    marginLeft: JARAK_HARGA,
  },
  rincianBarang: {
    marginTop: 2,
  },
  garisPutus: {
    marginTop: space[3] + 2,
    marginBottom: space[3],
  },
  garisTegas: {
    marginTop: space[3],
    marginBottom: space[2] + 2,
  },
  garis: {
    height: 1,
    opacity: 0.85,
  },
  barisRingkas: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  blokBayar: {
    position: 'relative',
  },
  // Stempel ditaruh di kiri nominal atau pil, jadi keduanya tidak pernah
  // tertimpa. Tingginya ikut tinggi blok dan isinya dirata tengah.
  tempatStempel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  barisBayar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: space[3],
  },
  barisCatatan: {
    flexDirection: 'row',
    gap: space[2],
    marginTop: space[3],
  },
  isiCatatan: {
    flex: 1,
  },
  pil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1] + 2,
    height: ukuranKontrol.status,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
