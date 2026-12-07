/**
 * Tes komponen PilihanSegmen.
 *
 * Yang dicek: label, pilihan ber-role radio, warna teks dan ikon yang
 * terpilih, dan penanda yang bergerak saat nilai berganti.
 */

import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { fireEvent, render, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { PilihanSegmen, type ItemSegmen } from './PilihanSegmen';
import { Icon } from '../theme/Icon';
import { ThemeProvider } from '../theme/ThemeProvider';
import { elevation, motion, themes } from '../theme/tokens';

type Peran = 'pengiriman' | 'pengambilan';

const PILIHAN: readonly [ItemSegmen<Peran>, ItemSegmen<Peran>] = [
  { key: 'pengiriman', label: 'Pengiriman', icon: 'two_wheeler' },
  { key: 'pengambilan', label: 'Pengambilan', icon: 'person' },
];

function pilihan(nilai: Peran, onPilih: (key: Peran) => void): React.JSX.Element {
  return (
    <PilihanSegmen
      label="Peran"
      pilihan={PILIHAN}
      nilai={nilai}
      onPilih={onPilih}
    />
  );
}

/** Semua pilihan yang ada di dalam pohon. */
function semuaPilihan(pohon: RenderResult) {
  return pohon.UNSAFE_getAllByType(Pressable).filter(
    (p) => p.props.accessibilityRole === 'radio',
  );
}

/**
 * Suntik ukuran hasil tata letak, karena jest tidak menghitung tata letak.
 * Pilihan pertama lebar 120 di x 0, pilihan kedua lebar 110 di x 130.
 */
function suntikLayout(pohon: RenderResult): void {
  const daftar = semuaPilihan(pohon);
  const ukuran = [
    { x: 0, width: 120 },
    { x: 130, width: 110 },
  ];
  daftar.forEach((elemen, index) => {
    const { x, width } = ukuran[index];
    fireEvent(elemen, 'layout', {
      nativeEvent: { layout: { x, y: 0, width, height: 40 } },
    });
  });
}

describe('PilihanSegmen', () => {
  it('label tampil di atas kotak', () => {
    const { getByText } = render(pilihan('pengiriman', () => {}));
    expect(getByText('Peran')).toBeTruthy();
  });

  it('dua pilihan ber-role radio dengan checked sesuai nilai', () => {
    const pohon = render(pilihan('pengiriman', () => {}));

    const daftar = semuaPilihan(pohon);

    expect(daftar).toHaveLength(2);
    expect(daftar[0].props.accessibilityState.checked).toBe(true);
    expect(daftar[1].props.accessibilityState.checked).toBe(false);
  });

  it('baris dalam jadi radiogroup dengan label kelompok', () => {
    const pohon = render(pilihan('pengiriman', () => {}));

    const baris = pohon.getByLabelText('Peran');

    expect(baris.props.accessibilityRole).toBe('radiogroup');
  });

  it('tekan pilihan lain memanggil onPilih sekali dengan key-nya', () => {
    const onPilih = jest.fn();
    const pohon = render(pilihan('pengiriman', onPilih));

    fireEvent.press(semuaPilihan(pohon)[1]);

    expect(onPilih).toHaveBeenCalledTimes(1);
    expect(onPilih).toHaveBeenCalledWith('pengambilan');
  });

  it('tekan pilihan aktif tidak memanggil apa pun', () => {
    const onPilih = jest.fn();
    const pohon = render(pilihan('pengiriman', onPilih));

    fireEvent.press(semuaPilihan(pohon)[0]);

    expect(onPilih).not.toHaveBeenCalled();
  });

  it('editable false tidak memanggil dan menandai disabled', () => {
    const onPilih = jest.fn();
    const pohon = render(
      <PilihanSegmen
        label="Peran"
        pilihan={PILIHAN}
        nilai="pengiriman"
        onPilih={onPilih}
        editable={false}
      />,
    );

    const daftar = semuaPilihan(pohon);
    expect(daftar[0].props.accessibilityState.disabled).toBe(true);
    expect(daftar[1].props.accessibilityState.disabled).toBe(true);

    fireEvent.press(daftar[1]);
    expect(onPilih).not.toHaveBeenCalled();
  });

  it('teks pilihan terpilih pakai text dan yang lain textSubtle', () => {
    const { getByText } = render(pilihan('pengiriman', () => {}));

    expect(StyleSheet.flatten(getByText('Pengiriman').props.style).color).toBe(
      themes.gelap.text,
    );
    expect(StyleSheet.flatten(getByText('Pengambilan').props.style).color).toBe(
      themes.gelap.textSubtle,
    );
  });

  it('ikon pilihan terpilih pakai accent dan yang lain textSubtle', () => {
    const pohon = render(pilihan('pengiriman', () => {}));

    const ikon = pohon.UNSAFE_getAllByType(Icon);

    expect(ikon[0].props.color).toBe(themes.gelap.accent);
    expect(ikon[1].props.color).toBe(themes.gelap.textSubtle);
    expect(ikon[0].props.size).toBe(22);
  });

  it('kotak luar memakai token ukuran dan warna tema', () => {
    const pohon = render(pilihan('pengiriman', () => {}));

    const kotak = pohon.UNSAFE_getAllByType(Pressable)[0];
    const gaya = StyleSheet.flatten(kotak.parent.parent.parent.props.style);
    expect(gaya.height).toBe(56);
    expect(gaya.borderRadius).toBe(14);
    expect(gaya.backgroundColor).toBe(themes.gelap.surface);
  });

  it('penanda edgy muter tanpa gerak di tempat pertama', () => {
    const spring = jest.spyOn(reanimated, 'withSpring');

    try {
      const pohon = render(pilihan('pengiriman', () => {}));
      suntikLayout(pohon);

      expect(spring).not.toHaveBeenCalled();
    } finally {
      spring.mockRestore();
    }
  });

  it('penanda bergerak dengan withSpring saat nilai berganti', () => {
    const spring = jest.spyOn(reanimated, 'withSpring');

    try {
      const pohon = render(pilihan('pengiriman', () => {}));
      suntikLayout(pohon);
      spring.mockClear();

      pohon.rerender(pilihan('pengambilan', () => {}));

      expect(spring).toHaveBeenCalledWith(
        110,
        expect.objectContaining({
          duration: motion.duration.tabIndicator,
          dampingRatio: 1,
        }),
      );
      expect(spring).toHaveBeenCalledWith(
        130,
        expect.objectContaining({
          duration: motion.duration.tabIndicator,
          dampingRatio: 1,
        }),
      );
    } finally {
      spring.mockRestore();
    }
  });

  it('tema terang memberi penanda elevation card', () => {
    const pohon = render(
      <ThemeProvider name="terang">
        {pilihan('pengiriman', () => {})}
      </ThemeProvider>,
    );

    const gaya = StyleSheet.flatten(pohon.getByTestId('penanda-segmen').props.style);
    expect(gaya.elevation).toBe(elevation.card);
  });
});
