/**
 * Tes merek di tengah untuk layar Masuk.
 *
 * Yang diuji: tempat merek di layar, logo dan nilainya, halo di belakangnya,
 * nama dan kalimatnya, keadaan awal, gerak muncul, kilau nama, dan kalimat
 * yang bisa disembunyikan.
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, render, within, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { Line, RadialGradient } from 'react-native-svg';

import { Logo } from '../theme/Logo';
import * as presets from '../components/motion/presets';
import { exitEasing } from '../components/motion/presets';
import { NamaKilau } from './NamaKilau';
import { MerekPanel, useMerekPanel, type NilaiMerek } from './MerekPanel';
import {
  MASUK_LANGSUNG,
  PEMBUKA,
  kurvaPudar,
  type JadwalMerek,
} from './jadwalAdegan';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Bentuk gaya yang dibaca di tes. */
interface Gaya {
  top?: number;
  left?: number;
  width?: number;
  height?: number;
  alignItems?: string;
  opacity?: number;
  borderWidth?: number;
  borderRadius?: number;
  borderColor?: string;
  transform?: { translateY?: number; scale?: number }[];
}

/** Props komponen uji. */
interface PropsUji {
  tampil: boolean;
  lebar: number;
  atas: number;
}

/** Hasil hook yang terakhir dirender. */
let hasilMerek: {
  nilai: NilaiMerek;
  muncul: (jadwal: JadwalMerek) => void;
  hantam: () => void;
  kilau: (jeda: number) => void;
  aturKalimat: (tampil: boolean, durasi?: number) => void;
  sembunyikan: () => void;
} | null = null;

/** Komponen uji yang memanggil hook dan menyimpan hasilnya. */
function Uji({ tampil, lebar, atas }: PropsUji): React.JSX.Element {
  const hasil = useMerekPanel(tampil);
  hasilMerek = hasil;

  return <MerekPanel nilai={hasil.nilai} lebar={lebar} atas={atas} />;
}

