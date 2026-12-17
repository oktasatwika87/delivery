/**
 * Tes cincin unduh.
 *
 * Cincin punya tiga lapisan yang selalu terpasang, jadi yang dicek bukan
 * elemen yang ada tapi opasitas tiap lapisan. Tiran reanimated membaca
 * nilai bersama saat render, jadi keadaan yang baru tampil dibaca dari
 * render berikutnya.
 */

import React from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { render } from '@testing-library/react-native';
import { Circle, Path } from 'react-native-svg';
import * as reanimated from 'react-native-reanimated';

import {
  CincinUnduh,
  JALUR_CENTANG,
  JALUR_PROGRES,
  type JenisCincin,
} from './CincinUnduh';
import { Icon } from '../theme/Icon';
import { size, themes } from '../theme/tokens';

type Pohon = ReturnType<typeof render>;

function gaya(pohon: Pohon, testID: string): ViewStyle {
  return StyleSheet.flatten(
    pohon.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );
}

/** Path svg dengan data yang dicari. */
function pathDengan(pohon: Pohon, d: string) {
  return pohon.UNSAFE_getAllByType(Path).filter((el) => el.props.d === d);
}

/** Lingkaran svg yang ada di cincin. */
function lingkaran(pohon: Pohon) {
  return pohon.UNSAFE_getAllByType(Circle);
}

/** Sisa garis progres yang belum digambar, dari nol sampai panjang penuh. */
function sisaGaris(pohon: Pohon): number {
  return pathDengan(pohon, JALUR_PROGRES)[0].props.animatedProps.strokeDashoffset;
}

/**
 * Pindah ke keadaan baru.
 *
 * Render kedua dipakai karena tiruan reanimated membaca nilai bersama
 * waktu render, jadi nilai yang baru dipasang pada render pertama baru
 * terlihat pada render kedua.
 */
function ganti(pohon: Pohon, jenis: JenisCincin, persen: number): void {
  pohon.rerender(<CincinUnduh jenis={jenis} persen={persen} />);
  pohon.rerender(<CincinUnduh jenis={jenis} persen={persen} />);
}

