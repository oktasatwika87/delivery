/**
 * Tes adegan motor yang datang dari kejauhan.
 *
 * Yang diuji: jalan yang menyempit ke titik hilang, lorong di sisi jalan,
 * garis tengah jalan, lampu motor yang membesar, kilat waktu motornya lewat
 * kamera, dan jadwal geraknya.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render, within, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { Path } from 'react-native-svg';

import * as presets from '../components/motion/presets';
import { themes } from '../theme/tokens';
import { AdeganJauh, fasaAdegan, majuKeKamera } from './AdeganJauh';
import {
  ADEGAN_JAUH,
  TITIK_KILAT_SKALA,
  TITIK_KILAT_TAMPAK,
  kurvaLampu,
  kurvaPudar,
} from './jadwalAdegan';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Bentuk satu langkah transformasi. */
interface Transformasi {
  translateY?: number;
  scale?: number;
  rotate?: string;
}

/** Bentuk gaya yang dibaca di tes. */
interface Gaya {
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  opacity?: number;
  overflow?: string;
  backgroundColor?: string;
  borderRadius?: number;
  transform?: Transformasi[];
}

/** Ukuran layar yang dipakai di tes. */
const LEBAR = 360;
const TINGGI = 800;
const UFUK = 330;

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

/** Merender adegan dengan ukuran layar tetap. */
function renderAdegan(mulai = true): RenderResult {
  return render(<AdeganJauh lebar={LEBAR} tinggi={TINGGI} ufuk={UFUK} mulai={mulai} />);
}

/** Render ulang adegan dengan tanda mulai yang baru. */
function renderUlang(pohon: RenderResult, mulai: boolean): void {
  pohon.rerender(<AdeganJauh lebar={LEBAR} tinggi={TINGGI} ufuk={UFUK} mulai={mulai} />);
}

