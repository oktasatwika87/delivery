/**
 * Gelembung pesan chat.
 *
 * Satu pesan digambar di dalam gelembung. Pesan yang dikirim sendiri
 * diletakkan di kanan dan digaris putus selama belum terkirim, lalu
 * isinya terisi penuh begitu terkirim. Pesan lawan diletakkan di kiri
 * dengan latar terang. Pesan dari driver sebelumnya juga di kiri, tapi
 * diberi nama di atas isinya supaya tidak dikira pesan customer.
 */

import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { DrawnPath } from '../components/motion/DrawnPath';
import { useInitialWindow } from '../components/motion/InitialWindow';
import { fadeIn, KONFIGURASI_GERAK, standardEasing } from '../components/motion/presets';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { radius, size, space, stroke, type } from '../theme/tokens';
import type { PesanChat } from './barisChat';
import { useKeadaanBergilir } from './useKeadaanBergilir';

/** Data path tanda centang. */
export const JALUR_CENTANG = 'M2.6 7.4 L5.6 10.3 L11.4 4.3';
/** Panjang garis centang. */
const PANJANG_CENTANG = 12.6;
/** Tebal garis centang. */
const TEBAL_CENTANG = 1.9;
/** Sisi gambar centang, dalam dp. */
const SISI_CENTANG = 14;
/** Lamanya opasitas lapisan dan warna teks bergerak, dalam milidetik. */
const DURASI_WARNA_MS = 220;
/** Nama pengirim untuk pesan dari driver yang dulu memegang order ini. */
const NAMA_DRIVER_SEBELUMNYA = 'Driver sebelumnya';
/** Sudut bawah gelembung di sisi pengirimnya, dalam dp. */
const SUDUT_BAWAH = 6;

export interface GelembungPesanProps {
  /** Pesan yang digambar. */
  pesan: PesanChat;
  /** Jam pesan, sudah jadi teks. */
  jam: string;
  /** Nomor antre pesan yang masih menunggu. */
  urutanAntre: number;
  /** True kalau sinyal belum ada. */
  tanpaSinyal: boolean;
  /** Nama lawan, buat pembaca layar. */
  lawan: 'Driver' | 'Customer';
}

const gaya = StyleSheet.create({
  wadah: {
    maxWidth: '80%',
  },
  wadahSendiri: {
    alignSelf: 'flex-end',
  },
  wadahLawan: {
    alignSelf: 'flex-start',
  },
  kotak: {
    paddingTop: 9,
    paddingHorizontal: 12,
    paddingBottom: 7,
    borderRadius: radius.xl2,
  },
  kotakSendiri: {
    borderBottomRightRadius: SUDUT_BAWAH,
  },
  kotakLawan: {
    borderBottomLeftRadius: SUDUT_BAWAH,
  },
  lapis: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.xl2,
  },
  lapisSendiri: {
    borderBottomRightRadius: SUDUT_BAWAH,
  },
  pengirim: {
    ...type.labelSm,
    marginBottom: 2,
  },
  isi: {
    ...type.bodyMd,
  },
  keterangan: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 2,
    gap: space[1],
  },
  teksKeterangan: {
    ...type.caption,
    fontVariant: ['tabular-nums'],
  },
});

