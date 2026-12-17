/**
 * Layar chat.
 *
 * Layar ini menerima ruang chat dari luar, jadi tidak perlu tahu soal
 * navigasi. Isinya berurutan: kepala layar, kabar sambungan terputus,
 * ruang pesan, lalu kolom ketik.
 */

import React, { useCallback, useMemo } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { withDatabase } from '@nozbe/watermelondb/react';
import type { Database } from '@nozbe/watermelondb';

import { AppBar } from '../components/AppBar';
import { EmptyState } from '../components/EmptyState';
import { IlustrasiObrolan } from '../components/IlustrasiObrolan';
import { ScreenFrame } from '../components/ScreenFrame';
import { BilahTerputus } from '../chat/BilahTerputus';
import { GelembungPesan } from '../chat/GelembungPesan';
import { KolomPesan } from '../chat/KolomPesan';
import { susunBaris } from '../chat/barisChat';
import type { BarisChat } from '../chat/barisChat';
import { useKabarTerputus } from '../chat/useKabarTerputus';
import { useRuangChat } from '../chat/useRuangChat';
import { formatOrderNumber } from '../formatOrderNumber';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

/** Tinggi kotak pemisah hari, dalam dp. */
const TINGGI_KOTAK_HARI = 24;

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

  const baris = useMemo(
    () => (pesan === null ? [] : susunBaris(pesan, Date.now())),
    [pesan],
  );

  const renderBaris = useCallback(
    ({ item }: { item: BarisChat }): React.JSX.Element => {
      if (item.jenis === 'hari') {
        return (
          <View style={gaya.barisHari}>
            <View
              style={[gaya.kotakHari, { backgroundColor: colors.fillNeutral }]}
            >
              <Text style={[gaya.teksHari, { color: colors.textSubtle }]}>
                {item.label}
              </Text>
            </View>
          </View>
        );
      }

      return (
        <View style={gaya.barisPesan}>
          <GelembungPesan
            pesan={item.pesan}
            jam={item.jam}
            urutanAntre={item.urutanAntre}
            tanpaSinyal={terputus}
            lawan={lawan}
          />
        </View>
      );
    },
    [colors.fillNeutral, colors.textSubtle, lawan, terputus],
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
            <ScrollView
              testID="chat-kosong"
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={gaya.kosong}
            >
              <EmptyState gambar={<IlustrasiObrolan />} title="Belum ada pesan." />
            </ScrollView>
          ) : (
            <FlatList
              testID="daftar-pesan"
              inverted
              data={baris}
              keyExtractor={(item) => item.kunci}
              renderItem={renderBaris}
              initialNumToRender={15}
              extraData={terputus}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : 'none'}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={gaya.daftar}
            />
          )}
        </View>
        <KolomPesan siap={pesan !== null} onKirim={kirim} />
      </ScreenFrame>
    </KeyboardAvoidingView>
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
