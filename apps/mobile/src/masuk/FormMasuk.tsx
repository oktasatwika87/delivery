/**
 * Formulir Masuk.
 *
 * Isinya dua kolom, tombol kirim, dan tautan ke Daftar. Galat kolom
 * baru muncul setelah kolomnya ditinggalkan atau formulir dikirim, supaya
 * orang tidak dikejutkan galat sebelum sempat mengetik.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, type TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import {
  bersihkanNomorHp,
  cekKataSandi,
  cekWajibIsi,
  tampilanKolom,
} from '../aturanIsian';
import { hapticError } from '../haptics';
import { database } from '../db';
import { InvalidCredentialsError, login } from '../sync/client';
import { startLocalSession, unsentDataBlockMessage } from '../sync/localData';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { BarisPindah, GALAT_JARINGAN, masukAnak, type ArahMasuk } from './bagianForm';

/** Pesan galat kolom nomor HP. */
const HP_WAJIB = 'Nomor HP wajib diisi';

export interface FormMasukProps {
  arahMasuk: ArahMasuk;
  /** Tampilkan banner sesi berakhir. */
  bannerSesi: boolean;
  onTutupBannerSesi: () => void;
  /** Dipanggil sekali sesudah masuk berhasil dan sesi lokal dimulai. */
  onBerhasil: () => void;
  onKeDaftar: () => void;
  /**
   * Dipanggil saat keadaan tenang berubah, juga sekali saat dipasang. Tenang =
   * tidak ada kolom yang difokus, semua kolom kosong, tidak sedang kirim, dan
   * belum berhasil.
   */
  onTenangBerubah: (tenang: boolean) => void;
  /** Inset bawah layar, ditambahkan ke padding bawah. */
  insetBawah: number;
  /**
   * Jeda anak form muncul.
   *
   * Form dipasang sejak awal pembuka, jadi anaknya menunggu sampai lembarnya
   * naik.
   */
  jedaMuncul?: number;
}

/**
 * Formulir Masuk.
 */
