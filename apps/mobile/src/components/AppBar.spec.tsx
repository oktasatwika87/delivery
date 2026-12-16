/**
 * Tes komponen AppBar.
 *
 * Ada dua kepala: MainHeader untuk layar utama tiap peran, AppBar untuk
 * layar turunan.
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { LinearGradient, Stop } from 'react-native-svg';
import { useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { AppBar, jepit, MainHeader } from './AppBar';
import { ThemeProvider } from '../theme/ThemeProvider';
import { Icon } from '../theme/Icon';
import { themes } from '../theme/tokens';

/** Nilai ayunan helm yang terakhir diterima logo. */
var mockAyunLogo: SharedValue<number> | undefined = undefined;
/** Nilai ayunan helm yang dibuat kepala utama. */
var mockNilaiAyun: SharedValue<number> | undefined = undefined;

/** Kepala utama yang furnish helmnya dengan nilai ayunan sendiri. */
function KepalaDenganAyun(): React.JSX.Element {
  const ayun = useSharedValue(3);
  mockNilaiAyun = ayun;
  return (
    <MainHeader
      title="Kurir"
      subtitle="Area Bandung"
      onLogout={() => {}}
      ayunHelm={ayun}
    />
  );
}

jest.mock('../theme/Logo', () => {
  const mockReact = jest.requireActual<typeof import('react')>('react');
  const mockTampilan = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Logo: (props: { height?: number; ayun?: SharedValue<number> }) => {
      mockAyunLogo = props.ayun;
      return mockReact.createElement(mockTampilan.View, {
        accessible: true,
        accessibilityLabel: 'M Delivery',
      });
    },
  };
});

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
  beforeEach(() => {
    mockAyunLogo = undefined;
  });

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

  it('tema terang: gradasi kepala muncul setelah ukuran terbaca', () => {
    const pohon = render(
      <ThemeProvider name="terang">
        <MainHeader title="Kurir" subtitle="Area Bandung" onLogout={() => {}} />
      </ThemeProvider>,
    );

    expect(pohon.UNSAFE_queryAllByType(LinearGradient)).toHaveLength(0);

    const kepala = pohon.getByTestId('kepala-utama');
    act(() => {
      fireEvent(kepala, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 64 } },
      });
    });

    const gradien = pohon.UNSAFE_getAllByType(LinearGradient);
    expect(gradien).toHaveLength(1);
    const stops = pohon.UNSAFE_getAllByType(Stop);
    expect(stops).toHaveLength(2);
    expect(stops[0].props.stopColor).toBe(themes.terang.header);
    expect(stops[1].props.stopColor).toBe(themes.terang.headerEnd);
  });

  it('tema gelap: kepala tetap tanpa gradasi', () => {
    const pohon = render(
      <ThemeProvider name="gelap">
        <MainHeader title="Kurir" subtitle="Area Bandung" onLogout={() => {}} />
      </ThemeProvider>,
    );

    const kepala = pohon.getByTestId('kepala-utama');
    act(() => {
      fireEvent(kepala, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 64 } },
      });
    });

    expect(pohon.UNSAFE_queryAllByType(LinearGradient)).toHaveLength(0);
  });

  it('ayunan helm diteruskan ke logo', () => {
    const pohon = render(<KepalaDenganAyun />);

    expect(mockAyunLogo).toBe(mockNilaiAyun);
    expect(pohon.getByLabelText('M Delivery')).toBeTruthy();
  });

  it('tanpa ayunan helm, logo tidak menerima nilai ayunan', () => {
    render(<MainHeader title="Kurir" subtitle="Area Bandung" onLogout={() => {}} />);

    expect(mockAyunLogo).toBeUndefined();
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

  it('ikon kembali bawaan memakai panah dan label Kembali', () => {
    const { getByLabelText, UNSAFE_getAllByType } = render(
      <AppBar title="Detail Order" onBack={() => {}} />,
    );
    expect(getByLabelText('Kembali')).toBeTruthy();
    const nama = UNSAFE_getAllByType(Icon).map((i) => i.props.name);
    expect(nama).toContain('arrow_back');
  });

  it('ikon kembali close memakai ikon silang dan label Tutup', () => {
    const { getByLabelText, queryByLabelText, UNSAFE_getAllByType } = render(
      <AppBar title="Detail Order" onBack={() => {}} ikonKembali="close" />,
    );
    expect(getByLabelText('Tutup')).toBeTruthy();
    expect(queryByLabelText('Kembali')).toBeNull();
    const nama = UNSAFE_getAllByType(Icon).map((i) => i.props.name);
    expect(nama).toContain('close');
    expect(nama).not.toContain('arrow_back');
  });

  it('tekan Tutup memanggil onBack', () => {
    const onBack = jest.fn();
    const { getByLabelText } = render(
      <AppBar title="Detail Order" onBack={onBack} ikonKembali="close" />,
    );
    fireEvent.press(getByLabelText('Tutup'));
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
