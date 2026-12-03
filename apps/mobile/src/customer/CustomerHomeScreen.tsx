/**
 * Beranda customer.
 *
 * Layar ini menampilkan order milik customer yang sedang login. Sumbernya
 * tabel orders lokal yang sudah disinkronkan dari server, jadi order yang
 * baru dibuat di layar order baru hanya muncul di sini setelah sync
 * berikutnya.
 *
 * Isi beranda dibagi tiga: kartu utama untuk order yang sedang berjalan,
 * kelompok order aktif yang lain, dan kelompok order yang sudah selesai.
 * Hitungan kelompoknya memakai susunBeranda, jadi aturannya bisa diuji
 * terpisah dari layarnya.
 *
 * Baris order dibaca lewat orderRowRead, bukan lewat kolom dekorator,
 * jadi tampilan tidak bergantung pada dekorator WatermelonDB.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Q } from '@nozbe/watermelondb';
import type { Database } from '@nozbe/watermelondb';
import { withDatabase, withObservables } from '@nozbe/watermelondb/react';
import { of } from 'rxjs';
import type { Observable } from 'rxjs';
import Animated from 'react-native-reanimated';

import type { CustomerStackParamList } from './CustomerStack';
import type { OrderModel } from '../db/models/OrderModel';
import { getCurrentUserId } from '../sync/session';
import { orderStatusLabel } from '../orderStatusLabel';
import { formatCurrency } from '../formatCurrency';
import { formatOrderNumber } from '../formatOrderNumber';
import { formatOrderTime } from '../formatOrderTime';
import { useAppAktif } from './useAppAktif';
import { useSegarkanBeranda } from './useSegarkanBeranda';
import { susunBeranda } from './susunBeranda';
import type { BarisBeranda } from './susunBeranda';
import { langkahStatus } from './customerTrackView';
import { KartuOrderAktif } from './KartuOrderAktif';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { IlustrasiKirim } from '../components/IlustrasiKirim';
import { MainHeader } from '../components/AppBar';
import { OrderCard } from '../components/OrderCard';
import { ScreenFrame } from '../components/ScreenFrame';
import { ListEnterRow, useListEnter } from '../components/motion/listEnter';
import { useAyunHelm } from '../components/motion/useAyunHelm';
import { useInitialWindow } from '../components/motion/InitialWindow';
import { enterFromBelow, fadeOut, shift } from '../components/motion/presets';
import { useNetworkStatus } from '../map/useNetworkStatus';
import {
  readAlamat,
  readCurrency,
  readOrderStatus,
  readTotalCents,
  readWaktu,
} from '../screens/orderRowRead';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

type NavProp = Pick<
  NativeStackNavigationProp<CustomerStackParamList, 'CustomerHome'>,
  'navigate'
>;

export interface CustomerHomeScreenProps {
  database?: Database;
  myOrders?: OrderModel[];
  onLogout: () => void;
  navigation?: NavProp;
  userId?: string | null;
  /** True selama id user belum terbaca. */
  memuat: boolean;
  /** True kalau layar sedang kelihatan. */
  terlihat: boolean;
}

/** Baris order yang dipakai menyusun beranda. */
interface BarisLayar extends BarisBeranda {
  row: OrderModel;
}

/** Satu isi daftar beranda: judul kelompok atau baris order. */
type ItemBeranda =
  | { jenis: 'judul'; id: string; teks: string; kedua: boolean }
  | { jenis: 'baris'; id: string; baris: BarisLayar };

/** Id judul kelompok di dalam daftar. */
const JUDUL_AKTIF_LAIN = 'judul-aktif-lain';
const JUDUL_SEBELUMNYA = 'judul-sebelumnya';

/** Geser posisi baris daftar, dipakai satu kali jadi konstanta modul. */
const GESER_BARIS = shift();

/** Geser ruang daftar saat isinya berubah. */
const GESER = shift();

/** Bentuk masuk kartu aktif. */
const MASUK_KARTU = enterFromBelow(60);

/** Bentuk keluar kartu aktif. */
const KELUAR_KARTU = fadeOut();

/** Berapa item pertama yang digerakkan saat masuk. */
const JUMLAH_AWAL = 10;

/** Jeda sebelum item pertama bergerak. */
const JEDA_AWAL = 260;

/** Jeda sebelum helm berayun. */
const JEDA_AYUN = 120;

/** Jeda sebelum garis biru di layar kosong digambar. */
const JEDA_ILUSTRASI = 260;

/** Jeda sebelum bilah bawah naik. */
const JEDA_BILAH = 200;

