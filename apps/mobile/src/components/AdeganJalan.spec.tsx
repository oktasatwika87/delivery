/**
 * Tes komponen AdeganJalan.
 *
 * Yang diuji: adegannya disembunyikan dari pembaca layar, isinya selalu
 * ada, dan posisi motornya mengikuti langkah order.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import { AdeganJalan, type LangkahAdegan } from './AdeganJalan';
import { geserTujuan, LEBAR_RIDER, TINGGI_BARIS } from './hitunganAdegan';
import * as presets from './motion/presets';

/**
 * Keadaan lambai yang terakhir dipakai adegan.
 *
 * Nilainya dipakai buat tahu apakah lambaian motor boleh jalan.
 */
var mockAktifLambai: boolean | null = null;

jest.mock('./motion/useLambai', () => {
  const reanimated = require('react-native-reanimated');
  return {
    useLambai: (aktif: boolean): {
      lengan: unknown;
      tangan: unknown;
      badan: unknown;
    } => {
      mockAktifLambai = aktif;
      return {
        lengan: reanimated.useSharedValue(50),
        tangan: reanimated.useSharedValue(0),
        badan: reanimated.useSharedValue(0),
      };
    },
  };
});

/** Lebar adegan yang dipakai di tes. */
const LEBAR_ADEGAN = 312;

interface OpsiAdegan {
  langkah: LangkahAdegan;
  kemajuan?: number;
  /** True kalau lambaian motor boleh jalan. */
  aktifLambai?: boolean;
}

/** Memasang adegan dengan kemajuan tertentu. */
function Adegan({
  langkah,
  kemajuan = 1,
  aktifLambai = false,
}: OpsiAdegan): React.JSX.Element {
  const nilaiKemajuan = useSharedValue(kemajuan);
  return (
    <AdeganJalan
      langkah={langkah}
      kemajuan={nilaiKemajuan}
      aktifLambai={aktifLambai}
    />
  );
}

/** Mengukur adegan, supaya motornya bisa digambar. */
function ukur(pohon: ReturnType<typeof render>): void {
  fireEvent(
    pohon.getByTestId('adegan-jalan', { includeHiddenElements: true }),
    'layout',
    {
      nativeEvent: {
        layout: { x: 0, y: 0, width: LEBAR_ADEGAN, height: TINGGI_BARIS },
      },
    },
  );
}

/** Membaca posisi motor dari gambar motor. */
function posisiMotor(pohon: ReturnType<typeof render>): number {
  const gaya = StyleSheet.flatten(
    pohon.getByTestId('gambar-motor', { includeHiddenElements: true }).props
      .style,
  );
  return gaya.transform[0].translateX;
}

/** Membaca panjang garis biru di adegan. */
function panjangGaris(pohon: ReturnType<typeof render>): number {
  const gaya = StyleSheet.flatten(
    pohon.getByTestId('garis-biru-adegan', { includeHiddenElements: true })
      .props.style,
  );
  return gaya.width;
}

