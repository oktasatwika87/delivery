/**
 * Layar buat order.
 *
 * Isinya kolom isian penerima dan barang, titik antar dari GPS, dan total
 * yang selalu tampil di bilah bawah. Order baru dibuat setelah semua kolom
 * benar dan titik antar sudah didapat.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TextInput, TextStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import reactNativeUUID from 'react-native-uuid';

import { AppBar } from '../components/AppBar';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { ScreenFrame } from '../components/ScreenFrame';
import { TextField } from '../components/TextField';
import { RollingNumber } from '../components/motion/RollingNumber';
import { useInitialWindow } from '../components/motion/InitialWindow';
import { enterFromBelow, shift, staggerDelay } from '../components/motion/presets';
import { tampilanKolom, type TampilanKolom } from '../aturanIsian';
import { formatCurrency } from '../formatCurrency';
import { hapticError } from '../haptics';
import { useNetworkStatus } from '../map/useNetworkStatus';
import { ApiError, createOrder, UnauthorizedError } from '../sync/client';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { KotakTitikAntar } from './KotakTitikAntar';
import {
  ISIAN_AWAL,
  MAKS_HARGA,
  MAKS_JUMLAH,
  MAKS_KODE_POS,
  bacaBilangan,
  formatRibuan,
  hanyaAngka,
  isiOrderSama,
  periksaIsian,
  susunInput,
  totalOrder,
  type IsianOrder,
  type KolomWajib,
} from './formOrder';
import { useTitikAntar } from './useTitikAntar';

/** Pesan galat titik antar. */
const PESAN_TITIK_ANTAR = 'Titik antar belum didapat.';

/**
 * Lama centang ditahan sebelum layar pindah ke status order.
 *
 * Centang digambar 320 milidetik, lalu ditunjukkan sebentar supaya pengguna
 * tahu ordernya sudah masuk.
 */
const TAHAN_SUKSES = 520;

/** Jeda sebelum baris pertama form masuk. */
const JEDA_FORM = 200;

/** Geser baris form saat isinya berubah, misalnya galat muncul. */
const GESER = shift();

/** Nama kolom yang wajib diisi, urut dari atas. */
const KOLOM_WAJIB: KolomWajib[] = [
  'nama',
  'hp',
  'alamat',
  'kota',
  'kodePos',
  'barang',
  'jumlah',
  'harga',
];

/**
 * Baris form tempat sebuah kolom berada.
 *
 * Titik antar punya baris sendiri di antara kolom alamat dan kolom barang.
 */
function barisKolom(nama: KolomWajib): number {
  switch (nama) {
    case 'nama':
      return 1;
    case 'hp':
      return 2;
    case 'alamat':
      return 3;
    case 'kota':
      return 4;
    case 'kodePos':
      return 4;
    case 'barang':
      return 7;
    case 'jumlah':
      return 8;
    case 'harga':
      return 8;
  }
}

/** Baris form tempat kotak titik antar berada. */
const BARIS_TITIK_ANTAR = 5;

interface BarisFormProps {
  /** Urutan baris, dipakai untuk jeda masuknya. */
  indeks: number;
  children: React.ReactNode;
  /** Dipanggil waktu baris sudah punya letak. */
  onLetak?: (baris: number, letak: number) => void;
}

/**
 * Satu baris form.
 *
 * Baris masuk dari bawah satu per satu, jadi form terasa berurutan. Baris
 * juga ikut bergeser pelan kalau isinya berubah, misalnya galat yang muncul.
 */
