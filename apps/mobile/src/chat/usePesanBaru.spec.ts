/**
 * Tes untuk usePesanBaru.
 *
 * Pemeriksa ini dipakai layar chat untuk tahu baris mana yang baru, jadi
 * baris itu boleh bergerak. Pemeriksaan harusnya dilakukan waktu baris
 * digambar, jadi komponen uji memanggil pemeriksa waktu render.
 */

import React from 'react';
import { render } from '@testing-library/react-native';

import { InitialWindowProvider } from '../components/motion/InitialWindow';
import { usePesanBaru } from './usePesanBaru';

/** Hasil pemeriksaan terakhir, dicatat waktu komponen digambar. */
const catatan = { baru: false };

/** Komponen uji: memeriksa satu kunci waktu digambar. */
function Uji({
  kunci,
  kunciBaru,
}: {
  kunci: readonly string[] | null;
  kunciBaru: string;
}): null {
  const baru = usePesanBaru(kunci);
  catatan.baru = baru(kunciBaru);
  return null;
}

describe('usePesanBaru', () => {
  beforeEach(() => {
    catatan.baru = false;
  });

  test('data pertama diam', () => {
    render(React.createElement(Uji, { kunci: ['a', 'b'], kunciBaru: 'a' }));

    expect(catatan.baru).toBe(false);
  });

  test('data pertama kosong lalu satu pesan bergerak', () => {
    const tampilan = render(
      React.createElement(Uji, { kunci: [], kunciBaru: 'a' }),
    );

    tampilan.rerender(React.createElement(Uji, { kunci: ['a'], kunciBaru: 'a' }));

    expect(catatan.baru).toBe(true);
  });

  test('dipasang ulang diam', () => {
    const tampilan = render(
      React.createElement(Uji, { kunci: ['a'], kunciBaru: 'a' }),
    );

    tampilan.rerender(React.createElement(Uji, { kunci: ['a'], kunciBaru: 'a' }));

    expect(catatan.baru).toBe(false);
  });

  test('jendela awal diam', () => {
    const tampilan = render(
      React.createElement(
        InitialWindowProvider,
        null,
        React.createElement(Uji, { kunci: [], kunciBaru: 'a' }),
      ),
    );

    tampilan.rerender(
      React.createElement(
        InitialWindowProvider,
        null,
        React.createElement(Uji, { kunci: ['a'], kunciBaru: 'a' }),
      ),
    );

    expect(catatan.baru).toBe(false);
  });
});
