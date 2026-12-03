/**
 * Tes ilustrasi layar kosong.
 *
 * Ilustrasi kosong dipakai beranda customer yang belum ada ordernya.
 */

import React from 'react';
import { render } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { IlustrasiKirim } from './IlustrasiKirim';
import { ThemeProvider } from '../theme/ThemeProvider';
import { themes } from '../theme/tokens';
import type { DrawnStrokeProps } from './motion/DrawnPath';

/** Garis yang digambar, supaya tes bisa mengeceknya. */
var mockGaris: DrawnStrokeProps[] = [];

jest.mock('./motion/DrawnPath', () => {
  const mockReact = jest.requireActual<typeof import('react')>('react');
  return {
    DrawnStroke: (props: DrawnStrokeProps) => {
      mockGaris.push(props);
      return mockReact.createElement('Path', { d: props.d });
    },
  };
});

/** Data path kotak di kiri. */
const D_KOTAK = 'M14 74 H54 M34 62 V74';

/** Data path rumah di kanan. */
const D_RUMAH = 'M116 98 V72 L133 58 L150 72 V98 Z M127 98 V86 H139 V98';

/** Data path garis biru. */
const D_GARIS_BIRU = 'M62 82 C84 82 92 66 110 66';

beforeEach(() => {
  mockGaris = [];
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ilustrasi kirim', () => {
  it('ukuran dan kotak gambar sesuai', () => {
    const pohon = render(<IlustrasiKirim />);

    const gambar = pohon.UNSAFE_getAllByType(Svg);
    expect(gambar).toHaveLength(1);
    expect(gambar[0].props.width).toBe(160);
    expect(gambar[0].props.height).toBe(120);
    expect(gambar[0].props.viewBox).toBe('0 0 160 120');
    expect(gambar[0].props.fill).toBe('none');
  });

  it('bentuknya memakai warna teks redup di tema terang', () => {
    const pohon = render(
      <ThemeProvider name="terang">
        <IlustrasiKirim />
      </ThemeProvider>,
    );

    expect(pohon.UNSAFE_getAllByType(Rect)[0].props.stroke).toBe(
      themes.terang.textMuted,
    );
    expect(
      pohon.UNSAFE_getAllByType(Path).filter((satu) => satu.props.d === D_KOTAK)[0]
        .props.stroke,
    ).toBe(themes.terang.textMuted);
    expect(
      pohon.UNSAFE_getAllByType(Path).filter((satu) => satu.props.d === D_RUMAH)[0]
        .props.stroke,
    ).toBe(themes.terang.textMuted);
  });

  it('bentuknya memakai warna teks redup di tema gelap', () => {
    const pohon = render(<IlustrasiKirim />);

    expect(pohon.UNSAFE_getAllByType(Rect)[0].props.stroke).toBe(
      themes.gelap.textMuted,
    );
    expect(
      pohon.UNSAFE_getAllByType(Path).filter((satu) => satu.props.d === D_KOTAK)[0]
        .props.stroke,
    ).toBe(themes.gelap.textMuted);
    expect(
      pohon.UNSAFE_getAllByType(Path).filter((satu) => satu.props.d === D_RUMAH)[0]
        .props.stroke,
    ).toBe(themes.gelap.textMuted);
  });

  it('garis biru digambar dari kiri ke kanan', () => {
    render(<IlustrasiKirim />);

    expect(mockGaris).toHaveLength(1);
    expect(mockGaris[0].d).toBe(D_GARIS_BIRU);
    expect(mockGaris[0].length).toBe(52);
    expect(mockGaris[0].strokeWidth).toBe(4);
    expect(mockGaris[0].color).toBe(themes.gelap.info);
    expect(mockGaris[0].delay).toBe(0);
    expect(mockGaris[0].animate).toBe(true);
  });

  it('garis biru menunggu jeda yang diberikan', () => {
    render(<IlustrasiKirim jeda={400} />);

    expect(mockGaris[0].delay).toBe(400);
  });

  it('dengan kurangi gerakan garis biru tidak digambar', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);

    render(<IlustrasiKirim />);

    expect(mockGaris[0].animate).toBe(false);
  });
});
