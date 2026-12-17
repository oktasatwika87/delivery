/**
 * Layar peta offline.
 *
 * Layar ini menampilkan tiga wilayah peta: keadaan unduhannya, tombol
 * aksinya, dan bantuan waktu jaringan tidak ada. Keadaan tiap wilayah
 * disimpan hook, layar cuma membacanya dan meneruskan aksi pengguna.
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '../components/AppBar';
import { Banner } from '../components/Banner';
import type { BannerAction } from '../components/Banner';
import { Card } from '../components/Card';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { EmptyState } from '../components/EmptyState';
import { HelpLine } from '../components/HelpLine';
import { IlustrasiPeta } from '../components/IlustrasiPeta';
import { ScreenFrame } from '../components/ScreenFrame';
import { useInitialWindow } from '../components/motion/InitialWindow';
import { collapseOut, fadeIn, shift } from '../components/motion/presets';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { size, space, stroke, type } from '../theme/tokens';
import { BarisWilayah } from '../map/BarisWilayah';
import { useNetworkStatus } from '../map/useNetworkStatus';
import { useWilayahPeta } from '../map/useWilayahPeta';

/** Keadaan kosong keluar, tingginya menyusut ke nol. */
const KELUAR = collapseOut();
/** Petunjuk masuk, warnanya pudar muncul. */
const MASUK = fadeIn();
/** Keadaan kosong yang muncul belakangan, warnanya pudar muncul dengan jeda. */
const MASUK_KOSONG = fadeIn(200);
/** Jeda gambar peta mulai digambar, dalam milidetik. */
const JEDA_GAMBAR = 300;
/** Kartu wilayah bergeser mulus saat isinya berubah. */
const GESER = shift();

/** Isi banner galat beserta aksinya. */
interface IsiBanner {
  judul: string;
  aksi?: readonly [BannerAction];
}

export interface MapSettingsScreenProps {
  /** Kembali ke layar sebelumnya. */
  onBack: () => void;
}

/** Wilayah yang lagi mau dihapus, disimpan supaya judul lembar tetap. */
interface TargetHapus {
  nama: string;
  label: string;
}

/**
 * Keadaan kosong layar, dipakai saat belum ada peta tersimpan.
 *
 * Yang sudah tampil sejak layar dibuka tidak bergerak, karena ikut bagian
 * gambar pertama layar. Yang muncul belakangan masuk dengan jeda, supaya
 * tidak terlihat di belakang kartu yang masih bergeser.
 */
function KeadaanKosong(): React.JSX.Element {
  const dalamJendela = useInitialWindow();
  // Keadaan jendela awal waktu keadaan kosong ini dipasang.
  const [jendelaAwal] = useState(dalamJendela);

  return (
    <Animated.View
      testID="keadaan-kosong"
      exiting={dalamJendela ? undefined : KELUAR}
      entering={jendelaAwal ? undefined : MASUK_KOSONG}
      style={gaya.kosong}
    >
      <EmptyState
        gambar={<IlustrasiPeta jeda={jendelaAwal ? undefined : JEDA_GAMBAR} />}
        title="Belum ada peta tersimpan"
        body="Unduh peta saat ada Wi-Fi supaya peta tetap tampil tanpa sinyal."
      />
    </Animated.View>
  );
}

