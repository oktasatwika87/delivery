/**
 * Tes komponen PengendaraDiJalur.
 *
 * Gambar yang digeser di panel Masuk: posisinya mengikuti jalur
 * melengkung dan roda motornya tetap berputar.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { render } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import { LEBAR_PENGENDARA, PengendaraDiJalur } from './PengendaraDiJalur';
import { jalurPanel } from './hitunganPanel';
import { sudutRoda, ukuranRider } from '../components/RiderArt';

const JALUR = jalurPanel(360, 384);

/** Pengendara di jalur dengan jarak tertentu. */
function Pengendara({
  jarakAwal = 0,
  adaLengan = false,
}: {
  jarakAwal?: number;
  adaLengan?: boolean;
}): React.JSX.Element {
  const jarak = useSharedValue(jarakAwal);
  const lengan = useSharedValue(0);
  return (
    <PengendaraDiJalur
      jalur={JALUR}
      jarak={jarak}
      lengan={adaLengan ? lengan : undefined}
      tangan={lengan}
    />
  );
}

/** Wadah jari-jari roda, yaitu wadah yang lebarnya tidak ditentukan. */
function wadahJari(pohon: ReturnType<typeof render>) {
  return pohon.UNSAFE_getAllByType(View).filter((el) => {
    const gaya = StyleSheet.flatten(el.props.style);
    return gaya?.position === 'absolute' && gaya?.width === undefined;
  });
}

/** Gaya wadah. */
function gayaWadah(pohon: ReturnType<typeof render>) {
  return StyleSheet.flatten(
    pohon.getByTestId('pengendara-di-jalur', { includeHiddenElements: true }).props.style,
  );
}

describe('pengendara di jalur', () => {
  it('wadah menaruh gambar di kiri atas dan tidak menangkap sentuhan', () => {
    const pohon = render(<Pengendara />);

    const wadah = pohon.getByTestId('pengendara-di-jalur', {
      includeHiddenElements: true,
    });
    const gaya = StyleSheet.flatten(wadah.props.style);

    expect(gaya.position).toBe('absolute');
    expect(gaya.left).toBe(0);
    expect(gaya.top).toBe(0);
    expect(gaya.width).toBe(80);
    expect(gaya.height).toBe(52);
    expect(wadah.props.pointerEvents).toBe('none');
  });

  it('jarak diam memberi titik di dalam kurva', () => {
    const pohon = render(<Pengendara jarakAwal={146} />);

    expect(gayaWadah(pohon).transform).toEqual([
      expect.objectContaining({ translateX: expect.closeTo(5.95, 1) }),
      expect.objectContaining({ translateY: expect.closeTo(316.87, 1) }),
      expect.objectContaining({ rotate: expect.stringContaining('-7.29') }),
      expect.objectContaining({ translateX: -1 }),
      expect.objectContaining({ translateY: -22 }),
    ]);
  });

  it('jarak nol mengembalikan titik mulai jalur', () => {
    const pohon = render(<Pengendara />);

    expect(gayaWadah(pohon).transform).toEqual([
      expect.objectContaining({ translateX: -140 }),
      expect.objectContaining({ translateY: 318 }),
      expect.objectContaining({ rotate: '0deg' }),
      expect.objectContaining({ translateX: -1 }),
      expect.objectContaining({ translateY: -22 }),
    ]);
  });

  it('gambar motor memakai lebar delapan puluh dp', () => {
    const pohon = render(<Pengendara />);

    const gambar = StyleSheet.flatten(
      pohon.getByTestId('gambar-motor', { includeHiddenElements: true }).props.style,
    );
    expect(gambar.width).toBe(LEBAR_PENGENDARA);
    expect(gambar.height).toBe(52);
  });

  it('roda motor berputar dari jarak tempuh', () => {
    const pohon = render(<Pengendara jarakAwal={146} />);

    const wadah = wadahJari(pohon);
    expect(wadah).toHaveLength(2);

    const gaya = StyleSheet.flatten(wadah[0].props.style);
    expect(gaya.transform).toEqual([
      {
        rotate: `${sudutRoda(146, 1, ukuranRider(LEBAR_PENGENDARA).jariJariRoda)}deg`,
      },
    ]);
  });

  it('gambar motor tetap disembunyikan dari pembaca layar', () => {
    const pohon = render(<Pengendara />);

    const gambar = pohon.getByTestId('gambar-motor', { includeHiddenElements: true });
    expect(gambar.props.accessibilityElementsHidden).toBe(true);
    expect(gambar.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('lengan tidak digambar kalau tidak diberi', () => {
    const pohon = render(<Pengendara />);

    expect(
      pohon.queryByTestId('lapisan-lengan', { includeHiddenElements: true }),
    ).toBeNull();
  });

  it('lengan digambar kalau diberi', () => {
    const pohon = render(<Pengendara adaLengan />);

    expect(
      pohon.getByTestId('lapisan-lengan', { includeHiddenElements: true }),
    ).toBeTruthy();
  });
});
