/**
 * Tes bagian form layar Masuk dan Daftar.
 *
 * Yang diuji: cara anak form muncul untuk tiap arah, dan baris tautan
 * untuk pindah halaman.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { BarisPindah, masukAnak } from './bagianForm';
import * as presets from '../components/motion/presets';

describe('masukAnak', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('arah bawah memakai preset dari bawah dengan jeda yang benar', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');
    const kanan = jest.spyOn(presets, 'masukDariKanan');
    const kiri = jest.spyOn(presets, 'masukDariKiri');

    masukAnak('bawah', 0);
    masukAnak('bawah', 2);

    expect(bawah).toHaveBeenNthCalledWith(1, 380);
    expect(bawah).toHaveBeenNthCalledWith(2, 480);
    expect(kanan).not.toHaveBeenCalled();
    expect(kiri).not.toHaveBeenCalled();
  });

  it('arah kanan memakai preset dari kanan dengan jeda yang benar', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');
    const kanan = jest.spyOn(presets, 'masukDariKanan');
    const kiri = jest.spyOn(presets, 'masukDariKiri');

    masukAnak('kanan', 0);
    masukAnak('kanan', 2);

    expect(kanan).toHaveBeenNthCalledWith(1, 200);
    expect(kanan).toHaveBeenNthCalledWith(2, 300);
    expect(bawah).not.toHaveBeenCalled();
    expect(kiri).not.toHaveBeenCalled();
  });

  it('arah kiri memakai preset dari kiri dengan jeda yang benar', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');
    const kanan = jest.spyOn(presets, 'masukDariKanan');
    const kiri = jest.spyOn(presets, 'masukDariKiri');

    masukAnak('kiri', 0);
    masukAnak('kiri', 2);

    expect(kiri).toHaveBeenNthCalledWith(1, 200);
    expect(kiri).toHaveBeenNthCalledWith(2, 300);
    expect(bawah).not.toHaveBeenCalled();
    expect(kanan).not.toHaveBeenCalled();
  });

  it('arah bawah bisa memakai jeda sendiri', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');
    const kiri = jest.spyOn(presets, 'masukDariKiri');

    masukAnak('bawah', 2, 3380);
    masukAnak('kiri', 0, 3380);

    expect(bawah).toHaveBeenNthCalledWith(1, 3480);
    expect(kiri).toHaveBeenNthCalledWith(1, 200);
  });

  it('arah diam tidak memanggil preset apa pun', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');
    const kanan = jest.spyOn(presets, 'masukDariKanan');
    const kiri = jest.spyOn(presets, 'masukDariKiri');

    expect(masukAnak('diam', 0)).toBeUndefined();
    expect(masukAnak('diam', 4)).toBeUndefined();
    expect(bawah).not.toHaveBeenCalled();
    expect(kanan).not.toHaveBeenCalled();
    expect(kiri).not.toHaveBeenCalled();
  });
});

describe('BarisPindah', () => {
  it('teks dan aksinya tampil', () => {
    const pohon = render(
      <BarisPindah
        teks="Belum punya akun?"
        aksi="Daftar"
        onPress={jest.fn()}
        nonaktif={false}
        testID="ke-daftar"
      />,
    );

    expect(pohon.getByText('Belum punya akun?')).toBeTruthy();
    expect(pohon.getByText('Daftar')).toBeTruthy();
  });

  it('menekan aksi memanggil onPress', () => {
    const onPress = jest.fn();
    const pohon = render(
      <BarisPindah
        teks="Belum punya akun?"
        aksi="Daftar"
        onPress={onPress}
        nonaktif={false}
        testID="ke-daftar"
      />,
    );

    fireEvent.press(pohon.getByTestId('ke-daftar'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('kalau nonaktif tombolnya mati dan onPress tidak dipanggil', () => {
    const onPress = jest.fn();
    const pohon = render(
      <BarisPindah
        teks="Belum punya akun?"
        aksi="Daftar"
        onPress={onPress}
        nonaktif={true}
        testID="ke-daftar"
      />,
    );

    const tombol = pohon.getByTestId('ke-daftar');
    expect(tombol.props.disabled).toBe(true);
    expect(tombol.props.accessibilityState).toEqual({ disabled: true });

    fireEvent.press(tombol);

    expect(onPress).not.toHaveBeenCalled();
  });

  it('barisnya isinya rata tengah', () => {
    const pohon = render(
      <BarisPindah
        teks="Belum punya akun?"
        aksi="Daftar"
        onPress={jest.fn()}
        nonaktif={false}
      />,
    );

    const gaya = StyleSheet.flatten(pohon.UNSAFE_getByType(View).props.style);
    expect(gaya.flexDirection).toBe('row');
    expect(gaya.justifyContent).toBe('center');
  });

  it('area sentuh tombol lebih besar dari teksnya', () => {
    const pohon = render(
      <BarisPindah
        teks="Belum punya akun?"
        aksi="Daftar"
        onPress={jest.fn()}
        nonaktif={false}
        testID="ke-daftar"
      />,
    );

    const sentuh = pohon.getByTestId('ke-daftar').props.hitSlop as {
      top: number;
      bottom: number;
      left: number;
      right: number;
    };
    expect(sentuh.top).toBe(14);
    expect(sentuh.bottom).toBe(14);
    expect(sentuh.left).toBe(8);
    expect(sentuh.right).toBe(8);
  });
});
