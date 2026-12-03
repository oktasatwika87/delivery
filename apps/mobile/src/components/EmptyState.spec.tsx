/**
 * Tes komponen EmptyState.
 *
 * Tampilan untuk layar yang belum punya isi.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { EmptyState } from './EmptyState';
import { Icon } from '../theme/Icon';
import { space, themes } from '../theme/tokens';

const LEBAR_ISI = 280;

describe('EmptyState', () => {
  it('judul dan isi tampil', () => {
    const { getByText } = render(
      <EmptyState icon="search" title="Belum ada order" body="Order yang masuk akan tampil di sini" />,
    );
    expect(getByText('Belum ada order')).toBeTruthy();
    expect(getByText('Order yang masuk akan tampil di sini')).toBeTruthy();
  });

  it('tanpa isi tidak ada baris teks isi', () => {
    const { UNSAFE_getAllByType } = render(
      <EmptyState icon="search" title="Belum ada order" />,
    );
    const adaIsi = UNSAFE_getAllByType(Text).some(
      (teks) => StyleSheet.flatten(teks.props.style).maxWidth === LEBAR_ISI,
    );
    expect(adaIsi).toBe(false);
  });

  it('aksi tampil dan aksinya dipanggil saat ditekan', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <EmptyState icon="search" title="Belum ada order" action={{ title: 'Buat Order', onPress }} />,
    );
    fireEvent.press(getByText('Buat Order'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('lingkaran ikon memakai warna netral', () => {
    const { UNSAFE_getByType } = render(<EmptyState icon="search" title="Belum ada order" />);
    expect(UNSAFE_getByType(Icon).props.name).toBe('search');
    const gaya = StyleSheet.flatten(UNSAFE_getByType(Icon).parent.props.style);
    expect(gaya.backgroundColor).toBe(themes.gelap.fillNeutral);
  });

  it('warna teks mengikuti tema gelap', () => {
    const { getByText } = render(
      <EmptyState icon="search" title="Belum ada order" body="Order yang masuk akan tampil di sini" />,
    );
    expect(StyleSheet.flatten(getByText('Belum ada order').props.style).color).toBe(
      themes.gelap.text,
    );
    expect(
      StyleSheet.flatten(getByText('Order yang masuk akan tampil di sini').props.style).color,
    ).toBe(themes.gelap.textMuted);
  });

  it('dengan gambar, gambar tampil dan ikon tidak ada', () => {
    const { getByTestId, UNSAFE_queryByType } = render(
      <EmptyState gambar={<View testID="gambar-kosong" />} title="Belum ada order" />,
    );

    expect(getByTestId('gambar-kosong')).toBeTruthy();
    expect(UNSAFE_queryByType(Icon)).toBeNull();
  });

  it('gambar diberi jarak bawah supaya tidak menempel ke judul', () => {
    const { getByTestId } = render(
      <EmptyState gambar={<View testID="gambar-kosong" />} title="Belum ada order" />,
    );

    const gayaGambar = StyleSheet.flatten(
      getByTestId('wadah-gambar').props.style,
    );
    expect(gayaGambar.marginBottom).toBe(space[2]);
  });
});
