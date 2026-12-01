/**
 * Tes bilah status di bawah AppBar.
 *
 * Bilah ini berisi garis kemajuan langkah dan badge motor yang turun dari rute
 * ke bar app.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import { GarisBilah, MotorBilah } from './BilahStatus';
import { JARAK_CIUT } from './gerakGulir';
import type { KeadaanMotor, LangkahRute } from '../components/TrackRoute';

/** Garis bilah dengan nilai garis yang sudah ditentukan. */
function GarisDenganNilai({
  langkah,
  nilai,
}: {
  langkah: LangkahRute;
  nilai: number;
}): React.JSX.Element {
  const garis = useSharedValue(nilai);
  return <GarisBilah langkah={langkah} garis={garis} />;
}

/** Keadaan motor yang diam di titik langkah. */
const KEADAAN: KeadaanMotor = {
  x: 40,
  y: 60,
  miring: 0,
  angguk: 0,
  goyangNaik: 0,
  goyangSudut: 0,
};

/** Badge motor dengan semua nilainya sudah ditentukan. */
function MotorDenganNilai({
  keadaan,
  gulir,
  ruteY,
  lebar,
  langkah,
  ciut = JARAK_CIUT,
}: {
  keadaan: KeadaanMotor;
  gulir: number;
  ruteY: number;
  lebar: number;
  langkah: LangkahRute;
  ciut?: number;
}): React.JSX.Element {
  const nilaiKeadaan = useSharedValue(keadaan);
  const nilaiGulir = useSharedValue(gulir);
  const nilaiRuteY = useSharedValue(ruteY);
  const nilaiCiut = useSharedValue(ciut);
  return (
    <MotorBilah
      keadaan={nilaiKeadaan}
      gulir={nilaiGulir}
      ruteY={nilaiRuteY}
      ciut={nilaiCiut}
      lebar={lebar}
      langkah={langkah}
    />
  );
}

describe('garis bilah', () => {
  it('rel dan progres ada di dalam wadah', () => {
    render(<GarisDenganNilai langkah={2} nilai={1} />);

    expect(screen.getByTestId('wadah-garis-bilah')).toBeTruthy();
    expect(screen.getByTestId('progres-bilah')).toBeTruthy();
  });

  it('progres selebar fraksi dari rel', () => {
    render(<GarisDenganNilai langkah={4} nilai={1} />);

    fireEvent(screen.getByTestId('wadah-garis-bilah'), 'layout', {
      nativeEvent: { layout: { width: 300, height: 3, x: 0, y: 0 } },
    });

    const gaya = StyleSheet.flatten(screen.getByTestId('progres-bilah').props.style);
    expect(gaya.width).toBeCloseTo(300, 5);
  });

  it('langkah null tidak dipasang, jadi barisnya tidak ada', () => {
    render(<GarisDenganNilai langkah={null} nilai={1} />);

    expect(screen.queryByTestId('wadah-garis-bilah')).toBeNull();
    expect(screen.queryByTestId('progres-bilah')).toBeNull();
  });

  it('opasitas garis ikut nilai garis', () => {
    render(<GarisDenganNilai langkah={2} nilai={0.4} />);

    const gaya = StyleSheet.flatten(screen.getByTestId('wadah-garis-bilah').props.style);
    expect(gaya.opacity).toBeCloseTo(0.4, 5);
  });
});

describe('badge motor di bilah', () => {
  it('badge tersembunyi dari pembaca layar', () => {
    render(
      <MotorDenganNilai
        keadaan={KEADAAN}
        gulir={200}
        ruteY={0}
        lebar={360}
        langkah={4}
      />,
    );

    const badge = screen.getByTestId('motor-bilah', { includeHiddenElements: true });
    expect(badge.props.pointerEvents).toBe('none');
    expect(badge.props.accessibilityElementsHidden).toBe(true);
    expect(badge.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('saat garis penuh badge ada di bilah', () => {
    render(
      <MotorDenganNilai
        keadaan={KEADAAN}
        gulir={200}
        ruteY={0}
        lebar={360}
        langkah={4}
      />,
    );

    const gaya = StyleSheet.flatten(
      screen.getByTestId('motor-bilah', { includeHiddenElements: true }).props.style,
    );
    expect(gaya.opacity).toBe(1);
    expect(gaya.transform).toEqual([
      { translateX: 344 - 18 },
      { translateY: -3.5 - 18 },
      { scale: 1 - 1 / 3 },
      { rotate: '0deg' },
    ]);
  });

  it('saat garis kosong badge masih di rute', () => {
    render(
      <MotorDenganNilai
        keadaan={KEADAAN}
        gulir={0}
        ruteY={0}
        lebar={360}
        langkah={4}
      />,
    );

    const gaya = StyleSheet.flatten(
      screen.getByTestId('motor-bilah', { includeHiddenElements: true }).props.style,
    );
    expect(gaya.opacity).toBe(0);
    expect(gaya.transform).toEqual([
      { translateX: 40 - 18 },
      { translateY: 60 - 18 },
      { scale: 1 },
      { rotate: '0deg' },
    ]);
  });

  it('ikon motor ikut angguk dan goyang', () => {
    render(
      <MotorDenganNilai
        keadaan={{ ...KEADAAN, angguk: 4, goyangNaik: -1.5, goyangSudut: 2 }}
        gulir={200}
        ruteY={0}
        lebar={360}
        langkah={4}
      />,
    );

    const gaya = StyleSheet.flatten(
      screen.getByTestId('ikon-motor-bilah', { includeHiddenElements: true }).props.style,
    );
    expect(gaya.transform).toEqual([{ translateY: -1.5 }, { rotate: '6deg' }]);
  });
});
