/**
 * Layar chat.
 *
 * Layar ini menerima ruang chat dari luar, jadi tidak perlu tahu soal
 * navigasi. Isinya berurutan: kepala layar, kabar sambungan terputus,
 * ruang pesan, lalu kolom ketik.
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import type { FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { withDatabase } from '@nozbe/watermelondb/react';
import type { Database } from '@nozbe/watermelondb';

import { AppBar } from '../components/AppBar';
import { EmptyState } from '../components/EmptyState';
import { IlustrasiObrolan } from '../components/IlustrasiObrolan';
import { ScreenFrame } from '../components/ScreenFrame';
import { useInitialWindow } from '../components/motion/InitialWindow';
import {
  fadeIn,
  fadeOut,
  masukDariKiri,
  naikDariBawah,
  shift,
} from '../components/motion/presets';
import { BilahTerputus } from '../chat/BilahTerputus';
import { GelembungPesan } from '../chat/GelembungPesan';
import { KolomPesan } from '../chat/KolomPesan';
import { susunBaris } from '../chat/barisChat';
import type { BarisChat } from '../chat/barisChat';
import { useAwalHari } from '../chat/useAwalHari';
import { useKabarTerputus } from '../chat/useKabarTerputus';
import { usePesanBaru } from '../chat/usePesanBaru';
import { useRuangChat } from '../chat/useRuangChat';
import { formatOrderNumber } from '../formatOrderNumber';
import { useTheme } from '../theme/ThemeProvider';
import { motion, radius, space, type } from '../theme/tokens';

/** Tinggi kotak pemisah hari, dalam dp. */
const TINGGI_KOTAK_HARI = 24;

/** Gerak pesan sendiri yang baru masuk: naik dari bawah. */
export const GERAK_MASUK_SENDIRI = naikDariBawah(0, motion.duration.shift);
/** Gerak pesan lawan yang baru masuk: masuk dari kiri. */
export const GERAK_MASUK_LAWAN = masukDariKiri(60);
/** Gerak pemisah hari yang baru masuk: pudar. */
export const GERAK_MASUK_HARI = fadeIn();
/** Gerak layar kosong waktu pesan pertama masuk: pudar. */
export const GERAK_KELUAR_KOSONG = fadeOut();
/** Gerak daftar waktu isinya berubah: geser. */
export const GERAK_GESER_DAFTAR = shift();

export interface ChatScreenProps {
  /** Ruang chat yang dibuka. */
  roomId: string;
  /** Nama lawan, buat pembaca layar. */
  lawan: 'Driver' | 'Customer';
  /** Dipanggil waktu tombol kembali ditekan. */
  onBack: () => void;
  /** Basis data lokal, disuntik oleh withDatabase. */
  database: Database;
}