describe('cincin unduh', () => {
  it('lapisan diam tampil waktu wilayah belum diunduh', () => {
    const pohon = render(<CincinUnduh jenis="belum" persen={0} />);

    expect(gaya(pohon, 'cincin-diam').opacity).toBe(1);
    expect(gaya(pohon, 'cincin-progres').opacity).toBe(0);
    expect(gaya(pohon, 'cincin-selesai').opacity).toBe(0);
  });

  it('lapisan progres tampil waktu sedang mengunduh', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={40} />);

    expect(gaya(pohon, 'cincin-diam').opacity).toBe(0);
    expect(gaya(pohon, 'cincin-progres').opacity).toBe(1);
    expect(gaya(pohon, 'cincin-selesai').opacity).toBe(0);
  });

  it('lapisan progres tetap tampil waktu unduhan terputus', () => {
    const pohon = render(<CincinUnduh jenis="terputus" persen={40} />);

    expect(gaya(pohon, 'cincin-diam').opacity).toBe(0);
    expect(gaya(pohon, 'cincin-progres').opacity).toBe(1);
    expect(gaya(pohon, 'cincin-selesai').opacity).toBe(0);
  });

  it('lapisan selesai tampil waktu peta sudah tersimpan', () => {
    const pohon = render(<CincinUnduh jenis="tersimpan" persen={100} />);

    expect(gaya(pohon, 'cincin-diam').opacity).toBe(0);
    expect(gaya(pohon, 'cincin-progres').opacity).toBe(0);
    expect(gaya(pohon, 'cincin-selesai').opacity).toBe(1);
  });

  it('garis progres tersembunyi waktu persennya nol', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={0} />);
    const garis = pathDengan(pohon, JALUR_PROGRES)[0];

    expect(garis.props.animatedProps.opacity).toBe(0);
    expect(garis.props.animatedProps.strokeDashoffset).toBeCloseTo(113.1, 5);
  });

  it('garis progres setengah jalan waktu persennya lima puluh', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={50} />);
    const garis = pathDengan(pohon, JALUR_PROGRES)[0];

    expect(garis.props.animatedProps.opacity).toBe(1);
    expect(garis.props.animatedProps.strokeDashoffset).toBeCloseTo(56.55, 5);
  });

  it('garis progres penuh waktu persennya seratus', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={100} />);
    const garis = pathDengan(pohon, JALUR_PROGRES)[0];

    expect(garis.props.animatedProps.opacity).toBe(1);
    expect(garis.props.animatedProps.strokeDashoffset).toBeCloseTo(0, 5);
  });

  it('garis progres warna biru waktu sedang mengunduh', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={20} />);

    expect(pathDengan(pohon, JALUR_PROGRES)[0].props.stroke).toBe(themes.gelap.info);
  });

  it('garis progres warna redup waktu unduhan terputus', () => {
    const pohon = render(<CincinUnduh jenis="terputus" persen={20} />);

    expect(pathDengan(pohon, JALUR_PROGRES)[0].props.stroke).toBe(themes.gelap.textSubtle);
  });

  it('angka persen ditulis dengan tanda persen', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={50} />);

    expect(pohon.getByText('50%', { includeHiddenElements: true })).toBeTruthy();
  });

  it('ikon unduh ada di lapisan diam', () => {
    const pohon = render(<CincinUnduh jenis="belum" persen={0} />);
    const ikon = pohon.UNSAFE_getByType(Icon);

    expect(ikon.props.name).toBe('download');
    expect(ikon.props.size).toBe(size.iconMd);
    expect(ikon.props.color).toBe(themes.gelap.text);
  });

  it('lingkaran diam lebih besar dari rel progres', () => {
    const pohon = render(<CincinUnduh jenis="belum" persen={0} />);
    const bulatan = lingkaran(pohon);

    expect(bulatan[0].props.r).toBe(20);
    expect(bulatan[0].props.fill).toBe(themes.gelap.fillNeutral);
    expect(bulatan[1].props.r).toBe(18);
    expect(bulatan[1].props.stroke).toBe(themes.gelap.rail);
  });

  it('centang langsung utuh waktu cincin dipasang sudah tersimpan', () => {
    const pohon = render(<CincinUnduh jenis="tersimpan" persen={100} />);
    const centang = pathDengan(pohon, JALUR_CENTANG)[0];

    expect(centang.props.animatedProps.strokeDashoffset).toBe(0);
    expect(centang.props.stroke).toBe(themes.gelap.info);
  });

  it('centang belum digambar waktu keadaan berubah jadi tersimpan', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={90} />);

    pohon.rerender(<CincinUnduh jenis="tersimpan" persen={90} />);

    const centang = pathDengan(pohon, JALUR_CENTANG)[0];
    expect(centang.props.animatedProps.strokeDashoffset).toBe(27);
  });

  it('centang hanya ada waktu peta sudah tersimpan', () => {
    const pohon = render(<CincinUnduh jenis="belum" persen={0} />);

    expect(pathDengan(pohon, JALUR_CENTANG)).toHaveLength(0);
  });

  it('lapisan diam hilang waktu keadaan berubah jadi tersimpan', () => {
    const pohon = render(<CincinUnduh jenis="belum" persen={0} />);
    expect(gaya(pohon, 'cincin-diam').opacity).toBe(1);

    ganti(pohon, 'tersimpan', 100);

    expect(gaya(pohon, 'cincin-diam').opacity).toBe(0);
  });

  it('persen langsung terisi waktu keadaan berubah dari tersimpan ke belum', () => {
    const pohon = render(<CincinUnduh jenis="tersimpan" persen={100} />);

    expect(sisaGaris(pohon)).toBeCloseTo(0, 5);

    ganti(pohon, 'belum', 0);

    expect(sisaGaris(pohon)).toBeCloseTo(113.1, 5);
  });

  it('centang digambar ulang waktu keadaan jadi tersimpan lagi', () => {
    const pohon = render(<CincinUnduh jenis="tersimpan" persen={100} />);

    pohon.rerender(<CincinUnduh jenis="belum" persen={0} />);
    pohon.rerender(<CincinUnduh jenis="tersimpan" persen={100} />);

    const centang = pathDengan(pohon, JALUR_CENTANG)[0];
    expect(centang.props.animatedProps.strokeDashoffset).toBe(27);
  });

  it('centang tetap terpasang waktu lapisan selesai sedang pudar', () => {
    const pohon = render(<CincinUnduh jenis="belum" persen={0} />);

    pohon.rerender(<CincinUnduh jenis="tersimpan" persen={100} />);
    pohon.rerender(<CincinUnduh jenis="belum" persen={0} />);

    expect(pathDengan(pohon, JALUR_CENTANG)).toHaveLength(1);
  });

  it('keadaan berpindah bolak-balik', () => {
    const pohon = render(<CincinUnduh jenis="belum" persen={0} />);
    expect(gaya(pohon, 'cincin-diam').opacity).toBe(1);

    ganti(pohon, 'mengunduh', 30);
    expect(gaya(pohon, 'cincin-diam').opacity).toBe(0);
    expect(gaya(pohon, 'cincin-progres').opacity).toBe(1);

    ganti(pohon, 'tersimpan', 30);
    expect(gaya(pohon, 'cincin-progres').opacity).toBe(0);
    expect(gaya(pohon, 'cincin-selesai').opacity).toBe(1);

    ganti(pohon, 'belum', 0);
    expect(gaya(pohon, 'cincin-selesai').opacity).toBe(0);
    expect(gaya(pohon, 'cincin-diam').opacity).toBe(1);
  });

  it('angka persen pudar waktu keadaan berubah jadi tersimpan', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={47} />);

    expect(gaya(pohon, 'cincin-angka').opacity).toBe(1);

    ganti(pohon, 'tersimpan', 100);

    expect(gaya(pohon, 'cincin-angka').opacity).toBe(0);
  });

  it('angka yang pudar tetap persen terakhir', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={47} />);

    ganti(pohon, 'tersimpan', 100);

    expect(pohon.getByText('47%', { includeHiddenElements: true })).toBeTruthy();
    expect(pohon.queryByText('100%', { includeHiddenElements: true })).toBeNull();
  });

  it('angka muncul lagi waktu keadaan meninggalkan tersimpan', () => {
    const pohon = render(<CincinUnduh jenis="mengunduh" persen={47} />);

    ganti(pohon, 'tersimpan', 100);
    expect(gaya(pohon, 'cincin-angka').opacity).toBe(0);

    ganti(pohon, 'belum', 0);

    expect(gaya(pohon, 'cincin-angka').opacity).toBe(1);
  });

  it('kurangi gerakan angka langsung pudar', () => {
    const spy = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    try {
      const pohon = render(<CincinUnduh jenis="mengunduh" persen={47} />);

      ganti(pohon, 'tersimpan', 100);

      expect(gaya(pohon, 'cincin-angka').opacity).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('kurangi gerakan langsung ke keadaan akhir', () => {
    const spy = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    try {
      const pohon = render(<CincinUnduh jenis="belum" persen={0} />);

      ganti(pohon, 'tersimpan', 100);

      expect(gaya(pohon, 'cincin-selesai').opacity).toBe(1);
      expect(gaya(pohon, 'cincin-progres').opacity).toBe(0);
      expect(pathDengan(pohon, JALUR_CENTANG)[0].props.animatedProps.strokeDashoffset).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('cincin disembunyikan dari pembaca layar', () => {
    const pohon = render(<CincinUnduh jenis="belum" persen={0} />);
    const akar = pohon.toJSON();

    if (akar === null) {
      throw new Error('cincin tidak dirender');
    }

    expect(akar.props.accessibilityElementsHidden).toBe(true);
    expect(akar.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});
