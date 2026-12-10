/**
 * Tes dunia gerbang malam untuk layar Masuk.
 *
 * Yang diuji: urutan lapis dan geser mode, gambar langit dan bintang, letak
 * gunung, palem, dan gerbang, ayunan palem, serta waktu bangunnya dunia.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { useSharedValue } from 'react-native-reanimated';
import Svg, {
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
} from 'react-native-svg';

import { DuniaGerbang, useDuniaGerbang, type NilaiDunia } from './DuniaGerbang';
import { MASUK_LANGSUNG, type JadwalDunia } from './jadwalAdegan';
import { GESER_DAFTAR, jalurGunung, type ModeAdegan } from './tataAdegan';
import { TITIK_LANGIT, WARNA_ADEGAN } from './warnaAdegan';

/** Bentuk satu langkah transformasi. */
interface Transformasi {
  translateX?: number;
  translateY?: number;
  rotate?: string;
  scale?: number;
  scaleX?: number;
}

/** Bentuk gaya yang dibaca di tes. */
interface Gaya {
  position?: string;
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
  width?: number;
  height?: number;
  opacity?: number;
  borderRadius?: number;
  backgroundColor?: string;
  transform?: Transformasi[];
}

/** Bentuk anak svg yang dibaca di tes. */
interface AnakSvg {
  props: {
    offset?: number;
    stopColor?: string;
    stopOpacity?: number;
  };
}

/** Bentuk anak lapis yang dibaca di tes. */
interface LapisAnak {
  props: { testID?: string };
}

/** Props dasar komponen uji. */
interface PropsUji {
  tampil: boolean;
  gerakBerulang: boolean;
  lebar: number;
  mode: ModeAdegan;
  diam: boolean;
}

const DASAR: PropsUji = {
  tampil: true,
  gerakBerulang: false,
  lebar: 360,
  mode: 'masuk',
  diam: false,
};

/** Nilai dunia dari hook yang terakhir dirender. */
let nilaiDunia: NilaiDunia | null = null;
/** Fungsi bangun dari hook yang terakhir dirender. */
let bangunDunia: ((jadwal: JadwalDunia) => void) | null = null;

/** Komponen uji yang memanggil hook dan menyimpan hasilnya. */
function Uji(props: PropsUji): React.JSX.Element {
  const hasil = useDuniaGerbang({
    tampil: props.tampil,
    gerakBerulang: props.gerakBerulang,
  });
  nilaiDunia = hasil.nilai;
  bangunDunia = hasil.bangun;

  const nilaiMode = useSharedValue(0);

  return (
    <DuniaGerbang
      nilai={hasil.nilai}
      lebar={props.lebar}
      mode={{ mode: props.mode, nilai: nilaiMode, diam: props.diam }}
    />
  );
}

/** Nilai dunia yang terakhir dirender. */
function nilaiSekarang(): NilaiDunia {
  if (!nilaiDunia) {
    throw new Error('nilai dunia belum dibuat');
  }
  return nilaiDunia;
}

