/**
 * Tes motor sinematik untuk layar Masuk.
 *
 * Yang diuji: tempat motor di layar, poros tukiknya, urutan lapis gambar,
 * warna dan nilai gerak gambar motor, serta gerak datang dan taruh motor.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import {
  act,
  render,
  type RenderResult,
} from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';

import { RiderArt } from '../components/RiderArt';
import * as presets from '../components/motion/presets';
import {
  MotorSinematik,
  useMotorSinematik,
  type NilaiMotor,
} from './MotorSinematik';
import {
  TITIK_ANGKAT,
  TITIK_ASAP_SEBAR,
  TITIK_ASAP_TAMPAK,
  TITIK_DEBU_SEBAR,
  TITIK_KEPALA,
  TITIK_REM,
  TITIK_TUKIK,
  kurvaLesat,
  kurvaPudar,
} from './jadwalAdegan';
import { WARNA_ADEGAN } from './warnaAdegan';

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
  width?: number;
  height?: number;
  opacity?: number;
  borderRadius?: number;
  backgroundColor?: string;
  transform?: Transformasi[];
}

/** Bentuk props motor yang dibaca di tes. */
interface PropsMotor {
  geser?: unknown;
  condong?: unknown;
  lebar?: number;
  warna?: string;
  isi?: string;
  isiRoda?: string;
  lampuDepan?: string;
  jarakRoda?: unknown;
  kepala?: unknown;
  jari?: unknown;
  lengan?: SharedValue<number>;
}

/** Bentuk anak motor yang dibaca di tes. */
interface AnakMotor {
  props: { testID?: string; children?: unknown };
  type?: unknown;
}

/** Memeriksa apakah satu anak motor punya props. */
function adalahAnakMotor(satu: unknown): satu is AnakMotor {
  return typeof satu === 'object' && satu !== null && 'props' in satu;
}

/** Mengubah anak motor jadi daftar datar, karena debu diletakkan per indeks. */
function anakMotor(children: unknown): AnakMotor[] {
  if (Array.isArray(children)) {
    return children.flatMap(anakMotor);
  }
  return adalahAnakMotor(children) ? [children] : [];
}

/** Props dasar komponen uji. */
interface PropsUji {
  geserAwal: number;
  kiri: number;
  denganLengan?: boolean;
}

const DASAR: PropsUji = {
  geserAwal: -480,
  kiri: 105,
};

/** Hasil hook yang terakhir dirender. */
let hasilMotor: {
  nilai: NilaiMotor;
  datang: (jeda: number, geserDatang: number) => void;
  taruh: (geser: number) => void;
  pergi: (geserPergi: number) => void;
  melesat: (geserLesat: number) => void;
  nyalakan: () => void;
} | null = null;

/** Komponen uji yang memanggil hook dan menyimpan hasilnya. */
function Uji(props: PropsUji): React.JSX.Element {
  const hasil = useMotorSinematik(props.geserAwal);
  const lengan = useSharedValue(12);
  hasilMotor = hasil;

  return (
    <MotorSinematik
      nilai={hasil.nilai}
      kiri={props.kiri}
      lengan={props.denganLengan ? lengan : undefined}
    />
  );
}

/** Hasil hook yang terakhir dirender. */
function hasilSekarang(): {
  nilai: NilaiMotor;
  datang: (jeda: number, geserDatang: number) => void;
  taruh: (geser: number) => void;
  pergi: (geserPergi: number) => void;
  melesat: (geserLesat: number) => void;
  nyalakan: () => void;
} {
  if (!hasilMotor) {
    throw new Error('hasil hook belum dibuat');
  }
  return hasilMotor;
}

/** Membaca gaya satu bagian yang sedang dirender. */
function gaya(pohon: RenderResult, testID: string): Gaya {
  return gayaMentah(StyleSheet.flatten(cari(pohon, testID).props.style));
}

