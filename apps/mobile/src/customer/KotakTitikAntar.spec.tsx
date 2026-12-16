/**
 * Tes kotak titik antar.
 *
 * Yang diuji: empat keadaan kotak, tombol di tiap keadaan, pesan galat yang
 * muncul lalu hilang, dan kotak yang bergetar hanya waktu submitCount naik.
 */

import React from 'react';
import { ActivityIndicator, Linking, StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { KotakTitikAntar } from './KotakTitikAntar';
import { Icon } from '../theme/Icon';
import { size, themes } from '../theme/tokens';

const mockShake = jest.fn();

jest.mock('../components/motion/useFieldShake', () => ({
  useFieldShake: () => ({ style: {}, shake: mockShake }),
}));

/** Posisi yang dipakai di tes. */
const POSISI = { lat: -6.2, lng: 106.8 };

describe('kotak titik antar', () => {
  beforeEach(() => {
    mockShake.mockClear();
  });

  it('posisi ada: judul lokasi dan koordinat lima desimal tampil', () => {
    const { getByText } = render(
      <KotakTitikAntar
        posisi={POSISI}
        fase="granted"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(getByText('Titik antar: lokasi Anda saat ini')).toBeTruthy();
    expect(getByText('-6.20000, 106.80000')).toBeTruthy();
  });

  it('posisi ada: ikon lokasi tampil dengan warna info', () => {
    const { UNSAFE_getAllByType } = render(
      <KotakTitikAntar
        posisi={POSISI}
        fase="granted"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    const ikon = UNSAFE_getAllByType(Icon).filter((i) => i.props.name === 'my_location');
    expect(ikon).toHaveLength(1);
    expect(ikon[0].props.size).toBe(size.iconMd);
    expect(ikon[0].props.color).toBe(themes.gelap.info);
  });

  it('izin ditolak: judul dan penjelasan tampil', () => {
    const { getByText } = render(
      <KotakTitikAntar
        posisi={null}
        fase="denied"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(getByText('Izin lokasi ditolak')).toBeTruthy();
    expect(
      getByText('Titik antar dibutuhkan supaya driver bisa menemukan Anda.'),
    ).toBeTruthy();
  });

  it('izin ditolak: ikon galat tampil dengan warna danger', () => {
    const { UNSAFE_getAllByType } = render(
      <KotakTitikAntar
        posisi={null}
        fase="denied"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    const ikon = UNSAFE_getAllByType(Icon).filter((i) => i.props.name === 'error');
    expect(ikon).toHaveLength(1);
    expect(ikon[0].props.color).toBe(themes.gelap.danger);
  });

  it('izin diblokir: judul dan cara membukanya tampil', () => {
    const { getByText } = render(
      <KotakTitikAntar
        posisi={null}
        fase="blocked"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(getByText('Izin lokasi diblokir')).toBeTruthy();
    expect(
      getByText(
        'Aktifkan izin lokasi untuk aplikasi ini di Pengaturan, lalu ketuk Coba lagi.',
      ),
    ).toBeTruthy();
  });

  it('masih mencari: judul mencari lokasi dan pengingat GPS tampil', () => {
    const { getByText } = render(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(getByText('Mencari lokasi Anda')).toBeTruthy();
    expect(getByText('Pastikan GPS menyala.')).toBeTruthy();
  });

  it('masih mencari: lingkaran berjalan tampil di tempat ikon', () => {
    const { UNSAFE_getAllByType } = render(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    const indikator = UNSAFE_getAllByType(ActivityIndicator);
    expect(indikator).toHaveLength(1);
    expect(indikator[0].props.size).toBe('small');
    expect(indikator[0].props.color).toBe(themes.gelap.info);
  });

  it('posisi menang atas fase yang ditolak', () => {
    const { getByText, queryByText } = render(
      <KotakTitikAntar
        posisi={POSISI}
        fase="denied"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(getByText('Titik antar: lokasi Anda saat ini')).toBeTruthy();
    expect(queryByText('Izin lokasi ditolak')).toBeNull();
  });

  it('izin ditolak: hanya ada tombol coba lagi', () => {
    const { getByText, queryByText } = render(
      <KotakTitikAntar
        posisi={null}
        fase="denied"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(getByText('Coba lagi')).toBeTruthy();
    expect(queryByText('Buka Pengaturan')).toBeNull();
  });

  it('izin diblokir: ada tombol buka pengaturan dan coba lagi', () => {
    const { getByText } = render(
      <KotakTitikAntar
        posisi={null}
        fase="blocked"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(getByText('Buka Pengaturan')).toBeTruthy();
    expect(getByText('Coba lagi')).toBeTruthy();
  });

  it('tekan coba lagi memanggil onCobaLagi', () => {
    const onCobaLagi = jest.fn();
    const { getByText } = render(
      <KotakTitikAntar
        posisi={null}
        fase="denied"
        submitCount={0}
        onCobaLagi={onCobaLagi}
      />,
    );

    fireEvent.press(getByText('Coba lagi'));

    expect(onCobaLagi).toHaveBeenCalledTimes(1);
  });

  it('tekan buka pengaturan membuka pengaturan sistem', () => {
    const buka = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);

    try {
      const { getByText } = render(
        <KotakTitikAntar
          posisi={null}
          fase="blocked"
          submitCount={0}
          onCobaLagi={() => {}}
        />,
      );

      fireEvent.press(getByText('Buka Pengaturan'));

      expect(buka).toHaveBeenCalledTimes(1);
    } finally {
      buka.mockRestore();
    }
  });

  it('gagal membuka pengaturan ditelan tanpa membuat galat baru', () => {
    const buka = jest.spyOn(Linking, 'openSettings').mockRejectedValue(new Error('gagal'));

    try {
      const { getByText } = render(
        <KotakTitikAntar
          posisi={null}
          fase="blocked"
          submitCount={0}
          onCobaLagi={() => {}}
        />,
      );

      fireEvent.press(getByText('Buka Pengaturan'));

      expect(buka).toHaveBeenCalledTimes(1);
    } finally {
      buka.mockRestore();
    }
  });

  it('pesan galat tampil kalau posisi masih kosong', () => {
    const { getByText } = render(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        galat="Titik antar belum ada"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(getByText('Titik antar belum ada')).toBeTruthy();
  });

  it('pesan galat hilang begitu posisi sudah ada', () => {
    const { queryByText } = render(
      <KotakTitikAntar
        posisi={POSISI}
        fase="granted"
        galat="Titik antar belum ada"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    expect(queryByText('Titik antar belum ada')).toBeNull();
  });

  it('kotak memakai tepi galat kalau ada pesan galat', () => {
    const { getByTestId } = render(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        galat="Titik antar belum ada"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    const gaya = StyleSheet.flatten(getByTestId('kotak-titik-antar').props.style);
    expect(gaya.borderColor).toBe(themes.gelap.danger);
  });

  it('kotak tanpa galat memakai tepi transparan', () => {
    const { getByTestId } = render(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    const gaya = StyleSheet.flatten(getByTestId('kotak-titik-antar').props.style);
    expect(gaya.borderColor).toBe('transparent');
  });

  it('submitCount naik dengan galat membuat kotak bergetar', () => {
    const { rerender } = render(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        galat="Titik antar belum ada"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    rerender(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        galat="Titik antar belum ada"
        submitCount={1}
        onCobaLagi={() => {}}
      />,
    );

    expect(mockShake).toHaveBeenCalledTimes(1);
  });

  it('submitCount naik tanpa galat tidak membuat kotak bergetar', () => {
    const { rerender } = render(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        submitCount={0}
        onCobaLagi={() => {}}
      />,
    );

    rerender(
      <KotakTitikAntar
        posisi={null}
        fase="pending"
        submitCount={1}
        onCobaLagi={() => {}}
      />,
    );

    expect(mockShake).not.toHaveBeenCalled();
  });
});
