/**
 * Tes komponen AppBar.
 *
 * Ada dua kepala: MainHeader untuk layar utama tiap peran, AppBar untuk
 * layar turunan.
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import { AppBar, jepit, MainHeader } from './AppBar';
import { ThemeProvider } from '../theme/ThemeProvider';
import { themes } from '../theme/tokens';

/** AppBar dengan judul ganti yang kemajuannya sudah ditentukan. */
function AppBarDenganKemajuan({
  isi,
  nilai,
}: {
  isi: React.ReactNode;
  nilai: number;
}): React.JSX.Element {
  const kemajuan = useSharedValue(nilai);
  return <AppBar title="Detail Order" judulGanti={{ isi, kemajuan }} />;
}

describe('MainHeader', () => {
  it('judul, subjudul, dan logo tampil', () => {
    const { getByText, getByLabelText } = render(
      <MainHeader title="Kurir" subtitle="Area Bandung" onLogout={() => {}} />,
    );
    expect(getByText('Kurir')).toBeTruthy();
    expect(getByText('Area Bandung')).toBeTruthy();
    expect(getByLabelText('M Delivery')).toBeTruthy();
  });

  it('tekan Keluar memanggil onLogout', () => {
    const onLogout = jest.fn();
    const { getByLabelText } = render(
      <MainHeader title="Kurir" subtitle="Area Bandung" onLogout={onLogout} />,
    );
    fireEvent.press(getByLabelText('Keluar'));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('children dirender di bawah baris kepala', () => {
    const { getByText } = render(
      <MainHeader title="Kurir" subtitle="Area Bandung" onLogout={() => {}}>
        <Text>Tab Tambahan</Text>
      </MainHeader>,
    );
    expect(getByText('Tab Tambahan')).toBeTruthy();
  });

  it('wadah kepala ikut tema peran tapi isinya selalu tema gelap', () => {
    const { getByText, toJSON } = render(
      <ThemeProvider name="terang">
        <MainHeader title="Kurir" subtitle="Area Bandung" onLogout={() => {}} />
      </ThemeProvider>,
    );
    const gayaWadah = StyleSheet.flatten(toJSON().props.style);
    expect(gayaWadah.backgroundColor).toBe(themes.terang.header);
    expect(StyleSheet.flatten(getByText('Kurir').props.style).color).toBe(
      themes.gelap.text,
    );
    expect(StyleSheet.flatten(getByText('Area Bandung').props.style).color).toBe(
      themes.gelap.textSubtle,
    );
  });

  it('tombol Keluar memakai isi surface dan tepi lineControl', () => {
    const { getByLabelText } = render(
      <MainHeader title="Kurir" subtitle="Area Bandung" onLogout={() => {}} />,
    );
    const gayaTombol = StyleSheet.flatten(getByLabelText('Keluar').props.style);
    expect(gayaTombol.backgroundColor).toBe(themes.gelap.surface);
    expect(gayaTombol.borderColor).toBe(themes.gelap.lineControl);
    expect(gayaTombol.height).toBe(48);
  });
});

describe('AppBar', () => {
  it('judul dan subjudul tampil', () => {
    const { getByText } = render(<AppBar title="Detail Order" subtitle="ORD-123" />);
    expect(getByText('Detail Order')).toBeTruthy();
    expect(getByText('ORD-123')).toBeTruthy();
  });

  it('tanpa onBack tidak ada tombol Kembali', () => {
    const { queryByLabelText } = render(<AppBar title="Detail Order" />);
    expect(queryByLabelText('Kembali')).toBeNull();
  });

  it('tekan Kembali memanggil onBack', () => {
    const onBack = jest.fn();
    const { getByLabelText } = render(<AppBar title="Detail Order" onBack={onBack} />);
    fireEvent.press(getByLabelText('Kembali'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('isi kanan dirender', () => {
    const { getByText } = render(
      <AppBar
        title="Detail Order"
        right={<Text>Sebelah Kanan</Text>}
      />,
    );
    expect(getByText('Sebelah Kanan')).toBeTruthy();
  });

  it('tanpa props baru tidak ada lapisan baru', () => {
    const { queryByTestId } = render(<AppBar title="Detail Order" />);
    expect(queryByTestId('appbar-judul')).toBeNull();
    expect(queryByTestId('judul-ganti')).toBeNull();
    expect(queryByTestId('appbar-bawah')).toBeNull();
  });

  it('isi ganti judul tampil dan disembunyikan dari pembaca layar', () => {
    const { getByText, getByTestId } = render(
      <AppBarDenganKemajuan isi={<Text>Status Baru</Text>} nilai={0} />,
    );

    expect(getByText('Status Baru', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('Detail Order')).toBeTruthy();
    const lapisan = getByTestId('judul-ganti', { includeHiddenElements: true });
    expect(lapisan.props.pointerEvents).toBe('none');
    expect(lapisan.props.accessibilityElementsHidden).toBe(true);
    expect(lapisan.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  const KASUS_OPASITAS: Array<{ kemajuan: number; judul: number; isi: number }> = [
    { kemajuan: 0, judul: 1, isi: 0 },
    { kemajuan: 0.25, judul: 0.5, isi: 0 },
    { kemajuan: 0.5, judul: 0, isi: 0 },
    { kemajuan: 0.75, judul: 0, isi: 0.5 },
    { kemajuan: 1, judul: 0, isi: 1 },
  ];

  KASUS_OPASITAS.forEach((kasus) => {
    it(`kemajuan ${kasus.kemajuan}: judul lama pudar, isi ganti muncul`, () => {
      const { getByTestId } = render(
        <AppBarDenganKemajuan isi={<Text>Status Baru</Text>} nilai={kasus.kemajuan} />,
      );

      const gayaJudul = StyleSheet.flatten(
        getByTestId('appbar-judul', { includeHiddenElements: true }).props.style,
      );
      const gayaIsi = StyleSheet.flatten(
        getByTestId('judul-ganti', { includeHiddenElements: true }).props.style,
      );
      expect(gayaJudul.opacity).toBeCloseTo(kasus.judul);
      expect(gayaIsi.opacity).toBeCloseTo(kasus.isi);
    });
  });

  it('judul lama dan isi ganti tidak tampil bersamaan', () => {
    KASUS_OPASITAS.forEach((kasus) => {
      const judulMuncul = kasus.judul > 0;
      const isiMuncul = kasus.isi > 0;
      expect(judulMuncul && isiMuncul).toBe(false);
    });
  });

  it('fungsi yang dipanggil di UI thread ditandai worklet', () => {
    expect(jepit.toString()).toMatch(/['"]worklet['"]/);
  });

  it('bawah terpasang di dalam bar', () => {
    const { getByText, getByTestId } = render(
      <AppBar title="Detail Order" bawah={<Text>Garis Bawah</Text>} />,
    );

    expect(getByText('Garis Bawah')).toBeTruthy();
    const lapisan = getByTestId('appbar-bawah');
    expect(lapisan.props.pointerEvents).toBe('none');
    const gaya = StyleSheet.flatten(lapisan.props.style);
    expect(gaya.position).toBe('absolute');
    expect(gaya.bottom).toBe(0);
  });
});
