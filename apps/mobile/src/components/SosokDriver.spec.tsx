/**
 * Tes komponen SosokDriver.
 *
 * Gambar sosok driver yang turun dari motor, dilihat dari samping atau dari
 * depan.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';
import { G, Path, Rect } from 'react-native-svg';

import { SosokDriver } from './SosokDriver';
import { TEBAL_CANGKANG, TEBAL_KACA, TEBAL_PET, UKURAN_RIDER } from './RiderArt';
import {
  KELUAR_TIDAK,
  keadaanAwal,
  keadaanBuka,
  keadaanSosok,
  titikSosok,
  type AdeganDriver,
  type KeadaanSosok,
} from './gerakSosok';
import { JALUR_CANGKANG, JALUR_KACA, JALUR_PET } from '../theme/Logo';
import { themes } from '../theme/tokens';

const JALUR_KUBAH = 'M-10 21 V9 C-10 1 -5 -3 0 -3 C5 -3 10 1 10 9 V21 Z';
const JALUR_KACA_DEPAN = 'M-6 7 H6 V13 H-6 Z';

/** Gambar dengan keadaan sosok yang diberikan. */
function Gambar({
  adegan,
  keadaan: nilai,
}: {
  adegan: AdeganDriver;
  keadaan?: KeadaanSosok;
}): React.JSX.Element {
  const keadaan = useSharedValue(nilai ?? keadaanAwal());
  return <SosokDriver keadaan={keadaan} adegan={adegan} />;
}

/** Gaya sebuah bagian gambar. */
function gaya(pohon: ReturnType<typeof render>, testID: string) {
  return StyleSheet.flatten(
    pohon.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );
}

/** Sudut putar sebuah bagian gambar, dalam derajat. */
function sudut(pohon: ReturnType<typeof render>, testID: string): number {
  const gayaBagian = gaya(pohon, testID);
  const putaran = gayaBagian.transform.find(
    (item: { rotate?: string }) => item.rotate !== undefined,
  );
  return Number(String(putaran.rotate).replace('deg', ''));
}

/** Semua jalur gambar, apa adanya. */
function jalur(pohon: ReturnType<typeof render>): string[] {
  return pohon.UNSAFE_getAllByType(Path).map((el) => String(el.props.d));
}

/** Jalur gambar dengan isi tertentu. */
function jalurSatu(pohon: ReturnType<typeof render>, isi: string) {
  return pohon.UNSAFE_getAllByType(Path).find((el) => el.props.d === isi);
}

