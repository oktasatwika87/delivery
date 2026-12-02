/**
 * Tes komponen stempel lunas.
 *
 * Stempel besar dipakai di struk rincian, stempel kecil dipakai di kartu
 * ringkas di lembar status order. Stempel disembunyikan dari pembaca layar,
 * jadi pencarian di sini selalu meminta elemen tersembunyi.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { Stempel } from './Stempel';
import { ThemeProvider } from '../theme/ThemeProvider';
import { themes } from '../theme/tokens';

const GAYA = { opacity: 1, transform: [{ rotate: '-10deg' }, { scale: 1 }] };

function elemen(
  ukuran: 'besar' | 'kecil',
  jam?: string | null,
): React.JSX.Element {
  return (
    <ThemeProvider name="terang">
      <Stempel ukuran={ukuran} jam={jam} gaya={GAYA} />
    </ThemeProvider>
  );
}

describe('Stempel', () => {
  it('stempel besar menampilkan LUNAS dan jam bayar', () => {
    const pohon = render(elemen('besar', '14.32'));

    expect(pohon.getByText('LUNAS', { includeHiddenElements: true })).toBeTruthy();
    expect(pohon.getByText('14.32', { includeHiddenElements: true })).toBeTruthy();
  });

  it('stempel besar tanpa jam tidak punya baris jam', () => {
    const pohon = render(elemen('besar'));

    expect(pohon.getByText('LUNAS', { includeHiddenElements: true })).toBeTruthy();
    expect(
      pohon.queryByTestId('stempel-jam', { includeHiddenElements: true }),
    ).toBeNull();
  });

  it('stempel kecil hanya menampilkan LUNAS walau jam diisi', () => {
    const pohon = render(elemen('kecil', '14.32'));

    expect(pohon.getByText('LUNAS', { includeHiddenElements: true })).toBeTruthy();
    expect(
      pohon.queryByText('14.32', { includeHiddenElements: true }),
    ).toBeNull();
    expect(
      pohon.queryByTestId('stempel-jam', { includeHiddenElements: true }),
    ).toBeNull();
  });

  it('stempel disembunyikan dari pembaca layar', () => {
    const pohon = render(elemen('besar', '14.32'));
    const stempel = pohon.getByTestId('stempel-besar', {
      includeHiddenElements: true,
    });

    expect(stempel.props.pointerEvents).toBe('none');
    expect(stempel.props.accessibilityElementsHidden).toBe(true);
    expect(stempel.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('stempel besar memakai tepi dan warna info', () => {
    const pohon = render(elemen('besar', '14.32'));
    const gaya = StyleSheet.flatten(
      pohon.getByTestId('stempel-besar', { includeHiddenElements: true }).props.style,
    );

    expect(gaya.borderColor).toBe(themes.terang.info);
    expect(gaya.backgroundColor).toBe(themes.terang.infoWash);
  });
});