/** Hasil hook yang terakhir dirender. */
function hasilSekarang(): {
  nilai: NilaiMerek;
  muncul: (jadwal: JadwalMerek) => void;
  hantam: () => void;
  kilau: (jeda: number) => void;
  aturKalimat: (tampil: boolean, durasi?: number) => void;
  sembunyikan: () => void;
} {
  if (!hasilMerek) {
    throw new Error('hasil hook belum dibuat');
  }
  return hasilMerek;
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

describe('MerekPanel', () => {
  beforeEach(() => {
    hasilMerek = null;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('akar di titik merek', () => {
    const pohon = render(<Uji tampil={false} lebar={360} atas={20} />);

    const gayaAkar = gaya(pohon, 'merek-panel');
    expect(gayaAkar.top).toBe(20);
    expect(gayaAkar.width).toBe(360);
    expect(gayaAkar.height).toBe(200);

    const akar = pohon.getByTestId('merek-panel', { includeHiddenElements: true });
    expect(akar.props.pointerEvents).toBe('none');
  });

  it('logo kecil di tengah dengan nilai geraknya', () => {
    const pohon = render(<Uji tampil={false} lebar={360} atas={20} />);

    const gayaLogo = gaya(pohon, 'logo-merek');
    expect(gayaLogo.top).toBe(36);
    expect(gayaLogo.alignItems).toBe('center');

    const logo = pohon.getByTestId('logo-merek', { includeHiddenElements: true });
    expect(logo.props.accessibilityElementsHidden).toBe(true);
    expect(logo.props.importantForAccessibility).toBe('no-hide-descendants');

    const propsLogo = pohon.UNSAFE_getByType(Logo).props;
    expect(propsLogo.height).toBe(72);
    const nilai = hasilSekarang().nilai;
    expect(propsLogo.ayun).toBe(nilai.ayun);
    expect(propsLogo.gambarM).toBe(nilai.gambarM);
    expect(propsLogo.helmTurun).toBe(nilai.helmTurun);
    expect(propsLogo.helmTampak).toBe(nilai.helmTampak);
  });

  it('halo di belakang logo', () => {
    const pohon = render(<Uji tampil={false} lebar={360} atas={20} />);

    const gayaHalo = gaya(pohon, 'halo-merek');
    expect(gayaHalo.left).toBe(70);
    expect(gayaHalo.top).toBe(-38);
    expect(gayaHalo.width).toBe(220);

    const gradien = pohon.UNSAFE_getByType(RadialGradient);
    expect(gradien.props.id).toBe('halo-merek');
    expect(gradien.props.children).toHaveLength(3);

    const nilai = hasilSekarang().nilai;
    expect(gayaHalo.opacity).toBe(nilai.halo.value);
  });

  it('nama dan kalimat', () => {
    const pohon = render(<Uji tampil={false} lebar={360} atas={20} />);

    const nilai = hasilSekarang().nilai;
    const propsNama = pohon.UNSAFE_getByType(NamaKilau).props;
    expect(propsNama.lebar).toBe(360);
    expect(propsNama.naik).toBe(nilai.nama);
    expect(propsNama.kilau).toBe(nilai.kilau);

    expect(gaya(pohon, 'nama-merek').top).toBe(118);
    expect(gaya(pohon, 'kalimat-merek').top).toBe(158);

    const teks = pohon.UNSAFE_getAllByType(Text);
    expect(teks).toHaveLength(2);
    const isi = teks[0].props.children;
    expect(isi[0]).toBe('Sinyal\u00A0boleh\u00A0hilang, ');
    expect(isi[1].props.children).toBe('order\u00A0tetap\u00A0jalan');
  });

  it('awal tersembunyi dan tampil', () => {
    render(<Uji tampil={false} lebar={360} atas={20} />);
    const tersembunyi = hasilSekarang().nilai;
    expect(tersembunyi.logo.value).toBe(0);
    expect(tersembunyi.gambarM.value).toBe(0);
    expect(tersembunyi.helmTurun.value).toBe(-90);
    expect(tersembunyi.helmTampak.value).toBe(0);
    expect(tersembunyi.ayun.value).toBe(-30);
    expect(tersembunyi.halo.value).toBe(0);
    expect(tersembunyi.nama.value).toBe(0);
    expect(tersembunyi.kalimat.value).toBe(0);
    expect(tersembunyi.kilau.value).toBe(0);

    render(<Uji tampil={true} lebar={360} atas={20} />);
    const tampil = hasilSekarang().nilai;
    expect(tampil.logo.value).toBe(1);
    expect(tampil.gambarM.value).toBe(1);
    expect(tampil.helmTurun.value).toBe(0);
    expect(tampil.helmTampak.value).toBe(1);
    expect(tampil.ayun.value).toBe(0);
    expect(tampil.halo.value).toBe(0.35);
    expect(tampil.nama.value).toBe(1);
    expect(tampil.kalimat.value).toBe(1);
    expect(tampil.kilau.value).toBe(0);

    const pohon = render(<Uji tampil={false} lebar={360} atas={20} />);
    const gayaKalimat = gaya(pohon, 'kalimat-merek');
    expect(gayaKalimat.opacity).toBe(0);
    expect(gayaKalimat.transform).toEqual([{ translateY: 8 }]);
  });

  it('muncul memakai jadwal masuk langsung', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    render(<Uji tampil={false} lebar={360} atas={20} />);

    hasilSekarang().muncul(MASUK_LANGSUNG);

    const jedaDipakai = jeda.mock.calls.map((panggilan) => panggilan[0]).sort((a, b) => a - b);
    expect(jedaDipakai).toEqual([200, 220, 370, 370, 370, 370, 420, 560]);

    const adaDurasi = (nilai: number, durasi: number): boolean =>
      timing.mock.calls.some(
        (panggilan) => panggilan[0] === nilai && panggilan[1]?.duration === durasi,
      );
    expect(adaDurasi(18, 288)).toBe(true);
    expect(adaDurasi(-10, 240)).toBe(true);
    expect(adaDurasi(6, 216)).toBe(true);
    expect(adaDurasi(-2, 216)).toBe(true);
    expect(adaDurasi(0, 240)).toBe(true);
    expect(adaDurasi(0.35, 400)).toBe(true);

    const nilai = hasilSekarang().nilai;
    expect(nilai.logo.value).toBe(1);
    expect(nilai.gambarM.value).toBe(1);
    expect(nilai.helmTurun.value).toBe(0);
    expect(nilai.helmTampak.value).toBe(1);
    expect(nilai.ayun.value).toBe(0);
    expect(nilai.halo.value).toBe(0.35);
    expect(nilai.nama.value).toBe(1);
    expect(nilai.kalimat.value).toBe(1);
    expect(nilai.kilau.value).toBe(0);
  });

  it('kilau menyapu nama sekali', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    render(<Uji tampil={false} lebar={360} atas={20} />);

    hasilSekarang().kilau(2570);

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toContain(2570);
    expect(
      timing.mock.calls.some(
        (panggilan) => panggilan[0] === 1 && panggilan[1]?.duration === 800,
      ),
    ).toBe(true);
    expect(hasilSekarang().nilai.kilau.value).toBe(1);
  });

  it('kalimat bisa disembunyikan dan ditampilkan langsung', () => {
    const batal = jest.spyOn(reanimated, 'cancelAnimation');
    render(<Uji tampil={false} lebar={360} atas={20} />);

    hasilSekarang().aturKalimat(false);
    expect(hasilSekarang().nilai.kalimat.value).toBe(0);
    expect(batal).toHaveBeenCalled();

    hasilSekarang().aturKalimat(true);
    expect(hasilSekarang().nilai.kalimat.value).toBe(1);
  });

  it('kalimat pudar dengan durasi', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    render(<Uji tampil={false} lebar={360} atas={20} />);

    hasilSekarang().aturKalimat(false, 120);
    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 0 &&
          panggilan[1]?.duration === 120 &&
          panggilan[1]?.easing === kurvaPudar,
      ),
    ).toBe(true);
    expect(hasilSekarang().nilai.kalimat.value).toBe(0);

    hasilSekarang().aturKalimat(true, 180);
    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 1 &&
          panggilan[1]?.duration === 180 &&
          panggilan[1]?.easing === kurvaPudar,
      ),
    ).toBe(true);
    expect(hasilSekarang().nilai.kalimat.value).toBe(1);

    timing.mockClear();
    hasilSekarang().aturKalimat(false);
    expect(timing).not.toHaveBeenCalled();
  });

  it('merek hilang waktu masuk berhasil', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const pohon = render(<Uji tampil={true} lebar={360} atas={20} />);

    expect(gaya(pohon, 'merek-panel').opacity).toBe(1);

    act(() => {
      hasilSekarang().sembunyikan();
    });

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([700]);
    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 1 &&
          panggilan[1]?.duration === 300 &&
          panggilan[1]?.easing === exitEasing,
      ),
    ).toBe(true);

    pohon.rerender(<Uji tampil={true} lebar={360} atas={20} />);
    const gayaMerek = gaya(pohon, 'merek-panel');
    expect(gayaMerek.opacity).toBe(0);
    expect(gayaMerek.transform).toEqual([{ translateY: -8 }, { scale: 0.97 }]);
  });

  it('cincin dan percikan di tempat helm', () => {
    const pohon = render(<Uji tampil={false} lebar={360} atas={20} />);

    const gayaCincin0 = gaya(pohon, 'cincin-0');
    expect(gayaCincin0.left).toBe(185.5);
    expect(gayaCincin0.top).toBe(76.5);
    expect(gayaCincin0.width).toBe(23);
    expect(gayaCincin0.height).toBe(23);
    expect(gayaCincin0.opacity).toBe(0);
    expect(gayaCincin0.borderWidth).toBe(3);
    expect(gayaCincin0.borderRadius).toBe(11.5);
    expect(gayaCincin0.borderColor).toBe(WARNA_ADEGAN.cincinHangat);
    expect(gayaCincin0.transform).toEqual([{ scale: 0.3 }]);

    const gayaCincin1 = gaya(pohon, 'cincin-1');
    expect(gayaCincin1.left).toBe(186);
    expect(gayaCincin1.top).toBe(77);
    expect(gayaCincin1.width).toBe(22);
    expect(gayaCincin1.height).toBe(22);
    expect(gayaCincin1.opacity).toBe(0);
    expect(gayaCincin1.borderWidth).toBe(2);
    expect(gayaCincin1.borderRadius).toBe(11);
    expect(gayaCincin1.borderColor).toBe(WARNA_ADEGAN.cincinDingin);
    expect(gayaCincin1.transform).toEqual([{ scale: 0.3 }]);

    const gayaPijar = gaya(pohon, 'pijar-merek');
    expect(gayaPijar.left).toBe(167);
    expect(gayaPijar.top).toBe(58);
    expect(gayaPijar.width).toBe(60);
    expect(gayaPijar.height).toBe(60);
    expect(gayaPijar.opacity).toBe(0);

    const dalamPijar = within(pohon.getByTestId('pijar-merek', { includeHiddenElements: true }));
    const garis = dalamPijar.UNSAFE_getAllByType(Line);
    expect(garis).toHaveLength(6);
    expect(garis.every((satu) => satu.props.stroke === WARNA_ADEGAN.pijar)).toBe(true);
    expect(garis.every((satu) => satu.props.strokeWidth === 2.5)).toBe(true);
    expect(garis.every((satu) => satu.props.strokeLinecap === 'round')).toBe(true);
  });

  it('hantam memakai jadwal pembuka', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const deret = jest.spyOn(presets, 'deretTitik');
    render(<Uji tampil={false} lebar={360} atas={20} />);

    act(() => {
      hasilSekarang().hantam();
    });

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([
      2155, 2155, 2155, 2155, 2235, 2235, 2155, 2155,
    ]);
    expect(deret.mock.calls.map((panggilan) => panggilan[1])).toEqual([
      1000, 1000, 650, 650, 650, 650, 420, 420,
    ]);

    const nilai = hasilSekarang().nilai;
    expect(nilai.halo.value).toBe(0.35);
    expect(nilai.haloSkala.value).toBe(1);
    expect(nilai.cincinTampak[0].value).toBe(0);
    expect(nilai.cincinTampak[1].value).toBe(0);
    expect(nilai.cincinSkala[0].value).toBe(6);
    expect(nilai.cincinSkala[1].value).toBe(6);
    expect(nilai.pijarTampak.value).toBe(0);
    expect(nilai.pijarSkala.value).toBe(1.8);
  });

  it('muncul lalu hantam memakai jadwal pembuka', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    render(<Uji tampil={false} lebar={360} atas={20} />);

    hasilSekarang().muncul(PEMBUKA);

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([
      1700, 1720, 1870, 1870, 1870, 2155, 2200, 2670,
    ]);

    act(() => {
      hasilSekarang().hantam();
    });

    const nilai = hasilSekarang().nilai;
    expect(nilai.halo.value).toBe(0.35);
    expect(nilai.haloSkala.value).toBe(1);
    expect(nilai.pijarSkala.value).toBe(1.8);
  });
});