/** Fungsi bangun yang terakhir dirender. */
function bangunSekarang(): (jadwal: JadwalDunia) => void {
  if (!bangunDunia) {
    throw new Error('fungsi bangun belum dibuat');
  }
  return bangunDunia;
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

/** Gaya terakhir sebuah elemen, apa adanya tanpa diratakan. */
function gayaTerakhir(pohon: RenderResult, testID: string): unknown {
  const gayaMentah = pohon.getByTestId(testID, { includeHiddenElements: true }).props.style;
  if (Array.isArray(gayaMentah)) {
    return gayaMentah[gayaMentah.length - 1];
  }
  return gayaMentah;
}

/** Mencari satu svg berdasar viewBox-nya. */
function cariSvg(pohon: RenderResult, viewBox: string) {
  const ketemu = pohon
    .UNSAFE_getAllByType(Svg)
    .find((satu) => satu.props.viewBox === viewBox);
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

describe('DuniaGerbang', () => {
  beforeEach(() => {
    nilaiDunia = null;
    bangunDunia = null;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lapisan urut dari belakang dengan geser mode masing-masing', () => {
    const pohon = render(
      <Uji {...DASAR} mode="daftar" diam />,
    );

    const akar = pohon.getByTestId('dunia-gerbang');
    const anak: LapisAnak[] = akar.props.children;
    expect(anak.map((satu) => satu.props.testID)).toEqual([
      'lapis-langit',
      'lapis-gunung',
      'lapis-palem',
      'lapis-gerbang',
    ]);

    expect(gaya(pohon, 'lapis-langit').transform?.[0].translateY).toBe(GESER_DAFTAR.langit);
    expect(gaya(pohon, 'lapis-gunung').transform?.[0].translateY).toBe(GESER_DAFTAR.gunung);
    expect(gaya(pohon, 'lapis-palem').transform?.[0].translateY).toBe(GESER_DAFTAR.palem);
    expect(gaya(pohon, 'lapis-gerbang').transform?.[0].translateY).toBe(GESER_DAFTAR.depan);
  });

  it('langit memakai gradasi dan cahaya biru', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaLangit = gaya(pohon, 'langit');
    expect(gayaLangit.left).toBe(0);
    expect(gayaLangit.top).toBe(-200);
    expect(gayaLangit.width).toBe(360);
    expect(gayaLangit.height).toBe(640);

    const svgLangit = cariSvg(pohon, '0 -200 360 640');
    expect(svgLangit.props.width).toBe(360);
    expect(svgLangit.props.height).toBe(640);

    const gradien = pohon
      .UNSAFE_getAllByType(LinearGradient)
      .find((satu) => satu.props.id === 'langit-adegan');
    if (!gradien) {
      throw new Error('gradien langit tidak ditemukan');
    }
    expect(gradien.props.x1).toBe(0);
    expect(gradien.props.y1).toBe(0);
    expect(gradien.props.x2).toBe(0);
    expect(gradien.props.y2).toBe(440);
    expect(gradien.props.gradientUnits).toBe('userSpaceOnUse');

    const stopLangit: AnakSvg[] = gradien.props.children;
    expect(stopLangit.map((satu) => [satu.props.offset, satu.props.stopColor])).toEqual(
      TITIK_LANGIT.map((titik) => [titik.letak, titik.warna]),
    );

    const cahaya = pohon
      .UNSAFE_getAllByType(RadialGradient)
      .find((satu) => satu.props.id === 'cahaya-langit');
    if (!cahaya) {
      throw new Error('cahaya langit tidak ditemukan');
    }
    expect(cahaya.props.cx).toBe(180);
    expect(cahaya.props.cy).toBe(318);
    expect(cahaya.props.r).toBe(220);

    const stopCahaya: AnakSvg[] = cahaya.props.children;
    expect(stopCahaya.map((satu) => satu.props.offset)).toEqual([0, 0.45, 1]);
    expect(stopCahaya[0].props.stopColor).toBe(WARNA_ADEGAN.cahayaLangit);

    const rectLangit = pohon.UNSAFE_getAllByType(Rect).filter((satu) => satu.props.y === -200);
    expect(rectLangit).toHaveLength(2);
  });

  it('bintang di letaknya dan ikut lebar', () => {
    const pohon = render(<Uji {...DASAR} />);

    const bintangNol = gaya(pohon, 'bintang-0');
    expect(bintangNol.left).toBeCloseTo(22.8);
    expect(bintangNol.top).toBeCloseTo(28.8);
    expect(bintangNol.width).toBeCloseTo(2.4);
    expect(bintangNol.height).toBeCloseTo(2.4);
    expect(bintangNol.borderRadius).toBeCloseTo(1.2);
    expect(bintangNol.backgroundColor).toBe(WARNA_ADEGAN.bintang);
    expect(gaya(pohon, 'bintang-2').opacity).toBeCloseTo(0.6);

    const pohonLebar = render(<Uji {...DASAR} lebar={720} />);
    expect(gaya(pohonLebar, 'bintang-0').left).toBeCloseTo(46.8);
  });

  it('gunung digeser ke tengah dan diperlebar', () => {
    const pohon = render(<Uji {...DASAR} lebar={412} />);

    const gayaGunung = gaya(pohon, 'gunung');
    expect(gayaGunung.left).toBe(-200);
    expect(gayaGunung.width).toBe(812);
    expect(gayaGunung.height).toBe(440);

    const svgGunung = cariSvg(pohon, '-200 0 812 440');
    expect(svgGunung.props.width).toBe(812);

    const jalur = jalurGunung(412);
    const paths = pohon.UNSAFE_getAllByType(Path).map((satu) => satu.props.d);
    expect(paths).toContain(jalur.gunung);
    expect(paths).toContain(jalur.punggung);
    expect(paths).toContain(jalur.bukit);
  });

  it('palem dan gerbang kanan menempel di tepi kanan', () => {
    const pohon = render(<Uji {...DASAR} lebar={412} />);

    expect(gaya(pohon, 'palem-kiri').left).toBe(0);
    expect(gaya(pohon, 'palem-kanan').left).toBe(52);
    expect(gaya(pohon, 'gerbang-kiri').left).toBe(0);
    expect(gaya(pohon, 'gerbang-kanan').left).toBe(52);

    expect(gaya(pohon, 'pelita-kiri').left).toBe(72);
    expect(gaya(pohon, 'pelita-kiri').top).toBe(316);
    expect(gaya(pohon, 'pelita-kanan').left).toBe(248);

    const cermin = pohon
      .UNSAFE_getAllByType(G)
      .some((satu) => satu.props.transform === 'translate(360 0) scale(-1 1)');
    expect(cermin).toBe(true);
  });

  it('ayun palem berporos di akar batang', () => {
    const pohon = render(<Uji {...DASAR} />);

    act(() => {
      nilaiSekarang().ayunPalem[0].value = 1.2;
      nilaiSekarang().ayunPalem[1].value = -1;
    });
    renderUlang(pohon, {});

    expect(gaya(pohon, 'palem-kiri').transform).toEqual([
      { translateX: -80 },
      { translateY: 132 },
      { rotate: '1.2deg' },
      { translateX: 80 },
      { translateY: -132 },
    ]);
    expect(gaya(pohon, 'palem-kanan').transform).toEqual([
      { translateX: 82 },
      { translateY: 132 },
      { rotate: '-1deg' },
      { translateX: -82 },
      { translateY: -132 },
    ]);
  });

  it('belum tampil semua lapisan menunggu dibangun', () => {
    const pohon = render(<Uji {...DASAR} tampil={false} />);

    expect(gaya(pohon, 'langit').opacity).toBe(0);
    expect(gaya(pohon, 'bintang').opacity).toBe(0);
    expect(gaya(pohon, 'gunung').opacity).toBe(0);
    expect(gaya(pohon, 'gunung').transform?.[0].translateY).toBe(190);
    expect(gaya(pohon, 'palem').opacity).toBe(0);
    expect(gaya(pohon, 'palem').transform?.[0].translateY).toBe(200);
    expect(gaya(pohon, 'gerbang-kiri').opacity).toBe(0);
    expect(gaya(pohon, 'gerbang-kiri').transform?.[0].translateX).toBe(-90);
    expect(gaya(pohon, 'gerbang-kiri').transform?.[1].translateY).toBe(150);
    expect(gaya(pohon, 'gerbang-kanan').transform?.[0].translateX).toBe(90);
    expect(gaya(pohon, 'pelita-kiri').opacity).toBe(0);
  });

  it('tampil semua di tempat', () => {
    const pohon = render(<Uji {...DASAR} />);

    expect(gaya(pohon, 'langit').opacity).toBe(1);
    expect(gaya(pohon, 'bintang').opacity).toBe(1);
    expect(gaya(pohon, 'gunung').opacity).toBe(1);
    expect(gaya(pohon, 'gunung').transform?.[0].translateY).toBe(0);
    expect(gaya(pohon, 'palem').opacity).toBe(1);
    expect(gaya(pohon, 'palem').transform?.[0].translateY).toBe(0);
    expect(gaya(pohon, 'gerbang-kiri').opacity).toBe(1);
    expect(gaya(pohon, 'gerbang-kiri').transform?.[0].translateX).toBeCloseTo(0);
    expect(gaya(pohon, 'gerbang-kanan').transform?.[0].translateX).toBeCloseTo(0);
    expect(gaya(pohon, 'pelita-kiri').opacity).toBe(1);
  });

  it('gaya pelita lewat useAnimatedStyle', () => {
    const gaya = jest.spyOn(reanimated, 'useAnimatedStyle');
    const pohon = render(<Uji {...DASAR} />);

    const gayaKiri = gayaTerakhir(pohon, 'pelita-kiri');
    const gayaKanan = gayaTerakhir(pohon, 'pelita-kanan');

    const hasil: unknown[] = gaya.mock.results.map((satu) => satu.value);
    expect(hasil.some((nilai) => nilai === gayaKiri)).toBe(true);
    expect(hasil.some((nilai) => nilai === gayaKanan)).toBe(true);
  });

  it('bangun memakai jadwal masuk langsung', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const pohon = render(<Uji {...DASAR} tampil={false} />);

    act(() => {
      bangunSekarang()(MASUK_LANGSUNG);
    });

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([
      0, 300, 40, 180, 120, 760,
    ]);
    expect(timing.mock.calls.map((panggilan) => panggilan[1]?.duration)).toEqual([
      700, 700, 700, 660, 720, 500,
    ]);

    renderUlang(pohon, { tampil: false });
    expect(gaya(pohon, 'langit').opacity).toBe(1);
    expect(gaya(pohon, 'bintang').opacity).toBe(1);
    expect(gaya(pohon, 'gunung').opacity).toBe(1);
    expect(gaya(pohon, 'palem').opacity).toBe(1);
    expect(gaya(pohon, 'gerbang-kiri').opacity).toBe(1);
    expect(gaya(pohon, 'pelita-kiri').opacity).toBe(1);
  });

  it('gerak berulang jalan saat diizinkan', () => {
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const jeda = jest.spyOn(reanimated, 'withDelay');

    render(<Uji {...DASAR} gerakBerulang />);

    expect(ulang).toHaveBeenCalledTimes(12);
    expect(ulang.mock.calls.every((panggilan) => panggilan[1] === -1)).toBe(true);

    const jedaDipakai = jeda.mock.calls.map((panggilan) => panggilan[0]);
    expect(jedaDipakai).toContain(0);
    expect(jedaDipakai).toContain(300);
    expect(jedaDipakai).toContain(400);
    expect(jedaDipakai).toContain(800);
    expect(jedaDipakai).toContain(900);
    expect(jedaDipakai).toContain(1500);
    expect(jedaDipakai).toContain(2600);
  });

  it('gerak berulang tidak jalan saat dilarang', () => {
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const pohon = render(<Uji {...DASAR} />);

    expect(ulang).not.toHaveBeenCalled();
    expect(gaya(pohon, 'bintang-0').opacity).toBe(1);
    expect(gaya(pohon, 'palem-kiri').transform?.[2].rotate).toBe('0deg');
    expect(gaya(pohon, 'bintang-jatuh').opacity).toBe(0);
    expect(gaya(pohon, 'cahaya-pelita-kiri').opacity).toBe(1);
    expect(gaya(pohon, 'cahaya-pelita-kiri').transform?.[0].scale).toBe(1);
  });

  it('gerak berulang berhenti saat danach dilarang', () => {
    const pohon = render(<Uji {...DASAR} gerakBerulang />);
    const batal = jest.spyOn(reanimated, 'cancelAnimation');

    renderUlang(pohon, { gerakBerulang: false });

    expect(batal).toHaveBeenCalled();
    expect(nilaiSekarang().kelip[0].value).toBe(1);
    expect(nilaiSekarang().bintangJatuh.value).toBe(0);
    expect(nilaiSekarang().ayunPalem[0].value).toBe(0);
    expect(nilaiSekarang().pelitaSkala[0].value).toBe(1);
    expect(nilaiSekarang().pelitaTampak[0].value).toBe(1);
  });

  it('bintang jatuh dari kemajuan siklusnya', () => {
    const pohon = render(<Uji {...DASAR} />);

    act(() => {
      nilaiSekarang().bintangJatuh.value = 0.5;
    });
    renderUlang(pohon, {});
    expect(gaya(pohon, 'bintang-jatuh').opacity).toBe(0);

    act(() => {
      nilaiSekarang().bintangJatuh.value = 0.87;
    });
    renderUlang(pohon, {});
    expect(gaya(pohon, 'bintang-jatuh').opacity).toBeCloseTo(0.5);

    act(() => {
      nilaiSekarang().bintangJatuh.value = 0.915;
    });
    renderUlang(pohon, {});
    expect(gaya(pohon, 'bintang-jatuh').opacity).toBeCloseTo(0.5);
    expect(gaya(pohon, 'bintang-jatuh').transform?.[0].translateX).toBeCloseTo(-42);
    expect(gaya(pohon, 'bintang-jatuh').transform?.[1].translateY).toBeCloseTo(26);

    act(() => {
      nilaiSekarang().bintangJatuh.value = 0.97;
    });
    renderUlang(pohon, {});
    expect(gaya(pohon, 'bintang-jatuh').opacity).toBe(0);
    expect(gaya(pohon, 'bintang-jatuh').transform?.[0].translateX).toBeCloseTo(-84);
    expect(gaya(pohon, 'bintang-jatuh').transform?.[1].translateY).toBeCloseTo(52);
  });
});
