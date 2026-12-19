/**
 * Tes kartu rute.
 *
 * Kartu ini menampilkan ikon, judul angka, dan keterangan alamat. Tingginya
 * diteruskan ke layar supaya garis rute bisa dijauhkan dari kartu.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { KartuRute } from './KartuRute';
import { Icon } from '../theme/Icon';
import { themes } from '../theme/tokens';
import type { IconName } from '../theme/icons';

interface Opsi {
  judul?: string;
  keterangan?: string;
  tanpaKeterangan?: boolean;
  aksi?: AksiKartu;
}

/** Isi tombol aksi di kartu. */
interface AksiKartu {
  label: string;
  ikon: IconName;
  labelPembaca: string;
  onPress: () => void;
}

/** Tampilkan kartu rute dengan isi bawaan. */
function tampilkan(opsi: Opsi = {}) {
  const onTinggi = jest.fn();
  const keterangan = opsi.tanpaKeterangan
    ? undefined
    : (opsi.keterangan ?? 'Jl. Merdeka 10 \u00b7 Bandung 40115');
  const pohon = render(
    <KartuRute
      judul={opsi.judul ?? '4,2 km \u00b7 12 menit'}
      keterangan={keterangan}
      onTinggi={onTinggi}
      aksi={opsi.aksi}
    />,
  );

  return { pohon, onTinggi };
}

describe('kartu rute', () => {
  it('judul dan keterangan tampil', () => {
    const { pohon } = tampilkan();

    expect(pohon.getByText('4,2 km \u00b7 12 menit')).toBeTruthy();
    expect(pohon.getByText('Jl. Merdeka 10 \u00b7 Bandung 40115')).toBeTruthy();
  });

  it('judul dan keterangan dibaca sebagai satu kalimat', () => {
    const { pohon } = tampilkan();
    const label = '4,2 km \u00b7 12 menit, Jl. Merdeka 10 \u00b7 Bandung 40115';

    expect(pohon.getByLabelText(label)).toBeTruthy();
  });

  it('kartu tanpa keterangan dibaca judulnya saja', () => {
    const { pohon } = tampilkan({ tanpaKeterangan: true });

    expect(pohon.getByLabelText('4,2 km \u00b7 12 menit')).toBeTruthy();
    expect(pohon.queryByText('Jl. Merdeka 10 \u00b7 Bandung 40115')).toBeNull();
  });

  it('tinggi kartu diteruskan dari onLayout', () => {
    const { pohon, onTinggi } = tampilkan();

    fireEvent(pohon.getByTestId('kartu-rute'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 74 } },
    });

    expect(onTinggi).toHaveBeenCalledWith(74);
  });

  it('ikon arah tampil dengan warna info', () => {
    const { pohon } = tampilkan();

    const ikon = pohon.UNSAFE_getAllByType(Icon);
    expect(ikon).toHaveLength(1);
    expect(ikon[0].props.name).toBe('directions');
    expect(ikon[0].props.color).toBe(themes.gelap.info);
  });

  it('gaya kartu memakai token yang dijanjikan', () => {
    const { pohon } = tampilkan();

    const gaya = StyleSheet.flatten(pohon.getByTestId('kartu-rute').props.style);
    expect(gaya.alignItems).toBe('center');
    expect(gaya.gap).toBe(12);
    expect(gaya.paddingVertical).toBe(14);
    expect(gaya.paddingHorizontal).toBe(16);
    expect(gaya.borderRadius).toBe(18);
    expect(gaya.backgroundColor).toBe(themes.gelap.surface);
    expect(gaya.borderTopColor).toBe(themes.gelap.edgeHighlight);
    expect(gaya.elevation).toBe(4);
  });

  it('keterangan paling banyak dua baris', () => {
    const { pohon } = tampilkan();

    expect(pohon.getByTestId('kartu-rute-keterangan').props.numberOfLines).toBe(2);
  });
});

describe('kartu rute dengan aksi', () => {
  /** Aksi tombol Navigasi buat diuji. */
  function aksiNavigasi(onPress = jest.fn()): AksiKartu {
    return {
      label: 'Navigasi',
      ikon: 'navigation',
      labelPembaca: 'Navigasi dengan Google Maps',
      onPress,
    };
  }

  it('kartu tanpa aksi tidak punya tombol', () => {
    const { pohon } = tampilkan();

    expect(pohon.queryByTestId('kartu-rute-aksi')).toBeNull();
  });

  it('aksi menampilkan label dan ikonnya', () => {
    const { pohon } = tampilkan({ aksi: aksiNavigasi() });

    expect(pohon.getByText('Navigasi')).toBeTruthy();
    const ikon = pohon.UNSAFE_getAllByType(Icon);
    expect(ikon.some((satu) => satu.props.name === 'navigation')).toBe(true);
  });

  it('ketuk aksi memanggil aksinya', () => {
    const onPress = jest.fn();
    const { pohon } = tampilkan({ aksi: aksiNavigasi(onPress) });

    fireEvent.press(pohon.getByTestId('kartu-rute-aksi'));
    expect(onPress).toHaveBeenCalled();
  });

  it('aksi dibaca sebagai tombol dengan label pembaca layar', () => {
    const { pohon } = tampilkan({ aksi: aksiNavigasi() });

    const tombol = pohon.getByTestId('kartu-rute-aksi');
    expect(tombol.props.accessibilityRole).toBe('button');
    expect(tombol.props.accessibilityLabel).toBe('Navigasi dengan Google Maps');
  });

  it('kolom teks tetap satu elemen pembaca layar', () => {
    const { pohon } = tampilkan({ aksi: aksiNavigasi() });

    const label = '4,2 km \u00b7 12 menit, Jl. Merdeka 10 \u00b7 Bandung 40115';
    expect(pohon.getByLabelText(label)).toBeTruthy();
  });

  it('gaya tombol aksi memakai token yang dijanjikan', () => {
    const { pohon } = tampilkan({ aksi: aksiNavigasi() });

    const gaya = StyleSheet.flatten(pohon.getByTestId('kartu-rute-aksi').props.style);
    expect(gaya.height).toBe(44);
    expect(gaya.paddingHorizontal).toBe(12);
    expect(gaya.borderRadius).toBe(12);
    expect(gaya.backgroundColor).toBe(themes.gelap.action);
  });
});