describe('AdeganJauh', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fasa dan laju ke kamera', () => {
    expect(fasaAdegan(0, 124, 620)).toBe(0.2);
    expect(fasaAdegan(700, 0, 620)).toBe(80 / 620);
    expect(majuKeKamera(0)).toBe(0);
    expect(majuKeKamera(0.5)).toBeCloseTo(0.126953125);
    expect(majuKeKamera(1)).toBe(1);
    expect(fasaAdegan.toString()).toContain("'worklet'");
    expect(majuKeKamera.toString()).toContain("'worklet'");
  });

  it('jalan, lorong, dan garis tengah di titik hilang', () => {
    const pohon = renderAdegan();

    const jalur = pohon.UNSAFE_getAllByType(Path);
    const aspal = jalur.find((satu) => satu.props.fill === 'url(#aspal-jauh)');
    if (!aspal) {
      throw new Error('aspal tidak ditemukan');
    }
    expect(aspal.props.d).toBe('M172 330 L-193 800 H553 L188 330 Z');

    const tepi = jalur.find((satu) => satu.props.stroke === themes.gelap.rail);
    if (!tepi) {
      throw new Error('tepi jalan tidak ditemukan');
    }
    expect(tepi.props.d).toBe('M172 330 L-193 800 M188 330 L553 800');
    expect(tepi.props.strokeWidth).toBe(2);
    expect(tepi.props.fill).toBe('none');

    const gayaLorong = gaya(pohon, 'lorong-1');
    expect(gayaLorong.left).toBe(100);
    expect(gayaLorong.top).toBe(250);
    expect(gayaLorong.width).toBe(160);
    expect(gayaLorong.height).toBe(160);
    expect(gayaLorong.opacity).toBeCloseTo(0.4231, 4);
    expect(gayaLorong.transform?.[0].scale).toBeCloseTo(1.1982, 4);

    const gayaGaris = gaya(pohon, 'lorong-1-0');
    expect(gayaGaris.left).toBeCloseTo(22.958, 3);
    expect(gayaGaris.top).toBe(61.75);
    expect(gayaGaris.width).toBeCloseTo(30.083, 3);
    expect(gayaGaris.height).toBe(1.5);
    expect(gayaGaris.borderRadius).toBe(0.75);
    expect(gayaGaris.backgroundColor).toBe(WARNA_ADEGAN.lorong);
    const sudut = Number(String(gayaGaris.transform?.[0].rotate).replace('deg', ''));
    expect(sudut).toBeCloseTo(-158.552, 2);

    [0, 1, 2].forEach((kelompok) => {
      [0, 1, 2].forEach((urutan) => {
        expect(
          pohon.queryByTestId(`lorong-${kelompok}-${urutan}`, { includeHiddenElements: true }),
        ).not.toBeNull();
      });
      expect(
        pohon.queryByTestId(`lorong-${kelompok}-3`, { includeHiddenElements: true }),
      ).toBeNull();
    });

    const gayaTengah = gaya(pohon, 'garis-tengah-0');
    expect(gayaTengah.left).toBe(178);
    expect(gayaTengah.top).toBe(330);
    expect(gayaTengah.width).toBe(4);
    expect(gayaTengah.height).toBe(12);
    expect(gayaTengah.opacity).toBe(0);
    expect(gayaTengah.borderRadius).toBe(2);
    expect(gayaTengah.transform).toHaveLength(2);
    expect(gayaTengah.transform?.[0].translateY).toBeCloseTo(-5.52, 2);
    expect(gayaTengah.transform?.[1].scale).toBeCloseTo(0.08, 4);
    expect(gaya(pohon, 'garis-tengah-1').opacity).toBeCloseTo(0.76, 4);
  });

  it('lampu hilang bersama adegan jauh, kilat tidak', () => {
    const pohon = renderAdegan();

    const dalamJauh = within(pohon.getByTestId('adegan-jauh', { includeHiddenElements: true }));
    expect(
      dalamJauh.queryByTestId('lampu-jauh', { includeHiddenElements: true }),
    ).not.toBeNull();
    expect(dalamJauh.queryByTestId('kilat', { includeHiddenElements: true })).toBeNull();

    const dalamPembuka = within(pohon.getByTestId('adegan-pembuka', { includeHiddenElements: true }));
    expect(
      dalamPembuka.queryByTestId('kilat', { includeHiddenElements: true }),
    ).not.toBeNull();
  });

  it('lampu membesar sambil turun', () => {
    const pohon = renderAdegan();

    const gayaLampu = gaya(pohon, 'lampu-jauh');
    expect(gayaLampu.left).toBe(-160);
    expect(gayaLampu.top).toBe(250);
    expect(gayaLampu.width).toBe(680);
    expect(gayaLampu.height).toBe(160);
    expect(gayaLampu.opacity).toBe(0);
    expect(gayaLampu.transform?.[0].translateY).toBe(0);
    expect(gayaLampu.transform?.[1].scale).toBeCloseTo(0.03, 4);

    renderUlang(pohon, true);

    const gayaLampuAkhir = gaya(pohon, 'lampu-jauh');
    expect(gayaLampuAkhir.opacity).toBe(1);
    expect(gayaLampuAkhir.transform?.[0].translateY).toBe(80);
    expect(gayaLampuAkhir.transform?.[1].scale).toBeCloseTo(1.3, 4);
  });

  it('kilat menutup layar lalu hilang', () => {
    const pohon = renderAdegan();

    const gayaKilat = gaya(pohon, 'kilat');
    expect(gayaKilat.left).toBe(60);
    expect(gayaKilat.top).toBe(290);
    expect(gayaKilat.width).toBe(240);
    expect(gayaKilat.transform?.[0].scale).toBeCloseTo(1.7, 4);

    renderUlang(pohon, true);

    const gayaKilatAkhir = gaya(pohon, 'kilat');
    expect(gayaKilatAkhir.opacity).toBe(0);
    expect(gayaKilatAkhir.transform?.[0].scale).toBeCloseTo(6.8, 4);
  });

  it('adegan jauh memakai jadwalnya', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const deret = jest.spyOn(presets, 'deretTitik');
    const pohon = renderAdegan();

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([850, 20, 20, 640, 640]);
    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 850 &&
          panggilan[1]?.duration === 850 &&
          panggilan[1]?.easing === reanimated.Easing.linear,
      ),
    ).toBe(true);
    expect(
      timing.mock.calls.some((panggilan) => panggilan[0] === 0 && panggilan[1]?.duration === 0),
    ).toBe(true);
    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 1 &&
          panggilan[1]?.duration === 830 &&
          panggilan[1]?.easing === kurvaLampu,
      ),
    ).toBe(true);
    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 1 &&
          panggilan[1]?.duration === 125 &&
          panggilan[1]?.easing === kurvaPudar,
      ),
    ).toBe(true);
    expect(deret.mock.calls.map((panggilan) => panggilan[1])).toEqual([520, 520]);
    expect(deret.mock.calls[0][0]).toBe(TITIK_KILAT_TAMPAK);
    expect(deret.mock.calls[1][0]).toBe(TITIK_KILAT_SKALA);
    expect(deret.mock.calls[0][2]).toBe(kurvaPudar);
    expect(deret.mock.calls[1][2]).toBe(kurvaPudar);

    renderUlang(pohon, true);

    expect(gaya(pohon, 'adegan-jauh').opacity).toBe(0);
    expect(ADEGAN_JAUH.habis).toBe(850);
  });

  it('diam sebelum tanda mulai', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const pohon = renderAdegan(false);

    expect(timing).not.toHaveBeenCalled();
    expect(jeda).not.toHaveBeenCalled();
    expect(gaya(pohon, 'adegan-jauh').opacity).toBe(1);
    expect(gaya(pohon, 'lampu-jauh').opacity).toBe(0);

    renderUlang(pohon, true);

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([850, 20, 20, 640, 640]);
  });

  it('tidak menangkap sentuhan dan disembunyikan dari pembaca layar', () => {
    const pohon = renderAdegan();

    const akar = pohon.getByTestId('adegan-pembuka', { includeHiddenElements: true });
    expect(akar.props.pointerEvents).toBe('none');
    expect(akar.props.accessibilityElementsHidden).toBe(true);
    expect(akar.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(gaya(pohon, 'adegan-pembuka').overflow).toBe('hidden');
  });
});
