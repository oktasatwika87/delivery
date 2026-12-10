/**
 * Tes nama berkilau untuk layar Masuk.
 *
 * Yang diuji: nama yang terbaca pembaca layar, teks nama dan topengnya yang
 * sama, pita kilau yang lewat di dalam huruf, dan nama yang naik dari garis.
 */

import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { render, type RenderResult } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';
import { ClipPath, G, Rect, Stop, Text as TeksSvg } from 'react-native-svg';

import { NamaKilau } from './NamaKilau';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Bentuk gaya yang dibaca di tes. */
interface Gaya {
  width?: number;
  height?: number;
  overflow?: string;
  opacity?: number;
  transform?: { translateY?: number }[];
}

/** Props komponen uji. */
interface PropsUji {
  lebar: number;
  naik: number;
  kilau: number;
}

/** Komponen uji yang punya nilai sendiri untuk nama dan kilau. */
function Uji({ lebar, naik, kilau }: PropsUji): React.JSX.Element {
  const nilaiNaik = useSharedValue(naik);
  const nilaiKilau = useSharedValue(kilau);

  return <NamaKilau lebar={lebar} naik={nilaiNaik} kilau={nilaiKilau} />;
}

/** Membaca gaya satu bagian yang sedang dirender. */
function gaya(pohon: RenderResult, testID: string): Gaya {
  const gayaMentah = StyleSheet.flatten(
    pohon.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );
  if (typeof gayaMentah !== 'object' || gayaMentah === null) {
    return {};
  }
  return gayaMentah;
}

describe('NamaKilau', () => {
  it('nama dibaca pembaca layar sebagai M Delivery', () => {
    const pohon = render(<Uji lebar={360} naik={1} kilau={0} />);

    expect(pohon.getByLabelText('M Delivery')).toBeTruthy();

    const wadah = gaya(pohon, 'nama-kilau');
    expect(wadah.width).toBe(360);
    expect(wadah.height).toBe(34);
    expect(wadah.overflow).toBe('hidden');
  });

  it('teks nama dan topengnya sama', () => {
    const pohon = render(<Uji lebar={360} naik={1} kilau={0} />);

    const clip = pohon.UNSAFE_getByType(ClipPath);
    expect(clip.props.id).toBe('klip-nama');

    const teks = pohon.UNSAFE_getAllByType(TeksSvg);
    expect(teks).toHaveLength(2);
    teks.forEach((satu) => {
      expect(satu.props.x).toBe(180);
      expect(satu.props.y).toBe(26);
      expect(satu.props.fontFamily).toBe('PlusJakartaSans-Bold');
      expect(satu.props.fontWeight).toBeUndefined();
      expect(satu.props.fontSize).toBe(28);
      expect(satu.props.textAnchor).toBe('middle');
      expect(satu.props.children).toBe('M Delivery');
    });
    expect(teks[1].props.fill).toBe(WARNA_ADEGAN.namaDasar);
    expect(teks[1].props.fill).toBe('#F2F3F7');
  });

  it('pita kilau lewat di dalam huruf', () => {
    const pohon = render(<Uji lebar={360} naik={1} kilau={0} />);

    const grup = pohon.UNSAFE_getByType(G);
    expect(grup.props.clipPath).toBe('url(#klip-nama)');

    const pita = pohon.UNSAFE_getByType(Rect);
    expect(pita.props.width).toBe(72);
    expect(pita.props.height).toBe(34);
    expect(pita.props.transform).toBe('skewX(-10)');
    expect(pita.props.fill).toBe('url(#pita-kilau)');

    expect(pohon.UNSAFE_getAllByType(Stop)).toHaveLength(5);

    expect(pita.props.animatedProps.x).toBe(4);

    const tengah = render(<Uji lebar={360} naik={1} kilau={0.5} />);
    expect(tengah.UNSAFE_getByType(Rect).props.animatedProps.x).toBe(144);

    const akhir = render(<Uji lebar={360} naik={1} kilau={1} />);
    expect(akhir.UNSAFE_getByType(Rect).props.animatedProps.x).toBe(284);
  });

  it('nama naik dari balik garis', () => {
    const bawah = render(<Uji lebar={360} naik={0} kilau={0} />);
    expect(gaya(bawah, 'nama-kilau-naik').transform).toEqual([{ translateY: 35.7 }]);

    const atas = render(<Uji lebar={360} naik={1} kilau={0} />);
    expect(gaya(atas, 'nama-kilau-naik').transform).toEqual([{ translateY: 0 }]);
  });
});

describe('NamaKilau di iOS', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('huruf svg pakai nama keluarga dan ketebalan', () => {
    const pohon = render(<Uji lebar={360} naik={1} kilau={0} />);

    const teks = pohon.UNSAFE_getAllByType(TeksSvg);
    expect(teks).toHaveLength(2);
    teks.forEach((satu) => {
      expect(satu.props.fontFamily).toBe('Plus Jakarta Sans');
      expect(satu.props.fontWeight).toBe('700');
    });
  });
});