export function CustomerHomeScreenBase({
  myOrders = [],
  onLogout,
  navigation,
  memuat,
  terlihat,
}: CustomerHomeScreenProps): React.JSX.Element {
  const { colors } = useTheme();
  // Jam dibaca saat render, jadi tidak ada timer yang berjalan sendiri.
  const sekarangMs = Date.now();
  const appAktif = useAppAktif();
  const dalamJendela = useInitialWindow();
  const { sudut, ayunkan } = useAyunHelm();
  const { menyegarkan, segarkan } = useSegarkanBeranda(terlihat);
  const statusJaringan = useNetworkStatus();

  // Ayunan helm cuma sekali, jadi layar yang dirender ulang tidak mengulang
  // ayunan. Ref dipakai supaya perubahan fungsi ayunkan tidak mengulang
  // ayunan juga.
  const sudahAyun = useRef(false);
  useEffect(() => {
    if (sudahAyun.current) return;
    sudahAyun.current = true;
    ayunkan(JEDA_AYUN);
  }, [ayunkan]);

  const baris = useMemo<BarisLayar[]>(
    () =>
      myOrders.map((row) => ({
        id: row.id,
        status: readOrderStatus(row),
        dibuatMs: readWaktu(row, 'created_at'),
        diubahMs: readWaktu(row, 'updated_at'),
        row,
      })),
    [myOrders],
  );

  const susunan = susunBeranda(baris, sekarangMs);

  const item = useMemo<ItemBeranda[]>(() => {
    const hasil: ItemBeranda[] = [];
    if (susunan.aktifLain.length > 0) {
      hasil.push({
        jenis: 'judul',
        id: JUDUL_AKTIF_LAIN,
        teks: 'Order aktif lainnya',
        kedua: false,
      });
      for (const barisLain of susunan.aktifLain) {
        hasil.push({ jenis: 'baris', id: barisLain.id, baris: barisLain });
      }
    }
    if (susunan.sebelumnya.length > 0) {
      hasil.push({
        jenis: 'judul',
        id: JUDUL_SEBELUMNYA,
        teks: 'Order sebelumnya',
        kedua: susunan.aktifLain.length > 0,
      });
      for (const barisSebelumnya of susunan.sebelumnya) {
        hasil.push({
          jenis: 'baris',
          id: barisSebelumnya.id,
          baris: barisSebelumnya,
        });
      }
    }
    return hasil;
  }, [susunan]);

  const bukaStatus = (orderId: string): void => {
    navigation?.navigate('OrderTracking', { orderId });
  };

  // Id item dijaga identitasnya lewat kunci gabungan, jadi daftar tidak
  // mengulang urutan barisnya tiap kali layar dirender ulang.
  const kunciId = item.map((isi) => isi.id).join('|');
  const idItem = useMemo<string[]>(
    () => (kunciId.length > 0 ? kunciId.split('|') : []),
    [kunciId],
  );
  const tracker = useListEnter(idItem, {
    initialCount: JUMLAH_AWAL,
    jedaAwal: JEDA_AWAL,
  });

  const renderItem = ({
    item: isi,
    index,
  }: {
    item: ItemBeranda;
    index: number;
  }): React.JSX.Element => {
    if (isi.jenis === 'judul') {
      return (
        <ListEnterRow tracker={tracker} id={isi.id} index={index}>
          <Text
            style={[
              styles.judul,
              { color: colors.textSubtle },
              isi.kedua ? styles.judulKedua : null,
            ]}
          >
            {isi.teks}
          </Text>
        </ListEnterRow>
      );
    }

    const alamat = readAlamat(isi.baris.row);
    const kotaKodePos = gabungKotaKodePos(alamat.city, alamat.postalCode);

    return (
      <ListEnterRow tracker={tracker} id={isi.id} index={index}>
        <OrderCard
          variant="row"
          orderNumber={formatOrderNumber(isi.baris.id)}
          addressMain={alamat.street ?? 'Alamat tidak tersedia'}
          addressSub={kotaKodePos}
          status={isi.baris.status}
          statusText={orderStatusLabel(isi.baris.status)}
          amountText={formatCurrency(
            readTotalCents(isi.baris.row),
            readCurrency(isi.baris.row),
          )}
          timeText={formatOrderTime(isi.baris.dibuatMs, sekarangMs)}
          onPress={() => bukaStatus(isi.baris.id)}
        />
      </ListEnterRow>
    );
  };

  const kartu = susunan.aktif;
  const langkahKartu = kartu ? langkahStatus(kartu.status) : null;
  const goyang = terlihat && appAktif && langkahKartu === 3;
  const denyut = terlihat && appAktif;

  return (
    <ScreenFrame
      peran="customer"
      jedaNaikBilahBawah={JEDA_BILAH}
      connection={{
        status: statusJaringan,
        pendingCount: 0,
        failedCount: 0,
      }}
      header={
        <MainHeader
          title="Order saya"
          subtitle="Customer"
          onLogout={onLogout}
          ayunHelm={sudut}
        >
          {kartu ? (
            <Animated.View
              key={kartu.id}
              testID="kartu-aktif"
              entering={MASUK_KARTU}
              exiting={KELUAR_KARTU}
            >
              <KartuOrderAktif
                orderNumber={formatOrderNumber(kartu.id)}
                status={kartu.status}
                statusText={orderStatusLabel(kartu.status)}
                street={readAlamat(kartu.row).street}
                kotaKodePos={gabungKotaKodePos(
                  readAlamat(kartu.row).city,
                  readAlamat(kartu.row).postalCode,
                )}
                langkah={langkahKartu}
                timeText={formatOrderTime(kartu.dibuatMs, sekarangMs)}
                amountText={formatCurrency(
                  readTotalCents(kartu.row),
                  readCurrency(kartu.row),
                )}
                goyang={goyang}
                denyut={denyut}
                onPress={() => bukaStatus(kartu.id)}
              />
            </Animated.View>
          ) : null}
        </MainHeader>
      }
      bottomBar={
        <Button
          variant="primary"
          size="lg"
          icon="add"
          title="Buat Order Baru"
          onPress={() => navigation?.navigate('OrderCreate')}
        />
      }
    >
      <Animated.View
        style={styles.ruangDaftar}
        layout={dalamJendela ? undefined : GESER}
      >
        <Animated.FlatList
          style={styles.daftar}
          data={item}
          keyExtractor={(isi) => isi.id}
          renderItem={renderItem}
          contentContainerStyle={styles.isiDaftar}
          itemLayoutAnimation={dalamJendela ? undefined : GESER_BARIS}
          refreshControl={
            <RefreshControl refreshing={menyegarkan} onRefresh={segarkan} />
          }
          ListEmptyComponent={isiKosong(memuat, kartu !== null, colors.textSubtle)}
        />
      </Animated.View>
    </ScreenFrame>
  );
}

