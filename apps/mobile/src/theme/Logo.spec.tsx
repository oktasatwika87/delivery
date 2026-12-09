/**
 * Tes komponen Logo.
 *
 * react-native-svg dipetakan ke tiruan di src/__mocks__/react-native-svg.ts,
 * jadi tes memeriksa props Svg, G, dan Path yang diteruskan.
 *
 * Logo punya dua lapis: huruf M, lalu tali dan helm yang bisa berayun. Jadi
 * Svg di dalam logo ada dua, bukan satu.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { render } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { Logo } from './Logo';
import { ThemeProvider } from './ThemeProvider';
import { themes } from './tokens';

const VIEW_BOX = '0 0 200 172';
const VIEW_BOX_AYUN = '-3 -4 200 200';
const JALUR_HURUF_M = 'M20 108 V24 L60 78 L100 24 V108';
const JALUR_TALI = 'M95 98 C103 90 120 92 118 116';
const PIVOT_AYUN = { x: 97, y: 96 };
const TINGGI_BAWAAN = 43;

/** Logo dengan nilai ayunan sendiri. */
function LogoAyun({ sudutAwal = 0 }: { sudutAwal?: number }): React.JSX.Element {
  const ayun = useSharedValue(sudutAwal);
  return <Logo ayun={ayun} />;
}

/** Logo dengan huruf M yang digambar sebagian. */
function LogoGambar({ nilaiAwal = 0 }: { nilaiAwal?: number }): React.JSX.Element {
  const gambarM = useSharedValue(nilaiAwal);
  return <Logo gambarM={gambarM} />;
}

/** Logo dengan helm yang diturunkan dari atas dan ditampilkan sedikit. */
function LogoHelm({
  turunAwal = 0,
  tampakAwal = 1,
  ayunAwal = 0,
}: {
  turunAwal?: number;
  tampakAwal?: number;
  ayunAwal?: number;
}): React.JSX.Element {
  const helmTurun = useSharedValue(turunAwal);
  const helmTampak = useSharedValue(tampakAwal);
  const ayun = useSharedValue(ayunAwal);
  return <Logo ayun={ayun} helmTurun={helmTurun} helmTampak={helmTampak} />;
}

/** Daftar jalur gambar di dalam satu lapis svg. */
function jalurLapis(svg: { props: { children?: React.ReactNode } }): string[] {
  return React.Children.toArray(svg.props.children)
    .map((item) =>
      React.isValidElement<{ d?: string }>(item) ? (item.props.d ?? '') : '',
    )
    .filter((d) => d !== '');
}

