/**
 * Tes pin tujuan rute.
 *
 * Pin digambar sendiri dari SVG, jadi warnanya dan jangkarnya ikut diuji.
 */

import React from 'react';
import { render } from '@testing-library/react-native';
import { Circle, Path, Svg } from 'react-native-svg';

import { JANGKAR_PIN, PinTujuan } from './PinTujuan';
import { themes } from '../theme/tokens';

describe('pin tujuan', () => {
  it('gambar pin berukuran 32 kali 44 dan disembunyikan dari pembaca layar', () => {
    const pohon = render(<PinTujuan />);

    const svg = pohon.UNSAFE_getByType(Svg);
    expect(svg.props.width).toBe(32);
    expect(svg.props.height).toBe(44);
    expect(svg.props.accessibilityElementsHidden).toBe(true);
    expect(svg.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('badan pin memakai warna pin dan garis pin', () => {
    const pohon = render(<PinTujuan />);

    const path = pohon.UNSAFE_getByType(Path);
    expect(path.props.fill).toBe(themes.gelap.mapPin);
    expect(path.props.stroke).toBe(themes.gelap.mapPinLine);
    expect(path.props.strokeWidth).toBe(2.5);
    expect(path.props.d).toBe(
      'M16 41 C9 32 2 25 2 16 C2 8 8.3 2 16 2 C23.7 2 30 8 30 16 C30 25 23 32 16 41 Z',
    );
  });

  it('titik tengah pin memakai warna garis pin', () => {
    const pohon = render(<PinTujuan />);

    const lingkaran = pohon.UNSAFE_getByType(Circle);
    expect(lingkaran.props.cx).toBe(16);
    expect(lingkaran.props.cy).toBe(16);
    expect(lingkaran.props.r).toBe(4.5);
    expect(lingkaran.props.fill).toBe(themes.gelap.mapPinLine);
  });

  it('jangkar pin menunjuk ujung bawah pin', () => {
    expect(JANGKAR_PIN).toEqual({ x: 0.5, y: 41 / 44 });
  });
});