/** Mengubah gaya mentah jadi bentuk yang bisa dibaca. */
function gayaMentah(nilai: unknown): Gaya {
  if (typeof nilai !== 'object' || nilai === null) {
    return {};
  }
  return nilai;
}

/** Mencari bagian motor, termasuk yang disembunyikan dari pembaca layar. */
function cari(pohon: RenderResult, testID: string): ReturnType<RenderResult['getByTestId']> {
  return pohon.getByTestId(testID, { includeHiddenElements: true });
}

/** Render ulang komponen uji supaya nilai bersama yang diubah ikut terbaca. */
function renderUlang(pohon: RenderResult, props: Partial<PropsUji>): RenderResult {
  pohon.rerender(<Uji {...DASAR} {...props} />);
  return pohon;
}

describe('MotorSinematik', () => {
  beforeEach(() => {
    hasilMotor = null;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('akar di tempat motor dan digeser', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaAkar = gaya(pohon, 'motor-sinematik');
    expect(gayaAkar.left).toBe(105);
    expect(gayaAkar.top).toBe(260);
    expect(gayaAkar.width).toBe(150);
    expect(gayaAkar.height).toBe(97.5);
    expect(gayaAkar.transform?.[0].translateX).toBe(-480);

    const akar = cari(pohon, 'motor-sinematik');
    expect(akar.props.pointerEvents).toBe('none');
    expect(akar.props.accessibilityElementsHidden).toBe(true);
    expect(akar.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('tukik berporos di bawah roda depan', () => {
    const pohon = render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().nilai.tukik.value = 8;
    });
    renderUlang(pohon, {});

    expect(gaya(pohon, 'motor-tukik').transform).toEqual([
      { translateX: 41.25 },
      { translateY: 41.25 },
      { rotate: '8deg' },
      { translateX: -41.25 },
      { translateY: -41.25 },
    ]);
  });

  it('lapisan urut dari belakang', () => {
    const pohon = render(<Uji {...DASAR} />);

    const tukik = cari(pohon, 'motor-tukik');
    const anak = anakMotor(tukik.props.children);
    expect(anak[3].props.testID).toBe('motor-mesin');
    expect(anakMotor(anak[3].props.children).some((satu) => satu.type === RiderArt)).toBe(
      true,
    );
    expect(
      anak.map((satu) => satu.props.testID).filter((nama) => nama !== undefined),
    ).toEqual([
      'motor-laju',
      'motor-bayangan',
      'motor-sorot',
      'motor-mesin',
      'motor-kabur',
      'motor-lampu-rem',
      'motor-percik',
      'debu-0',
      'debu-1',
      'debu-2',
      'debu-3',
      'debu-4',
      'debu-5',
      'debu-6',
      'debu-7',
      'debu-8',
      'debu-9',
    ]);
  });

  it('gambar motor diberi warna, isi, dan nilai gerak', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gambar = pohon.UNSAFE_getByType(RiderArt).props as PropsMotor;
    expect(gambar.lebar).toBe(150);
    expect(gambar.warna).toBe('#E3E7F1');
    expect(gambar.isi).toBe('#1E2230');
    expect(gambar.isiRoda).toBe('#0A0D17');
    expect(gambar.lampuDepan).toBe('#FFF1D6');
    expect(gambar.jarakRoda).toBe(hasilSekarang().nilai.geser);
    expect(gambar.kepala).toBe(hasilSekarang().nilai.kepala);
    expect(gambar.jari).toBe(hasilSekarang().nilai.jari);
    expect(gambar.geser).toBeUndefined();
    expect(gambar.condong).toBeUndefined();
    expect(gambar.lengan).toBeUndefined();

    const denganLengan = render(<Uji {...DASAR} denganLengan />);
    const gambarLengan = denganLengan.UNSAFE_getByType(RiderArt).props as PropsMotor;
    expect(gambarLengan.lengan?.value).toBe(12);
  });

  it('garis laju dan cakram kabur ikut nilai laju', () => {
    const pohon = render(<Uji {...DASAR} />);

    const laju = pohon
      .UNSAFE_getAllByType(Path)
      .filter((satu) => satu.props.stroke === WARNA_ADEGAN.garisLaju)
      .map((satu) => ({ d: satu.props.d, tebal: satu.props.strokeWidth }));
    expect(laju).toEqual([
      { d: 'M-4 16 H-90', tebal: 2.5 },
      { d: 'M0 34 H-120', tebal: 2 },
      { d: 'M4 50 H-140', tebal: 3 },
      { d: 'M14 66 H-80', tebal: 2 },
      { d: 'M26 84 H-60', tebal: 2 },
    ]);

    act(() => {
      hasilSekarang().nilai.laju.value = 0.6;
    });
    renderUlang(pohon, {});

    expect(gaya(pohon, 'motor-laju').opacity).toBe(0.6);
    expect(gaya(pohon, 'motor-kabur').opacity).toBe(0.6);

    const kabur = cari(pohon, 'motor-kabur');
    const cakram: { props: { style: unknown } }[] = kabur.props.children;
    const gayaCakram = cakram.map((satu) => gayaMentah(StyleSheet.flatten(satu.props.style)));
    expect(gayaCakram[0].left).toBeCloseTo(28.59375);
    expect(gayaCakram[0].top).toBeCloseTo(69.84375);
    expect(gayaCakram[0].width).toBeCloseTo(17.8125);
    expect(gayaCakram[0].borderRadius).toBeCloseTo(8.90625);
    expect(gayaCakram[0].backgroundColor).toBe(WARNA_ADEGAN.kabur);
    expect(gayaCakram[1].left).toBeCloseTo(107.34375);
  });

  it('sorot memanjang dari lampu depan', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaSorot = gaya(pohon, 'motor-sorot');
    expect(gayaSorot.left).toBeCloseTo(108.75);
    expect(gayaSorot.top).toBeCloseTo(15);
    expect(gayaSorot.width).toBeCloseTo(148.125);
    expect(gayaSorot.height).toBeCloseTo(82.5);

    act(() => {
      hasilSekarang().nilai.sorotSkala.value = 1.9;
      hasilSekarang().nilai.sorotTampak.value = 0.5;
    });
    renderUlang(pohon, {});

    expect(gaya(pohon, 'motor-sorot').transform).toEqual([
      { translateX: -74.0625 },
      { scaleX: 1.9 },
      { translateX: 74.0625 },
    ]);
    expect(gaya(pohon, 'motor-sorot').opacity).toBe(0.5);
  });

  it('lampu rem, percik, dan debu di tempatnya', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaRem = gaya(pohon, 'motor-lampu-rem');
    expect(gayaRem.left).toBeCloseTo(-6.5625);
    expect(gayaRem.top).toBeCloseTo(22.5);
    expect(gayaRem.width).toBeCloseTo(45);

    const gayaPercik = gaya(pohon, 'motor-percik');
    expect(gayaPercik.left).toBeCloseTo(91.875);
    expect(gayaPercik.top).toBeCloseTo(65.625);
    expect(gayaPercik.width).toBeCloseTo(48.75);

    const gayaDebu = gaya(pohon, 'debu-0');
    expect(gayaDebu.left).toBeCloseTo(115.3125);
    expect(gayaDebu.top).toBeCloseTo(83.4375);
    expect(gayaDebu.width).toBeCloseTo(9.375);
    expect(gayaDebu.borderRadius).toBeCloseTo(4.6875);

    act(() => {
      hasilSekarang().nilai.debuSebar[0].value = 0.5;
      hasilSekarang().nilai.debuSebar[1].value = 1;
    });
    renderUlang(pohon, {});

    expect(gaya(pohon, 'debu-0').transform).toEqual([
      { translateX: 10.3125 },
      { translateY: -6.5625 },
      { scale: 1.35 },
    ]);

    const gayaDebuGenap = gaya(pohon, 'debu-1');
    expect(gayaDebuGenap.transform?.[0].translateX).toBeCloseTo(9.375);
    expect(gayaDebuGenap.transform?.[1].translateY).toBeCloseTo(-20.625);
    expect(gayaDebuGenap.transform?.[2].scale).toBeCloseTo(2.2);
  });

  it('percik membesar dari tengah', () => {
    const pohon = render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().nilai.percikSkala.value = 2;
    });
    renderUlang(pohon, {});

    expect(gaya(pohon, 'motor-percik').transform).toEqual([{ scale: 2 }]);
  });

  it('nilai awal diam', () => {
    render(<Uji {...DASAR} />);

    const nilai = hasilSekarang().nilai;
    expect(nilai.geser.value).toBe(-480);
    expect(nilai.jari.value).toBe(1);
    expect(nilai.laju.value).toBe(0);
    expect(nilai.sorotSkala.value).toBe(1);
    expect(nilai.sorotTampak.value).toBe(1);
    expect(nilai.rem.value).toBe(0);
    expect(nilai.tukik.value).toBe(0);
    expect(nilai.kepala.value).toBe(0);
    expect(nilai.percikTampak.value).toBe(0);
    expect(nilai.percikSkala.value).toBe(1);
    expect(nilai.debuTampak[0].value).toBe(0);
    expect(nilai.debuSebar[0].value).toBe(0);
  });

  it('datang memakai jadwal rem', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const deret = jest.spyOn(presets, 'deretTitik');
    render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().datang(150, -480);
    });

    const jedaDipakai = jeda.mock.calls.map((panggilan) => panggilan[0]).sort((a, b) => a - b);
    expect(jedaDipakai).toEqual([
      150, 150, 150, 150, 150, 150, 550, 600, 820, 820, 840, 840, 870, 870,
    ]);

    expect(
      timing.mock.calls.some(
        (panggilan) => panggilan[0] === -70 && panggilan[1]?.duration === 385,
      ),
    ).toBe(true);
    expect(
      timing.mock.calls.some((panggilan) => panggilan[0] === 0 && panggilan[1]?.duration === 315),
    ).toBe(true);

    const deretDipakai = deret.mock.calls;
    expect(deretDipakai.filter((panggilan) => panggilan[0] === TITIK_TUKIK)).toHaveLength(1);
    expect(deretDipakai.find((panggilan) => panggilan[0] === TITIK_TUKIK)?.[1]).toBe(800);
    expect(deretDipakai.find((panggilan) => panggilan[0] === TITIK_KEPALA)?.[1]).toBe(1260);
    expect(deretDipakai.find((panggilan) => panggilan[0] === TITIK_REM)?.[1]).toBe(900);
    expect(deretDipakai.filter((panggilan) => panggilan[0] === TITIK_DEBU_SEBAR)).toHaveLength(2);
    expect(
      deretDipakai.find((panggilan) => panggilan[0] === TITIK_DEBU_SEBAR)?.[1],
    ).toBe(700);

    const nilai = hasilSekarang().nilai;
    expect(nilai.geser.value).toBe(0);
    expect(nilai.jari.value).toBe(1);
    expect(nilai.laju.value).toBe(0);
    expect(nilai.rem.value).toBe(0);
    expect(nilai.tukik.value).toBe(0);
    expect(nilai.kepala.value).toBe(0);
    expect(nilai.percikTampak.value).toBe(0);
    expect(nilai.percikSkala.value).toBe(2.6);
    expect(nilai.debuTampak[0].value).toBe(0);
    expect(nilai.debuSebar[0].value).toBe(1);
  });

  it('mesin nyala di tempat', () => {
    const pohon = render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().nilai.mesin.value = -0.7;
    });
    renderUlang(pohon, {});

    expect(gaya(pohon, 'motor-mesin').transform).toEqual([{ translateY: -0.7 }]);
  });

  it('nyalakan memakai jadwal pembuka', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const deret = jest.spyOn(presets, 'deretTitik');
    render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().nyalakan();
    });

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([2120, 2170, 2170]);

    expect(
      ulang.mock.calls.map((panggilan) => [panggilan[1], panggilan[2]]),
    ).toEqual([
      [10, true],
      [2, false],
      [2, false],
    ]);

    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === -0.7 &&
          panggilan[1]?.duration === 90 &&
          panggilan[1]?.easing === reanimated.Easing.linear,
      ),
    ).toBe(true);

    expect(
      deret.mock.calls.some(
        (panggilan) =>
          panggilan[0] === TITIK_ASAP_TAMPAK &&
          panggilan[1] === 800 &&
          panggilan[2] === kurvaPudar,
      ),
    ).toBe(true);
    expect(
      deret.mock.calls.some(
        (panggilan) =>
          panggilan[0] === TITIK_ASAP_SEBAR &&
          panggilan[1] === 800 &&
          panggilan[2] === kurvaPudar,
      ),
    ).toBe(true);
  });

  it('taruh sesudah mesin nyala mengembalikan semuanya', () => {
    render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().nyalakan();
    });

    act(() => {
      hasilSekarang().taruh(287);
    });

    const nilai = hasilSekarang().nilai;
    expect(nilai.mesin.value).toBe(0);
    expect(nilai.asapTampak.value).toBe(0);
    expect(nilai.asapSebar.value).toBe(0);
  });

  it('taruh tanpa gerak', () => {
    const batal = jest.spyOn(reanimated, 'cancelAnimation');
    render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().taruh(287);
    });

    const nilai = hasilSekarang().nilai;
    expect(nilai.geser.value).toBe(287);
    expect(nilai.jari.value).toBe(1);
    expect(nilai.laju.value).toBe(0);
    expect(nilai.rem.value).toBe(0);
    expect(nilai.tukik.value).toBe(0);
    expect(nilai.kepala.value).toBe(0);
    expect(nilai.percikTampak.value).toBe(0);
    expect(nilai.percikSkala.value).toBe(1);
    expect(nilai.debuTampak[0].value).toBe(0);
    expect(nilai.debuSebar[0].value).toBe(0);
    expect(batal).toHaveBeenCalled();
  });

  it('ban depan terangkat dari roda belakang', () => {
    const pohon = render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().nilai.angkat.value = -6;
    });
    renderUlang(pohon, {});

    expect(gaya(pohon, 'motor-angkat').transform).toEqual([
      { translateX: -37.5 },
      { translateY: 41.25 },
      { rotate: '-6deg' },
      { translateX: 37.5 },
      { translateY: -41.25 },
    ]);
  });

  it('asap di belakang motor dan tertinggal di jalan', () => {
    const pohon = render(<Uji {...DASAR} />);

    const gayaAsap = gaya(pohon, 'motor-asap');
    expect(gayaAsap.left).toBeCloseTo(9.84375);
    expect(gayaAsap.top).toBeCloseTo(71.71875);
    expect(gayaAsap.width).toBeCloseTo(6.5625);
    expect(gayaAsap.opacity).toBe(0);

    act(() => {
      hasilSekarang().nilai.geser.value = 100;
      hasilSekarang().nilai.asapSebar.value = 0.5;
      hasilSekarang().nilai.asapTampak.value = 0.5;
    });
    renderUlang(pohon, {});

    const gayaAsapBaru = gaya(pohon, 'motor-asap');
    expect(gayaAsapBaru.transform).toEqual([
      { translateX: -108.4375 },
      { translateY: -3.75 },
      { scale: 1.4 },
    ]);
    expect(gayaAsapBaru.opacity).toBe(0.5);

    const anak = anakMotor(cari(pohon, 'motor-sinematik').props.children);
    expect(anak.map((satu) => satu.props.testID)).toEqual(['motor-asap', 'motor-angkat']);
  });

  it('pergi dari tengah gerak datang', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const jeda = jest.spyOn(reanimated, 'withDelay');
    render(<Uji {...DASAR} />);

    act(() => {
      const nilai = hasilSekarang().nilai;
      nilai.geser.value = -300;
      nilai.rem.value = 1;
      nilai.tukik.value = 8;
      nilai.kepala.value = 18;
      nilai.laju.value = 1;
      nilai.jari.value = 0.15;
      nilai.sorotSkala.value = 1.9;
      nilai.percikTampak.value = 1;
      nilai.debuTampak[0].value = 0.8;
    });

    act(() => {
      hasilSekarang().pergi(287);
    });

    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 287 &&
          panggilan[1]?.duration === 380 &&
          panggilan[1]?.easing === presets.exitEasing,
      ),
    ).toBe(true);
    const selain = timing.mock.calls.filter((panggilan) => panggilan[0] !== 287);
    expect(selain.length).toBeGreaterThan(0);
    expect(selain.every((panggilan) => panggilan[1]?.duration === 120)).toBe(true);
    expect(jeda).not.toHaveBeenCalled();

    const nilai = hasilSekarang().nilai;
    expect(nilai.geser.value).toBe(287);
    expect(nilai.jari.value).toBe(1);
    expect(nilai.laju.value).toBe(0);
    expect(nilai.sorotSkala.value).toBe(1);
    expect(nilai.sorotTampak.value).toBe(1);
    expect(nilai.rem.value).toBe(0);
    expect(nilai.tukik.value).toBe(0);
    expect(nilai.kepala.value).toBe(0);
    expect(nilai.percikTampak.value).toBe(0);
    expect(nilai.debuTampak[0].value).toBe(0);
    expect(nilai.debuTampak[1].value).toBe(0);
  });

  it('melesat memakai jadwal masuk berhasil', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const deret = jest.spyOn(presets, 'deretTitik');
    render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().melesat(405);
    });

    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual([
      450, 450, 530, 530, 590, 690, 690,
    ]);

    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 405 &&
          panggilan[1]?.duration === 720 &&
          panggilan[1]?.easing === kurvaLesat,
      ),
    ).toBe(true);
    expect(
      timing.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 1.6 &&
          panggilan[1]?.duration === 500 &&
          panggilan[1]?.easing === kurvaPudar,
      ),
    ).toBe(true);
    expect(
      timing.mock.calls.some(
        (panggilan) => panggilan[0] === 1 && panggilan[1]?.duration === 180,
      ),
    ).toBe(true);
    expect(
      timing.mock.calls.some(
        (panggilan) => panggilan[0] === 0.15 && panggilan[1]?.duration === 180,
      ),
    ).toBe(true);

    expect(
      deret.mock.calls.some(
        (panggilan) => panggilan[0] === TITIK_ANGKAT && panggilan[1] === 760,
      ),
    ).toBe(true);

    const nilai = hasilSekarang().nilai;
    expect(nilai.geser.value).toBe(405);
    expect(nilai.angkat.value).toBe(-1);
    expect(nilai.laju.value).toBe(1);
    expect(nilai.jari.value).toBe(0.15);
    expect(nilai.asapTampak.value).toBe(0);
    expect(nilai.asapSebar.value).toBe(1);
  });

  it('taruh sesudah melesat mengembalikan semuanya', () => {
    render(<Uji {...DASAR} />);

    act(() => {
      hasilSekarang().melesat(405);
    });

    act(() => {
      hasilSekarang().taruh(287);
    });

    const nilai = hasilSekarang().nilai;
    expect(nilai.angkat.value).toBe(0);
    expect(nilai.asapTampak.value).toBe(0);
    expect(nilai.asapSebar.value).toBe(0);
    expect(nilai.laju.value).toBe(0);
    expect(nilai.jari.value).toBe(1);
    expect(nilai.sorotSkala.value).toBe(1);
  });
});