describe('SosokDriver', () => {
  it('sosok disembunyikan dari pembaca layar dan tidak menangkap sentuhan', () => {
    const pohon = render(<Gambar adegan="hitungUang" />);

    const akar = pohon.getByTestId('sosok-driver', { includeHiddenElements: true });
    expect(akar.props.accessibilityElementsHidden).toBe(true);
    expect(akar.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(akar.props.pointerEvents).toBe('none');
  });

  it('sosok tidak terlihat sebelum gerak dimulai', () => {
    const pohon = render(<Gambar adegan="hitungUang" />);

    expect(gaya(pohon, 'sosok-samping').opacity).toBe(0);
    expect(gaya(pohon, 'sosok-depan').opacity).toBe(0);
  });

  it('kaki depan berdiri di pinggul dan miring sesuai langkah', () => {
    const keadaan = keadaanBuka('hitungUang', 2360);
    const pohon = render(<Gambar adegan="hitungUang" keadaan={keadaan} />);

    const gayaKaki = gaya(pohon, 'garis-kaki-dekat');
    expect(gayaKaki.transform[0]).toEqual({ translateX: 160 * UKURAN_RIDER.skala });
    expect(gayaKaki.transform[1]).toEqual({ translateY: 58 * UKURAN_RIDER.skala });
    expect(sudut(pohon, 'garis-kaki-dekat')).toBeCloseTo(-14, 3);
    expect(gayaKaki.transform[3].scaleY).toBeCloseTo(1, 3);
    expect(gaya(pohon, 'sosok-samping').opacity).toBe(1);
  });

  it('uang ditumpuk dengan sudut yang berbeda', () => {
    const keadaan = keadaanBuka('hitungUang', 2360);
    const pohon = render(<Gambar adegan="hitungUang" keadaan={keadaan} />);

    [15, 35, 55, 75].forEach((nilai, indeks) => {
      const gayaUang = gaya(pohon, `uang-${indeks}`);
      expect(gayaUang.transform[2]).toEqual({ rotate: `${nilai}deg` });
      expect(gayaUang.transform[3]).toEqual({ scale: 1 });
    });
  });

  it('kaki kanan terangkat pada adegan kesal', () => {
    const dasar = keadaanBuka('kesal', 3000);
    const keadaan = { ...dasar, depan: { ...dasar.depan, hentak: 1 } };
    const pohon = render(<Gambar adegan="kesal" keadaan={keadaan} />);

    expect(sudut(pohon, 'garis-kaki-kanan')).toBeCloseTo(-28.3, 1);
    const skalaKaki = gaya(pohon, 'garis-kaki-kanan').transform[3].scaleY;
    expect(skalaKaki).toBeCloseTo(0.7771, 3);
  });

  it('tanda kesal dan debu mengikuti keadaan adegan', () => {
    const keadaan = keadaanBuka('kesal', 3000);
    const pohon = render(<Gambar adegan="kesal" keadaan={keadaan} />);

    const titik = titikSosok('kesal', keadaan);
    expect(gaya(pohon, 'urat').transform[2]).toEqual({ scale: titik.depan.skalaUrat });
    expect(gaya(pohon, 'debu').opacity).toBe(titik.depan.tampakDebu);
  });

  it('helm yang dilepas tergantung di tangan dan tali helmnya tampak', () => {
    const keadaan = keadaanBuka('lepasHelm', 3000);
    const pohon = render(<Gambar adegan="lepasHelm" keadaan={keadaan} />);

    const titik = titikSosok('lepasHelm', keadaan);
    const gayaHelm = gaya(pohon, 'helm-samping');
    expect(gayaHelm.transform[0]).toEqual({
      translateX: titik.samping.gantung.x * UKURAN_RIDER.skala,
    });
    expect(gayaHelm.transform[1]).toEqual({
      translateY: (titik.samping.gantung.y + 8) * UKURAN_RIDER.skala,
    });
    expect(gayaHelm.transform[2]).toEqual({ rotate: `${titik.samping.putarHelm}deg` });
    expect(gayaHelm.transform[3]).toEqual({ scaleX: 1 });
    expect(gaya(pohon, 'tali-samping').opacity).toBe(1);
  });

  it('tali helm menutupi kotak helmnya persis', () => {
    const pohon = render(<Gambar adegan="lepasHelm" />);

    const gayaTali = gaya(pohon, 'tali-samping');
    const gayaHelm = gaya(pohon, 'helm-samping');
    expect(gayaTali.left).toBe(0);
    expect(gayaTali.top).toBe(0);
    expect(gayaTali.width).toBe(gayaHelm.width);
    expect(gayaTali.height).toBe(gayaHelm.height);
  });

  it('sosok yang berjalan ke kiri dicerminkan', () => {
    const keadaan = keadaanSosok('lepasHelm', 3000, 300, KELUAR_TIDAK);
    const pohon = render(<Gambar adegan="lepasHelm" keadaan={keadaan} />);

    expect(gaya(pohon, 'helm-samping').transform[3]).toEqual({ scaleX: -1 });
  });

  it('helm samping memakai jalur helm yang sama seperti helm pengendara', () => {
    const pohon = render(<Gambar adegan="hitungUang" />);

    expect(jalur(pohon)).toContain(JALUR_CANGKANG);
    expect(jalur(pohon)).toContain(JALUR_KACA);
    expect(jalur(pohon)).toContain(JALUR_PET);

    const helm = pohon
      .UNSAFE_getAllByType(G)
      .find((el) => el.props.transform === 'translate(12.3 30.2) scale(-.3 .3)');
    expect(helm).toBeTruthy();
  });

  it('tebal garis helm sama seperti helm pengendara', () => {
    const pohon = render(<Gambar adegan="hitungUang" />);

    expect(jalurSatu(pohon, JALUR_CANGKANG)?.props.strokeWidth).toBe(TEBAL_CANGKANG);
    expect(jalurSatu(pohon, JALUR_KACA)?.props.strokeWidth).toBe(TEBAL_KACA);
    expect(jalurSatu(pohon, JALUR_PET)?.props.strokeWidth).toBe(TEBAL_PET);
  });

  it('helm dari depan memakai kubah dan kaca yang sesuai', () => {
    const pohon = render(<Gambar adegan="kesal" />);

    expect(jalur(pohon)).toContain(JALUR_KUBAH);
    expect(jalur(pohon)).toContain(JALUR_KACA_DEPAN);
  });

  it('uang memakai warna info dan tanda kesal memakai warna danger', () => {
    const pohon = render(<Gambar adegan="kesal" />);

    const uang = pohon.UNSAFE_getAllByType(Rect)[0];
    expect(uang.props.fill).toBe(themes.gelap.info);
    expect(uang.props.stroke).toBe(themes.gelap.surface);

    const urat = jalurSatu(
      pohon,
      'M-1.5 -6 Q-1.5 -1.5 -6 -1.5 M1.5 -6 Q1.5 -1.5 6 -1.5 ' +
        'M-1.5 6 Q-1.5 1.5 -6 1.5 M1.5 6 Q1.5 1.5 6 1.5',
    );
    expect(urat?.props.stroke).toBe(themes.gelap.danger);
  });
});