export function GelembungPesan({
  pesan,
  jam,
  urutanAntre,
  tanpaSinyal,
  lawan,
}: GelembungPesanProps): React.JSX.Element {
  const { colors } = useTheme();
  const dalamJendela = useInitialWindow();
  const keadaan = useKeadaanBergilir(pesan.keadaan, urutanAntre);
  const sendiri = pesan.milikSendiri;
  const terkirim = keadaan === 'terkirim';
  const gagal = keadaan === 'gagal';

  // Keadaan waktu gelembung dipasang, dipakai untuk tahu keterangan mana
  // yang baru muncul, dan centang digambar atau tidak.
  const keadaanPasang = useRef(keadaan).current;

  const isiTerisi = terkirim ? 1 : 0;
  const isiPutus = terkirim ? 0 : 1;

  const gayaIsi = useAnimatedStyle(
    () => ({
      opacity: dalamJendela
        ? isiTerisi
        : withTiming(isiTerisi, {
            duration: DURASI_WARNA_MS,
            easing: standardEasing,
            ...KONFIGURASI_GERAK,
          }),
    }),
    [isiTerisi, dalamJendela],
  );

  const gayaPutus = useAnimatedStyle(
    () => ({
      opacity: dalamJendela
        ? isiPutus
        : withTiming(isiPutus, {
            duration: DURASI_WARNA_MS,
            easing: standardEasing,
            ...KONFIGURASI_GERAK,
          }),
    }),
    [isiPutus, dalamJendela],
  );

  const warnaTeks = terkirim ? colors.onInfoFill : colors.text;

  const gayaTeks = useAnimatedStyle(
    () => ({
      color: dalamJendela
        ? warnaTeks
        : withTiming(warnaTeks, {
            duration: DURASI_WARNA_MS,
            easing: standardEasing,
            ...KONFIGURASI_GERAK,
          }),
    }),
    [warnaTeks, dalamJendela],
  );

  // Keterangan yang tampil sejak gelembung dipasang tidak perlu masuk lagi.
  const masukKeterangan = keadaan === keadaanPasang ? undefined : fadeIn();

  return (
    <View
      accessible
      accessibilityLabel={labelPembaca(pesan, jam, tanpaSinyal, lawan, keadaan)}
      style={[gaya.wadah, sendiri ? gaya.wadahSendiri : gaya.wadahLawan]}
    >
      <View
        testID="kotak-pesan"
        style={[
          gaya.kotak,
          sendiri ? gaya.kotakSendiri : gaya.kotakLawan,
          sendiri
            ? null
            : {
                backgroundColor: colors.surface,
                borderWidth: stroke.hairline,
                borderColor: colors.lineCard,
              },
        ]}
      >
        {sendiri ? (
          <>
            <Animated.View
              testID="lapis-isi"
              pointerEvents="none"
              style={[
                gaya.lapis,
                gaya.lapisSendiri,
                { backgroundColor: colors.infoFill },
                gayaIsi,
              ]}
            />
            <Animated.View
              testID="lapis-putus"
              pointerEvents="none"
              style={[
                gaya.lapis,
                gaya.lapisSendiri,
                {
                  borderWidth: stroke.pending,
                  borderStyle: 'dashed',
                  borderColor: gagal ? colors.danger : colors.info,
                },
                gayaPutus,
              ]}
            />
          </>
        ) : null}
        {pesan.dariDriverSebelumnya ? (
          <Text style={[gaya.pengirim, { color: colors.textMuted }]}>
            {NAMA_DRIVER_SEBELUMNYA}
          </Text>
        ) : null}
        <Animated.Text style={[gaya.isi, sendiri ? gayaTeks : { color: colors.text }]}>
          {pesan.isi}
        </Animated.Text>
        <Animated.View key={keadaan} entering={masukKeterangan} style={gaya.keterangan}>
          {sendiri ? (
            <KeteranganSendiri
              keadaan={keadaan}
              jam={jam}
              tanpaSinyal={tanpaSinyal}
              gambarCentang={keadaanPasang !== 'terkirim'}
            />
          ) : (
            <Text style={[gaya.teksKeterangan, { color: colors.textSubtle }]}>{jam}</Text>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

interface KeteranganSendiriProps {
  keadaan: 'menunggu' | 'terkirim' | 'gagal';
  jam: string;
  tanpaSinyal: boolean;
  /** True kalau centang digambar, bukan langsung utuh. */
  gambarCentang: boolean;
}

/** Keterangan di bawah pesan yang dikirim sendiri. */
function KeteranganSendiri({
  keadaan,
  jam,
  tanpaSinyal,
  gambarCentang,
}: KeteranganSendiriProps): React.JSX.Element {
  const { colors } = useTheme();

  if (keadaan === 'gagal') {
    return (
      <>
        <Icon name="error" size={size.iconXs} color={colors.danger} />
        <Text style={[gaya.teksKeterangan, { color: colors.danger }]}>Tidak terkirim</Text>
      </>
    );
  }

  if (keadaan === 'menunggu') {
    if (tanpaSinyal) {
      return (
        <>
          <Icon name="schedule" size={size.iconXs} color={colors.textMuted} />
          <Text style={[gaya.teksKeterangan, { color: colors.textMuted }]}>
            Menunggu sinyal
          </Text>
        </>
      );
    }
    return (
      <>
        <Text style={[gaya.teksKeterangan, { color: colors.textMuted }]}>{jam}</Text>
        <Icon name="schedule" size={size.iconXs} color={colors.textMuted} />
      </>
    );
  }

  return (
    <>
      <Text style={[gaya.teksKeterangan, { color: colors.onInfoFill }]}>{jam}</Text>
      <DrawnPath
        d={JALUR_CENTANG}
        length={PANJANG_CENTANG}
        viewBox="0 0 14 14"
        width={SISI_CENTANG}
        height={SISI_CENTANG}
        color={colors.onInfoFill}
        strokeWidth={TEBAL_CENTANG}
        delay={60}
        animate={gambarCentang}
      />
    </>
  );
}

/** Label pembaca layar untuk satu gelembung pesan. */
function labelPembaca(
  pesan: PesanChat,
  jam: string,
  tanpaSinyal: boolean,
  lawan: 'Driver' | 'Customer',
  keadaan: 'menunggu' | 'terkirim' | 'gagal',
): string {
  if (!pesan.milikSendiri) {
    const pengirim = pesan.dariDriverSebelumnya ? NAMA_DRIVER_SEBELUMNYA : lawan;
    return `${pengirim}, ${jam}: ${pesan.isi}`;
  }

  let status = 'terkirim';
  if (keadaan === 'gagal') {
    status = 'tidak terkirim';
  } else if (keadaan === 'menunggu') {
    status = tanpaSinyal ? 'menunggu sinyal' : 'belum terkirim';
  }

  return `Anda, ${jam}, ${status}: ${pesan.isi}`;
}