function ChatScreenBase({
  database,
  roomId,
  lawan,
  onBack,
}: ChatScreenProps): React.JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { pesan, tersambung, kirim } = useRuangChat(database, roomId);
  const terputus = useKabarTerputus(tersambung);
  const dalamJendela = useInitialWindow();
  const kurangiGerak = useReducedMotion();
  const daftarRef = useRef<FlatList<BarisChat>>(null);

  const awalHari = useAwalHari();

  const baris = useMemo(
    () => (pesan === null ? [] : susunBaris(pesan, awalHari)),
    [awalHari, pesan],
  );

  // Kunci semua baris, dipakai untuk tahu baris mana yang baru.
  const kunci = useMemo(
    () => (pesan === null ? null : baris.map((item) => item.kunci)),
    [baris, pesan],
  );
  const baru = usePesanBaru(kunci);

  const renderBaris = useCallback(
    ({ item }: { item: BarisChat }): React.JSX.Element => {
      if (item.jenis === 'hari') {
        return (
          <BarisMasuk baru={baru(item.kunci)} gerakan={GERAK_MASUK_HARI}>
            <View style={gaya.barisHari}>
              <View
                style={[gaya.kotakHari, { backgroundColor: colors.fillNeutral }]}
              >
                <Text style={[gaya.teksHari, { color: colors.textSubtle }]}>
                  {item.label}
                </Text>
              </View>
            </View>
          </BarisMasuk>
        );
      }

      const gerakan = item.pesan.milikSendiri
        ? GERAK_MASUK_SENDIRI
        : GERAK_MASUK_LAWAN;

      return (
        <BarisMasuk baru={baru(item.kunci)} gerakan={gerakan}>
          <View style={gaya.barisPesan}>
            <GelembungPesan
              pesan={item.pesan}
              jam={item.jam}
              urutanAntre={item.urutanAntre}
              tanpaSinyal={terputus}
              lawan={lawan}
            />
          </View>
        </BarisMasuk>
      );
    },
    [baru, colors.fillNeutral, colors.textSubtle, lawan, terputus],
  );

  // Kirim pesan lalu gulir daftar ke paling bawah.
  const kirimPesan = useCallback(
    (isi: string): void => {
      void kirim(isi);
      daftarRef.current?.scrollToOffset({ offset: 0, animated: !kurangiGerak });
    },
    [kirim, kurangiGerak],
  );

  return (
    <KeyboardAvoidingView
      testID="chat-layar"
      style={[gaya.layar, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={-insets.bottom}
    >
      <ScreenFrame
        header={
          <AppBar
            title="Chat"
            subtitle={formatOrderNumber(roomId)}
            onBack={onBack}
          />
        }
      >
        {terputus ? <BilahTerputus /> : null}
        <View style={gaya.ruangPesan}>
          {pesan === null ? null : pesan.length === 0 ? (
            <Animated.ScrollView
              testID="chat-kosong"
              exiting={dalamJendela ? undefined : GERAK_KELUAR_KOSONG}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={gaya.kosong}
            >
              <EmptyState gambar={<IlustrasiObrolan />} title="Belum ada pesan." />
            </Animated.ScrollView>
          ) : (
            <Animated.FlatList
              testID="daftar-pesan"
              inverted
              data={baris}
              keyExtractor={(item) => item.kunci}
              renderItem={renderBaris}
              initialNumToRender={15}
              extraData={terputus}
              itemLayoutAnimation={
                dalamJendela ? undefined : GERAK_GESER_DAFTAR
              }
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : 'none'}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={gaya.daftar}
              ref={daftarRef}
            />
          )}
        </View>
        <KolomPesan siap={pesan !== null} onKirim={kirimPesan} />
      </ScreenFrame>
    </KeyboardAvoidingView>
  );
}

/** Tipe gerak masuk yang bisa dipakai Animated.View. */
type GerakanMasuk = React.ComponentProps<typeof Animated.View>['entering'];

interface BarisMasukProps {
  /** True kalau baris ini baru masuk daftar. */
  baru: boolean;
  /** Gerak masuk baris ini. */
  gerakan: GerakanMasuk;
  children: React.ReactNode;
}

/**
 * Pembungkus satu baris daftar.
 *
 * Gerak masuknya dipilih sekali waktu baris dipasang, jadi baris yang
 * dipasang ulang karena digulir tidak bergerak lagi.
 */
function BarisMasuk({ baru, gerakan, children }: BarisMasukProps): React.JSX.Element {
  const [entering] = useState<GerakanMasuk>(() => (baru ? gerakan : undefined));

  return (
    <Animated.View testID="baris-masuk" entering={entering}>
      {children}
    </Animated.View>
  );
}

const enhance = withDatabase(ChatScreenBase);

export { enhance as ChatScreen };

const gaya = StyleSheet.create({
  layar: {
    flex: 1,
  },
  ruangPesan: {
    flex: 1,
  },
  kosong: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: space[10],
  },
  daftar: {
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  barisPesan: {
    paddingTop: space[2],
  },
  barisHari: {
    paddingTop: space[2],
    paddingBottom: space[1],
    alignItems: 'center',
  },
  kotakHari: {
    height: TINGGI_KOTAK_HARI,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teksHari: {
    ...type.caption,
  },
});