describe('Logo', () => {
  it('Svg menerima viewBox logo', () => {
    const { UNSAFE_getAllByType } = render(<Logo />);
    expect(UNSAFE_getAllByType(Svg)[0].props.viewBox).toBe(VIEW_BOX);
  });

  it('tinggi bawaan 43 dan lebarnya ikut perbandingan logo', () => {
    const { UNSAFE_getAllByType } = render(<Logo />);
    const svg = UNSAFE_getAllByType(Svg)[0];
    expect(svg.props.height).toBe(43);
    expect(svg.props.width).toBeCloseTo((43 * 200) / 172);
  });

  it('huruf M digambar dengan garis warna logo dari tema', () => {
    const { UNSAFE_getAllByType } = render(<Logo />);
    const paths = UNSAFE_getAllByType(Path);
    const hurufM = paths.find((p) => p.props.d?.startsWith('M20 108'));
    expect(hurufM?.props.stroke).toBe(themes.gelap.logoM);
    expect(hurufM?.props.fill).toBe('none');
  });

  it('cangkang helm diisi warna helm dari tema', () => {
    const { UNSAFE_getAllByType } = render(<Logo />);
    const paths = UNSAFE_getAllByType(Path);
    const cangkang = paths.find((p) => p.props.d?.startsWith('M0 0 V-60'));
    expect(cangkang?.props.fill).toBe(themes.gelap.logoHelmet);
    expect(cangkang?.props.stroke).toBe(themes.gelap.logoLine);
  });

  it('tali menggantung dari kaki kanan M dan berada di luar grup helm', () => {
    const { UNSAFE_getAllByType, UNSAFE_getByType } = render(<Logo />);
    const paths = UNSAFE_getAllByType(Path);
    const tali = paths.find((p) => p.props.d?.startsWith('M95 98'));
    expect(tali?.props.stroke).toBe(themes.gelap.logoLine);
    const grup = UNSAFE_getByType(G);
    const anak = React.Children.toArray(grup.props.children);
    const adaTali = anak.some(
      (item) =>
        React.isValidElement<{ d?: string }>(item) &&
        item.props.d === 'M95 98 C103 90 120 92 118 116',
    );
    expect(adaTali).toBe(false);
  });

  it('helm digambar dalam grup yang dimiringkan', () => {
    const { UNSAFE_getByType } = render(<Logo />);
    expect(UNSAFE_getByType(G).props.transform).toBe('translate(118 120) rotate(34) scale(.7)');
  });

  it('warna logo ikut tema yang dipakai', () => {
    const { UNSAFE_getAllByType } = render(
      <ThemeProvider name="terang">
        <Logo />
      </ThemeProvider>,
    );
    const paths = UNSAFE_getAllByType(Path);
    const hurufM = paths.find((p) => p.props.d?.startsWith('M20 108'));
    expect(hurufM?.props.stroke).toBe(themes.terang.logoM);
  });

  it('logo berperan sebagai gambar dengan label M Delivery', () => {
    const { UNSAFE_getAllByType } = render(<Logo />);
    const wadah = UNSAFE_getAllByType(View).find(
      (el) => el.props.accessibilityLabel === 'M Delivery',
    );
    expect(wadah?.props.accessible).toBe(true);
    expect(wadah?.props.accessibilityRole).toBe('image');
  });

  it('huruf M ada di lapis pertama dan tali ada di lapis kedua', () => {
    const { UNSAFE_getAllByType } = render(<Logo />);
    const svgs = UNSAFE_getAllByType(Svg);
    expect(svgs).toHaveLength(2);
    expect(jalurLapis(svgs[0])).toEqual([JALUR_HURUF_M]);
    expect(jalurLapis(svgs[1])).toEqual([JALUR_TALI]);
    expect(svgs[1].props.viewBox).toBe(VIEW_BOX_AYUN);
  });

  it('lapisan ayunan berputar dari titik gantung tali', () => {
    const { getByTestId } = render(<Logo />);
    const gaya = StyleSheet.flatten(getByTestId('lapisan-ayun').props.style);
    const skala = TINGGI_BAWAAN / 172;
    expect(gaya.left + gaya.width / 2).toBeCloseTo(PIVOT_AYUN.x * skala, 5);
    expect(gaya.top + gaya.height / 2).toBeCloseTo(PIVOT_AYUN.y * skala, 5);
  });

  it('lapisan ayunan boleh keluar dari kotak logo', () => {
    const { UNSAFE_getAllByType, getByTestId } = render(<Logo />);
    const wadah = UNSAFE_getAllByType(View).find(
      (el) => el.props.accessibilityLabel === 'M Delivery',
    );
    const gayaWadah = StyleSheet.flatten(wadah?.props.style);
    expect(gayaWadah.overflow).toBe('visible');

    const gaya = StyleSheet.flatten(getByTestId('lapisan-ayun').props.style);
    expect(gaya.left).toBeLessThan(0);
    expect(gaya.top).toBeLessThan(0);
  });

  it('helm berayun mengikuti nilai sudut yang diberikan', () => {
    const { getByTestId } = render(<LogoAyun sudutAwal={12} />);
    const gaya = StyleSheet.flatten(getByTestId('lapisan-ayun').props.style);
    expect(gaya.transform).toEqual([{ rotate: '12deg' }]);
  });

  it('tanpa nilai ayunan helm tetap diam di posisi awal', () => {
    const { getByTestId } = render(<Logo />);
    const gaya = StyleSheet.flatten(getByTestId('lapisan-ayun').props.style);
    expect(gaya.transform).toEqual([{ rotate: '0deg' }]);
  });

  it('huruf M tergambar sesuai nilai yang diberikan', () => {
    const { UNSAFE_getAllByType } = render(<LogoGambar nilaiAwal={0.25} />);
    const hurufM = UNSAFE_getAllByType(Path).find((p) => p.props.d?.startsWith('M20 108'));
    expect(hurufM?.props.strokeDasharray).toEqual([303, 303]);
    expect(hurufM?.props.animatedProps.strokeDashoffset).toBe(227.25);
  });

  it('huruf M tergambar penuh di nilai satu', () => {
    const { UNSAFE_getAllByType } = render(<LogoGambar nilaiAwal={1} />);
    const hurufM = UNSAFE_getAllByType(Path).find((p) => p.props.d?.startsWith('M20 108'));
    expect(hurufM?.props.animatedProps.strokeDashoffset).toBe(0);
  });

  it('tanpa nilai gambar huruf M langsung utuh', () => {
    const { UNSAFE_getAllByType } = render(<Logo />);
    const hurufM = UNSAFE_getAllByType(Path).find((p) => p.props.d?.startsWith('M20 108'));
    expect(hurufM?.props.strokeDasharray).toBeUndefined();
  });

  it('helm bisa diturunkan dari atas dan ditampilkan sedikit', () => {
    const { getByTestId } = render(
      <LogoHelm turunAwal={-40} tampakAwal={0.5} ayunAwal={10} />,
    );
    const gaya = StyleSheet.flatten(getByTestId('lapisan-ayun').props.style);
    expect(gaya.transform).toEqual([{ translateY: -40 }, { rotate: '10deg' }]);
    expect(gaya.opacity).toBe(0.5);
  });

  it('tanpa nilai turun dan tampak lapisan ayunan tetap seperti sekarang', () => {
    const { getByTestId } = render(<Logo />);
    const gaya = StyleSheet.flatten(getByTestId('lapisan-ayun').props.style);
    expect(gaya.transform).toEqual([{ rotate: '0deg' }]);
    expect('opacity' in gaya).toBe(false);
  });
});
