/**
 * Tes lembar konfirmasi keluar untuk driver.
 */

import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { Button } from '../components/Button';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { LembarKeluar, teksKeluar, useLembarKeluar } from './LembarKeluar';
import type { UseLembarKeluarOpsi } from './LembarKeluar';

/** Pesan yang dipakai kalau jumlah data tertunda tidak diketahui. */
const TEKS_INTERNET = 'Untuk masuk lagi nanti, HP perlu tersambung ke internet.';

/**
 * Komponen uji yang memanggil `useLembarKeluar` lalu merender lembarnya.
 *
 * Tes mengetuk tombol Buka lembar, sama seperti driver mengetuk tombol
 * keluar.
 */
function UjiLembar({
  aktif,
  hitungTertunda,
  akhiriSesi,
  hapusDataLokal,
}: UseLembarKeluarOpsi): React.JSX.Element {
  const { buka, lembar } = useLembarKeluar({
    aktif,
    hitungTertunda,
    akhiriSesi,
    hapusDataLokal,
  });
  return (
    <>
      <Pressable accessibilityLabel="Buka lembar" onPress={buka}>
        <Text>Buka lembar</Text>
      </Pressable>
      <LembarKeluar {...lembar} />
    </>
  );
}

/** Pasang komponen uji dengan ketergantungan yang sudah ditentukan. */
function renderUji(opsi: UseLembarKeluarOpsi) {
  return render(<UjiLembar {...opsi} />);
}

/** Ambil tombol lembar yang judulnya sama. */
function tombolLembar(
  hasil: ReturnType<typeof renderUji>,
  judul: string,
) {
  return hasil.UNSAFE_getAllByType(Button).find(
    (tombol) => tombol.props.title === judul,
  );
}

