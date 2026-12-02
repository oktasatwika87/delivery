/**
 * Tes gerak stempel lunas.
 *
 * Stempel harus diam kalau sudah lunas waktu komponen dipasang, dan harus
 * jatuh dengan rem kalau lunasnya baru diketahui setelah itu.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { act, render } from '@testing-library/react-native';
import type { RenderResult } from '@testing-library/react-native';
import Animated, * as reanimated from 'react-native-reanimated';

import { useStempel } from './useStempel';
import { InitialWindowProvider } from './InitialWindow';
import * as presets from './presets';
import {
  SUDUT_DIAM_STEMPEL,
  TITIK_STEMPEL_OPASITAS,
  TITIK_STEMPEL_SKALA,
  TITIK_STEMPEL_SUDUT,
  titikDentum,
} from './presets';
import { motion } from '../../theme/tokens';

function Uji({
  lunas,
  jarakDentum,
}: {
  lunas: boolean;
  jarakDentum: number;
}): React.JSX.Element {
  const { gayaStempel, gayaDentum } = useStempel(lunas, jarakDentum);
  return (
    <View>
      <Animated.View testID="gaya-stempel" style={gayaStempel} />
      <Animated.View testID="gaya-dentum" style={gayaDentum} />
    </View>
  );
}

/** Gaya stempel terakhir yang dirender. */
function gayaStempel(pohon: RenderResult): Record<string, unknown> {
  return StyleSheet.flatten(pohon.getByTestId('gaya-stempel').props.style);
}

