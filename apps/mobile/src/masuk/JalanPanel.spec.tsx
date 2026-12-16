/**
 * Tes jalan dan garis biru adegan layar Masuk.
 *
 * Yang diuji: gambar aspal dan garis putusnya, rel dan sinar jalan, garis
 * biru yang ujungnya ikut roda depan, pantulan lampu rem, dan ujung rute.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { useSharedValue } from 'react-native-reanimated';
import Svg, { G, LinearGradient, Rect } from 'react-native-svg';

import { JalanPanel, useJalanPanel, type NilaiJalan } from './JalanPanel';
import * as presets from '../components/motion/presets';
import {
  MASUK_LANGSUNG,
  TITIK_GELOMBANG_TAMPAK,
  TITIK_JEJAK_LEBAR,
  TITIK_JEJAK_TAMPAK,
  type JadwalJalan,
} from './jadwalAdegan';
import { WARNA_ADEGAN } from './warnaAdegan';

/** Bentuk satu langkah transformasi. */
interface Transformasi {
  translateX?: number;
  scaleX?: number;
}

/** Bentuk gaya yang dibaca di tes. */
interface Gaya {
  position?: string;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  opacity?: number;
  borderRadius?: number;
  backgroundColor?: string;
  transform?: Transformasi[];
}

/** Bentuk props svg yang dibaca di tes. */
interface PropsSvg {
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  width?: number;
  height?: number;
  rx?: number;
  r?: number;
  cx?: number;
  cy?: number;
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
  offset?: number;
  stopColor?: string;
  stopOpacity?: number;
}

/** Bentuk anak svg yang dibaca di tes. */
interface AnakSvg {
  props: PropsSvg;
}

/** Props dasar komponen uji. */
interface PropsUji {
  tampil: boolean;
  lebar: number;
  kiriMotor: number;
  rodaDepanX: number;
  bawah?: number;
}

const DASAR: PropsUji = {
  tampil: true,
  lebar: 360,
  kiriMotor: 105,
  rodaDepanX: 221.25,
};

/** Fungsi bangun dari hook yang terakhir dirender. */
let bangunJalan: ((jadwal: JadwalJalan) => void) | null = null;
/** Fungsi melesat dari hook yang terakhir dirender. */
let melesatJalan: (() => void) | null = null;
/** Fungsi kejut dari hook yang terakhir dirender. */
let kejutJalan: (() => void) | null = null;
/** Nilai bersama dari hook yang terakhir dirender. */
let nilaiJalan: NilaiJalan | null = null;
/** Nilai bersama geser motor dari render terakhir. */
let geserMotor: { value: number } | null = null;
/** Nilai bersama lampu rem dari render terakhir. */
let remMotor: { value: number } | null = null;

/** Komponen uji yang memanggil hook dan menyimpan hasilnya. */
function Uji(props: PropsUji): React.JSX.Element {
  const hasil = useJalanPanel(props.tampil);
  bangunJalan = hasil.bangun;
  melesatJalan = hasil.melesat;
  kejutJalan = hasil.kejut;
  nilaiJalan = hasil.nilai;

  const geser = useSharedValue(0);
  const rem = useSharedValue(0);
  geserMotor = geser;
  remMotor = rem;

  return (
    <JalanPanel
      nilai={hasil.nilai}
      lebar={props.lebar}
      kiriMotor={props.kiriMotor}
      rodaDepanX={props.rodaDepanX}
      geser={geser}
      rem={rem}
      bawah={props.bawah}
    />
  );
}

/** Fungsi bangun yang terakhir dirender. */
function bangunSekarang(): (jadwal: JadwalJalan) => void {
  if (!bangunJalan) {
    throw new Error('fungsi bangun belum dibuat');
  }
  return bangunJalan;
}

/** Fungsi melesat yang terakhir dirender. */
function melesatSekarang(): () => void {
  if (!melesatJalan) {
    throw new Error('fungsi melesat belum dibuat');
  }
  return melesatJalan;
}

/** Fungsi kejut yang terakhir dirender. */
function kejutSekarang(): () => void {
  if (!kejutJalan) {
    throw new Error('fungsi kejut belum dibuat');
  }
  return kejutJalan;
}

