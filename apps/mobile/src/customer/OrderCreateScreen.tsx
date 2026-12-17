/**
 * Layar buat order.
 *
 * Isinya kolom isian penerima dan barang, titik antar dari GPS, dan total
 * yang selalu tampil di bilah bawah. Order baru dibuat setelah semua kolom
 * benar dan titik antar sudah didapat.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TextInput, TextStyle } from 'react-native';

import { AppBar } from '../components/AppBar';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { ScreenFrame } from '../components/ScreenFrame';
import { TextField } from '../components/TextField';
import { RollingNumber } from '../components/motion/RollingNumber';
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
 * Lama centang success ditahan sebelum layar pindah ke status order.
 *
 * Centang digambar 320 milidetik, lalu ditunjukkan sebentar supaya pengguna
 * tahu ordernya sudah masuk.
 */
const TAHAN_SUKSES = 520;

/** Isi banner galat kirim. */
interface IsiBanner {
  judul: string;
  isi: string;
}

/** Cara total jadi teks. */
const formatTotal = (nilai: number): string => formatCurrency(nilai, 'IDR');

/**
 * Banner yang dipakai waktu order gagal dibuat.
 *
 * Jawaban server yang hilang di jalan tidak selalu berarti order gagal
 * disimpan, jadi pesan yang terakhir menyuruh pengguna cek dulu di Order
 * saya, siapa tahu ordernya sudah masuk.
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
    isi: 'Cek dulu di Order saya, siapa tahu ordernya sudah masuk.',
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
  // Timer pemindah ke status order, dibersihkan kalau layar dibongkar.
  const timerSukses = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refHp = useRef<TextInput>(null);
  const refAlamat = useRef<TextInput>(null);
  const refKota = useRef<TextInput>(null);
  const refKodePos = useRef<TextInput>(null);
  const refBarang = useRef<TextInput>(null);
  const refJumlah = useRef<TextInput>(null);
  const refHarga = useRef<TextInput>(null);
  const refCatatan = useRef<TextInput>(null);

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
      return;
    }

    sedangKirimRef.current = true;
    setSedangKirim(true);

    try {
      const order = await createOrder(
        susunInput(isian, posisi, `item-${Date.now()}`),
      );
      if (!masihHidup.current) {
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

  const bilahBawah = (
    <View>
      {banner ? (
        <Banner tone="danger" icon="error" title={banner.judul} body={banner.isi} />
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
    </View>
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
    >
      <ScrollView
        testID="gulir-form"
        style={styles.gulir}
        contentContainerStyle={styles.isi}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
      >
        <Text
          accessibilityRole="header"
          style={[styles.judul, { color: colors.textMuted }]}
        >
          Penerima
        </Text>
        <TextField
          testID="order-nama"
          label="Nama penerima"
          placeholder="Contoh: Budi Santoso"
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
        <TextField
          ref={refHp}
          testID="order-hp"
          label="Nomor HP"
          placeholder="Contoh: 0812 3456 7890"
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
        <TextField
          ref={refAlamat}
          testID="order-alamat"
          label="Alamat"
          placeholder="Contoh: Jl. Merdeka No. 1"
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
        <View style={styles.barisDua}>
          <View style={styles.kolom}>
            <TextField
              ref={refKota}
              testID="order-kota"
              label="Kota"
              placeholder="Contoh: Jakarta"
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
              placeholder="Contoh: 10110"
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
        <KotakTitikAntar
          posisi={posisi}
          fase={fase}
          galat={galatTitikAntar}
          submitCount={jumlahGagal}
          onCobaLagi={cobaLagi}
        />
        <Text
          accessibilityRole="header"
          style={[styles.judul, styles.judulBarang, { color: colors.textMuted }]}
        >
          Barang
        </Text>
        <TextField
          ref={refBarang}
          testID="order-barang"
          label="Nama barang"
          placeholder="Contoh: Nasi goreng"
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
        <View style={styles.barisDua}>
          <View style={styles.kolom}>
            <TextField
              ref={refJumlah}
              testID="order-jumlah"
              label="Jumlah"
              value={isian.jumlah}
              onChangeText={(teks) => ubah({ jumlah: bacaBilangan(teks, MAKS_JUMLAH) })}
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
              onChangeText={(teks) => ubah({ harga: bacaBilangan(teks, MAKS_HARGA) })}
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