describe('AdeganJalan', () => {
  it('adegan disembunyikan dari pembaca layar', () => {
    const pohon = render(<Adegan langkah={2} />);

    expect(pohon.queryByTestId('adegan-jalan')).toBeNull();

    const adegan = pohon.getByTestId('adegan-jalan', {
      includeHiddenElements: true,
    });
    expect(adegan.props.accessibilityElementsHidden).toBe(true);
    expect(adegan.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('slogan adegan ada tapi tidak dibaca pembaca layar', () => {
    const pohon = render(<Adegan langkah={2} />);

    expect(pohon.queryByText('Sinyal boleh hilang, order tetap jalan')).toBeNull();
    expect(
      pohon.getByText('Sinyal boleh hilang, order tetap jalan', {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
  });

  it('rel, titik, dan rumah selalu ada di semua langkah', () => {
    const langkah: LangkahAdegan[] = [1, 2, 3, 4];

    langkah.forEach((satu) => {
      const pohon = render(<Adegan langkah={satu} />);
      ukur(pohon);

      expect(
        pohon.getByTestId('rel-adegan', { includeHiddenElements: true }),
      ).toBeTruthy();
      expect(
        pohon.getByTestId('titik-adegan', { includeHiddenElements: true }),
      ).toBeTruthy();
      expect(
        pohon.getByTestId('rumah-adegan', { includeHiddenElements: true }),
      ).toBeTruthy();
      expect(
        pohon.getByTestId('slogan-adegan', { includeHiddenElements: true }),
      ).toBeTruthy();
    });
  });

  it('gambar rumah duduk di tepi kanan adegan', () => {
    const pohon = render(<Adegan langkah={2} />);
    ukur(pohon);

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('rumah-adegan', { includeHiddenElements: true }).props
        .style,
    );
    expect(gaya.right).toBe(22);
  });

  it('gambar rumah punya kotak longgar supaya garisnya tidak terpotong', () => {
    const pohon = render(<Adegan langkah={2} />);
    ukur(pohon);

    const rumah = pohon.getByTestId('rumah-adegan', {
      includeHiddenElements: true,
    });
    expect(rumah.props.viewBox).toBe('114 56 38 44');
    expect(rumah.props.width).toBe(38);
    expect(rumah.props.height).toBe(44);
  });

  it('motor digambar sejak awal, bukan hanya setelah adegan diukur', () => {
    const pohon = render(<Adegan langkah={2} />);

    expect(
      pohon.getByTestId('gambar-motor', { includeHiddenElements: true }),
    ).toBeTruthy();

    ukur(pohon);

    expect(
      pohon.getByTestId('gambar-motor', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('sebelum adegan diukur motornya sudah ada di luar kiri', () => {
    const pohon = render(<Adegan langkah={2} />);

    expect(posisiMotor(pohon)).toBeCloseTo(-LEBAR_RIDER, 2);
  });

  it('langkah satu memarkir motor di paling kiri dan garis biru nol', () => {
    const pohon = render(<Adegan langkah={1} />);
    ukur(pohon);

    expect(posisiMotor(pohon)).toBeCloseTo(-LEBAR_RIDER, 2);
    expect(panjangGaris(pohon)).toBe(0);
  });

  it('langkah dua motor berhenti di satu per tiga jalan', () => {
    const pohon = render(<Adegan langkah={2} />);
    ukur(pohon);

    expect(posisiMotor(pohon)).toBeCloseTo(geserTujuan(2, LEBAR_ADEGAN), 2);
  });

  it('langkah tiga motor berhenti di dua per tiga jalan', () => {
    const pohon = render(<Adegan langkah={3} />);
    ukur(pohon);

    expect(posisiMotor(pohon)).toBeCloseTo(geserTujuan(3, LEBAR_ADEGAN), 2);
  });

  it('langkah empat motor berhenti di depan rumah', () => {
    const pohon = render(<Adegan langkah={4} />);
    ukur(pohon);

    expect(posisiMotor(pohon)).toBeCloseTo(geserTujuan(4, LEBAR_ADEGAN), 2);
    expect(panjangGaris(pohon)).toBeCloseTo(
      geserTujuan(4, LEBAR_ADEGAN) + 62 - 24,
      2,
    );
  });

  it('kemajuan nol memarkir motor di paling kiri', () => {
    const pohon = render(<Adegan langkah={4} kemajuan={0} />);
    ukur(pohon);

    expect(posisiMotor(pohon)).toBeCloseTo(-LEBAR_RIDER, 2);
    expect(panjangGaris(pohon)).toBe(0);
  });

  it('sebelum adegannya diukur motor belum mengangguk dan belum melambai', () => {
    const spy = jest.spyOn(presets, 'deretTitik');

    render(<Adegan langkah={4} aktifLambai />);

    const panggilAngguk = spy.mock.calls.filter(
      (panggilan) => panggilan[0] === presets.ANGGUK_RIDER,
    );
    expect(panggilAngguk).toHaveLength(0);
    expect(mockAktifLambai).toBe(false);

    spy.mockRestore();
  });

  it('setelah adegannya diukur motor mengangguk lalu melambai', () => {
    const spy = jest.spyOn(presets, 'deretTitik');
    const pohon = render(<Adegan langkah={4} aktifLambai />);

    ukur(pohon);

    const panggilAngguk = spy.mock.calls.filter(
      (panggilan) => panggilan[0] === presets.ANGGUK_RIDER,
    );
    expect(panggilAngguk.length).toBeGreaterThan(0);
    expect(mockAktifLambai).toBe(true);

    spy.mockRestore();
  });
});
