/**
 * Tes tombol bundar peta dan jarum kompas.
 *
 * Tombol bundar dipakai driver buat memutar dan memusatkan peta, jadi
 * labelnya harus terbaca dan warnanya harus jelas.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { Path, Svg } from 'react-native-svg';

import { JarumKompas, TombolBundar } from './TombolPeta';
import { radius, size, themes } from '../theme/tokens';

describe('tombol bundar', () => {
  it('labelnya terbaca sebagai tombol', () => {
    const pohon = render(
      <TombolBundar label="Pusatkan ke posisi saya" onPress={() => {}} testID="tombol-pusatkan" />,
    );

    expect(pohon.getByLabelText('Pusatkan ke posisi saya')).toBeTruthy();
  });

  it('ketuk menjalankan aksinya', () => {
    const onPress = jest.fn();
    const pohon = render(
      <TombolBundar label="Lihat seluruh rute" onPress={onPress} testID="tombol-seluruh-rute" />,
    );

    fireEvent.press(pohon.getByTestId('tombol-seluruh-rute'));
    expect(onPress).toHaveBeenCalled();
  });

  it('gaya tombol bundar sesuai token', () => {
    const pohon = render(
      <TombolBundar label="Putar peta" onPress={() => {}} testID="tombol-kompas" />,
    );

    const gaya = StyleSheet.flatten(pohon.getByTestId('tombol-kompas').props.style);
    expect(gaya?.width).toBe(size.touch);
    expect(gaya?.height).toBe(size.touch);
    expect(gaya?.borderRadius).toBe(radius.full);
    expect(gaya?.backgroundColor).toBe(themes.gelap.surface);
    expect(gaya?.borderColor).toBe(themes.gelap.lineCard);
  });
});

describe('jarum kompas', () => {
  it('jarum utara dan selatan punya warna berbeda', () => {
    const pohon = render(<JarumKompas heading={0} />);

    const path = pohon.UNSAFE_getAllByType(Path);
    expect(path).toHaveLength(2);
    expect(path[0].props.fill).toBe(themes.gelap.danger);
    expect(path[1].props.fill).toBe(themes.gelap.textSubtle);
  });

  it('jarum disembunyikan dari pembaca layar', () => {
    const pohon = render(<JarumKompas heading={0} />);

    const svg = pohon.UNSAFE_getAllByType(Svg)[0];
    expect(svg.props.accessibilityElementsHidden).toBe(true);
    expect(svg.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});