/** Nilai bersama jalan yang terakhir dirender. */
function nilaiSekarang(): NilaiJalan {
  if (!nilaiJalan) {
    throw new Error('nilai jalan belum dibuat');
  }
  return nilaiJalan;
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

/** Mencari satu svg berdasar viewBox-nya. */
function cariSvg(pohon: RenderResult, viewBox: string) {
  const ketemu = pohon.UNSAFE_getAllByType(Svg).find((satu) => satu.props.viewBox === viewBox);
  if (!ketemu) {
    throw new Error(`svg dengan viewBox ${viewBox} tidak ditemukan`);
  }
  return ketemu;
}

/** Render ulang komponen uji supaya nilai bersama yang diubah ikut terbaca. */
function renderUlang(pohon: RenderResult, props: Partial<PropsUji>): RenderResult {
  pohon.rerender(<Uji {...DASAR} {...props} />);
  return pohon;
}

describe('JalanPanel', () => {
  beforeEach(() => {
    bangunJalan = null;
    melesatJalan = null;
    kejutJalan = null;
    nilaiJalan = null;
    geserMotor = null;
    remMotor = null;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('aspal, pantulan, dan garis putus', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaAspal = gaya(pohon, 'aspal');
    expect(gayaAspal.left).toBe(0);
    expect(gayaAspal.top).toBe(340);
    expect(gayaAspal.width).toBe(360);
    expect(gayaAspal.height).toBe(100);

    const svgAspal = cariSvg(pohon, '0 340 360 100');
    expect(svgAspal.props.width).toBe(360);
    expect(svgAspal.props.height).toBe(100);

    const gradien = pohon
      .UNSAFE_getAllByType(LinearGradient)
      .find((satu) => satu.props.id === 'pantulan-jalan');
    if (!gradien) {
      throw new Error('gradien pantulan tidak ditemukan');
    }
    expect(gradien.props.x1).toBe(0);
    expect(gradien.props.y1).toBe(352);
    expect(gradien.props.x2).toBe(0);
    expect(gradien.props.y2).toBe(380);
    expect(gradien.props.gradientUnits).toBe('userSpaceOnUse');

    const stop: AnakSvg[] = gradien.props.children;
    expect(stop.map((satu) => satu.props.offset)).toEqual([0, 1]);
    expect(stop[0].props.stopOpacity).toBe(0.28);
    expect(stop[0].props.stopColor).toBe(WARNA_ADEGAN.pantulanJalan);
    expect(stop[1].props.stopOpacity).toBe(0);

    const isiAspal = pohon
      .UNSAFE_getAllByType(Rect)
      .filter((satu) => satu.props.fill === WARNA_ADEGAN.aspal);
    expect(isiAspal).toHaveLength(1);
    expect(isiAspal[0].props.y).toBe(351);
    expect(isiAspal[0].props.height).toBe(89);

    const isiPantulan = pohon
      .UNSAFE_getAllByType(Rect)
      .filter((satu) => satu.props.fill === 'url(#pantulan-jalan)');
    expect(isiPantulan).toHaveLength(1);
    expect(isiPantulan[0].props.y).toBe(352);
    expect(isiPantulan[0].props.height).toBe(28);

    const groups = pohon.UNSAFE_getAllByType(G);
    const groupsPutus = groups.find((satu) => satu.props.fill === WARNA_ADEGAN.garisPutus);
    if (!groupsPutus) {
      throw new Error('kelompok garis putus tidak ditemukan');
    }
    expect(groupsPutus.props.fillOpacity).toBe(0.16);

    const putus: AnakSvg[] = groupsPutus.props.children;
    expect(putus).toHaveLength(11);
    expect(putus.map((satu) => satu.props.x)).toEqual([
      -40, 0, 40, 80, 120, 160, 200, 240, 280, 320, 360,
    ]);
    expect(putus.every((satu) => satu.props.y === 368)).toBe(true);
    expect(
      putus.every(
        (satu) => satu.props.width === 16 && satu.props.height === 2 && satu.props.rx === 1,
      ),
    ).toBe(true);
  });

  it('rel dan sinar', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaRel = gaya(pohon, 'rel');
    expect(gayaRel.top).toBe(348);
    expect(gayaRel.height).toBe(4);

    const svgRel = cariSvg(pohon, '0 348 360 4');
    const garisRel: AnakSvg = svgRel.props.children;
    expect(garisRel.props.stroke).toBe('#3A3E4D');
    expect(garisRel.props.strokeWidth).toBe(3);
    expect(garisRel.props.x1).toBe(0);
    expect(garisRel.props.y1).toBe(350);
    expect(garisRel.props.x2).toBe(360);
    expect(garisRel.props.y2).toBe(350);

    const gayaSinar = gaya(pohon, 'sinar');
    expect(gayaSinar.top).toBe(343);
    expect(gayaSinar.height).toBe(14);

    const svgSinar = cariSvg(pohon, '0 343 360 14');
    const sinar: AnakSvg[] = svgSinar.props.children;
    expect(sinar).toHaveLength(3);
    expect(sinar.map((satu) => satu.props.strokeWidth)).toEqual([14, 9, 4]);
    expect(sinar.map((satu) => satu.props.stroke)).toEqual(['#105BFF', '#105BFF', '#6F9BFF']);
    expect(sinar[0].props.strokeOpacity).toBe(0.25);
    expect(sinar[1].props.strokeOpacity).toBe(0.35);
    expect(sinar[2].props.strokeOpacity).toBeUndefined();
    expect(
      sinar.every(
        (satu) => satu.props.x1 === 0 && satu.props.y1 === 350 && satu.props.x2 === 360,
      ),
    ).toBe(true);
  });

  it('garis biru berakhir di bawah roda depan', () => {
    const pohon = render(<Uji {...DASAR} />);

    act(() => {
      if (!geserMotor) {
        throw new Error('nilai geser belum dibuat');
      }
      geserMotor.value = -480;
    });
    renderUlang(pohon, {});
    expect(gaya(pohon, 'garis-biru').transform?.[1].scaleX).toBe(0);

    act(() => {
      if (!geserMotor) {
        throw new Error('nilai geser belum dibuat');
      }
      geserMotor.value = 0;
    });
    renderUlang(pohon, {});
    expect(gaya(pohon, 'garis-biru').transform?.[1].scaleX).toBeCloseTo(221.25 / 360);

    act(() => {
      if (!geserMotor) {
        throw new Error('nilai geser belum dibuat');
      }
      geserMotor.value = 300;
    });
    renderUlang(pohon, {});
    expect(gaya(pohon, 'garis-biru').transform?.[1].scaleX).toBe(1);

    expect(gaya(pohon, 'garis-biru').transform?.[0].translateX).toBe(-180);
    expect(gaya(pohon, 'garis-biru').transform?.[2].translateX).toBe(180);
  });

  it('pantulan rem ikut lampu rem', () => {
    const pohon = render(<Uji {...DASAR} />);

    act(() => {
      if (!remMotor) {
        throw new Error('nilai rem belum dibuat');
      }
      remMotor.value = 0.7;
    });
    renderUlang(pohon, {});

    const gayaPantulan = gaya(pohon, 'pantulan-rem');
    expect(gayaPantulan.left).toBe(82);
    expect(gayaPantulan.top).toBe(349);
    expect(gayaPantulan.opacity).toBe(0.7);

    const svgPantulan = cariSvg(pohon, '0 0 80 10');
    const pantulan: AnakSvg = svgPantulan.props.children;
    expect(pantulan.props.fill).toBe(WARNA_ADEGAN.pantulanRem);
    expect(pantulan.props.fillOpacity).toBe(0.35);
  });

  it('ujung rute di kanan', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaUjung = gaya(pohon, 'ujung');
    expect(gayaUjung.left).toBe(318);
    expect(gayaUjung.top).toBe(332);
    expect(gayaUjung.width).toBe(36);
    expect(gayaUjung.height).toBe(36);

    const svgUjung = cariSvg(pohon, '0 0 36 36');
    const lingkaran: AnakSvg[] = svgUjung.props.children;
    expect(lingkaran).toHaveLength(2);
    expect(lingkaran[0].props.r).toBe(18);
    expect(lingkaran[0].props.fillOpacity).toBe(0.16);
    expect(lingkaran[1].props.r).toBe(6.5);
    expect(lingkaran[1].props.fill).toBe('#6F9BFF');
  });

  it('awal tersembunyi dan tampil', () => {
    const tersembunyi = render(<Uji {...DASAR} tampil={false} />);
    expect(gaya(tersembunyi, 'aspal').opacity).toBe(0);
    expect(gaya(tersembunyi, 'sinar').opacity).toBe(0);
    expect(gaya(tersembunyi, 'ujung').opacity).toBe(0);

    const tampil = render(<Uji {...DASAR} />);
    expect(gaya(tampil, 'aspal').opacity).toBe(1);
    expect(gaya(tampil, 'sinar').opacity).toBe(1);
    expect(gaya(tampil, 'ujung').opacity).toBe(1);
  });

  it('bangun memakai jadwal masuk langsung', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    render(<Uji {...DASAR} tampil={false} />);

    act(() => {
      bangunSekarang()(MASUK_LANGSUNG);
    });

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([200, 520, 520]);
    expect(timing.mock.calls.map((panggilan) => panggilan[1]?.duration)).toEqual([500, 400, 400]);
  });

  it('garis putus mengalir ke kiri', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaPutus = gaya(pohon, 'garis-putus');
    expect(gayaPutus.left).toBe(0);
    expect(gayaPutus.top).toBe(26);
    expect(gayaPutus.width).toBe(416);
    expect(gayaPutus.height).toBe(6);

    const svgPutus = cariSvg(pohon, '0 366 416 6');
    expect(svgPutus.props.width).toBe(416);
    expect(svgPutus.props.height).toBe(6);

    act(() => {
      nilaiSekarang().alir.value = 0.5;
    });
    renderUlang(pohon, {});
    expect(gaya(pohon, 'garis-putus').transform?.[0].translateX).toBe(-20);
  });

  it('jejak cahaya tumbuh dari kiri', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaJejakAwal = gaya(pohon, 'jejak-cahaya');
    expect(gayaJejakAwal.left).toBe(0);
    expect(gayaJejakAwal.top).toBe(344);
    expect(gayaJejakAwal.height).toBe(5);
    expect(gayaJejakAwal.opacity).toBe(0);

    act(() => {
      nilaiSekarang().jejakTampak.value = 0.7;
      nilaiSekarang().jejakLebar.value = 0.5;
    });
    renderUlang(pohon, {});

    const gayaJejak = gaya(pohon, 'jejak-cahaya');
    expect(gayaJejak.opacity).toBe(0.7);
    expect(gayaJejak.transform).toEqual([
      { translateX: -180 },
      { scaleX: 0.5 },
      { translateX: 180 },
    ]);

    const gradien = pohon
      .UNSAFE_getAllByType(LinearGradient)
      .find((satu) => satu.props.id === 'jejak-cahaya');
    if (!gradien) {
      throw new Error('gradien jejak cahaya tidak ditemukan');
    }
    const stop: AnakSvg[] = gradien.props.children;
    expect(stop.map((satu) => satu.props.offset)).toEqual([0, 0.65, 1]);
    expect(stop[0].props.stopColor).toBe(WARNA_ADEGAN.jejak);
    expect(stop[0].props.stopOpacity).toBe(0);
    expect(stop[1].props.stopColor).toBe(WARNA_ADEGAN.jejak);
    expect(stop[1].props.stopOpacity).toBe(1);
    expect(stop[2].props.stopColor).toBe(WARNA_ADEGAN.ujungJejak);
    expect(stop[2].props.stopOpacity).toBe(1);

    const isi = pohon
      .UNSAFE_getAllByType(Rect)
      .filter((satu) => satu.props.fill === 'url(#jejak-cahaya)');
    expect(isi).toHaveLength(1);
    expect(isi[0].props.rx).toBe(2.5);

    const anak = pohon.getByTestId('jalan-panel').children;
    expect(anak[anak.length - 1].props.testID).toBe('jejak-cahaya');
  });

  it('gelombang merambat dari roda depan', () => {
    const pohon = render(<Uji {...DASAR} />);

    expect(gaya(pohon, 'gelombang-kiri').opacity).toBe(0);
    expect(gaya(pohon, 'gelombang-kanan').opacity).toBe(0);

    act(() => {
      nilaiSekarang().gelombangTampak.value = 1;
      nilaiSekarang().gelombang.value = 0.5;
    });
    renderUlang(pohon, {});

    const gayaKiri = gaya(pohon, 'gelombang-kiri');
    expect(gayaKiri.left).toBe(0);
    expect(gayaKiri.width).toBe(221.25);
    expect(gayaKiri.top).toBe(347.5);
    expect(gayaKiri.height).toBe(5);
    expect(gayaKiri.borderRadius).toBe(2.5);
    expect(gayaKiri.opacity).toBe(1);
    expect(gayaKiri.transform).toEqual([
      { translateX: 110.625 },
      { scaleX: 0.5 },
      { translateX: -110.625 },
    ]);

    const gayaKanan = gaya(pohon, 'gelombang-kanan');
    expect(gayaKanan.left).toBe(221.25);
    expect(gayaKanan.width).toBe(138.75);
    expect(gayaKanan.borderRadius).toBe(2.5);
    expect(gayaKanan.opacity).toBe(1);
    expect(gayaKanan.transform).toEqual([
      { translateX: -69.375 },
      { scaleX: 0.5 },
      { translateX: 69.375 },
    ]);
  });

  it('kejut memakai jadwal pembuka', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const deret = jest.spyOn(presets, 'deretTitik');
    render(<Uji {...DASAR} />);

    act(() => {
      kejutSekarang()();
    });

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([1620, 1620]);
    expect(deret.mock.calls[0][0]).toBe(TITIK_GELOMBANG_TAMPAK);
    expect(deret.mock.calls[0][1]).toBe(560);
    expect(deret.mock.calls[0][2]).toBe(presets.standardEasing);
    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 1 &&
          panggilan[1]?.duration === 560 &&
          panggilan[1]?.easing === presets.standardEasing,
      ),
    ).toBe(true);
  });

  it('dasar jalan sampai tepi bawah layar', () => {
    const pohon = render(<Uji {...DASAR} bawah={360} />);

    const gayaDasar = gaya(pohon, 'dasar-jalan');
    expect(gayaDasar.left).toBe(0);
    expect(gayaDasar.top).toBe(99);
    expect(gayaDasar.height).toBe(361);

    const tanpa = render(<Uji {...DASAR} />);
    expect(tanpa.queryByTestId('dasar-jalan')).toBeNull();
  });

  it('melesat memakai jadwal masuk berhasil', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const deret = jest.spyOn(presets, 'deretTitik');
    render(<Uji {...DASAR} />);

    act(() => {
      melesatSekarang()();
    });

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([450, 570, 570]);
    expect(ulang.mock.calls[0][1]).toBe(8);
    expect(ulang.mock.calls[0][2]).toBe(false);
    expect(
      timing.mock.calls.some(
        (panggilan) => panggilan[0] === 1 && panggilan[1]?.duration === 220,
      ),
    ).toBe(true);
    expect(deret.mock.calls.map((panggilan) => panggilan[1])).toEqual([900, 900]);
    expect(deret.mock.calls[0][0]).toBe(TITIK_JEJAK_TAMPAK);
    expect(deret.mock.calls[1][0]).toBe(TITIK_JEJAK_LEBAR);
    expect(deret.mock.calls[0][2]).toBe(presets.motorEasing);
    expect(deret.mock.calls[1][2]).toBe(presets.motorEasing);
  });

  it('garis tipis selebar layar tidak ikut mengecil', () => {
    const pohon = render(<Uji {...DASAR} />);

    expect(cariSvg(pohon, '0 348 360 4').props.preserveAspectRatio).toBe('none');
    expect(cariSvg(pohon, '0 343 360 14').props.preserveAspectRatio).toBe('none');
    expect(cariSvg(pohon, '0 366 416 6').props.preserveAspectRatio).toBe('none');
    expect(cariSvg(pohon, '0 344 360 5').props.preserveAspectRatio).toBe('none');
  });
});
