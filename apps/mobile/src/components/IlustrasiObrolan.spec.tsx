/**
 * Tes ilustrasi obrolan.
 *
 * Gambar ini dipakai layar chat yang belum ada pesannya.
 */

import React from 'react';
import { render } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { IlustrasiObrolan } from './IlustrasiObrolan';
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

/** Data path gelembung yang diam. */
const D_DIAM =
  'M32 10 H80 A14 14 0 0 1 94 24 V36 A14 14 0 0 1 80 50 H36 L18 62 V24 A14 14 0 0 1 32 10 Z';

/** Data path gelembung yang digambar. */
const D_DIGAMBAR =
  'M80 58 H128 A14 14 0 0 1 142 72 V110 L124 98 H80 A14 14 0 0 1 66 84 V72 A14 14 0 0 1 80 58 Z';

beforeEach(() => {
  mockGaris = [];
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ilustrasi obrolan', () => {
  it('ukuran gambar sesuai', () => {
    const pohon = render(<IlustrasiObrolan />);

    const gambar = pohon.UNSAFE_getAllByType(Svg);
    expect(gambar).toHaveLength(1);
    expect(gambar[0].props.width).toBe(160);
    expect(gambar[0].props.height).toBe(120);
    expect(gambar[0].props.viewBox).toBe('0 0 160 120');
    expect(gambar[0].props.fill).toBe('none');
  });

  it('gelembung yang diam memakai warna teks redup di tema terang', () => {
    const pohon = render(
      <ThemeProvider name="terang">
        <IlustrasiObrolan />
      </ThemeProvider>,
    );

    const diam = pohon.UNSAFE_getAllByType(Path).filter((satu) => satu.props.d === D_DIAM);
    expect(diam).toHaveLength(1);
    expect(diam[0].props.stroke).toBe(themes.terang.textMuted);
    expect(diam[0].props.strokeWidth).toBe(4);
  });

  it('gelembung yang diam memakai warna teks redup di tema gelap', () => {
    const pohon = render(<IlustrasiObrolan />);

    const diam = pohon.UNSAFE_getAllByType(Path).filter((satu) => satu.props.d === D_DIAM);
    expect(diam[0].props.stroke).toBe(themes.gelap.textMuted);
  });

  it('gelembung yang digambar memakai warna info dan panjang 230', () => {
    render(<IlustrasiObrolan />);

    expect(mockGaris).toHaveLength(1);
    expect(mockGaris[0].d).toBe(D_DIGAMBAR);
    expect(mockGaris[0].length).toBe(230);
    expect(mockGaris[0].strokeWidth).toBe(4);
    expect(mockGaris[0].color).toBe(themes.gelap.info);
    expect(mockGaris[0].duration).toBe(600);
    expect(mockGaris[0].delay).toBe(0);
    expect(mockGaris[0].animate).toBe(true);
  });

  it('gelembung yang digambar menunggu jeda yang diberikan', () => {
    render(<IlustrasiObrolan jeda={400} />);

    expect(mockGaris[0].delay).toBe(400);
  });

  it('dengan kurangi gerakan gelembung tidak digambar', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);

    render(<IlustrasiObrolan />);

    expect(mockGaris[0].animate).toBe(false);
  });
});
