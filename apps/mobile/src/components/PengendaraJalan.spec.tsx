/**
 * Tes komponen PengendaraJalan.
 *
 * Gambar orang yang berjalan kaki, untuk gerak Tidak di lembar konfirmasi.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';

import { PengendaraJalan, naikBadanJalan, sudutKakiJalan } from './PengendaraJalan';
import {
  TEBAL_CANGKANG,
  TEBAL_KACA,
  TEBAL_PET,
  UKURAN_RIDER,
} from './RiderArt';
import { JALUR_CANGKANG, JALUR_KACA, JALUR_PET } from '../theme/Logo';

/** Gambar dengan nilai bersama yang dibuat sendiri. */
function Gambar({
  kemajuanAwal = 0,
  opasitasAwal = 1,
  jarak = -100,
}: {
  kemajuanAwal?: number;
  opasitasAwal?: number;
  jarak?: number;
}): React.JSX.Element {
  const kemajuan = useSharedValue(kemajuanAwal);
  const opasitas = useSharedValue(opasitasAwal);
  return <PengendaraJalan kemajuan={kemajuan} jarak={jarak} opasitas={opasitas} />;
}

/** Semua jalur gambar, apa adanya. */
function jalur(pohon: ReturnType<typeof render>): string[] {
  return pohon.UNSAFE_getAllByType(Path).map((el) => String(el.props.d));
}

/** Jalur gambar dengan isi tertentu. */
function jalurSatu(pohon: ReturnType<typeof render>, isi: string) {
  return pohon.UNSAFE_getAllByType(Path).find((el) => el.props.d === isi);
}

/** Gaya sosok yang sedang dirender. */
function gayaGambar(pohon: ReturnType<typeof render>) {
  return StyleSheet.flatten(
    pohon.getByTestId('gambar-driver', { includeHiddenElements: true }).props.style,
  );
}

describe('PengendaraJalan', () => {
  it('sudut kaki jalan naik turun tiga langkah', () => {
    expect(sudutKakiJalan(0)).toBeCloseTo(0, 6);
    expect(sudutKakiJalan(1 / 6)).toBeCloseTo(24, 6);
    expect(sudutKakiJalan(1 / 3)).toBeCloseTo(0, 6);
    expect(sudutKakiJalan(1 / 2)).toBeCloseTo(-24, 6);
  });

  it('badan naik saat kaki bergerak dan tidak pernah turun', () => {
    expect(naikBadanJalan(0)).toBeCloseTo(0, 6);
    expect(naikBadanJalan(1 / 6)).toBeCloseTo(-1.5, 6);

    for (let langkah = 0; langkah <= 20; langkah += 1) {
      expect(naikBadanJalan(langkah / 20)).toBeLessThanOrEqual(0);
    }
  });

  it('sosok disembunyikan dari pembaca layar', () => {
    const pohon = render(<Gambar />);

    const akar = pohon.getByTestId('gambar-driver', { includeHiddenElements: true });
    expect(akar.props.accessibilityElementsHidden).toBe(true);
    expect(akar.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('opasitas dan geserannya mengikuti nilai yang diberi', () => {
    const pohon = render(<Gambar kemajuanAwal={0.5} opasitasAwal={0.4} jarak={-100} />);

    const gaya = gayaGambar(pohon);
    expect(gaya.opacity).toBe(0.4);
    expect(gaya.transform[0]).toEqual({ translateX: -50 });
    expect(gaya.transform[1]).toEqual({
      translateY: naikBadanJalan(0.5) * UKURAN_RIDER.skala,
    });
  });

  it('helm sosok memakai helm yang sama dengan pengendara', () => {
    const pohon = render(<Gambar />);

    const daftar = jalur(pohon);
    expect(daftar).toContain(JALUR_CANGKANG);
    expect(daftar).toContain(JALUR_KACA);
    expect(daftar).toContain(JALUR_PET);

    const helm = pohon
      .UNSAFE_getAllByType(G)
      .find((el) => el.props.transform === 'translate(-14 21) scale(.3 .3)');
    expect(helm).toBeTruthy();
  });

  it('tebal garis helm sosok sama dengan helm pengendara', () => {
    const pohon = render(<Gambar />);

    const cangkang = jalurSatu(pohon, JALUR_CANGKANG);
    expect(cangkang?.props.strokeWidth).toBe(TEBAL_CANGKANG);

    const kaca = jalurSatu(pohon, JALUR_KACA);
    expect(kaca?.props.strokeWidth).toBe(TEBAL_KACA);

    const pet = jalurSatu(pohon, JALUR_PET);
    expect(pet?.props.strokeWidth).toBe(TEBAL_PET);
  });

  it('badan dan kaki sosok mulai dari pinggul yang lebih tinggi', () => {
    const pohon = render(<Gambar />);

    const daftar = jalur(pohon);
    expect(daftar).toContain('M0 50 L-2 24');
    expect(daftar).toContain('M72 50 L72 88');
  });

  it('lengan sosok mulai dari bahu yang lebih tinggi', () => {
    const pohon = render(<Gambar />);

    expect(jalur(pohon)).toContain('M70 24 L70 48');
  });
});