function BarisForm({
  indeks,
  children,
  onLetak,
}: BarisFormProps): React.JSX.Element {
  const dalamJendela = useInitialWindow();
  // Pembangun masuk dibuat sekali per baris, bukan tiap render.
  const masuk = useMemo(
    () => enterFromBelow(JEDA_FORM + staggerDelay(indeks)),
    [indeks],
  );

  return (
    <Animated.View
      testID={`baris-form-${indeks}`}
      entering={masuk}
      layout={dalamJendela ? undefined : GESER}
      onLayout={(peristiwa) => {
        onLetak?.(indeks, peristiwa.nativeEvent.layout.y);
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Isi banner hasil kirim. */
interface IsiBanner {
  judul: string;
  isi: string;
  /** Order yang sudah masuk sebelumnya, dibuka lewat tombol di banner. */
  idOrderLama?: string;
}

/** Cara total jadi teks. */
const formatTotal = (nilai: number): string => formatCurrency(nilai, 'IDR');

/**
 * Banner yang dipakai waktu order gagal dibuat.
 *
 * Jawaban server yang hilang di jalan atau habis waktu tidak selalu berarti
 * order gagal disimpan. Kiriman ulang memakai id yang sama, jadi pesan yang
 * terakhir menyuruh pengguna mengirim lagi dari layar ini.
 */
function bannerDari(kesalahan: unknown): IsiBanner {
  if (kesalahan instanceof UnauthorizedError) {
    return { judul: 'Sesi berakhir', isi: 'Silakan masuk lagi.' };
  }
  if (kesalahan instanceof ApiError) {
    if (kesalahan.status < 500) {
      return {
        judul: 'Order ditolak server',
        isi: 'Periksa isinya, lalu coba lagi.',
      };
    }
    return {
      judul: 'Gagal membuat order',
      isi: 'Server sedang bermasalah. Coba lagi sebentar lagi.',
    };
  }
  return {
    judul: 'Gagal terhubung ke server',
    isi: 'Coba kirim lagi. Kalau ordernya ternyata sudah masuk, tidak akan dibuat dua kali.',
  };
}

export interface OrderCreateScreenProps {
  /** Dipanggil saat layar ditutup dari kepala layar. */
  onBack: () => void;
  /** Dipanggil saat order berhasil dibuat, dengan id order. */
  onCreateSuccess: (orderId: string) => void;
}

export function OrderCreateScreen({
  onBack,
  onCreateSuccess,
}: OrderCreateScreenProps): React.JSX.Element {
  const { colors } = useTheme();
  const statusJaringan = useNetworkStatus();
  const kurangiGerak = useReducedMotion();
  const [isian, setIsian] = useState<IsianOrder>(ISIAN_AWAL);
  const [disentuh, setDisentuh] = useState<ReadonlySet<KolomWajib>>(
    () => new Set<KolomWajib>(),
  );
  const [dikirim, setDikirim] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [sukses, setSukses] = useState(false);
  const [jumlahGagal, setJumlahGagal] = useState(0);
  const [banner, setBanner] = useState<IsiBanner | null>(null);

  // Pengaman supaya layar yang sudah dibongkar tidak mengubah state.
  const masihHidup = useRef(true);
  // Pengaman kirim ganda, jadi mengetuk dua kali tidak membuat dua order.
  const sedangKirimRef = useRef(false);
  // Satu layar satu id order, dipakai lagi di kiriman ulang supaya server tidak
  // membuat order kedua.
  const [idOrder] = useState(() => reactNativeUUID.v4());
  // True sesudah ada kiriman yang gagal. Ordernya bisa saja sudah tersimpan.
  const pernahGagal = useRef(false);
  // Timer pemindah ke status order, dibersihkan kalau layar dibongkar.
  const timerSukses = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Letak tiap baris form, dipakai untuk menggulir ke baris yang bermasalah.
  const letakBaris = useRef<Record<number, number>>({});

  const refHp = useRef<TextInput>(null);
  const refAlamat = useRef<TextInput>(null);
  const refKota = useRef<TextInput>(null);
  const refKodePos = useRef<TextInput>(null);
  const refBarang = useRef<TextInput>(null);
  const refJumlah = useRef<TextInput>(null);
  const refHarga = useRef<TextInput>(null);
  const refCatatan = useRef<TextInput>(null);
  const refGulir = useRef<ScrollView>(null);

  useEffect(() => {
    return () => {
      masihHidup.current = false;
      if (timerSukses.current !== null) {
        clearTimeout(timerSukses.current);
        timerSukses.current = null;
      }
    };
  }, []);

  // Titik antar dari GPS customer. Alur izin dan langganan posisi ada di
  // hook, layar cuma memakai hasilnya.
  const { posisi, fase, cobaLagi } = useTitikAntar();

  const galat = periksaIsian(isian);

  const tampilan = (nama: KolomWajib): TampilanKolom =>
    tampilanKolom({
      pesan: galat[nama],
      isi: isian[nama],
      disentuh: disentuh.has(nama),
      dikirim,
      adaTandaBenar: false,
    });

  const ubah = (sebagian: Partial<IsianOrder>): void => {
    setIsian((lama) => ({ ...lama, ...sebagian }));
    setBanner(null);
  };

  const tandaiDisentuh = (nama: KolomWajib): void => {
    setDisentuh((lama) => {
      if (lama.has(nama)) {
        return lama;
      }
      const baru = new Set<KolomWajib>(lama);
      baru.add(nama);
      return baru;
    });
  };

  const catatLetak = (baris: number, letak: number): void => {
    letakBaris.current[baris] = letak;
  };

  /**
   * Gulir ke baris form yang paling atas di antara yang bermasalah.
   *
   * Titik antar ikut dihitung di tempatnya, jadi galat titik antar membuat
   * layar menggulir ke kotak titik antar, bukan ke kolom paling bawah.
   */
  const gulirKeBarisBermasalah = (): void => {
    const baris: number[] = [];
    for (const nama of KOLOM_WAJIB) {
      if (galat[nama] !== null) {
        baris.push(barisKolom(nama));
      }
    }
    if (posisi === null) {
      baris.push(BARIS_TITIK_ANTAR);
    }
    if (baris.length === 0) {
      return;
    }
    const letak = letakBaris.current[Math.min(...baris)];
    if (letak === undefined) {
      return;
    }
    refGulir.current?.scrollTo({
      y: Math.max(0, letak - space[4]),
      animated: !kurangiGerak,
    });
  };

  const kirim = async (): Promise<void> => {
    if (sedangKirimRef.current || sukses) {
      return;
    }
    Keyboard.dismiss();
    setDikirim(true);
    setBanner(null);

    const adaGalat = Object.values(galat).some((pesan) => pesan !== null);
    if (adaGalat || posisi === null) {
      setJumlahGagal((jumlah) => jumlah + 1);
      hapticError();
      gulirKeBarisBermasalah();
      return;
    }

    sedangKirimRef.current = true;
    setSedangKirim(true);

    try {
      const kiriman = susunInput(isian, posisi, `item-${Date.now()}`);
      const order = await createOrder({ id: idOrder, ...kiriman });
      if (!masihHidup.current) {
        return;
      }
      if (pernahGagal.current && !isiOrderSama(order, kiriman)) {
        // Yang tersimpan kiriman sebelumnya, sebelum isiannya diubah.
        setBanner({
          judul: 'Order sebelumnya sudah masuk',
          isi: 'Perubahan terakhir tidak ikut tersimpan. Buka ordernya untuk melihat isinya.',
          idOrderLama: order.id,
        });
        return;
      }
      setSukses(true);
      timerSukses.current = setTimeout(() => {
        timerSukses.current = null;
        if (!masihHidup.current) {
          return;
        }
        onCreateSuccess(order.id);
      }, TAHAN_SUKSES);
    } catch (kesalahan) {
      pernahGagal.current = true;
      if (!masihHidup.current) {
        return;
      }
      setBanner(bannerDari(kesalahan));
      hapticError();
    } finally {
      sedangKirimRef.current = false;
      if (masihHidup.current) {
        setSedangKirim(false);
      }
    }
  };

  const editable = !sedangKirim && !sukses;
  const matiJaringan = statusJaringan !== 'online' && !sedangKirim && !sukses;
  const galatTitikAntar =
    dikirim && posisi === null ? PESAN_TITIK_ANTAR : undefined;

  const gayaTotal: TextStyle & { lineHeight: number } = {
    ...type.amountLg,
    color: colors.text,
  };

  const idOrderLama = banner?.idOrderLama;

  const bilahBawah = (
    <>
      {banner ? (
        <Banner
          tone={idOrderLama === undefined ? 'danger' : 'info'}
          icon={idOrderLama === undefined ? 'error' : 'info'}
          title={banner.judul}
          body={banner.isi}
          actions={
            idOrderLama === undefined
              ? undefined
              : [{ label: 'Lihat order', onPress: () => onCreateSuccess(idOrderLama) }]
          }
        />
      ) : null}
      <View testID="baris-total" style={styles.barisTotal}>
        <Text style={[styles.teksTotal, { color: colors.textMuted }]}>
          Total, bayar tunai ke driver
        </Text>
        <RollingNumber value={totalOrder(isian)} format={formatTotal} style={gayaTotal} />
      </View>
      <Button
        testID="order-kirim"
        title="Buat Order"
        onPress={() => {
          void kirim();
        }}
        variant="primary"
        size="lg"
        loading={sedangKirim}
        success={sukses}
        disabled={matiJaringan}
        helpText={
          matiJaringan ? 'Butuh koneksi internet untuk membuat order' : undefined
        }
      />
    </>
  );

  return (
    <ScreenFrame
      peran="customer"
      latar="surface"
      connection={{
        status: statusJaringan,
        pendingCount: 0,
        failedCount: 0,
      }}
      header={
        <AppBar
          title="Buat order"
          ikonKembali="close"
          onBack={() => {
            if (sedangKirim || sukses) {
              return;
            }
            onBack();
          }}
        />
      }
      bottomBar={bilahBawah}
      jedaNaikBilahBawah={260}
    >
      <ScrollView
        ref={refGulir}
        testID="gulir-form"
        style={styles.gulir}
        contentContainerStyle={styles.isi}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
      >
        <BarisForm indeks={0} onLetak={catatLetak}>
          <Text
            accessibilityRole="header"
            style={[styles.judul, { color: colors.textMuted }]}
          >
            Penerima
          </Text>
        </BarisForm>
        <BarisForm indeks={1} onLetak={catatLetak}>
          <TextField
            testID="order-nama"
            label="Nama penerima"
            value={isian.nama}
            onChangeText={(teks) => ubah({ nama: teks })}
            onBlur={() => tandaiDisentuh('nama')}
            ukuran="card"
            editable={editable}
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            returnKeyType="next"
            blurOnSubmit={false}
            error={tampilan('nama').galat}
            submitCount={jumlahGagal}
            onSubmitEditing={() => {
              refHp.current?.focus();
            }}
          />
        </BarisForm>
        <BarisForm indeks={2} onLetak={catatLetak}>
          <TextField
            ref={refHp}
            testID="order-hp"
            label="Nomor HP"
            value={isian.hp}
            onChangeText={(teks) => ubah({ hp: teks })}
            onBlur={() => tandaiDisentuh('hp')}
            ukuran="card"
            editable={editable}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="next"
            blurOnSubmit={false}
            error={tampilan('hp').galat}
            submitCount={jumlahGagal}
            onSubmitEditing={() => {
              refAlamat.current?.focus();
            }}
          />
        </BarisForm>
        <BarisForm indeks={3} onLetak={catatLetak}>
          <TextField
            ref={refAlamat}
            testID="order-alamat"
            label="Alamat"
            value={isian.alamat}
            onChangeText={(teks) => ubah({ alamat: teks })}
            onBlur={() => tandaiDisentuh('alamat')}
            ukuran="card"
            editable={editable}
            autoComplete="street-address"
            textContentType="fullStreetAddress"
            returnKeyType="next"
            blurOnSubmit={false}
            error={tampilan('alamat').galat}
            submitCount={jumlahGagal}
            onSubmitEditing={() => {
              refKota.current?.focus();
            }}
          />
        </BarisForm>
        <BarisForm indeks={4} onLetak={catatLetak}>
          <View style={styles.barisDua}>
            <View style={styles.kolom}>
              <TextField
                ref={refKota}
                testID="order-kota"
                label="Kota"
                value={isian.kota}
                onChangeText={(teks) => ubah({ kota: teks })}
                onBlur={() => tandaiDisentuh('kota')}
                ukuran="card"
                editable={editable}
                autoComplete="postal-address-locality"
                textContentType="addressCity"
                autoCapitalize="words"
                returnKeyType="next"
                blurOnSubmit={false}
                error={tampilan('kota').galat}
                submitCount={jumlahGagal}
                onSubmitEditing={() => {
                  refKodePos.current?.focus();
                }}
              />
            </View>
            <View style={styles.kolom}>
              <TextField
                ref={refKodePos}
                testID="order-kode-pos"
                label="Kode pos"
                value={isian.kodePos}
                onChangeText={(teks) =>
                  ubah({ kodePos: hanyaAngka(teks, MAKS_KODE_POS) })
                }
                onBlur={() => tandaiDisentuh('kodePos')}
                ukuran="card"
                editable={editable}
                keyboardType="number-pad"
                autoComplete="postal-code"
                textContentType="postalCode"
                returnKeyType="next"
                blurOnSubmit={false}
                error={tampilan('kodePos').galat}
                submitCount={jumlahGagal}
                onSubmitEditing={() => {
                  refBarang.current?.focus();
                }}
              />
            </View>
          </View>
        </BarisForm>
        <BarisForm indeks={5} onLetak={catatLetak}>
          <KotakTitikAntar
            posisi={posisi}
            fase={fase}
            galat={galatTitikAntar}
            submitCount={jumlahGagal}
            onCobaLagi={cobaLagi}
          />
        </BarisForm>
        <BarisForm indeks={6} onLetak={catatLetak}>
          <Text
            accessibilityRole="header"
            style={[styles.judul, styles.judulBarang, { color: colors.textMuted }]}
          >
            Barang
          </Text>
        </BarisForm>
        <BarisForm indeks={7} onLetak={catatLetak}>
          <TextField
            ref={refBarang}
            testID="order-barang"
            label="Nama barang"
            value={isian.barang}
            onChangeText={(teks) => ubah({ barang: teks })}
            onBlur={() => tandaiDisentuh('barang')}
            ukuran="card"
            editable={editable}
            autoComplete="off"
            textContentType="none"
            returnKeyType="next"
            blurOnSubmit={false}
            error={tampilan('barang').galat}
            submitCount={jumlahGagal}
            onSubmitEditing={() => {
              refJumlah.current?.focus();
            }}
          />
        </BarisForm>
        <BarisForm indeks={8} onLetak={catatLetak}>
          <View style={styles.barisDua}>
            <View style={styles.kolom}>
              <TextField
                ref={refJumlah}
                testID="order-jumlah"
                label="Jumlah"
                value={isian.jumlah}
                onChangeText={(teks) =>
                  ubah({ jumlah: bacaBilangan(teks, MAKS_JUMLAH) })
                }
                onBlur={() => tandaiDisentuh('jumlah')}
                ukuran="card"
                editable={editable}
                keyboardType="number-pad"
                autoComplete="off"
                textContentType="none"
                returnKeyType="next"
                blurOnSubmit={false}
                error={tampilan('jumlah').galat}
                submitCount={jumlahGagal}
                onSubmitEditing={() => {
                  refHarga.current?.focus();
                }}
              />
            </View>
            <View style={styles.kolom}>
              <TextField
                ref={refHarga}
                testID="order-harga"
                label="Harga satuan"
                value={formatRibuan(isian.harga)}
                onChangeText={(teks) =>
                  ubah({ harga: bacaBilangan(teks, MAKS_HARGA) })
                }
                onBlur={() => tandaiDisentuh('harga')}
                ukuran="card"
                editable={editable}
                keyboardType="number-pad"
                prefix="Rp"
                autoComplete="off"
                textContentType="none"
                returnKeyType="next"
                blurOnSubmit={false}
                error={tampilan('harga').galat}
                submitCount={jumlahGagal}
                onSubmitEditing={() => {
                  refCatatan.current?.focus();
                }}
              />
            </View>
          </View>
        </BarisForm>
        <BarisForm indeks={9} onLetak={catatLetak}>
          <TextField
            ref={refCatatan}
            testID="order-catatan"
            label="Catatan"
            placeholder="Contoh: titip di pos satpam"
            value={isian.catatan}
            onChangeText={(teks) => ubah({ catatan: teks })}
            ukuran="card"
            editable={editable}
            optional
            multiline
            autoComplete="off"
            textContentType="none"
            returnKeyType="done"
            blurOnSubmit
            submitCount={jumlahGagal}
          />
        </BarisForm>
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  gulir: {
    flex: 1,
  },
  isi: {
    paddingTop: space[4],
    paddingHorizontal: space[5],
    paddingBottom: space[6],
    gap: 14,
  },
  judul: {
    ...type.bodySmMedium,
  },
  judulBarang: {
    paddingTop: space[2],
  },
  barisDua: {
    flexDirection: 'row',
    gap: space[3],
    alignItems: 'flex-start',
  },
  kolom: {
    flex: 1,
  },
  barisTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  teksTotal: {
    ...type.bodySm,
    flexShrink: 1,
  },
});
