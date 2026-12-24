/**
 * Formulir Daftar.
 *
 * Isinya pilihan peran, tiga kolom isian, tombol kirim, dan tautan ke Masuk.
 * Galat kolom baru muncul setelah kolomnya ditinggalkan atau formulir dikirim,
 * supaya orang tidak dikejutkan galat sebelum sempat mengetik.
 */

import React, { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, type TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { UserRole } from '@delivery/shared';

import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { PilihanSegmen, type ItemSegmen } from '../components/PilihanSegmen';
import { TextField } from '../components/TextField';
import {
  bersihkanNomorHp,
  cekKataSandi,
  cekNomorHp,
  cekWajibIsi,
  tampilanKolom,
} from '../aturanIsian';
import { hapticError } from '../haptics';
import { database } from '../db';
import {
  InvalidCredentialsError,
  login,
  register,
  RegisterError,
  type LoginResponse,
  type RegisterRequest,
} from '../sync/client';
import {
  countUnsentData,
  startLocalSession,
  unsentDataBlockMessage,
} from '../sync/localData';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import {
  BarisPindah,
  GALAT_JARINGAN,
  masukAnak,
  type ArahMasuk,
} from './bagianForm';

/** Pesan galat kolom nama. */
const NAMA_WAJIB = 'Nama wajib diisi';

/** Pilihan peran yang bisa dipilih. */
const PILIHAN_PERAN: readonly [ItemSegmen<UserRole>, ItemSegmen<UserRole>] = [
  { key: UserRole.CUSTOMER, label: 'Customer', icon: 'person' },
  { key: UserRole.DRIVER, label: 'Driver', icon: 'two_wheeler' },
];

export interface FormDaftarProps {
  arahMasuk: ArahMasuk;
  /** Dipanggil sekali sesudah daftar berhasil dan sesi lokal dimulai. */
  onBerhasil: () => void;
  onKeMasuk: () => void;
  /** Inset bawah layar, ditambahkan ke padding bawah. */
  insetBawah: number;
}

/**
 * Formulir Daftar.
 */
export function FormDaftar({
  arahMasuk,
  onBerhasil,
  onKeMasuk,
  insetBawah,
}: FormDaftarProps): React.JSX.Element {
  const { colors } = useTheme();
  const [peran, setPeran] = useState<UserRole>(UserRole.CUSTOMER);
  const [nama, setNama] = useState('');
  const [hp, setHp] = useState('');
  const [sandi, setSandi] = useState('');
  const [disentuhNama, setDisentuhNama] = useState(false);
  const [disentuhHp, setDisentuhHp] = useState(false);
  const [disentuhSandi, setDisentuhSandi] = useState(false);
  const [dikirim, setDikirim] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [berhasil, setBerhasil] = useState(false);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  const [galatNomor, setGalatNomor] = useState<string | null>(null);
  const [jumlahGagal, setJumlahGagal] = useState(0);
  const [tampilSandi, setTampilSandi] = useState(false);
  const refHp = useRef<TextInput>(null);
  const refSandi = useRef<TextInput>(null);
  // Nomor yang kiriman daftarnya tidak dijawab server. Akunnya bisa saja
  // sudah jadi.
  const nomorBelumPasti = useRef<string | null>(null);

  const tampilanNama = tampilanKolom({
    pesan: cekWajibIsi(nama, NAMA_WAJIB),
    isi: nama,
    disentuh: disentuhNama,
    dikirim,
    adaTandaBenar: false,
  });
  // Galat nomor HP dari server menggantikan galat aturan, tapi hanya sampai
  // nomornya diubah lagi.
  const tampilanHp = tampilanKolom({
    pesan: galatNomor ?? cekNomorHp(hp),
    isi: hp,
    disentuh: disentuhHp,
    dikirim,
    adaTandaBenar: true,
  });
  const tampilanSandi = tampilanKolom({
    pesan: cekKataSandi(sandi),
    isi: sandi,
    disentuh: disentuhSandi,
    dikirim,
    adaTandaBenar: true,
  });

  /**
   * Daftar, atau masuk kalau akunnya ternyata sudah jadi di kiriman sebelumnya.
   *
   * Tanpa ini, pengguna yang jawabannya hilang di jalan akan ditolak dengan
   * pesan nomor sudah terdaftar, padahal itu akunnya sendiri. Kata sandi tetap
   * diperiksa server, jadi akun orang lain tidak bisa terbuka.
   */
  const daftarAtauMasuk = async (akun: RegisterRequest): Promise<LoginResponse> => {
    try {
      return await register(akun);
    } catch (galat) {
      const ditolak = galat instanceof RegisterError && galat.status < 500;
      if (!ditolak) {
        nomorBelumPasti.current = akun.phone;
        throw galat;
      }
      if (galat.status !== 409 || nomorBelumPasti.current !== akun.phone) {
        throw galat;
      }
      try {
        const hasilMasuk = await login(akun.phone, akun.password);
        if (hasilMasuk.user.role === akun.role) {
          return hasilMasuk;
        }
      } catch (galatMasuk) {
        if (!(galatMasuk instanceof InvalidCredentialsError)) {
          throw galatMasuk;
        }
      }
      throw galat;
    }
  };

  const kirim = async (): Promise<void> => {
    if (sedangKirim || berhasil) {
      return;
    }
    Keyboard.dismiss();
    setDikirim(true);

    if (
      cekWajibIsi(nama, NAMA_WAJIB) !== null ||
      cekNomorHp(hp) !== null ||
      cekKataSandi(sandi) !== null
    ) {
      setJumlahGagal((jumlah) => jumlah + 1);
      hapticError();
      return;
    }

    setGalatKirim(null);
    setSedangKirim(true);

    try {
      try {
        // Akun baru tidak boleh jadi pemilik data akun lama yang belum
        // terkirim, jadi dicek dulu sebelum daftar.
        const jumlahBelumTerkirim = await countUnsentData(database);
        if (jumlahBelumTerkirim > 0) {
          setGalatKirim(unsentDataBlockMessage(jumlahBelumTerkirim));
          hapticError();
          return;
        }
      } catch (galat) {
        console.warn('[FormDaftar] countUnsentData failed:', galat);
      }

      const hasilDaftar = await daftarAtauMasuk({
        phone: bersihkanNomorHp(hp),
        password: sandi,
        name: nama.trim(),
        role: peran,
      });
      const hasilSesi = await startLocalSession(
        hasilDaftar.token,
        hasilDaftar.user.id,
        database,
      );
      if (!hasilSesi.ok) {
        setGalatKirim(unsentDataBlockMessage(hasilSesi.unsentCount));
        hapticError();
        return;
      }
      setBerhasil(true);
      onBerhasil();
    } catch (galat) {
      if (galat instanceof RegisterError) {
        if (galat.status === 409) {
          // Nomor HP sudah dipakai akun lain, jadi galatnya tampil di kolom
          // nomor HP, bukan di banner.
          setGalatNomor(galat.message);
          setJumlahGagal((jumlah) => jumlah + 1);
        } else {
          setGalatKirim(galat.message);
        }
      } else {
        setGalatKirim(GALAT_JARINGAN);
      }
      hapticError();
    } finally {
      setSedangKirim(false);
    }
  };

  return (
    <View style={[gaya.wadah, { paddingBottom: 6 + insetBawah }]}>
      <Animated.View entering={masukAnak(arahMasuk, 0)}>
        <Text
          accessibilityRole="header"
          style={[gaya.judul, { color: colors.text }]}
        >
          Daftar
        </Text>
        {galatKirim !== null ? (
          <View style={gaya.banner}>
            <Banner tone="danger" icon="error" body={galatKirim} />
          </View>
        ) : null}
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 1)}>
        <PilihanSegmen
          testID="daftar-peran"
          label="Daftar sebagai"
          pilihan={PILIHAN_PERAN}
          nilai={peran}
          onPilih={setPeran}
          editable={!sedangKirim && !berhasil}
        />
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 2)}>
        <TextField
          testID="daftar-nama"
          label="Nama"
          placeholder="Nama Anda"
          value={nama}
          onChangeText={setNama}
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          returnKeyType="next"
          blurOnSubmit={false}
          error={tampilanNama.galat}
          valid={tampilanNama.benar}
          submitCount={jumlahGagal}
          onBlur={() => setDisentuhNama(true)}
          onSubmitEditing={() => {
            refHp.current?.focus();
          }}
        />
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 3)}>
        <TextField
          ref={refHp}
          testID="daftar-hp"
          label="Nomor HP"
          placeholder="Contoh: 0812 3456 7890"
          value={hp}
          onChangeText={(teks) => {
            setHp(teks);
            setGalatNomor(null);
          }}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          blurOnSubmit={false}
          error={tampilanHp.galat}
          valid={tampilanHp.benar}
          submitCount={jumlahGagal}
          onBlur={() => setDisentuhHp(true)}
          onSubmitEditing={() => {
            refSandi.current?.focus();
          }}
        />
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 4)}>
        <TextField
          ref={refSandi}
          testID="daftar-sandi"
          label="Kata sandi"
          placeholder="Minimal 8 karakter"
          value={sandi}
          onChangeText={setSandi}
          secureTextEntry={!tampilSandi}
          autoComplete="password-new"
          textContentType="newPassword"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          error={tampilanSandi.galat}
          valid={tampilanSandi.benar}
          submitCount={jumlahGagal}
          onBlur={() => setDisentuhSandi(true)}
          onSubmitEditing={() => {
            void kirim();
          }}
          rightIcon={{
            name: tampilSandi ? 'visibility_off' : 'visibility',
            accessibilityLabel: tampilSandi
              ? 'Sembunyikan kata sandi'
              : 'Tampilkan kata sandi',
            onPress: () => setTampilSandi((tampil) => !tampil),
          }}
        />
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 5)} style={gaya.tombol}>
        <Button
          testID="daftar-kirim"
          title="Daftar"
          onPress={() => {
            void kirim();
          }}
          variant="primary"
          size="lg"
          loading={sedangKirim}
          success={berhasil}
        />
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 6)}>
        <BarisPindah
          teks="Sudah punya akun?"
          aksi="Masuk"
          onPress={onKeMasuk}
          nonaktif={sedangKirim || berhasil}
          testID="ke-masuk"
        />
      </Animated.View>
    </View>
  );
}

const gaya = StyleSheet.create({
  wadah: {
    paddingTop: 6,
    paddingHorizontal: space[6],
    gap: space[3],
  },
  judul: {
    ...type.titleXl,
  },
  banner: {
    marginTop: space[3],
  },
  tombol: {
    marginTop: space[1],
  },
});
