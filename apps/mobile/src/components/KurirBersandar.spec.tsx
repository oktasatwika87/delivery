/**
 * Tes komponen KurirBersandar.
 *
 * Yang diuji: kurir disembunyikan dari pembaca layar, gerakan yang dikurangi
 * membuat kurir langsung tampil tanpa melambai, dan lambaian kurir baru
 * jalan sesudah kurir selesai masuk.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { KurirBersandar } from './KurirBersandar';
import { DURASI_MASUK_KURIR } from './hitunganKurir';

/**
 * Keadaan lambai yang terakhir dipakai kurir.
 *
 * Nilainya dipakai buat tahu apakah lambaian kurir boleh jalan.
 */
var mockAktifLambai: boolean | null = null;
/** Jumlah lambaian yang diminta kurir. */
var mockKaliLambai: number | null = null;

jest.mock('./motion/useLambai', () => {
  const reanimatedMock = require('react-native-reanimated');
  return {
    useLambai: (aktif: boolean, kali: number): {
      lengan: unknown;
      tangan: unknown;
      badan: unknown;
    } => {
      mockAktifLambai = aktif;
      mockKaliLambai = kali;
      return {
        lengan: reanimatedMock.useSharedValue(50),
        tangan: reanimatedMock.useSharedValue(0),
        badan: reanimatedMock.useSharedValue(0),
      };
    },
  };
});

/** Jeda sebelum kurir masuk, dipakai di tes. */
const JEDA = 200;

/** Membaca gaya gambar kurir. */
function gayaKurir(pohon: ReturnType<typeof render>) {
  return StyleSheet.flatten(
    pohon.getByTestId('kurir-sukses', { includeHiddenElements: true }).props.style,
  );
}

describe('KurirBersandar', () => {
  beforeEach(() => {
    mockAktifLambai = null;
    mockKaliLambai = null;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('kurir disembunyikan dari pembaca layar', () => {
    const pohon = render(<KurirBersandar jeda={JEDA} />);

    expect(pohon.queryByTestId('kurir-sukses')).toBeNull();

    const kurir = pohon.getByTestId('kurir-sukses', {
      includeHiddenElements: true,
    });
    expect(kurir.props.accessibilityElementsHidden).toBe(true);
    expect(kurir.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(kurir.props.pointerEvents).toBe('none');
  });

  it('kurangi gerakan: kurir langsung tampil di tempatnya dan tidak melambai', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);

    const pohon = render(<KurirBersandar jeda={JEDA} />);
    const gaya = gayaKurir(pohon);

    expect(gaya.opacity).toBe(1);
    expect(gaya.transform).toEqual([{ translateX: 0 }]);
    expect(mockAktifLambai).toBe(false);
  });

  it('lambaian kurir baru jalan sesudah kurir selesai masuk', () => {
    render(<KurirBersandar jeda={JEDA} />);

    expect(mockAktifLambai).toBe(false);

    act(() => {
      jest.advanceTimersByTime(JEDA + DURASI_MASUK_KURIR);
    });

    expect(mockAktifLambai).toBe(true);
    expect(mockKaliLambai).toBe(1);
  });
});
