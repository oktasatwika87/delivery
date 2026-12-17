/**
 * Tes ilustrasi peta.
 *
 * Gambar peta punya dua garis diam dan tiga garis yang digambar. Yang dicek
 * ukuran gambar, warna garis, panjang garis, dan urutan jeda gambarnya.
 */

import React from 'react';
import { render } from '@testing-library/react-native';
import Svg, { Path } from 'react-native-svg';
import * as reanimated from 'react-native-reanimated';

import {
  IlustrasiPeta,
  JALUR_PETA_DIAM,
  JALUR_PETA_JALAN,
  JALUR_PETA_TITIK_DUA,
  JALUR_PETA_TITIK_SATU,
  JALUR_PETA_TITIK_TIGA,
} from './IlustrasiPeta';
import { themes } from '../theme/tokens';

type Pohon = ReturnType<typeof render>;

/** Path svg dengan data yang dicari. */
function pathDengan(pohon: Pohon, d: string) {
  return pohon.UNSAFE_getAllByType(Path).filter((el) => el.props.d === d);
}

describe('ilustrasi peta', () => {
  it('gambar peta berukuran 160 kali 120', () => {
    const pohon = render(<IlustrasiPeta />);
    const gambar = pohon.UNSAFE_getByType(Svg);

    expect(gambar.props.width).toBe(160);
    expect(gambar.props.height).toBe(120);
    expect(gambar.props.viewBox).toBe('0 0 160 120');
  });

  it('garis diam warnanya teks redup', () => {
    const pohon = render(<IlustrasiPeta />);

    expect(pathDengan(pohon, JALUR_PETA_DIAM)[0].props.stroke).toBe(themes.gelap.textMuted);
    expect(pathDengan(pohon, JALUR_PETA_JALAN)[0].props.stroke).toBe(themes.gelap.textMuted);
  });

  it('semua garis tebalnya empat', () => {
    const pohon = render(<IlustrasiPeta />);

    expect(pathDengan(pohon, JALUR_PETA_DIAM)[0].props.strokeWidth).toBe(4);
    expect(pathDengan(pohon, JALUR_PETA_JALAN)[0].props.strokeWidth).toBe(4);
    expect(pathDengan(pohon, JALUR_PETA_TITIK_SATU)[0].props.strokeWidth).toBe(4);
  });

  it('tiga garis digambar warnanya biru info', () => {
    const pohon = render(<IlustrasiPeta />);

    expect(pathDengan(pohon, JALUR_PETA_TITIK_SATU)[0].props.stroke).toBe(themes.gelap.info);
    expect(pathDengan(pohon, JALUR_PETA_TITIK_DUA)[0].props.stroke).toBe(themes.gelap.info);
    expect(pathDengan(pohon, JALUR_PETA_TITIK_TIGA)[0].props.stroke).toBe(themes.gelap.info);
  });

  it('panjang tiap garis sesuai', () => {
    const pohon = render(<IlustrasiPeta />);

    expect(pathDengan(pohon, JALUR_PETA_TITIK_SATU)[0].props.strokeDasharray).toEqual([36, 36]);
    expect(pathDengan(pohon, JALUR_PETA_TITIK_DUA)[0].props.strokeDasharray).toEqual([34, 34]);
    expect(pathDengan(pohon, JALUR_PETA_TITIK_TIGA)[0].props.strokeDasharray).toEqual([28, 28]);
  });

  it('garis digambar satu per satu dengan jeda tambahan', () => {
    const spy = jest.spyOn(reanimated, 'withDelay');
    try {
      render(<IlustrasiPeta />);

      const jeda = spy.mock.calls.map((panggilan) => panggilan[0]);
      expect(jeda).toEqual([0, 160, 320]);
    } finally {
      spy.mockRestore();
    }
  });

  it('jeda awal menggeser semua garis', () => {
    const spy = jest.spyOn(reanimated, 'withDelay');
    try {
      render(<IlustrasiPeta jeda={100} />);

      const jeda = spy.mock.calls.map((panggilan) => panggilan[0]);
      expect(jeda).toEqual([100, 260, 420]);
    } finally {
      spy.mockRestore();
    }
  });

  it('kurangi gerakan garis langsung utuh', () => {
    const spy = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    try {
      const pohon = render(<IlustrasiPeta />);

      expect(
        pathDengan(pohon, JALUR_PETA_TITIK_SATU)[0].props.animatedProps.strokeDashoffset,
      ).toBe(0);
      expect(
        pathDengan(pohon, JALUR_PETA_TITIK_TIGA)[0].props.animatedProps.strokeDashoffset,
      ).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('gambar disembunyikan dari pembaca layar', () => {
    const pohon = render(<IlustrasiPeta />);
    const akar = pohon.toJSON();

    if (akar === null) {
      throw new Error('gambar tidak dirender');
    }

    expect(akar.props.accessibilityElementsHidden).toBe(true);
    expect(akar.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});