describe('useStempel', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lunas sejak awal: stempel langsung di keadaan akhir tanpa gerak', () => {
    const deret = jest.spyOn(presets, 'deretTitik');

    const pohon = render(<Uji lunas jarakDentum={2} />);

    expect(deret).not.toHaveBeenCalled();
    const gaya = gayaStempel(pohon);
    expect(gaya.opacity).toBe(1);
    expect(gaya.transform).toEqual([{ rotate: '-10deg' }, { scale: 1 }]);
  });

  it('lunas di luar jendela: stempel jatuh dengan rem dan kertas terdorong', () => {
    const deret = jest.spyOn(presets, 'deretTitik');
    const tunda = jest.spyOn(reanimated, 'withDelay');

    const pohon = render(<Uji lunas={false} jarakDentum={2} />);
    pohon.rerender(<Uji lunas jarakDentum={2} />);

    const panggilan = deret.mock.calls;
    expect(panggilan).toHaveLength(4);
    expect(panggilan[0][0]).toEqual(TITIK_STEMPEL_OPASITAS);
    expect(panggilan[0][1]).toBe(420);
    expect(panggilan[1][0]).toEqual(TITIK_STEMPEL_SKALA);
    expect(panggilan[1][1]).toBe(420);
    expect(panggilan[2][0]).toEqual(TITIK_STEMPEL_SUDUT);
    expect(panggilan[2][1]).toBe(420);
    expect(panggilan[3][0]).toEqual(titikDentum(2));
    expect(panggilan[3][1]).toBe(260);
    expect(tunda).toHaveBeenCalledWith(300, expect.anything());
    expect(tunda).toHaveBeenCalledWith(520, expect.anything());
  });

  it('lunas di dalam jendela: stempel langsung di keadaan akhir tanpa gerak', () => {
    const deret = jest.spyOn(presets, 'deretTitik');

    const pohon = render(
      <InitialWindowProvider>
        <Uji lunas={false} jarakDentum={2} />
      </InitialWindowProvider>,
    );
    pohon.rerender(
      <InitialWindowProvider>
        <Uji lunas jarakDentum={2} />
      </InitialWindowProvider>,
    );
    // Render sekali lagi supaya gaya ikut nilai yang baru saja diisi.
    pohon.rerender(
      <InitialWindowProvider>
        <Uji lunas jarakDentum={2} />
      </InitialWindowProvider>,
    );

    expect(deret).not.toHaveBeenCalled();
    const gaya = gayaStempel(pohon);
    expect(gaya.opacity).toBe(1);
    expect(gaya.transform).toEqual([{ rotate: '-10deg' }, { scale: 1 }]);
  });

  it('kurangi gerakan: stempel langsung di keadaan akhir tanpa gerak', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const deret = jest.spyOn(presets, 'deretTitik');

    const pohon = render(<Uji lunas={false} jarakDentum={2} />);
    pohon.rerender(<Uji lunas jarakDentum={2} />);
    pohon.rerender(<Uji lunas jarakDentum={2} />);

    expect(deret).not.toHaveBeenCalled();
    const gaya = gayaStempel(pohon);
    expect(gaya.opacity).toBe(1);
    expect(gaya.transform).toEqual([{ rotate: '-10deg' }, { scale: 1 }]);
  });

  it('lunas di dalam jendela lalu jendela ditutup: stempel tidak jatuh lagi', () => {
    jest.useFakeTimers();
    const deret = jest.spyOn(presets, 'deretTitik');

    const pohon = render(
      <InitialWindowProvider>
        <Uji lunas={false} jarakDentum={2} />
      </InitialWindowProvider>,
    );
    pohon.rerender(
      <InitialWindowProvider>
        <Uji lunas jarakDentum={2} />
      </InitialWindowProvider>,
    );

    act(() => {
      jest.advanceTimersByTime(motion.initialWindow);
    });

    pohon.rerender(
      <InitialWindowProvider>
        <Uji lunas jarakDentum={2} />
      </InitialWindowProvider>,
    );
    // Render sekali lagi supaya gaya ikut nilai yang baru saja diisi.
    pohon.rerender(
      <InitialWindowProvider>
        <Uji lunas jarakDentum={2} />
      </InitialWindowProvider>,
    );

    expect(deret).not.toHaveBeenCalled();
    const gaya = gayaStempel(pohon);
    expect(gaya.opacity).toBe(1);
    expect(gaya.transform).toEqual([{ rotate: '-10deg' }, { scale: 1 }]);
    jest.useRealTimers();
  });

  it('lunas di luar jendela lalu gerakan dikurangi dan dikembalikan: stempel jatuh sekali saja', () => {
    const deret = jest.spyOn(presets, 'deretTitik');
    const kurangi = jest.spyOn(reanimated, 'useReducedMotion');

    const pohon = render(<Uji lunas={false} jarakDentum={2} />);
    pohon.rerender(<Uji lunas jarakDentum={2} />);

    kurangi.mockReturnValue(true);
    pohon.rerender(<Uji lunas jarakDentum={2} />);

    kurangi.mockReturnValue(false);
    pohon.rerender(<Uji lunas jarakDentum={2} />);

    const skala = deret.mock.calls.filter(
      (panggilan) => panggilan[0] === TITIK_STEMPEL_SKALA,
    );
    expect(skala).toHaveLength(1);
  });

  it('belum lunas: stempel tidak bergerak sama sekali', () => {
    const deret = jest.spyOn(presets, 'deretTitik');

    render(<Uji lunas={false} jarakDentum={2} />);

    expect(deret).not.toHaveBeenCalled();
  });

  it('titik dentum membuat kertas terdorong lalu kembali', () => {
    expect(titikDentum(2)).toEqual([
      { persen: 0, nilai: 0 },
      { persen: 40, nilai: 2 },
      { persen: 100, nilai: 0 },
    ]);
  });

  it('titik waktu stempel punya nilai akhir yang benar', () => {
    expect(TITIK_STEMPEL_SKALA).toEqual([
      { persen: 0, nilai: 1.8 },
      { persen: 60, nilai: 0.94 },
      { persen: 80, nilai: 1.03 },
      { persen: 100, nilai: 1 },
    ]);
    expect(TITIK_STEMPEL_SUDUT).toEqual([
      { persen: 0, nilai: -18 },
      { persen: 60, nilai: -9 },
      { persen: 80, nilai: -10 },
      { persen: 100, nilai: -10 },
    ]);
    expect(TITIK_STEMPEL_OPASITAS).toEqual([
      { persen: 0, nilai: 0 },
      { persen: 60, nilai: 1 },
      { persen: 100, nilai: 1 },
    ]);
  });

  it('sudut diam stempel sama dengan titik terakhirnya', () => {
    expect(SUDUT_DIAM_STEMPEL).toBe(-10);
    expect(TITIK_STEMPEL_SUDUT[TITIK_STEMPEL_SUDUT.length - 1].nilai).toBe(
      SUDUT_DIAM_STEMPEL,
    );
  });
});
