/**
 * Tes lapis yang ikut bergeser saat mode layar berganti.
 *
 * Yang diuji: geser lapis waktu mode bergerak, geser lapis waktu gerakan
 * dikurangi, dan isi lapis yang selalu terbawa.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { act, render, type RenderResult } from '@testing-library/react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

import { LapisMode } from './LapisMode';
import type { ModeAdegan } from './tataAdegan';

/** Bentuk satu langkah transformasi. */
interface Transformasi {
  translateX?: number;
  translateY?: number;
  rotate?: string;
  scale?: number;
}

/** Bentuk gaya yang dibaca di tes. */
interface Gaya {
  position?: string;
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
  transform?: Transformasi[];
}

/** Nilai bersama mode dari render terakhir. */
let nilaiMode: SharedValue<number> | null = null;

/** Komponen uji yang memanggil lapis dan menyimpan nilainya. */
function Uji({
  mode,
  diam,
  geserDaftar,
  awal,
}: {
  mode: ModeAdegan;
  diam: boolean;
  geserDaftar: number;
  awal: number;
}): React.JSX.Element {
  const nilai = useSharedValue(awal);
  nilaiMode = nilai;

  return (
    <LapisMode
      keadaan={{ mode, nilai, diam }}
      geserDaftar={geserDaftar}
      testID="lapis-uji"
    >
      <View testID="isi-uji" />
    </LapisMode>
  );
}

/** Nilai bersama mode yang terakhir dirender. */
function nilaiSekarang(): SharedValue<number> {
  if (!nilaiMode) {
    throw new Error('nilai mode belum dibuat');
  }
  return nilaiMode;
}

/** Membaca gaya satu bagian yang sedang dirender. */
function gaya(pohon: RenderResult, testID: string): Gaya {
  const gayaMentah = StyleSheet.flatten(
    pohon.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );
  if (typeof gayaMentah !== 'object' || gayaMentah === null) {
    return {};
  }
  return gayaMentah;
}

describe('LapisMode', () => {
  beforeEach(() => {
    nilaiMode = null;
  });

  it('gerak biasa mengikuti nilai mode', () => {
    const pohon = render(
      <Uji mode="masuk" diam={false} geserDaftar={-40} awal={0} />,
    );

    act(() => {
      nilaiSekarang().value = 0.5;
    });
    pohon.rerender(<Uji mode="masuk" diam={false} geserDaftar={-40} awal={0} />);

    expect(gaya(pohon, 'lapis-uji').transform?.[0].translateY).toBe(-20);
  });

  it('gerakan dikurangi memakai mode, bukan nilai', () => {
    const pohon = render(
      <Uji mode="daftar" diam={true} geserDaftar={-40} awal={0} />,
    );

    expect(gaya(pohon, 'lapis-uji').transform?.[0].translateY).toBe(-40);

    pohon.rerender(<Uji mode="masuk" diam={true} geserDaftar={-40} awal={1} />);

    expect(gaya(pohon, 'lapis-uji').transform?.[0].translateY).toBe(0);
  });

  it('isi lapis terbawa dan lapis menutup layar', () => {
    const pohon = render(
      <Uji mode="masuk" diam={false} geserDaftar={-40} awal={0} />,
    );

    expect(pohon.getByTestId('isi-uji')).toBeTruthy();

    const gayaLapis = gaya(pohon, 'lapis-uji');
    expect(gayaLapis.position).toBe('absolute');
    expect(gayaLapis.left).toBe(0);
    expect(gayaLapis.top).toBe(0);
    expect(gayaLapis.right).toBe(0);
    expect(gayaLapis.bottom).toBe(0);

    expect(
      pohon.getByTestId('lapis-uji', { includeHiddenElements: true }).props.pointerEvents,
    ).toBe('none');
  });
});