describe('lembar konfirmasi keluar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('teks keluar menyebut jumlah data yang belum terkirim', () => {
    const pesan =
      'Masih ada 2 data yang belum terkirim. '
      + 'Data itu tetap di HP ini dan terkirim sesudah kamu masuk lagi dengan akun ini.';
    expect(teksKeluar(2)).toBe(pesan);
    expect(teksKeluar(0)).toBe(TEKS_INTERNET);
    expect(teksKeluar(null)).toBe(TEKS_INTERNET);
  });

  test('buka lembar menampilkan judul, isi data tertunda, dan tombol Ya', async () => {
    const hitungTertunda = jest.fn().mockResolvedValue(2);
    const hasil = renderUji({
      aktif: true,
      hitungTertunda,
      akhiriSesi: jest.fn(),
      hapusDataLokal: jest.fn(),
    });

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });

    expect(hasil.getByText('Keluar dari akun?')).toBeTruthy();
    expect(
      hasil.getByText(
        'Masih ada 2 data yang belum terkirim. '
        + 'Data itu tetap di HP ini dan terkirim '
        + 'sesudah kamu masuk lagi dengan akun ini.',
      ),
    ).toBeTruthy();

    const tombolYa = tombolLembar(hasil, 'Ya, keluar');
    expect(tombolYa).toBeTruthy();
    expect(tombolYa?.props.variant).toBe('dangerFill');

    const lembar = hasil.UNSAFE_getAllByType(ConfirmSheet)[0];
    expect(lembar.props.adegan).toBe('lepasHelm');
    expect(lembar.props.peran).toBe('driver');
  });

  test('Ya mengakhiri sesi lalu menghapus data lokal kalau tidak ada yang tertunda', async () => {
    const hitungTertunda = jest
      .fn()
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(0);
    const akhiriSesi = jest.fn();
    const hapusDataLokal = jest.fn().mockResolvedValue(undefined);
    const hasil = renderUji({
      aktif: true,
      hitungTertunda,
      akhiriSesi,
      hapusDataLokal,
    });

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });
    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Ya, keluar'));
    });

    expect(akhiriSesi).toHaveBeenCalledTimes(1);
    expect(hitungTertunda).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(hapusDataLokal).toHaveBeenCalledTimes(1);
    });
  });

  test('Ya tidak menghapus data lokal kalau masih ada yang tertunda', async () => {
    const hitungTertunda = jest
      .fn()
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(3);
    const akhiriSesi = jest.fn();
    const hapusDataLokal = jest.fn().mockResolvedValue(undefined);
    const hasil = renderUji({
      aktif: true,
      hitungTertunda,
      akhiriSesi,
      hapusDataLokal,
    });

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });
    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Ya, keluar'));
    });

    expect(akhiriSesi).toHaveBeenCalledTimes(1);
    expect(hitungTertunda).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(hitungTertunda).toHaveBeenCalledTimes(2);
    });
    expect(hapusDataLokal).not.toHaveBeenCalled();
  });

  test('Ya tidak menghapus data lokal kalau hitungan gagal', async () => {
    const galat = new Error('hitungan gagal');
    const hitungTertunda = jest
      .fn()
      .mockResolvedValueOnce(2)
      .mockRejectedValueOnce(galat);
    const akhiriSesi = jest.fn();
    const hapusDataLokal = jest.fn().mockResolvedValue(undefined);
    const konsol = jest.spyOn(console, 'error').mockImplementation(() => {});
    const hasil = renderUji({
      aktif: true,
      hitungTertunda,
      akhiriSesi,
      hapusDataLokal,
    });

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });
    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Ya, keluar'));
    });

    await waitFor(() => {
      expect(konsol).toHaveBeenCalled();
    });
    expect(akhiriSesi).toHaveBeenCalledTimes(1);
    expect(hapusDataLokal).not.toHaveBeenCalled();
  });

  test('sesi baru diakhiri setelah lembar selesai keluar', async () => {
    // withTiming tidak langsung memanggil pemanggil selesai, jadi lembar
    // masih buka sampai pemanggilnya dipanggil sendiri.
    const pemanggilSelesai: Array<(selesai?: boolean) => void> = [];
    jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir, _konfigurasi, pemanggil) => {
        if (pemanggil) pemanggilSelesai.push(pemanggil);
        return nilaiAkhir;
      });

    const hitungTertunda = jest.fn().mockResolvedValue(0);
    const akhiriSesi = jest.fn();
    const hapusDataLokal = jest.fn().mockResolvedValue(undefined);
    const hasil = renderUji({
      aktif: true,
      hitungTertunda,
      akhiriSesi,
      hapusDataLokal,
    });

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });
    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Ya, keluar'));
    });

    // Lembar masih keluar, jadi sesi belum diakhiri.
    expect(akhiriSesi).not.toHaveBeenCalled();

    await act(async () => {
      pemanggilSelesai.forEach((panggil) => panggil(true));
    });

    expect(akhiriSesi).toHaveBeenCalledTimes(1);
  });

  test('Tidak tidak mengakhiri sesi dan tidak menghapus data lokal', async () => {
    const hitungTertunda = jest.fn().mockResolvedValue(0);
    const akhiriSesi = jest.fn();
    const hapusDataLokal = jest.fn().mockResolvedValue(undefined);
    const hasil = renderUji({
      aktif: true,
      hitungTertunda,
      akhiriSesi,
      hapusDataLokal,
    });

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });
    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Tidak'));
    });

    expect(akhiriSesi).not.toHaveBeenCalled();
    expect(hapusDataLokal).not.toHaveBeenCalled();
  });

  test('hitungan pertama gagal, lembar tetap tampil dengan pesan internet', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const hitungTertunda = jest.fn().mockRejectedValue(new Error('gagal'));
    const hasil = renderUji({
      aktif: true,
      hitungTertunda,
      akhiriSesi: jest.fn(),
      hapusDataLokal: jest.fn(),
    });

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });

    expect(hasil.getByText('Keluar dari akun?')).toBeTruthy();
    await waitFor(() => {
      expect(hasil.getByText(TEKS_INTERNET)).toBeTruthy();
    });
  });

  test('driver tidak aktif, lembar ditutup dan tidak muncul lagi tanpa buka', async () => {
    const hitungTertunda = jest.fn().mockResolvedValue(0);
    const opsi: UseLembarKeluarOpsi = {
      aktif: true,
      hitungTertunda,
      akhiriSesi: jest.fn(),
      hapusDataLokal: jest.fn(),
    };
    const hasil = renderUji(opsi);

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });
    expect(hasil.getByText('Keluar dari akun?')).toBeTruthy();

    hasil.rerender(<UjiLembar {...opsi} aktif={false} />);
    expect(hasil.queryByText('Keluar dari akun?')).toBeNull();

    hasil.rerender(<UjiLembar {...opsi} />);
    expect(hasil.queryByText('Keluar dari akun?')).toBeNull();
  });

  test('hitungan yang selesai setelah driver tidak aktif tidak membuka lembar', async () => {
    let selesaikan: (jumlah: number) => void = () => {};
    const hitungTertunda = jest.fn(
      () =>
        new Promise<number>((selesai) => {
          selesaikan = selesai;
        }),
    );
    const opsi: UseLembarKeluarOpsi = {
      aktif: true,
      hitungTertunda,
      akhiriSesi: jest.fn(),
      hapusDataLokal: jest.fn(),
    };
    const hasil = renderUji(opsi);

    await act(async () => {
      fireEvent.press(hasil.getByLabelText('Buka lembar'));
    });
    expect(hasil.queryByText('Keluar dari akun?')).toBeNull();

    hasil.rerender(<UjiLembar {...opsi} aktif={false} />);
    await act(async () => {
      selesaikan(2);
    });

    expect(hasil.queryByText('Keluar dari akun?')).toBeNull();
  });
});