export function MapSettingsScreen({ onBack }: MapSettingsScreenProps): React.JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const dalamJendela = useInitialWindow();
  const statusJaringan = useNetworkStatus();
  const {
    wilayah,
    galat,
    unduh,
    batal,
    lanjutkan,
    hapus,
    muatUlang,
    tutupGalat,
  } = useWilayahPeta();

  // Wilayah yang mau dihapus, dan lembar konfirmasi yang sedang terbuka.
  const [targetHapus, setTargetHapus] = useState<TargetHapus | null>(null);
  const [lembarTerbuka, setLembarTerbuka] = useState(false);
  // Tanda kalau wilayah yang dipilih sudah disetujui hapus. Hapusannya baru
  // jalan setelah lembar selesai turun, supaya gerak barisnya kelihatan.
  const akanDihapus = useRef(false);

  /** Nama wilayah di layar, dipakai untuk judul galat. */
  const labelWilayah = useCallback(
    (nama?: string): string => {
      if (!nama) return '';
      const baris = wilayah?.find((satu) => satu.nama === nama);
      return baris?.label ?? nama;
    },
    [wilayah],
  );

  /** Ulangi aksi yang gagal, sesuai keadaan barisnya. */
  const ulangUnduh = useCallback(
    (nama?: string) => {
      if (!nama) return;
      const baris = wilayah?.find((satu) => satu.nama === nama);
      if (baris?.jenis === 'terputus') {
        lanjutkan(nama);
        return;
      }
      unduh(nama);
    },
    [wilayah, lanjutkan, unduh],
  );

  /** Isi banner galat, atau null kalau tidak ada galat. */
  const bannerGalat = useMemo((): IsiBanner | null => {
    if (!galat) return null;
    if (galat.jenis === 'daftar') {
      return {
        judul: 'Daftar peta belum bisa dibaca',
        aksi: [{ label: 'Coba lagi', onPress: () => muatUlang() }],
      };
    }
    if (galat.jenis === 'hapus') {
      return { judul: `Peta ${labelWilayah(galat.nama)} belum terhapus` };
    }
    return {
      judul: `Peta ${labelWilayah(galat.nama)} gagal diunduh`,
      aksi: [{ label: 'Coba lagi', onPress: () => ulangUnduh(galat.nama) }],
    };
  }, [galat, labelWilayah, muatUlang, ulangUnduh]);

  /** Buka lembar konfirmasi hapus untuk satu wilayah. */
  const bukaHapus = useCallback(
    (nama: string) => {
      setTargetHapus({ nama, label: labelWilayah(nama) });
      setLembarTerbuka(true);
    },
    [labelWilayah],
  );

  /** Tandai wilayah yang dipilih akan dihapus, lalu tutup lembar. */
  const konfirmasiHapus = useCallback(() => {
    akanDihapus.current = true;
    setLembarTerbuka(false);
  }, []);

  /** Tutup lembar tanpa menghapus apa pun. */
  const tutupLembar = useCallback(() => {
    setLembarTerbuka(false);
  }, []);

  /** Sesudah lembar selesai turun, hapus wilayah yang ditandai. */
  const selesaiKeluar = useCallback(() => {
    if (akanDihapus.current && targetHapus) {
      hapus(targetHapus.nama);
    }
    akanDihapus.current = false;
    setTargetHapus(null);
  }, [hapus, targetHapus]);

  const online = statusJaringan === 'online';
  const tanpaSinyal = statusJaringan === 'offline';
  const semuaBelum = wilayah?.every((satu) => satu.jenis === 'belum') ?? false;

  return (
    <ScreenFrame
      header={<AppBar title="Peta offline" onBack={onBack} ikonKembali="close" />}
    >
      <ScrollView
        style={gaya.gulir}
        contentContainerStyle={[gaya.isi, { paddingBottom: space[6] + insets.bottom }]}
      >
        {wilayah ? (
          <>
            {semuaBelum ? (
              <KeadaanKosong />
            ) : (
              <Animated.View entering={dalamJendela ? undefined : MASUK} style={gaya.petunjuk}>
                <Icon name="info" size={size.iconMd} color={colors.info} />
                <Text style={[gaya.teksPetunjuk, { color: colors.textMuted }]}>
                  Unduh peta saat ada Wi-Fi supaya peta tetap tampil tanpa sinyal. Di luar wilayah
                  yang diunduh, peta hanya menampilkan jalan besar.
                </Text>
              </Animated.View>
            )}

            {bannerGalat ? (
              <Banner
                tone="danger"
                title={bannerGalat.judul}
                onClose={tutupGalat}
                actions={bannerGalat.aksi}
              />
            ) : null}

            <Animated.View layout={dalamJendela ? undefined : GESER}>
              <Card accessibilityLabel="Wilayah">
                {wilayah.map((baris, indeks) => (
                  <View key={baris.nama}>
                    {indeks > 0 ? (
                      <View style={[gaya.garis, { backgroundColor: colors.line }]} />
                    ) : null}
                    <BarisWilayah
                      wilayah={baris}
                      online={online}
                      tanpaSinyal={tanpaSinyal}
                      onUnduh={unduh}
                      onBatal={batal}
                      onLanjutkan={lanjutkan}
                      onHapus={bukaHapus}
                    />
                  </View>
                ))}
              </Card>
            </Animated.View>

            {tanpaSinyal ? (
              <HelpLine text="Butuh koneksi internet untuk mengunduh peta" />
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <ConfirmSheet
        visible={lembarTerbuka}
        title={`Hapus peta ${targetHapus?.label ?? ''}?`}
        message="Peta wilayah ini tidak tampil lagi waktu tidak ada sinyal, sampai diunduh ulang."
        confirmLabel="Ya, Hapus"
        tone="danger"
        peran="driver"
        onConfirm={konfirmasiHapus}
        onCancel={tutupLembar}
        onSelesaiKeluar={selesaiKeluar}
      />
    </ScreenFrame>
  );
}

const gaya = StyleSheet.create({
  gulir: {
    flex: 1,
  },
  isi: {
    paddingHorizontal: space[4],
    paddingTop: space[2],
    gap: space[3],
  },
  kosong: {
    overflow: 'hidden',
    paddingBottom: space[4],
  },
  petunjuk: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[2],
  },
  teksPetunjuk: {
    ...type.bodySm,
    flex: 1,
  },
  garis: {
    height: stroke.hairline,
  },
});