export function FormMasuk({
  arahMasuk,
  bannerSesi,
  onTutupBannerSesi,
  onBerhasil,
  onKeDaftar,
  onTenangBerubah,
  insetBawah,
  jedaMuncul,
}: FormMasukProps): React.JSX.Element {
  const { colors } = useTheme();
  const [hp, setHp] = useState('');
  const [sandi, setSandi] = useState('');
  const [disentuhHp, setDisentuhHp] = useState(false);
  const [disentuhSandi, setDisentuhSandi] = useState(false);
  const [fokusHp, setFokusHp] = useState(false);
  const [fokusSandi, setFokusSandi] = useState(false);
  const [dikirim, setDikirim] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [berhasil, setBerhasil] = useState(false);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  const [jumlahGagal, setJumlahGagal] = useState(0);
  const [tampilSandi, setTampilSandi] = useState(false);
  const refSandi = useRef<TextInput>(null);

  const pesanHp = cekWajibIsi(hp, HP_WAJIB);
  const pesanSandi = cekKataSandi(sandi);
  const tampilanHp = tampilanKolom({
    pesan: pesanHp,
    isi: hp,
    disentuh: disentuhHp,
    dikirim,
    adaTandaBenar: false,
  });
  const tampilanSandi = tampilanKolom({
    pesan: pesanSandi,
    isi: sandi,
    disentuh: disentuhSandi,
    dikirim,
    adaTandaBenar: false,
  });

  const tenang =
    !fokusHp &&
    !fokusSandi &&
    hp === '' &&
    sandi === '' &&
    !sedangKirim &&
    !berhasil;

  const simpanTenang = useRef(onTenangBerubah);

  useEffect(() => {
    simpanTenang.current = onTenangBerubah;
  }, [onTenangBerubah]);

  useEffect(() => {
    simpanTenang.current(tenang);
  }, [tenang]);

  const kirim = async (): Promise<void> => {
    if (sedangKirim || berhasil) {
      return;
    }
    Keyboard.dismiss();
    setDikirim(true);

    if (cekWajibIsi(hp, HP_WAJIB) !== null || cekKataSandi(sandi) !== null) {
      setJumlahGagal((jumlah) => jumlah + 1);
      hapticError();
      return;
    }

    setGalatKirim(null);
    setSedangKirim(true);

    try {
      const hasilMasuk = await login(bersihkanNomorHp(hp), sandi);
      const hasilSesi = await startLocalSession(
        hasilMasuk.token,
        hasilMasuk.user.id,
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
      if (galat instanceof InvalidCredentialsError) {
        setGalatKirim(galat.message);
      } else {
        setGalatKirim(GALAT_JARINGAN);
      }
      hapticError();
    } finally {
      setSedangKirim(false);
    }
  };

  return (
    <View style={[gaya.wadah, { paddingBottom: space[8] + insetBawah }]}>
      <Animated.View entering={masukAnak(arahMasuk, 0, jedaMuncul)}>
        <Text
          accessibilityRole="header"
          style={[gaya.judul, { color: colors.text }]}
        >
          Masuk
        </Text>
        {bannerSesi ? (
          <View style={gaya.banner}>
            <Banner
              tone="info"
              icon="logout"
              title="Sesi Anda berakhir"
              body={
                'Masuk lagi untuk melanjutkan. Data yang belum terkirim tetap ' +
                'tersimpan dan dikirim setelah Anda masuk dengan akun yang sama.'
              }
              onClose={onTutupBannerSesi}
            />
          </View>
        ) : null}
        {galatKirim !== null ? (
          <View style={gaya.banner}>
            <Banner tone="danger" icon="error" body={galatKirim} />
          </View>
        ) : null}
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 1, jedaMuncul)}>
        <TextField
          testID="masuk-hp"
          label="Nomor HP"
          placeholder="Contoh: 0812 3456 7890"
          value={hp}
          onChangeText={setHp}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          blurOnSubmit={false}
          error={tampilanHp.galat}
          valid={tampilanHp.benar}
          submitCount={jumlahGagal}
          onFocus={() => setFokusHp(true)}
          onBlur={() => {
            setFokusHp(false);
            setDisentuhHp(true);
          }}
          onSubmitEditing={() => {
            refSandi.current?.focus();
          }}
        />
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 2, jedaMuncul)}>
        <TextField
          ref={refSandi}
          testID="masuk-sandi"
          label="Kata sandi"
          placeholder="Kata sandi Anda"
          value={sandi}
          onChangeText={setSandi}
          secureTextEntry={!tampilSandi}
          autoComplete="password"
          textContentType="password"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          error={tampilanSandi.galat}
          valid={tampilanSandi.benar}
          submitCount={jumlahGagal}
          onFocus={() => setFokusSandi(true)}
          onBlur={() => {
            setFokusSandi(false);
            setDisentuhSandi(true);
          }}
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

      <Animated.View entering={masukAnak(arahMasuk, 3, jedaMuncul)} style={gaya.tombol}>
        <Button
          testID="masuk-kirim"
          title="Masuk"
          onPress={() => {
            void kirim();
          }}
          variant="primary"
          size="lg"
          loading={sedangKirim}
          success={berhasil}
        />
      </Animated.View>

      <Animated.View entering={masukAnak(arahMasuk, 4, jedaMuncul)} style={gaya.baris}>
        <BarisPindah
          teks="Belum punya akun?"
          aksi="Daftar"
          onPress={onKeDaftar}
          nonaktif={sedangKirim || berhasil}
          testID="ke-daftar"
        />
      </Animated.View>
    </View>
  );
}

const gaya = StyleSheet.create({
  wadah: {
    paddingTop: space[4],
    paddingHorizontal: space[6],
    gap: space[4],
  },
  judul: {
    ...type.titleXl,
    marginBottom: space[1],
  },
  banner: {
    marginTop: space[3],
  },
  tombol: {
    marginTop: space[2],
  },
  baris: {
    marginTop: space[1],
  },
});
