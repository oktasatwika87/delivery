/**
 * Tes komponen LatarGradasi.
 *
 * Gradasi tegak dari satu warna ke warna lain, dipakai di kepala layar.
 */

import React from 'react';
import { render } from '@testing-library/react-native';
import Svg, { LinearGradient, Rect, Stop } from 'react-native-svg';

import { LatarGradasi } from './LatarGradasi';

describe('LatarGradasi', () => {
  it('ukuran gambar sesuai prop', () => {
    const pohon = render(
      <LatarGradasi lebar={360} tinggi={240} warnaAtas="#21232E" warnaBawah="#181A22" />,
    );

    const gambar = pohon.UNSAFE_getAllByType(Svg);
    expect(gambar).toHaveLength(1);
    expect(gambar[0].props.width).toBe(360);
    expect(gambar[0].props.height).toBe(240);
  });

  it('gradasi tegak dengan dua warna dari prop', () => {
    const pohon = render(
      <LatarGradasi lebar={360} tinggi={240} warnaAtas="#21232E" warnaBawah="#181A22" />,
    );

    const gradien = pohon.UNSAFE_getAllByType(LinearGradient);
    expect(gradien).toHaveLength(1);
    expect(gradien[0].props.x1).toBe('0');
    expect(gradien[0].props.y1).toBe('0');
    expect(gradien[0].props.x2).toBe('0');
    expect(gradien[0].props.y2).toBe('1');

    const stops = pohon.UNSAFE_getAllByType(Stop);
    expect(stops).toHaveLength(2);
    expect(stops[0].props.offset).toBe('0');
    expect(stops[0].props.stopColor).toBe('#21232E');
    expect(stops[1].props.offset).toBe('1');
    expect(stops[1].props.stopColor).toBe('#181A22');
  });

  it('isi gambar memakai id gradasi yang sama', () => {
    const pohon = render(
      <LatarGradasi lebar={360} tinggi={240} warnaAtas="#21232E" warnaBawah="#181A22" />,
    );

    const gradien = pohon.UNSAFE_getAllByType(LinearGradient)[0];
    const isi = pohon.UNSAFE_getAllByType(Rect);
    expect(isi).toHaveLength(1);
    expect(isi[0].props.fill).toBe(`url(#${gradien.props.id})`);
    expect(isi[0].props.width).toBe(360);
    expect(isi[0].props.height).toBe(240);
  });

  it('dua pemasangan punya id gradasi yang berbeda', () => {
    const pertama = render(
      <LatarGradasi lebar={360} tinggi={240} warnaAtas="#21232E" warnaBawah="#181A22" />,
    );
    const kedua = render(
      <LatarGradasi lebar={360} tinggi={240} warnaAtas="#21232E" warnaBawah="#181A22" />,
    );

    const idSatu = pertama.UNSAFE_getAllByType(LinearGradient)[0].props.id;
    const idDua = kedua.UNSAFE_getAllByType(LinearGradient)[0].props.id;

    expect(idSatu).not.toBe(idDua);
  });
});
