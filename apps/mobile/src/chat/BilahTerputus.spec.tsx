/**
 * Tes bilah sambungan terputus.
 *
 * Bilah ini muncul di atas isi chat kalau sambungan langsung terputus.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { BilahTerputus } from './BilahTerputus';
import { InitialWindowProvider } from '../components/motion/InitialWindow';
import { Icon } from '../theme/Icon';
import { ThemeProvider } from '../theme/ThemeProvider';
import { size, space, themes, type } from '../theme/tokens';

const TEKS = 'Koneksi real-time terputus, pesan akan dikirim saat koneksi pulih';

function renderBilah(dalamJendela = false) {
  const pohon = render(
    <ThemeProvider name="gelap">
      {dalamJendela ? (
        <InitialWindowProvider>
          <BilahTerputus />
        </InitialWindowProvider>
      ) : (
        <BilahTerputus />
      )}
    </ThemeProvider>,
  );
  return pohon;
}

describe('bilah sambungan terputus', () => {
  it('bilahnya ada dan teksnya memberitahu apa yang terjadi', () => {
    const { getByTestId, getByText } = renderBilah();

    expect(getByTestId('bilah-terputus')).toBeTruthy();
    expect(getByText(TEKS)).toBeTruthy();
  });

  it('bilahnya baris dengan jarak dan latar netral', () => {
    const { getByTestId } = renderBilah();

    const gaya = StyleSheet.flatten(getByTestId('bilah-terputus').props.style);

    expect(gaya.flexDirection).toBe('row');
    expect(gaya.alignItems).toBe('flex-start');
    expect(gaya.gap).toBe(10);
    expect(gaya.paddingVertical).toBe(10);
    expect(gaya.paddingHorizontal).toBe(space[4]);
    expect(gaya.overflow).toBe('hidden');
    expect(gaya.backgroundColor).toBe(themes.gelap.fillNeutral);
  });

  it('perubahan bilah dibacakan pembaca layar tanpa memotong', () => {
    const { getByTestId } = renderBilah();

    expect(getByTestId('bilah-terputus').props.accessibilityLiveRegion).toBe('polite');
  });

  it('ikonnya awan terputus dan teksnya memakai gaya teks kecil', () => {
    const { UNSAFE_getByType, getByText } = renderBilah();

    const ikon = UNSAFE_getByType(Icon);
    expect(ikon.props.name).toBe('cloud_off');
    expect(ikon.props.size).toBe(size.iconSm);
    expect(ikon.props.color).toBe(themes.gelap.textMuted);

    const gayaTeks = StyleSheet.flatten(getByText(TEKS).props.style);
    expect(gayaTeks.flex).toBe(1);
    expect(gayaTeks.color).toBe(themes.gelap.text);
    expect(gayaTeks.fontSize).toBe(type.bodyXs.fontSize);
  });

  it('di luar jendela awal bilahnya masuk dan keluar dengan geraknya', () => {
    const { getByTestId } = renderBilah();

    const bilah = getByTestId('bilah-terputus');
    expect(bilah.props.entering).toBeDefined();
    expect(bilah.props.exiting).toBeDefined();
  });

  it('di dalam jendela awal bilahnya tidak bergerak', () => {
    const { getByTestId } = renderBilah(true);

    const bilah = getByTestId('bilah-terputus');
    expect(bilah.props.entering).toBeUndefined();
    expect(bilah.props.exiting).toBeUndefined();
  });
});