/**
 * Kota dan kode pos digabung jadi satu baris.
 *
 * Kalau keduanya kosong, barisnya tidak ditampilkan sama sekali.
 */
function gabungKotaKodePos(
  city: string | null,
  postalCode: string | null,
): string | undefined {
  const bagian = [city, postalCode].filter(
    (nilai): nilai is string => nilai !== null && nilai.length > 0,
  );
  if (bagian.length === 0) return undefined;
  return bagian.join(' ');
}

/**
 * Isi daftar saat tidak ada satu pun baris.
 *
 * Selama data belum terbaca layar tetap kosong saja. Kalau ada order yang
 * sedang berjalan, kalimat pendek cukup supaya pengguna tahu order berikutnya
 * akan muncul di sini. Kalau memang tidak ada order sama sekali, tampil layar
 * kosong yang memberi tahu apa yang harus dilakukan.
 */
function isiKosong(
  memuat: boolean,
  adaKartu: boolean,
  warna: string,
): React.JSX.Element | null {
  if (memuat) return null;

  if (adaKartu) {
    return (
      <Text style={[styles.kalimat, { color: warna }]}>
        Order yang sudah selesai akan tampil di sini.
      </Text>
    );
  }

  return (
    <View style={styles.wadahKosong}>
      <EmptyState
        gambar={<IlustrasiKirim jeda={JEDA_ILUSTRASI} />}
        title="Belum ada order"
        body="Buat order pertama Anda. Bayar tunai saat barang sampai."
      />
    </View>
  );
}

/**
 * Fungsi observably: dipanggil oleh withObservables saat userId trigger
 * prop berubah. Order yang sudah dihapus tidak ikut ditampilkan.
 */
function myOrdersObservable({
  database,
  userId,
}: {
  database: Database;
  userId: string | null;
}): { myOrders: Observable<OrderModel[]> } {
  if (!userId) {
    return { myOrders: of([]) };
  }
  const observable = database
    .get<OrderModel>('orders')
    .query(
      Q.where('customer_id', userId),
      Q.where('deleted_at', null),
      Q.sortBy('created_at', Q.desc),
    )
    .observeWithColumns(['status', 'total_cents', 'updated_at']);
  return { myOrders: observable };
}

const CustomerHomeScreenWithObs = withObservables(
  ['userId'],
  myOrdersObservable,
)(CustomerHomeScreenBase);

/**
 * Wrapper: baca userId dari session (keychain) sekali waktu mount, lalu
 * teruskan ke HOC. Selama id belum terbaca layar masih memuat.
 */
function CustomerHomeScreenWrapper({
  database,
  onLogout,
  navigation,
  terlihat,
}: {
  database: Database;
  onLogout: () => void;
  navigation?: NavProp;
  terlihat: boolean;
}): React.JSX.Element {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const id = await getCurrentUserId();
      if (cancelled) return;
      setUserId(id);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <CustomerHomeScreenWithObs
      database={database}
      userId={userId ?? null}
      memuat={userId === undefined}
      onLogout={onLogout}
      navigation={navigation}
      terlihat={terlihat}
    />
  );
}

export const CustomerHomeScreen = withDatabase(CustomerHomeScreenWrapper);

const styles = StyleSheet.create({
  ruangDaftar: {
    flex: 1,
  },
  daftar: {
    flex: 1,
  },
  isiDaftar: {
    flexGrow: 1,
    paddingTop: space[4],
    paddingHorizontal: space[4],
    paddingBottom: space[4],
    gap: space[3],
  },
  judul: {
    ...type.labelSm,
  },
  judulKedua: {
    marginTop: space[2],
  },
  kalimat: {
    ...type.bodySm,
    textAlign: 'center',
  },
  wadahKosong: {
    flex: 1,
    justifyContent: 'center',
  },
});
